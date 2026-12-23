import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { getDb } from './client';
import { user } from './schema';

/**
 * Grant a staff role to an existing account:
 *   pnpm --filter @riva/db promote you@example.com [role]
 * Role defaults to super_admin. There is no self-serve way to become staff,
 * so this is the bootstrap for the first admin.
 */
const ROLES = ['super_admin', 'sales_manager', 'repair_tech', 'solar_manager', 'customer'] as const;
type Role = (typeof ROLES)[number];

async function main() {
  const [email, roleArg = 'super_admin'] = process.argv.slice(2);

  if (!email) {
    console.error('Usage: pnpm --filter @riva/db promote <email> [role]');
    console.error(`Roles: ${ROLES.join(', ')}`);
    process.exit(1);
  }
  if (!ROLES.includes(roleArg as Role)) {
    console.error(`Invalid role "${roleArg}". Choose one of: ${ROLES.join(', ')}`);
    process.exit(1);
  }

  const db = getDb();
  const updated = await db
    .update(user)
    .set({ role: roleArg as Role })
    .where(eq(user.email, email.toLowerCase()))
    .returning({ id: user.id, email: user.email, role: user.role });

  if (updated.length === 0) {
    console.error(`No account found with email ${email}. Sign up on the site first, then re-run.`);
    process.exit(1);
  }

  console.log(`${updated[0].email} → ${updated[0].role}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
