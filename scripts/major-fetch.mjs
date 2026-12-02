#!/usr/bin/env node
// Fetches everything the Major Pick'em simulator needs from Liquipedia and
// caches it under data/major/raw/. Run `npm run major:build` afterwards to turn
// the raw cache into the JSON the /major page reads.
//
// Rate-limit rules (Liquipedia's quota is a rolling hourly one):
//   - every request is batched (one request per stage table / per 1000 matches),
//   - match history is cached and fetched incrementally (only new dates),
//   - the first 429 stops the script; nothing is retried.
//
// Usage: node --env-file-if-exists=.env.local scripts/major-fetch.mjs [--event PGL/2026/Singapore] [--since 2025-05-01] [--no-logos] [--live]
//   --live: only refresh the Major's own matches + standings (2 requests), for use during the event.
import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { API_BASE, WIKI, sleep } from "./liquipedia-common.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const RAW_DIR = path.join(ROOT, "data", "major", "raw");
const LOGO_DIR = path.join(ROOT, "public", "major", "logos");

const args = process.argv.slice(2);
function arg(name, fallback) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
const EVENT = arg("event", "PGL/2026/Singapore");
// History window start. Far enough back to also backtest the June 2026 Major.
const SINCE = arg("since", "2025-05-01");
const PAGE_SIZE = 500;
const HISTORY_VERSION = 2; // 2 = rows carry lineups
const REQUEST_TIMEOUT_MS = 120_000;
const REQUEST_GAP_MS = 1500;
const USER_AGENT = "cs2-arcade-pickem/1.0 (non-commercial fan project)";

export function slugFor(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

class RateLimited extends Error {}

const LIVE = args.includes("--live");

// Maps actually played (or in progress): name, round score, winner (0 = not decided).
function playedGames(m) {
  return (m.match2games ?? [])
    .map((g) => ({
      map: g.map || "",
      scores: (g.scores ?? []).map(Number),
      winner: Number(g.winner) || 0,
    }))
    .filter((g) => g.winner > 0 || (g.scores.length === 2 && g.scores[0] + g.scores[1] > 0));
}

function mapEventMatch(m) {
  return {
    id: m.match2id,
    page: m.pagename,
    date: m.date,
    section: m.section,
    bestof: Number(m.bestof),
    finished: Number(m.finished) === 1,
    winner: Number(m.winner) || 0,
    bracket: m.match2bracketdata ?? {},
    games: playedGames(m),
    opponents: (m.match2opponents ?? []).map((o) => ({
      name: o.name,
      template: o.template,
      score: Number(o.score),
      status: o.status,
      players: (o.match2players ?? []).map((p) => p.name).filter(Boolean),
    })),
  };
}

const EVENT_MATCH_QUERY = "date,pagename,match2id,tournament,section,bestof,winner,finished,match2bracketdata,match2opponents,match2games";

// Standings slots equal seeds only until a round is played; after that they
// follow results. So once a stage's 16 teams are known, keep those seeds.
function stageTables(standings, prevStages = {}) {
  const stages = {};
  for (const s of standings) {
    const stage = (stages[s.pagename] ??= []);
    stage.push({ seed: Number(s.slotindex), name: s.opponentname, template: s.opponenttemplate });
  }
  for (const list of Object.values(stages)) list.sort((a, b) => a.seed - b.seed);
  for (const [page, prev] of Object.entries(prevStages)) {
    if (prev.length === 16 && prev.every((t) => t.name && t.name !== "TBD")) stages[page] = prev;
  }
  return stages;
}

function eventSummary(event) {
  const live = event.matches.filter((m) => !m.finished && m.games.length > 0);
  return (
    `${event.matches.length} matches (${event.matches.filter((m) => m.finished).length} finished` +
    (live.length ? `, live: ${live.map((m) => `${m.opponents[0].name} ${m.games.at(-1).scores.join("-")} ${m.opponents[1].name}`).join(" | ")}` : "") +
    ")"
  );
}

let requestCount = 0;
// Same request shape as liquipediaGet in liquipedia-common.mjs, plus a timeout
// so one slow query can't hang the script for an hour.
async function get(endpoint, params) {
  if (requestCount > 0) await sleep(REQUEST_GAP_MS);
  requestCount++;
  const url = new URL(`${API_BASE}/${endpoint}`);
  url.searchParams.set("wiki", WIKI);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, {
    headers: { Authorization: `Apikey ${process.env.LIQUIPEDIA_API_KEY}`, "Accept-Encoding": "gzip", "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (res.status === 429) throw new RateLimited(`429 on ${endpoint}`);
  if (!res.ok) throw new Error(`Liquipedia ${endpoint} failed: ${res.status} ${res.statusText}`);
  const body = await res.json();
  if (body.error) throw new Error(`Liquipedia API error: ${[].concat(body.error).join("; ")}`);
  return body.result ?? [];
}

async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(file, "utf-8"));
  } catch {
    return fallback;
  }
}

