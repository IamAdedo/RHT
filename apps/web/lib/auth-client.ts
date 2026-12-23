'use client';

import { createAuthClient } from 'better-auth/react';
import { inferAdditionalFields } from 'better-auth/client/plugins';
import type { auth } from './auth';

/**
 * Browser auth client. `inferAdditionalFields` pulls the custom user fields
 * (role, phoneNumber) from the server config so they stay typed end-to-end.
 */
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<typeof auth>()],
});
