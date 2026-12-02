import { readFile } from "fs/promises";
import path from "path";

export const dynamic = "force-static";
export const revalidate = 86400;

export async function GET() {
  const filePath = path.join(process.cwd(), "public", "llms.txt");
  const body = await readFile(filePath, "utf8");

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}
