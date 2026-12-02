// Turns the raw Liquipedia cache (scripts/major-fetch.mjs) into the JSON the
// /major page reads: team ratings + stats, stage seeds, real results so far.
// Makes no network requests.
//
// Usage: node scripts/major-build.mts [--event PGL/2026/Singapore]
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { runElo, tuneElo } from "../lib/major/elo.ts";
import type { ActualMatch, StageId } from "../lib/major/engine.ts";
import { ROOT, addDays, canonicalize, eventSlug, lineups, readRaw, teamRating, type RawEvent, type RawHistoryRow, type Template } from "./major-common.mts";

const args = process.argv.slice(2);
const EVENT = args.includes("--event") ? args[args.indexOf("--event") + 1] : "PGL/2026/Singapore";
const slug = eventSlug(EVENT);

async function main() {
  const event = await readRaw<RawEvent>(`event-${slug}.json`);
  const history = (await readRaw<{ matches: RawHistoryRow[] }>("history.json")).matches;
  const templates = await readRaw<Record<string, Template>>("templates.json");
  const logos = await readRaw<Record<string, string>>(`logos-${slug}.json`).catch(() => ({}) as Record<string, string>);

  // History rows are keyed by Liquipedia team page, which changes on renames
  // (BetBoom -> "BB Team", 1win -> "The One"...). Re-key every row whose
  // template or page belongs to a participant to that participant's name.
  const { rows: historyRows, shortOf } = canonicalize(history, event, templates);
  // The Major's own finished series (not in the history cache) also count
  // toward ratings, so Stage 2+ predictions learn from Stage 1. Their results
  // are locked into the bracket separately.
  const stageNo = new Map(Object.keys(event.stages).sort().map((pg, i) => [pg, i + 1]));
  const eventRows = event.matches
    .filter((m) => m.finished && m.opponents.length === 2 && m.opponents.every((o) => o.name && o.status === "S"))
    .map((m) => {
      const [oa, ob] = m.opponents;
      return {
        id: `${event.event}#${m.id}`,
        date: m.date,
        tier: 1,
        tierType: "",
        tournament: `PGL Major Singapore 2026 · Stage ${stageNo.get(m.page) ?? "?"}`,
        bo: m.bestof,
        a: oa.name,
        b: ob.name,
        aName: oa.name,
        bName: ob.name,
        aTemplate: oa.template,
        bTemplate: ob.template,
        sa: oa.score,
        sb: ob.score,
        ap: oa.players,
        bp: ob.players,
        winner: m.winner === 1 ? ("a" as const) : m.winner === 2 ? ("b" as const) : null,
      };
    });
  const rows = [...historyRows, ...eventRows].sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
  if (eventRows.length) console.log(`Rating in ${eventRows.length} finished series from the Major itself`);
  const keyOf = new Map(event.participants.map((p) => [p.name, p.name]));
  const now = event.fetchedAt.slice(0, 19).replace("T", " ");
  const lastDate = rows.at(-1)?.date ?? now;

  // Tune on tier-1 results of the last ~10 months (predictions made before each
  // update), for both a team-name Elo and a player Elo (team = mean of its five).
  const scoreFrom = addDays(lastDate, -300);
  const hasLineups = rows.filter((r) => r.ap?.length && r.bp?.length).length / rows.length;
  const tuned = [...tuneElo(rows, scoreFrom), ...(hasLineups > 0.5 ? tuneElo(rows, scoreFrom, undefined, "player") : [])].sort(
    (x, y) => x.score.logLoss - y.score.logLoss
  );
  const best = tuned[0];
  console.log(`History: ${rows.length} series (${rows[0]?.date.slice(0, 10)} .. ${lastDate.slice(0, 10)}), ${(hasLineups * 100).toFixed(0)}% with lineups`);
  console.log("Top Elo settings by tier-1 hold-out log loss (series since " + scoreFrom.slice(0, 10) + "):");
  const line = (t: (typeof tuned)[number]) =>
    `${t.mode.padEnd(6)} K=${t.params.k} scale=${t.params.scale} init=${JSON.stringify(t.params.init)} w3=${t.params.tierWeight[3]}  ` +
    `logloss=${t.score.logLoss.toFixed(4)} acc=${(t.score.accuracy * 100).toFixed(1)}% n=${t.score.n}`;
  for (const t of tuned.slice(0, 5)) console.log("  " + line(t));
  for (const mode of ["team", "player"] as const) {
    const b = tuned.find((t) => t.mode === mode);
    if (b) console.log(`  best ${mode}-based: ${line(b)}`);
  }
  const { ratings } = runElo(rows, best.params, { mode: best.mode });
  const current = lineups(rows, event);
  const ratingOf = (team: string) => teamRating(best.mode, ratings, best.params, team, current.get(team));

  // Rank among all teams that played at least 10 series in the last 6 months.
  const recentFrom = addDays(lastDate, -182);
  const activeCount = new Map<string, number>();
  for (const r of rows) {
    if (r.date < recentFrom) continue;
    activeCount.set(r.a, (activeCount.get(r.a) ?? 0) + 1);
    activeCount.set(r.b, (activeCount.get(r.b) ?? 0) + 1);
  }
  const ranked = [...activeCount.entries()]
    .filter(([, n]) => n >= 10)
    .map(([t]) => [t, ratingOf(t)] as const)
    .sort((x, y) => y[1] - x[1]);
  const worldRank = new Map(ranked.map(([t], i) => [t, i + 1]));

  const yearFrom = addDays(lastDate, -365);
  const teams = event.participants.map((p) => {
    const key = keyOf.get(p.name)!;
    const mine = rows.filter((r) => (r.a === key || r.b === key) && r.date >= yearFrom);
    let sw = 0, sl = 0, mw = 0, ml = 0, t1w = 0, t1l = 0;
    const recent: { date: string; opponent: string; won: boolean; score: string; tournament: string; tier: number }[] = [];
    for (const r of mine) {
      const isA = r.a === key;
      const [my, their] = isA ? [r.sa, r.sb] : [r.sb, r.sa];
      if (my === their) continue;
      const won = my > their;
      if (won) sw++; else sl++;
      mw += my;
      ml += their;
      if (r.tier === 1) { if (won) t1w++; else t1l++; }
      recent.push({ date: r.date.slice(0, 10), opponent: isA ? r.bName : r.aName, won, score: `${my}-${their}`, tournament: r.tournament, tier: r.tier });
    }
    const roster = current.get(p.name) ?? [];
    const rating = ratingOf(p.name);
    if (mine.length === 0) console.warn(`  ! no history for ${p.name}`);
    return {
      id: p.name,
      short: shortOf.get(p.name)!,
      logo: logos[p.name] ?? null,
      region: p.qualifier.replace(/^VRS\s+/, "").replace(/\s*\(.*\)$/, ""),
      rating: Math.round(rating),
      roster: roster.map((name) => ({
        // "Ryu_(Lithuanian_player)" -> "Ryu"
        name: name.replace(/_\(.*\)$/, "").replace(/_/g, " "),
        rating: best.mode === "player" ? Math.round(ratings.get(name.toLowerCase()) ?? best.params.init[2]) : null,
      })),
      worldRank: worldRank.get(key) ?? null,
      series: { w: sw, l: sl },
      maps: { w: mw, l: ml },
      tier1: { w: t1w, l: t1l },
      lastPlayed: recent.at(-1)?.date ?? null,
      recent: recent.slice(-10).reverse(),
    };
  });

  const stageIds: Record<string, StageId> = {};
  const stagePages = Object.keys(event.stages).sort();
  stagePages.forEach((pg, i) => (stageIds[pg] = (["s1", "s2", "s3"] as const)[i]));
  const stages = stagePages.map((pg, i) => {
    const list = event.stages[pg];
    const seeds = Array.from({ length: 16 }, (_, k) => {
      const t = list.find((x) => x.seed === k + 1);
      return t && t.name !== "TBD" ? t.name : null;
    });
    // Bo3-everywhere if Liquipedia lists every match of the stage as Bo3.
    const ms = event.matches.filter((m) => m.page === pg);
    const allBo3 = ms.length > 0 && ms.every((m) => m.bestof === 3);
    return { id: stageIds[pg], name: `Stage ${i + 1}`, seeds, allBo3 };
  });

  const actual: ActualMatch[] = [];
  const schedule: { stage: string; round: number; a: string; b: string; date: string }[] = [];
  // Map-by-map scores for live and finished matches (a/b = Liquipedia's order).
  const games: { stage: string; a: string; b: string; live: boolean; maps: { map: string; sa: number; sb: number; done: boolean }[] }[] = [];
  for (const m of event.matches) {
    const [o1, o2] = m.opponents;
    if (!o1?.name || !o2?.name || o1.name === "TBD" || o2.name === "TBD") continue;
    let stage: ActualMatch["stage"];
    let round: number;
    if (stageIds[m.page]) {
      stage = stageIds[m.page];
      round = Number(/Round (\d+)/.exec(m.section)?.[1] ?? 0);
    } else if (m.page.endsWith("/Playoffs")) {
      stage = "po";
      round = m.id.endsWith("RxMTP") ? 4 : (m.bracket.coordinates?.roundIndex ?? 0) + 1;
    } else continue;
    const winner = m.finished ? (m.winner === 1 ? o1.name : m.winner === 2 ? o2.name : null) : null;
    actual.push({
      stage,
      round,
      a: o1.name,
      b: o2.name,
      winner,
      ...(m.finished && o1.score >= 0 ? { score: [o1.score, o2.score] as [number, number] } : {}),
    });
    if (!m.finished) schedule.push({ stage, round, a: o1.name, b: o2.name, date: m.date });
    if (m.games?.length) {
      games.push({
        stage,
        a: o1.name,
        b: o2.name,
        live: !m.finished,
        maps: m.games.map((g) => ({ map: g.map, sa: g.scores[0] ?? 0, sb: g.scores[1] ?? 0, done: g.winner > 0 })),
      });
    }
  }

  const out = {
    event: { page: EVENT, name: "PGL Major Singapore 2026", start: "2026-11-24", end: "2026-12-13" },
    generatedAt: new Date().toISOString(),
    dataAsOf: lastDate.slice(0, 10),
    model: {
      mode: best.mode,
      k: best.params.k,
      scale: best.params.scale,
      init: best.params.init,
      holdout: { from: scoreFrom.slice(0, 10), ...best.score },
      series: rows.length,
    },
    teams: teams.sort((x, y) => y.rating - x.rating),
    stages,
    actual,
    schedule,
    games,
  };
  const file = path.join(ROOT, "data", "major", `${slug}.json`);
  await writeFile(file, JSON.stringify(out, null, 1) + "\n");
  const liveNow = games.filter((g) => g.live);
  console.log(
    `\nWrote ${path.relative(ROOT, file)}: ${teams.length} teams, ${actual.filter((a) => a.winner).length} finished matches locked` +
      (liveNow.length ? `, live: ${liveNow.map((g) => `${g.a} ${g.maps.at(-1)!.sa}-${g.maps.at(-1)!.sb} ${g.b} (${g.maps.at(-1)!.map})`).join(" | ")}` : "") +
      "."
  );
  console.log("Ratings:");
  for (const t of out.teams) {
    console.log(
      `  ${String(t.rating).padStart(5)}  #${String(t.worldRank ?? "-").padEnd(4)} ${t.id.padEnd(22)} ${`${t.series.w}-${t.series.l}`.padEnd(6)} ` +
        t.roster.map((r) => `${r.name}${r.rating ? ` ${r.rating}` : ""}`).join(", ")
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
