/** A string with long dashes and curly quotes made plain (the owner's style), cut to `max`. */
export function plain(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\s*[–—]\s*/g, ', ')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}
