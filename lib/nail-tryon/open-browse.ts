export const NAIL_TRYON_BROWSE_EVENT = "openNailTryOnBrowse";

/** Open the nail try-on popup in browse/search mode (from menus, etc.). */
export function openNailTryOnBrowse() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(NAIL_TRYON_BROWSE_EVENT));
}