// Keep only what the rating model needs: one small row per finished series.
function compactMatch(m) {
  const [o1, o2] = m.match2opponents ?? [];
  if (!o1 || !o2 || o1.type !== "team" || o2.type !== "team") return null;
  if (!o1.name || !o2.name || o1.name === "TBD" || o2.name === "TBD") return null;
  const s1 = Number(o1.score);
  const s2 = Number(o2.score);
  // Forfeits / walkovers carry no information about strength.
  if (o1.status !== "S" || o2.status !== "S" || !(s1 >= 0) || !(s2 >= 0) || s1 + s2 === 0) return null;
  const key = (o) => (o.teamtemplate?.page || o.name).replace(/_/g, " ");
  return {
    id: `${m.pagename}#${m.match2id}`,
    date: m.date,
    tier: Number(m.liquipediatier),
    tierType: m.liquipediatiertype || "",
    tournament: m.tournament,
    bo: Number(m.bestof),
    a: key(o1),
    b: key(o2),
    aName: o1.name,
    bName: o2.name,
    aTemplate: o1.template || "",
    bTemplate: o2.template || "",
    sa: s1,
    sb: s2,
    // lineups (Liquipedia page names) for the player-based rating
    ap: (o1.match2players ?? []).map((p) => p.name).filter(Boolean),
    bp: (o2.match2players ?? []).map((p) => p.name).filter(Boolean),
    winner: Number(m.winner) === 1 ? "a" : Number(m.winner) === 2 ? "b" : null,
  };
}

// Team templates (page, short name, logo URL) seen in raw match rows.
function collectTemplates(matches, into) {
  for (const m of matches) {
    for (const o of m.match2opponents ?? []) {
      const t = o.teamtemplate;
      if (!t?.template) continue;
      const prev = into[t.template];
      if (!prev || (m.date ?? "") >= prev.seen) {
        into[t.template] = {
          template: t.template,
          page: (t.page || "").replace(/_/g, " "),
          name: t.name,
          shortname: t.shortname,
          imageurl: t.imageurl,
          imagedarkurl: t.imagedarkurl,
          seen: m.date ?? "",
        };
      }
    }
  }
}

async function fetchHistory(templates) {
  const file = path.join(RAW_DIR, "history.json");
  const cache = await readJson(file, { since: SINCE, matches: [] });
  // Older window requested, or a cache from before lineups were stored: refetch.
  if (cache.since > SINCE || cache.version !== HISTORY_VERSION) cache.matches = [];
  const byId = new Map(cache.matches.map((m) => [m.id, m]));
  const save = () => {
    const matches = [...byId.values()].sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
    return writeFile(file, JSON.stringify({ version: HISTORY_VERSION, since: SINCE, fetchedAt: new Date().toISOString(), matches }) + "\n");
  };
  console.log(`History: ${byId.size} cached series.`);

  // One query per tier: OR-ing tiers made the API time out.
  for (const tier of [1, 2, 3]) {
    const lastDate = [...byId.values()].reduce((max, m) => (m.tier === tier && m.date > max ? m.date : max), "");
    // Re-read the last 2 days so late-entered results are picked up.
    const from = lastDate
      ? new Date(new Date(lastDate.replace(" ", "T") + "Z").getTime() - 2 * 864e5).toISOString().slice(0, 10)
      : SINCE;
    const conditions = `[[liquipediatier::${tier}]] AND [[finished::1]] AND [[date::>${from}]]`;
    let offset = 0;
    for (;;) {
      const rows = await get("match", {
        conditions,
        limit: String(PAGE_SIZE),
        offset: String(offset),
        order: "date ASC",
        query: "date,pagename,match2id,tournament,liquipediatier,liquipediatiertype,bestof,winner,match2opponents",
      });
      collectTemplates(rows, templates);
      for (const r of rows) {
        if (r.liquipediatiertype === "Showmatch") continue;
        const c = compactMatch(r);
        if (c) byId.set(c.id, c);
      }
      await save(); // progress survives a 429 or timeout
      console.log(`  tier ${tier} from ${from}, offset ${offset}: ${rows.length} rows (total ${byId.size})`);
      if (rows.length < PAGE_SIZE) break;
      offset += PAGE_SIZE;
    }
  }
  console.log(`History: ${byId.size} series saved.`);
}

async function downloadLogo(url, dest) {
  try {
    await access(dest);
    return "cached";
  } catch {
    // not downloaded yet
  }
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, "Accept-Encoding": "gzip" } });
  if (res.status === 429) throw new RateLimited("logo download 429");
  if (!res.ok) throw new Error(`logo ${res.status}: ${url}`);
  await writeFile(dest, Buffer.from(await res.arrayBuffer()));
  return "downloaded";
}

