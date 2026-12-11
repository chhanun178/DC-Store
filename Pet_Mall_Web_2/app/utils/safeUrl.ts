/**
 * Returns `target` only if it is a same-site path (e.g. "/orders?id=1").
 * Blocks open redirects such as "//evil.com", "/\evil.com", "https://evil.com",
 * and "javascript:" URLs; anything else falls back to `fallback`.
 */
export function safeRedirectPath(target: unknown, fallback = '/'): string {
  if (typeof target !== 'string' || target.length > 2048) return fallback
  if (!target.startsWith('/') || target.startsWith('//')) return fallback
  // Browsers treat "\" like "/" and ignore tabs/newlines in URLs.
  if (/[\\\u0000-\u001F\u007F]/.test(target)) return fallback

  try {
    const base = 'https://pet-mall.invalid'
    const resolved = new URL(target, base)
    if (resolved.origin !== base) return fallback
    return `${resolved.pathname}${resolved.search}${resolved.hash}`
  } catch {
    return fallback
  }
}

/** Allows only absolute http(s) URLs for external links; returns undefined otherwise. */
export function safeExternalUrl(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : undefined
  } catch {
    return undefined
  }
}
