#!/usr/bin/env node
// Adds or updates specific named players in data/players.json, fetched live
// from Liquipedia by exact id — no Active/type::player filtering, so this
// can pull in retired legends or player-coaches the main bulk refresh
// excludes (e.g. `node scripts/add-liquipedia-players.mjs GuardiaN gla1ve Zeus`).
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  NATIONALITY_TO_ISO,
  ROLE_MAP,
  liquipediaGet,
  slugify,
  cleanTeamName,
  computeAge,
  fetchMajorCountsForBatch,
} from "./liquipedia-common.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.join(__dirname, "..", "data", "players.json");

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

  const ids = process.argv.slice(2);
  if (ids.length === 0) {
    console.error("Usage: node scripts/add-liquipedia-players.mjs <playerId> [<playerId> ...]");
    process.exitCode = 1;
    return;
  }

  const players = JSON.parse(await readFile(DATA_PATH, "utf-8"));
  const byName = new Map(players.map((p) => [p.name.toLowerCase(), p]));

  const fetched = [];
  for (const id of ids) {
    const conditions = `[[id::${id}]]`;
    const results = await liquipediaGet(
      "player",
      { conditions, limit: 1, query: "id,nationality,birthdate,teampagename,extradata,status,type" },
      token
    );
    const p = results[0];
    if (!p) {
      console.warn(`  ! ${id}: not found on Liquipedia`);
      continue;
    }
    if (!p.birthdate || p.birthdate === "0000-01-01") {
      console.warn(`  ! ${id}: missing birthdate, skipping`);
      continue;
    }
    if (!p.nationality || !NATIONALITY_TO_ISO[p.nationality]) {
      console.warn(`  ! ${id}: missing/unmapped nationality (${p.nationality}), skipping`);
      continue;
    }
    console.log(`  ${id}: found (status=${p.status}, type=${p.type})`);
    fetched.push(p);
  }

  if (fetched.length === 0) {
    console.log("Nothing usable to add.");
    return;
  }

  console.log(`Fetching major-appearance history for ${fetched.length} player(s)...`);
  const majorCounts = await fetchMajorCountsForBatch(fetched.map((p) => p.id), token);

  const seenIds = new Set(players.map((p) => p.id));
  for (const p of fetched) {
    const record = {
      id: (() => {
        let base = slugify(p.id);
        let candidate = base;
        let n = 2;
        while (seenIds.has(candidate) && !byName.has(p.id.toLowerCase())) candidate = `${base}${n++}`;
        return candidate;
      })(),
      name: p.id,
      team: cleanTeamName(p.teampagename),
      nationality: NATIONALITY_TO_ISO[p.nationality],
      age: computeAge(p.birthdate),
      role: ROLE_MAP[p.extradata?.role] ?? "Rifler",
      majorAppearances: majorCounts.get(p.id) ?? 0,
    };

    const existing = byName.get(p.id.toLowerCase());
    if (existing) {
      Object.assign(existing, record, { id: existing.id }); // keep existing slug stable
      console.log(`  updated: ${record.name}`);
    } else {
      players.push(record);
      seenIds.add(record.id);
      byName.set(record.name.toLowerCase(), record);
      console.log(`  added: ${record.name}`);
    }
  }

  players.sort((a, b) => a.name.localeCompare(b.name));
  await writeFile(DATA_PATH, JSON.stringify(players, null, 2) + "\n");
  console.log(`\nWrote ${players.length} total players to ${DATA_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
