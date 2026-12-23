import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb, products, tradeInQuotes } from '@riva/db';
import { getSessionUser, requireStaff } from '@/lib/session';
import { apiError, isUuid } from '@/lib/api';
import { serializeTradeInQuote } from '@/lib/serializers';
import { computeCashOffer, computeQuote, type BodyCondition, type CustomerDevice, type ScreenCondition } from '@/lib/tradein/quote';
import { TRADE_IN_RULES } from '@/lib/tradein/rules';
import { getDevice } from '@/lib/tradein/devices';

const SCREENS: ScreenCondition[] = ['perfect', 'scratches', 'cracked', 'replaced'];
const BODIES: BodyCondition[] = ['clean', 'dents', 'cracked_back'];
const STATUSES = ['pending', 'offered', 'accepted', 'rejected'] as const;

async function nextReference(db: ReturnType<typeof getDb>) {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = `TRD-${year}-${Math.floor(1000 + Math.random() * 9000)}`;
    const [existing] = await db
      .select({ id: tradeInQuotes.id })
      .from(tradeInQuotes)
      .where(eq(tradeInQuotes.reference, candidate))
      .limit(1);
    if (!existing) return candidate;
  }
  return `TRD-${year}-${Date.now().toString().slice(-5)}`;
}

/**
 * POST /api/trade-in  public: submit a device for valuation.
 *   The quote is recomputed here with the same rules the browser used, so a
 *   tampered client can never store a higher value.
 * GET  /api/trade-in  staff: list submitted quotes.
 * PATCH /api/trade-in staff: move a quote through the pipeline.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const modelId = String(body.model_id || '');
    const model = getDevice(modelId);
    if (!model) return NextResponse.json({ error: 'Unknown device model.' }, { status: 400 });

    const storageGb = Number(body.storage_gb);
    if (!model.storages.includes(storageGb)) {
      return NextResponse.json({ error: 'Unsupported storage for this model.' }, { status: 400 });
    }

    const screen = body.screen_condition as ScreenCondition;
    const bodyCondition = body.body_condition as BodyCondition;
    if (!SCREENS.includes(screen) || !BODIES.includes(bodyCondition)) {
      return NextResponse.json({ error: 'Invalid screen or body condition.' }, { status: 400 });
    }

    const batteryRaw = body.battery_health;
    const batteryHealth =
      batteryRaw === null || batteryRaw === undefined || batteryRaw === '' ? null : Number(batteryRaw);
    if (batteryHealth !== null && (!Number.isFinite(batteryHealth) || batteryHealth < 0 || batteryHealth > 100)) {
      return NextResponse.json({ error: 'Battery health must be between 0 and 100.' }, { status: 400 });
    }

    const device: CustomerDevice = {
      modelId,
      storageGb,
      batteryHealth,
      biometricWorks: Boolean(body.biometric_works),
      screen,
      body: bodyCondition,
      accountRemoved: Boolean(body.account_removed),
      repaired: Boolean(body.repaired),
      hasBox: Boolean(body.has_box),
    };

    const db = getDb();

    let targetProductId: string | null = null;
    let newPrice = 0;
    if (isUuid(body.target_product_id)) {
      const [target] = await db
        .select({ id: products.id, price: products.price })
        .from(products)
        .where(eq(products.id, String(body.target_product_id)))
        .limit(1);
      if (target) {
        targetProductId = target.id;
        newPrice = Number(target.price);
      }
    }

    const quote = computeQuote(newPrice, device, TRADE_IN_RULES);
    if (quote.status !== 'ok') {
      return NextResponse.json({ error: quote.reason, status: quote.status }, { status: 422 });
    }
    const cash = computeCashOffer(device, TRADE_IN_RULES);
    const cashOffer = cash.status === 'ok' ? cash.tradeInValue : null;

    const user = await getSessionUser();
    const reference = await nextReference(db);

    const [row] = await db
      .insert(tradeInQuotes)
      .values({
        reference,
        customerId: user?.id ?? null,
        contactName: body.contact_name ? String(body.contact_name) : null,
        contactPhone: body.contact_phone ? String(body.contact_phone) : null,
        contactEmail: body.contact_email ? String(body.contact_email) : null,
        deviceModelId: modelId,
        deviceModelName: model.name,
        storageGb,
        batteryHealth,
        biometricWorks: device.biometricWorks,
        screenCondition: screen,
        bodyCondition,
        accountRemoved: device.accountRemoved,
        repaired: device.repaired,
        hasBox: device.hasBox,
        targetProductId,
        cleanValue: String(quote.cleanValue),
        tradeInValue: String(quote.tradeInValue),
        cashOffer: cashOffer === null ? null : String(cashOffer),
        status: 'pending',
      })
      .returning();

    return NextResponse.json(
      { ...serializeTradeInQuote(row), top_up: quote.topUp, lines: quote.lines, notes: quote.notes },
      { status: 201 }
    );
  } catch (err) {
    return apiError(err);
  }
}

export async function GET() {
  try {
    await requireStaff(['super_admin', 'sales_manager']);
    const db = getDb();
    const rows = await db.select().from(tradeInQuotes).orderBy(desc(tradeInQuotes.createdAt)).limit(200);
    return NextResponse.json(rows.map(serializeTradeInQuote));
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireStaff(['super_admin', 'sales_manager']);
    const body = await req.json();
    if (!body.id) return NextResponse.json({ error: 'id is required' }, { status: 400 });
    if (!STATUSES.includes(body.status)) {
      return NextResponse.json({ error: 'Invalid status.' }, { status: 400 });
    }

    const db = getDb();
    const [row] = await db
      .update(tradeInQuotes)
      .set({ status: body.status, notes: body.notes ?? undefined })
      .where(eq(tradeInQuotes.id, body.id))
      .returning();

    if (!row) return NextResponse.json({ error: 'Trade-in quote not found' }, { status: 404 });
    return NextResponse.json(serializeTradeInQuote(row));
  } catch (err) {
    return apiError(err);
  }
}
