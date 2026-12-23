import { NextRequest, NextResponse } from 'next/server';
import { eq, inArray } from 'drizzle-orm';
import { getDb, orders, products, statusAuditLogs, abandonedCarts } from '@riva/db';
import { getSession } from '@/lib/session';
import { isUuid } from '@/lib/api';

// Monnify Token Cache
let cachedToken: string | null = null;
let tokenExpiryTime = 0;

async function getMonnifyToken() {
  const apiKey = process.env.MONNIFY_API_KEY;
  const secretKey = process.env.MONNIFY_SECRET_KEY;
  const baseUrl = process.env.MONNIFY_BASE_URL || 'https://sandbox.monnify.com';

  if (!apiKey || !secretKey || apiKey.includes('YOUR') || secretKey.includes('YOUR')) {
    console.warn('Monnify keys are not configured. Using fallback mocks.');
    return null;
  }

  // Return cached token if valid
  if (cachedToken && Date.now() < tokenExpiryTime) {
    return cachedToken;
  }

  try {
    const authString = Buffer.from(`${apiKey}:${secretKey}`).toString('base64');
    const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authString}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      throw new Error(`Monnify Auth failed: ${res.statusText}`);
    }

    const data = await res.json();
    if (data.requestSuccessful && data.responseBody?.accessToken) {
      cachedToken = data.responseBody.accessToken;
      // Expire token slightly early
      tokenExpiryTime = Date.now() + (data.responseBody.expiresIn || 3600) * 1000 - 60000;
      return cachedToken;
    }
    return null;
  } catch (err) {
    console.error('Monnify Auth Token Fetch Error:', err);
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, email, phone, deliveryAddress, items, paymentGateway, fulfillmentType } = body;

    if (!name || !email || !phone || !Array.isArray(items) || items.length === 0 || !paymentGateway) {
      return NextResponse.json({ error: 'Missing required checkout parameters' }, { status: 400 });
    }

    if (!['paystack', 'monnify'].includes(paymentGateway)) {
      return NextResponse.json({ error: 'Unsupported payment gateway' }, { status: 400 });
    }
    if (!['delivery', 'in_store_pickup'].includes(fulfillmentType)) {
      return NextResponse.json({ error: 'Unsupported fulfillment type' }, { status: 400 });
    }

    const db = getDb();

    /*
     * Never trust prices or totals from the browser: look every line up in the
     * catalog and recompute the amount the customer must pay.
     */
    const ids = [...new Set(items.map((i: any) => String(i?.id ?? '')))].filter(Boolean);
    if (ids.length === 0 || ids.some((id) => !isUuid(id))) {
      return NextResponse.json({ error: 'One of the items is no longer available.' }, { status: 400 });
    }

    const catalogRows = await db
      .select({ id: products.id, title: products.title, price: products.price, stock: products.stockQuantity, active: products.isActive })
      .from(products)
      .where(inArray(products.id, ids));

    const normalizedItems: Array<{ id: string; title: string; price: number; quantity: number }> = [];
    let totalAmount = 0;

    for (const item of items) {
      const row = catalogRows.find((r) => r.id === String(item?.id ?? ''));
      if (!row || !row.active) {
        return NextResponse.json({ error: 'One of the items is no longer available.' }, { status: 400 });
      }
      const quantity = Number(item?.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        return NextResponse.json({ error: 'Invalid item quantity.' }, { status: 400 });
      }
      if (row.stock < quantity) {
        return NextResponse.json(
          { error: `Only ${row.stock} left of "${row.title}".` },
          { status: 409 }
        );
      }
      normalizedItems.push({ id: row.id, title: row.title, price: Number(row.price), quantity });
      totalAmount += Number(row.price) * quantity;
    }

    if (totalAmount <= 0) {
      return NextResponse.json({ error: 'Order total must be greater than zero' }, { status: 400 });
    }

    // Generate a unique ORD-YEAR-NNNNN reference.
    let trackingNumber = '';
    for (let attempt = 0; attempt < 10; attempt++) {
      const year = new Date().getFullYear();
      const rand = Math.floor(10000 + Math.random() * 90000);
      const candidate = `ORD-${year}-${rand}`;
      const [exists] = await db
        .select({ id: orders.id })
        .from(orders)
        .where(eq(orders.trackingNumber, candidate))
        .limit(1);
      if (!exists) {
        trackingNumber = candidate;
        break;
      }
    }
    if (!trackingNumber) trackingNumber = `ORD-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`;

    // If the shopper is signed in, link the order to their account so it shows
    // up under /account. Guest checkout still works — customer_id stays null.
    let customerId: string | null = null;
    try {
      const session = await getSession();
      customerId = session?.user?.id ?? null;
    } catch {
      // No session / cookie access — proceed as a guest order.
    }

    // Insert order as pending_payment
    const [order] = await db
      .insert(orders)
      .values({
        trackingNumber,
        customerId,
        guestInfo: { name, email, phone, delivery_address: deliveryAddress, items: normalizedItems },
        totalAmount: String(totalAmount),
        paymentGateway,
        fulfillmentType,
        currentStatus: 'pending_payment',
      })
      .returning();

    // Log initial audit trail
    await db.insert(statusAuditLogs).values({
      entityId: order.id,
      entityType: 'order',
      status: 'pending_payment',
      notes: `Order created. Awaiting payment validation via ${String(paymentGateway).toUpperCase()}.`,
    });

    // Placing the order clears the shopper's abandoned-cart reminder.
    if (customerId) {
      await db.delete(abandonedCarts).where(eq(abandonedCarts.userId, customerId));
    }

    // If Monnify, attempt to generate virtual account details
    if (paymentGateway === 'monnify') {
      const token = await getMonnifyToken();
      const baseUrl = process.env.MONNIFY_BASE_URL || 'https://sandbox.monnify.com';
      const contractCode = process.env.MONNIFY_CONTRACT_CODE || '';

      if (token) {
        try {
          const initRes = await fetch(`${baseUrl}/api/v1/merchant/transactions/init-transaction`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              amount: totalAmount,
              customerName: name,
              customerEmail: email,
              paymentReference: trackingNumber,
              paymentDescription: `Order payment for RIVA HNTR (Tracking: ${trackingNumber})`,
              currencyCode: 'NGN',
              contractCode: contractCode,
              paymentMethods: ['ACCOUNT_TRANSFER'],
            }),
          });

          const initData = await initRes.json();
          if (initData.requestSuccessful && initData.responseBody?.accounts) {
            // Success! Return account details to client
            return NextResponse.json({
              success: true,
              trackingNumber,
              orderId: order.id,
              virtualAccounts: initData.responseBody.accounts.map((acc: any) => ({
                bankName: acc.bankName,
                accountNumber: acc.accountNumber,
                accountName: acc.accountName,
              })),
              totalAmount,
            });
          }
        } catch (err) {
          console.error('Failed to initialize Monnify transaction:', err);
        }
      }

      // High-Fidelity local Mock fallback for testing if API credentials are not live/valid
      const mockAccounts = [
        {
          bankName: 'Providus Bank (Demo)',
          accountNumber: '1029' + Math.floor(100000 + Math.random() * 900000).toString(),
          accountName: `RIVA HNTR - ${name}`,
        },
        {
          bankName: 'Wema Bank (Demo)',
          accountNumber: '0238' + Math.floor(100000 + Math.random() * 900000).toString(),
          accountName: `RIVA HNTR - ${name}`,
        },
      ];

      return NextResponse.json({
        success: true,
        trackingNumber,
        orderId: order.id,
        virtualAccounts: mockAccounts,
        isMock: true,
        totalAmount,
      });
    }

    // Default response for Paystack
    return NextResponse.json({
      success: true,
      trackingNumber,
      orderId: order.id,
      totalAmount,
    });
  } catch (err: any) {
    console.error('Checkout API error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
