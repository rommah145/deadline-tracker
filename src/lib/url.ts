/** Порожнє -> null, "site.com" -> "https://site.com", небезпечне або хибне -> помилка */
export function normalizeUrl(raw: string): string | null {
  const text = raw.trim()
  if (!text) return null
  const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`
  const url = URL.canParse(withScheme) ? new URL(withScheme) : null
  if (!url || !url.hostname.includes('.') || url.username) {
    throw new Error('Перевірте посилання: воно має виглядати як https://example.com')
  }
  return url.href
}
