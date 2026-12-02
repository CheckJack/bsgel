import {
  isPerformanceMetricChannel,
  PERFORMANCE_METRIC_KEYS,
  type PerformanceMetricChannelValue,
} from "@/lib/performance/constants";

export type CsvMetricRow = {
  channel: PerformanceMetricChannelValue;
  metricKey: string;
  value: number;
  periodStart: Date;
  periodEnd: Date;
  notes: string | null;
};

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === "," && !inQuotes) {
      cells.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

function normalizeHeader(h: string) {
  return h.trim().toLowerCase().replace(/[\s_-]+/g, "");
}

const HEADER_ALIASES: Record<string, string> = {
  channel: "channel",
  metric: "metricKey",
  metrickey: "metricKey",
  metric_key: "metricKey",
  value: "value",
  periodstart: "periodStart",
  start: "periodStart",
  startdate: "periodStart",
  periodend: "periodEnd",
  end: "periodEnd",
  enddate: "periodEnd",
  notes: "notes",
  note: "notes",
};

/**
 * Parse CSV text into metric rows.
 * Expected headers: channel,metricKey,value,periodStart,periodEnd,notes
 */
export function parsePerformanceMetricsCsv(text: string): {
  rows: CsvMetricRow[];
  errors: string[];
} {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("#"));

  if (lines.length < 2) {
    return { rows: [], errors: ["CSV needs a header row and at least one data row"] };
  }

  const headerCells = parseCsvLine(lines[0]).map(normalizeHeader);
  const colIndex: Record<string, number> = {};
  headerCells.forEach((h, i) => {
    const key = HEADER_ALIASES[h] || HEADER_ALIASES[h.replace(/[^a-z]/g, "")];
    if (key) colIndex[key] = i;
  });

  const required = ["channel", "metricKey", "value", "periodStart", "periodEnd"];
  const missing = required.filter((k) => colIndex[k] == null);
  if (missing.length) {
    return {
      rows: [],
      errors: [
        `Missing columns: ${missing.join(", ")}. Expected channel,metricKey,value,periodStart,periodEnd[,notes]`,
      ],
    };
  }

  const allowedKeys = new Set<string>(PERFORMANCE_METRIC_KEYS);
  const rows: CsvMetricRow[] = [];
  const errors: string[] = [];

  for (let li = 1; li < lines.length; li++) {
    const cells = parseCsvLine(lines[li]);
    const lineNo = li + 1;
    const channelRaw = (cells[colIndex.channel] || "").toUpperCase();
    const metricKey = (cells[colIndex.metricKey] || "").trim().toLowerCase();
    const valueRaw = cells[colIndex.value] || "";
    const startRaw = cells[colIndex.periodStart] || "";
    const endRaw = cells[colIndex.periodEnd] || "";
    const notesRaw =
      colIndex.notes != null ? cells[colIndex.notes] || "" : "";

    if (!isPerformanceMetricChannel(channelRaw)) {
      errors.push(`Line ${lineNo}: invalid channel "${channelRaw}"`);
      continue;
    }
    if (!allowedKeys.has(metricKey)) {
      errors.push(
        `Line ${lineNo}: invalid metricKey "${metricKey}" (use ${PERFORMANCE_METRIC_KEYS.join("|")})`
      );
      continue;
    }
    const value = Number(valueRaw.replace(/,/g, ""));
    if (!Number.isFinite(value)) {
      errors.push(`Line ${lineNo}: invalid value "${valueRaw}"`);
      continue;
    }
    const periodStart = new Date(startRaw);
    const periodEnd = new Date(endRaw);
    if (Number.isNaN(periodStart.getTime()) || Number.isNaN(periodEnd.getTime())) {
      errors.push(`Line ${lineNo}: invalid dates`);
      continue;
    }
    if (periodEnd < periodStart) {
      errors.push(`Line ${lineNo}: periodEnd before periodStart`);
      continue;
    }

    rows.push({
      channel: channelRaw,
      metricKey,
      value,
      periodStart,
      periodEnd,
      notes: notesRaw.trim() || null,
    });
  }

  return { rows, errors };
}
