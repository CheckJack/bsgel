/** Block .bin certificate uploads only — do not tighten other types. */

export function isBinCertificateFileName(name: string | null | undefined): boolean {
  if (!name) return false;
  return /\.bin$/i.test(name.trim());
}

export function isBinCertificateMime(mime: string | null | undefined): boolean {
  if (!mime) return false;
  const m = mime.trim().toLowerCase();
  return (
    m === "application/macbinary" ||
    m === "application/x-macbinary" ||
    m === "application/x-binary" ||
    m === "application/bin" ||
    m.endsWith("/bin")
  );
}

/** True when a File should be rejected as a .bin certificate. */
export function isBlockedBinCertificateFile(file: File): boolean {
  return (
    isBinCertificateFileName(file.name) || isBinCertificateMime(file.type)
  );
}

/**
 * True when a data-URL (or raw string) certificate payload is a .bin.
 * Data URLs look like: data:<mime>;base64,...
 */
export function isBlockedBinCertificateDataUrl(
  value: string | null | undefined
): boolean {
  if (!value || typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed.startsWith("data:")) {
    return isBinCertificateFileName(trimmed);
  }
  const header = trimmed.slice(5).split(",")[0] || "";
  const mime = header.split(";")[0]?.trim() || "";
  if (isBinCertificateMime(mime)) return true;
  // Rare: filename=foo.bin in data-URL parameters
  const nameMatch = /(?:^|;)\s*filename\*?=(?:UTF-8''|")?([^;"\s]+)/i.exec(
    header
  );
  if (nameMatch?.[1] && isBinCertificateFileName(decodeURIComponent(nameMatch[1]))) {
    return true;
  }
  return false;
}
