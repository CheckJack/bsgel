export const BLOG_TRAINING_GRID_ATTR = "data-blog-training-grid";

export const MIN_BLOG_TRAINING_GRID_COUNT = 1;
export const MAX_BLOG_TRAINING_GRID_COUNT = 6;

export type BlogTrainingGridAttrs = {
  trainingIds: string[];
  columns: number;
};

export function parseTrainingIdsAttr(raw: string | null | undefined): string[] {
  if (!raw) return [];

  let decoded = raw.trim();
  for (let i = 0; i < 5; i++) {
    const next = decoded
      .replace(/&quot;/gi, '"')
      .replace(/&#0*39;/g, "'")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">");
    if (next === decoded) break;
    decoded = next;
  }

  if (!decoded) return [];

  if (decoded.startsWith("[")) {
    try {
      const parsed = JSON.parse(decoded);
      if (Array.isArray(parsed)) {
        return parsed.filter((id): id is string => typeof id === "string" && id.length > 0);
      }
    } catch {
      // Fall through to comma-separated parsing.
    }
  }

  return decoded
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

export function formatTrainingIdsAttr(trainingIds: string[]): string {
  return trainingIds.filter(Boolean).join(",");
}

export function columnsForTrainingCount(count: number): number {
  const safeCount = Math.max(
    MIN_BLOG_TRAINING_GRID_COUNT,
    Math.min(MAX_BLOG_TRAINING_GRID_COUNT, count)
  );
  if (safeCount <= 1) return 1;
  if (safeCount === 2) return 2;
  if (safeCount === 3) return 3;
  if (safeCount === 4) return 2;
  return 3;
}

export function parseTrainingGridElementMarkup(markup: string): BlogTrainingGridAttrs {
  const idsMatch = markup.match(/data-training-ids=(?:"([^"]*)"|'([^']*)')/i);
  const columnsMatch = markup.match(/data-columns=(?:"(\d+)"|'(\d+)')/i);

  const trainingIds = parseTrainingIdsAttr(idsMatch?.[1] ?? idsMatch?.[2] ?? null);
  const columns = parseInt(columnsMatch?.[1] ?? columnsMatch?.[2] ?? "2", 10);

  return {
    trainingIds,
    columns: Number.isFinite(columns)
      ? columns
      : columnsForTrainingCount(trainingIds.length || 2),
  };
}

export function serializeBlogTrainingGrid(attrs: BlogTrainingGridAttrs): string {
  const trainingIds = attrs.trainingIds.filter(Boolean);
  const columns = attrs.columns || columnsForTrainingCount(trainingIds.length || 2);

  return `<div ${BLOG_TRAINING_GRID_ATTR}="" data-training-ids="${formatTrainingIdsAttr(trainingIds)}" data-columns="${columns}" class="blog-training-grid"></div>`;
}
