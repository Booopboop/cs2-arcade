#!/usr/bin/env node
// Patches majorAppearances onto the existing data/players.json (produced by
// refresh-liquipedia.mjs) without re-fetching the player list. Separate from
// the main script so a rate-limit exhaustion only costs a re-run of this
// (cheap) step, not the whole pipeline.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sleep, fetchMajorCountsForBatch } from "./liquipedia-common.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.join(__dirname, "..", "data", "players.json");
// Liquipedia's rate limit appears to be a longer (likely hourly) rolling
// quota, not a short burst window — a prior run exhausted it after ~500
// requests across testing + two attempts, and 5s/3-retry backoff never
// recovered mid-run. So: no retries here (a 429 likely still counts against
// quota), bigger batches to minimize total request count, and the user
// re-runs this once real wall-clock time has passed.
const BATCH_SIZE = 20;
const BATCH_DELAY_MS = 2000;

async function main() {
  const token = process.env.LIQUIPEDIA_API_KEY;
  if (!token) {
    console.error(
      "Missing LIQUIPEDIA_API_KEY.\n" +
        "Add LIQUIPEDIA_API_KEY=<your key> to .env.local before running this script."
    );
    process.exitCode = 1;
    return;
  }

  const players = JSON.parse(await readFile(DATA_PATH, "utf-8"));
  const totalBatches = Math.ceil(players.length / BATCH_SIZE);
  console.log(`Fetching major-appearance history for ${players.length} players in ${totalBatches} batches of ${BATCH_SIZE}...`);

  let stoppedEarly = false;
  for (let i = 0; i < players.length; i += BATCH_SIZE) {
    const batch = players.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    try {
      const counts = await fetchMajorCountsForBatch(batch.map((p) => p.name), token);
      for (const p of batch) {
        if (counts.has(p.name)) p.majorAppearances = counts.get(p.name);
      }
      console.log(`  ...batch ${batchNum}/${totalBatches} OK`);
    } catch (err) {
      console.error(`  ! batch ${batchNum}/${totalBatches} failed: ${err.message}`);
      if (String(err.message).includes("429")) {
        console.error("Rate limited — stopping here rather than burning more quota. Re-run this script later to pick up where it left off (already-updated players are saved).");
        stoppedEarly = true;
        break;
      }
    }
    await sleep(BATCH_DELAY_MS);
  }

  await writeFile(DATA_PATH, JSON.stringify(players, null, 2) + "\n");
  console.log(`\nWrote ${DATA_PATH}${stoppedEarly ? " (partial — rate limited before finishing)" : " (complete)"}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
