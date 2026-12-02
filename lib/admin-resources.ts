export type AdminResourceType = "LINK" | "FILE" | "MEDIA";

export function slugifyResourceCategory(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function isMediaMime(mime: string | null | undefined): boolean {
  if (!mime) return false;
  return mime.startsWith("image/") || mime.startsWith("video/") || mime.startsWith("audio/");
}

/** Admin Resources / related uploads (notes, todo attachments). */
export const ADMIN_RESOURCE_MAX_MB = 100;
export const ADMIN_RESOURCE_MAX_BYTES = ADMIN_RESOURCE_MAX_MB * 1024 * 1024;
