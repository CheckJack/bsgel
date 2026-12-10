/** Bases, top coats, packs and kits can't be "painted" — only show try-on on actual colours. */
const NON_COLOUR_NAME = /\b(the base|the top|base gel|base coat|top coat|base & build|pack|kit)\b/i;

export function isTryOnColourName(name: string | null | undefined): boolean {
  if (!name) return false;
  return !NON_COLOUR_NAME.test(name);
}
