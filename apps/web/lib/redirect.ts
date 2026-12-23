/**
 * Only allow same-site redirects. `//evil.com` and `/\evil.com` are
 * protocol-relative URLs that browsers treat as external, so a plain
 * `startsWith('/')` check is not enough.
 */
export function safeRedirect(target: string | null | undefined, fallback = '/account'): string {
  if (!target) return fallback;
  if (!target.startsWith('/')) return fallback;
  if (target.startsWith('//') || target.startsWith('/\\')) return fallback;
  return target;
}