async function main() {
  if (!process.env.LIQUIPEDIA_API_KEY) {
    console.error("Missing LIQUIPEDIA_API_KEY. Add it to .env.local first.");
    process.exitCode = 1;
    return;
  }
  await mkdir(RAW_DIR, { recursive: true });
  await mkdir(LOGO_DIR, { recursive: true });
  const eventSlug = slugFor(EVENT);
  const templates = await readJson(path.join(RAW_DIR, "templates.json"), {});

  if (LIVE) {
    const file = path.join(RAW_DIR, `event-${eventSlug}.json`);
    const prev = await readJson(file, null);
    if (!prev) {
      console.error("No cached event yet: run a full `npm run major:fetch` first.");
      process.exitCode = 1;
      return;
    }
    try {
      const standings = await get("standingsentry", {
        conditions: `[[parent::${EVENT}]] AND [[roundindex::1]]`,
        limit: "500",
        query: "pagename,standingsindex,opponentname,opponenttemplate,slotindex,roundindex",
      });
      const matches = await get("match", { conditions: `[[parent::${EVENT}]]`, limit: "500", order: "date ASC", query: EVENT_MATCH_QUERY });
      const event = { ...prev, fetchedAt: new Date().toISOString(), stages: stageTables(standings, prev.stages), matches: matches.map(mapEventMatch) };
      await writeFile(file, JSON.stringify(event, null, 1) + "\n");
      console.log(`[${new Date().toISOString().slice(11, 19)}Z] ${eventSummary(event)}`);
    } catch (err) {
      if (err instanceof RateLimited) {
        console.error("Rate limited: stopping (no retries).");
        process.exitCode = 2;
        return;
      }
      throw err;
    }
    return;
  }

  try {
    console.log(`Event ${EVENT}: standings, matches, participants...`);
    const standings = await get("standingsentry", {
      conditions: `[[parent::${EVENT}]] AND [[roundindex::1]]`,
      limit: "500",
      query: "pagename,standingsindex,opponentname,opponenttemplate,slotindex,roundindex",
    });
    const matches = await get("match", {
      conditions: `[[parent::${EVENT}]]`,
      limit: "500",
      order: "date ASC",
      query: EVENT_MATCH_QUERY,
    });
    collectTemplates(matches, templates);
    const placements = await get("placement", {
      conditions: `[[pagename::${EVENT}]] AND [[opponentname::!TBD]]`,
      limit: "100",
      query: "opponentname,opponenttemplate,qualifier,extradata",
    });

    const event = {
      event: EVENT,
      fetchedAt: new Date().toISOString(),
      stages: {},
      participants: placements.map((p) => ({
        name: p.opponentname,
        template: p.opponenttemplate,
        qualifier: (p.qualifier || "").replace(/\[\[.*?\]\]/g, "").trim(),
        aliases: Object.values(p.extradata?.opponentaliases ?? {}),
      })),
      matches: matches.map(mapEventMatch),
    };
    const prevEvent = await readJson(path.join(RAW_DIR, `event-${eventSlug}.json`), null);
    event.stages = stageTables(standings, prevEvent?.event === EVENT ? prevEvent.stages : {});
    await writeFile(path.join(RAW_DIR, `event-${eventSlug}.json`), JSON.stringify(event, null, 1) + "\n");
    console.log(
      `  stages: ${Object.entries(event.stages).map(([k, v]) => `${k.split("/").pop()}=${v.filter((t) => t.name !== "TBD").length}`).join(", ")}; ` +
        `${eventSummary(event)}; ${event.participants.length} teams`
    );

    await fetchHistory(templates);
    await writeFile(path.join(RAW_DIR, "templates.json"), JSON.stringify(templates, null, 1) + "\n");

    if (args.includes("--no-logos")) {
      console.log(`\nDone in ${requestCount} API requests (logos skipped).`);
      return;
    }
    // Logos for every participant (by any of its alias templates, newest first).
    console.log("Logos...");
    const logos = {};
    for (const p of event.participants) {
      const cands = [p.template, ...p.aliases].map((t) => templates[t]).filter((t) => t?.imageurl);
      cands.sort((x, y) => (x.seen < y.seen ? 1 : -1));
      const t = templates[p.template]?.imageurl ? templates[p.template] : cands[0];
      if (!t) {
        console.warn(`  ! no logo template for ${p.name}`);
        continue;
      }
      const file = `${slugFor(p.name)}.png`;
      const status = await downloadLogo(t.imageurl, path.join(LOGO_DIR, file));
      if (status === "downloaded") await sleep(400);
      logos[p.name] = `/major/logos/${file}`;
    }
    await writeFile(path.join(RAW_DIR, `logos-${eventSlug}.json`), JSON.stringify(logos, null, 1) + "\n");
    console.log(`  ${Object.keys(logos).length}/${event.participants.length} logos ready.`);
    console.log(`\nDone in ${requestCount} API requests. Next: npm run major:build`);
  } catch (err) {
    await writeFile(path.join(RAW_DIR, "templates.json"), JSON.stringify(templates, null, 1) + "\n");
    if (err instanceof RateLimited) {
      console.error(`Rate limited after ${requestCount} requests. Stopping (no retries). Re-run later; cached data is kept.`);
      process.exitCode = 2;
      return;
    }
    throw err;
  }
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exitCode = 1;
});
