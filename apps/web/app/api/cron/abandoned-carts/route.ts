import { NextRequest, NextResponse } from 'next/server';
import { and, eq, isNull, lt } from 'drizzle-orm';
import { abandonedCarts, getDb } from '@riva/db';
import { apiError } from '@/lib/api';
import { isEmailConfigured, mailSubject, sendMail } from '@/lib/email';
import { formatNaira } from '@/lib/format';
import { siteConfig } from '@/lib/siteConfig';

/**
 * GET /api/cron/abandoned-carts
 * Emails shoppers whose cart has been idle for 2+ hours, once per cart.
 * Protected by CRON_SECRET (Vercel Cron sends `Authorization: Bearer <secret>`).
 */
const ABANDON_AFTER_MINUTES = 120;

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get('authorization') || '';
  const query = req.nextUrl.searchParams.get('secret') || '';
  return header === `Bearer ${secret}` || query === secret;
}

export async function GET(req: NextRequest) {
  try {
    if (!isAuthorized(req)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!isEmailConfigured()) {
      return NextResponse.json({ error: 'SMTP is not configured', sent: 0 }, { status: 503 });
    }

    const db = getDb();
    const cutoff = new Date(Date.now() - ABANDON_AFTER_MINUTES * 60 * 1000);

    const due = await db
      .select()
      .from(abandonedCarts)
      .where(and(lt(abandonedCarts.updatedAt, cutoff), isNull(abandonedCarts.notifiedAt)))
      .limit(50);

    let sent = 0;
    for (const cart of due) {
      // Claim the cart first so two cron instances never double-send.
      const claimed = await db
        .update(abandonedCarts)
        .set({ notifiedAt: new Date() })
        .where(and(eq(abandonedCarts.id, cart.id), isNull(abandonedCarts.notifiedAt)))
        .returning({ id: abandonedCarts.id });
      if (claimed.length === 0) continue;

      const items = (cart.items as Array<{ title?: string; quantity?: number; price?: number }>) ?? [];
      const lines = items
        .map((i) => `<li>${i.title ?? 'Item'} × ${i.quantity ?? 1} — ${formatNaira((i.price ?? 0) * (i.quantity ?? 1))}</li>`)
        .join('');
      const cartUrl = `${siteConfig.url}/cart`;

      const result = await sendMail({
        to: cart.email,
        subject: mailSubject('Abandoned Cart', `${items.length} item(s) waiting`),
        html: `
          <div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
            <h2 style="margin-bottom:4px">Still thinking it over?</h2>
            <p>The items in your cart at ${siteConfig.name} are still available:</p>
            <ul>${lines}</ul>
            <p>Cart total: <strong>${formatNaira(Number(cart.totalAmount))}</strong></p>
            <p>
              <a href="${cartUrl}" style="display:inline-block;background:#6366f1;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">
                Return to your cart
              </a>
            </p>
            <p style="color:#64748b;font-size:12px">If you already checked out, you can ignore this email.</p>
          </div>`,
        text: `Still thinking it over? Your cart at ${siteConfig.name} is waiting: ${cartUrl}`,
      });

      if (result.sent) {
        sent++;
      } else {
        // Release the claim so a later run can retry.
        await db.update(abandonedCarts).set({ notifiedAt: null }).where(eq(abandonedCarts.id, cart.id));
      }
    }

    return NextResponse.json({ checked: due.length, sent });
  } catch (err) {
    return apiError(err);
  }
}
