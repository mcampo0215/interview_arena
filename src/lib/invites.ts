/** Accept a code or an old invite URL without truncating the user's pasted text.
 * Only the validated code is sent to our API; pasted URLs are never fetched.
 */
export function parseInviteCode(value: string): string | null {
  const text = value.trim();
  if (/^[a-f0-9]{32}$/i.test(text)) return text.toLowerCase();
  try {
    const url = new URL(text, "http://localhost:3000");
    const codes = url.searchParams.getAll("invite");
    if (!["http:", "https:"].includes(url.protocol) || url.pathname !== "/duel" || codes.length !== 1) return null;
    const code = codes[0].trim();
    return /^[a-f0-9]{32}$/i.test(code) ? code.toLowerCase() : null;
  } catch { return null; }
}
