#!/usr/bin/env node
// Rebuilds data/players.json's core fields (name, team, nationality, age,
// role) from Liquipedia's LiquipediaDB API v3. Major appearances are handled
// separately by refresh-liquipedia-majors.mjs, since that step is much more
// rate-limit-sensitive — this script preserves whatever majorAppearances
// value already exists for a player rather than resetting it to 0.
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
} from "./liquipedia-common.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.join(__dirname, "..", "data", "players.json");
const PLAYER_COUNT = 300;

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

  let existingByName = new Map();
  try {
    const existing = JSON.parse(await readFile(DATA_PATH, "utf-8"));
    existingByName = new Map(existing.map((p) => [p.name, p.majorAppearances]));
  } catch {
    // No existing file yet — fine, everyone starts at 0 majors until
    // refresh-liquipedia-majors.mjs runs.
  }

  console.log(`Fetching top ${PLAYER_COUNT} active players by earnings...`);
  const rawPlayers = await liquipediaGet(
    "player",
    {
      conditions: "[[type::player]] AND [[status::Active]]",
      order: "earnings DESC",
      limit: PLAYER_COUNT,
      query: "id,nationality,birthdate,teampagename,extradata",
    },
    token
  );

  const usable = rawPlayers.filter((p) => {
    if (!p.birthdate || p.birthdate === "0000-01-01") return false;
    if (!p.nationality || !NATIONALITY_TO_ISO[p.nationality]) return false;
    return true;
  });

  console.log(`${usable.length}/${rawPlayers.length} players have usable birthdate + nationality.`);

  const players = [];
  const seenIds = new Set();

  for (const p of usable) {
    let base = slugify(p.id);
    let slug = base;
    let n = 2;
    while (seenIds.has(slug)) slug = `${base}${n++}`;
    seenIds.add(slug);

    players.push({
      id: slug,
      name: p.id,
      team: cleanTeamName(p.teampagename),
      nationality: NATIONALITY_TO_ISO[p.nationality],
      age: computeAge(p.birthdate),
      role: ROLE_MAP[p.extradata?.role] ?? "Rifler",
      majorAppearances: existingByName.get(p.id) ?? 0,
    });
  }

  players.sort((a, b) => a.name.localeCompare(b.name));

  await writeFile(DATA_PATH, JSON.stringify(players, null, 2) + "\n");

  const startingLetters = new Set(players.map((p) => p.name[0]?.toUpperCase()).filter(Boolean));
  const withMajors = players.filter((p) => p.majorAppearances > 0).length;
  console.log(`\nWrote ${players.length} players to ${DATA_PATH}`);
  console.log(`Starting letters covered: ${[...startingLetters].sort().join("")}`);
  console.log(`${withMajors}/${players.length} already have major-appearance data.`);
  if (withMajors < players.length) {
    console.log("Run `npm run refresh:liquipedia:majors` to fill in the rest.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
