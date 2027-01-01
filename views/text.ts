const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
export const escapeText = (value: unknown) => String(value).replace(/[&<>"]/g, (char) => escapes[char])
