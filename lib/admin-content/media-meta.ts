import { execFile } from "child_process";
import { promisify } from "util";
import sharp from "sharp";

const execFileAsync = promisify(execFile);

export type MediaDimensions = {
  width: number | null;
  height: number | null;
  durationMs: number | null;
};

/** Extract width/height (and duration for video) without inventing values. */
export async function extractMediaMetadata(
  filePath: string,
  kind: "IMAGE" | "VIDEO"
): Promise<MediaDimensions> {
  try {
    if (kind === "IMAGE") {
      const meta = await sharp(filePath).metadata();
      return {
        width: meta.width ?? null,
        height: meta.height ?? null,
        durationMs: null,
      };
    }

    const { stdout } = await execFileAsync(
      "ffprobe",
      [
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=width,height,duration:format=duration",
        "-of",
        "json",
        filePath,
      ],
      { timeout: 30_000, maxBuffer: 2 * 1024 * 1024 }
    );
    const parsed = JSON.parse(stdout) as {
      streams?: Array<{
        width?: number;
        height?: number;
        duration?: string;
      }>;
      format?: { duration?: string };
    };
    const stream = parsed.streams?.[0];
    const durStr = stream?.duration || parsed.format?.duration;
    const durationSec = durStr ? Number(durStr) : NaN;
    return {
      width: typeof stream?.width === "number" ? stream.width : null,
      height: typeof stream?.height === "number" ? stream.height : null,
      durationMs:
        Number.isFinite(durationSec) && durationSec > 0
          ? Math.round(durationSec * 1000)
          : null,
    };
  } catch (e) {
    console.warn("[content media-meta] extraction failed", e);
    return { width: null, height: null, durationMs: null };
  }
}
