import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { getDb } from '@riva/db';
import { account, session, user, verification } from '@riva/db/schema';

/**
 * Better Auth server instance.
 * - Users/sessions live in the same Neon Postgres database as the app data
 *   (tables: user, session, account, verification).
 * - `role` and `phoneNumber` are app-specific fields on the user table; the old
 *   Supabase `profiles` table is gone.
 * - `nextCookies()` must be the last plugin so auth cookies are written through
 *   Next.js' cookie API (works in route handlers and server actions).
 */
export const auth = betterAuth({
  database: drizzleAdapter(getDb(), {
    provider: 'pg',
    schema: { user, session, account, verification },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
  },
  socialProviders:
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {},
  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: false,
        defaultValue: 'customer',
        // Never let a client set its own role during sign-up/update.
        input: false,
      },
      phoneNumber: {
        type: 'string',
        required: false,
      },
    },
  },
  plugins: [nextCookies()],
});
