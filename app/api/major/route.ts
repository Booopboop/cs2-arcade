// Serves the latest Major data from disk, so the /major page can pick up
// live updates (npm run major:live) without a rebuild or server restart.
import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const file = path.join(process.cwd(), "data", "major", "pgl-2026-singapore.json");
    const text = await readFile(file, "utf-8");
    return new Response(text, { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "no data" }, { status: 404 });
  }
}
