import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/lib/auth';

/**
 * Better Auth endpoint: /api/auth/*
 * Handles email/password sign-up & sign-in, Google OAuth callbacks, session,
 * sign-out, password changes and profile updates.
 */
export const { GET, POST } = toNextJsHandler(auth);
