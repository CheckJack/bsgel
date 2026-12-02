export function formatMoney(n: number | null | undefined, currency = "EUR") {
  if (n == null || Number.isNaN(n)) return "—";
  return new Intl.NumberFormat("pt-PT", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(n);
}

export function formatNumber(n: number | null | undefined) {
  if (n == null || Number.isNaN(n)) return "—";
  return new Intl.NumberFormat("pt-PT").format(n);
}

export function formatPercent(n: number | null | undefined) {
  if (n == null || Number.isNaN(n)) return "—";
  return `${n.toFixed(1)}%`;
}

export function formatTrend(n: number | null | undefined) {
  if (n == null || Number.isNaN(n)) return "—";
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(1)}%`;
}

export function formatDate(iso: string | Date | null | undefined) {
  if (!iso) return "—";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-PT");
}

export function toInputDate(iso: string | Date | null | undefined) {
  if (!iso) return "";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export function statusTone(status: string) {
  switch (status) {
    case "COMPLETED":
      return "bg-emerald-100 text-emerald-900";
    case "ON_TRACK":
      return "bg-pink-900 text-white";
    case "AT_RISK":
      return "bg-amber-100 text-amber-900";
    case "MISSED":
      return "bg-red-100 text-red-900";
    default:
      return "bg-brand-champagne/20 text-brand-champagne";
  }
}
