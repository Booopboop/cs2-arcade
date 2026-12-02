// Backtests the Pick'em recommender on a finished Major, stage by stage, the
// way you'd really play it: before each stage starts, rate teams using only
// matches played before that stage, simulate it, pick, then score the picks
// against what actually happened. Compares with two naive strategies.
// Makes no network requests (run major-fetch --event <page> --no-logos first).
//
// Usage: node scripts/major-backtest.mts [--event Intel_Extreme_Masters/2026/Cologne] [--sims 20000]
import { runElo, tuneElo, mapWinProb, seriesWinProb, scorePredictions } from "../lib/major/elo.ts";
import {
  makeResolver,
  mulberry32,
  recommendPlayoffPicks,
  recommendStagePicks,
  runMajor,
  runPlayoffs,
  simulate,
  PLAYOFF_SLOTS,
  type ActualMatch,
  type MajorConfig,
  type SimSummary,
  type TeamId,
} from "../lib/major/engine.ts";
import { addDays, canonicalize, eventSlug, lineups, readRaw, teamRating, type RawEvent, type RawHistoryRow, type Template } from "./major-common.mts";
import type { EloMode, EloParams } from "../lib/major/elo.ts";

const args = process.argv.slice(2);
const opt = (name: string, fallback: string) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const EVENT = opt("event", "Intel_Extreme_Masters/2026/Cologne");
const SIMS = Number(opt("sims", "20000"));

type Picks = { threeZero: TeamId[]; advance: TeamId[]; zeroThree: TeamId[] };

function scorePicks(p: Picks, records: Map<TeamId, { w: number; l: number }>) {
  let n = 0;
  for (const t of p.threeZero) if (records.get(t)?.w === 3 && records.get(t)?.l === 0) n++;
  for (const t of p.zeroThree) if (records.get(t)?.w === 0 && records.get(t)?.l === 3) n++;
  for (const t of p.advance) {
    const r = records.get(t);
    if (r && r.w === 3 && r.l > 0) n++;
  }
  return n;
}

async function main() {
  const event = await readRaw<RawEvent>(`event-${eventSlug(EVENT)}.json`);
  const history = (await readRaw<{ matches: RawHistoryRow[] }>("history.json")).matches;
  const templates = await readRaw<Record<string, Template>>("templates.json");
  // Keep the Major's own matches: Stage 1 results are fair game for Stage 2 picks.
  const { rows } = canonicalize(history, event, templates, { dropEvent: false });

  const stagePages = Object.keys(event.stages).sort();
  const stageIds = ["s1", "s2", "s3"] as const;
  const firstDate = (page: string) =>
    event.matches.filter((m) => m.page === page).map((m) => m.date).sort()[0];

  // Tune Elo only on data from before the Major, once per model type.
  const majorStart = firstDate(stagePages[0]);
  const candidates = (["team", "player"] as const).map((mode) => tuneElo(rows, addDays(majorStart, -300), majorStart, mode)[0]);
  console.log(`${EVENT}: starts ${majorStart.slice(0, 10)}.`);
  const results: string[] = [];
  for (const tuned of candidates) {
    console.log(
      `\n=== ${tuned.mode}-based Elo (tuned on prior data: K=${tuned.params.k} scale=${tuned.params.scale}, ` +
        `tier-1 hold-out log loss ${tuned.score.logLoss.toFixed(4)}, acc ${(tuned.score.accuracy * 100).toFixed(1)}%) ===\n`
    );
    results.push(`${tuned.mode.padEnd(6)}: ${evaluate(tuned.mode, tuned.params)}`);
  }
  console.log("\nSummary");
  for (const r of results) console.log("  " + r);

  function evaluate(mode: EloMode, params: EloParams) {
  const total = { model: 0, seed: 0, chalk: 0, max: 0 };
  const matchPreds: { p: number; won: boolean; date: string; tier: number }[] = [];

  for (let si = 0; si < 3; si++) {
    const page = stagePages[si];
    const stage = stageIds[si];
    const start = firstDate(page);
    const { ratings } = runElo(rows, params, { until: start, mode });
    const lineup = lineups(rows, event, start, page);
    const r = (t: TeamId) => teamRating(mode, ratings, params, t, lineup.get(t));
    const mapProb: MajorConfig["mapProb"] = (a, b) => mapWinProb(r(a), r(b), params.scale);

    const stageMatches = event.matches.filter((m) => m.page === page && m.opponents.every((o) => o.name));
    // Seeds: opponent 1 of each round-1 match is the higher seed (seeds 1-8),
    // paired with seed+8. Order inside the top half by pre-stage Elo.
    const r1 = stageMatches.filter((m) => /Round 1$/.test(m.section));
    const pairs = r1.map((m) => [m.opponents[0].name, m.opponents[1].name] as const).sort((x, y) => r(y[0]) - r(x[0]));
    const seeds: TeamId[] = [...pairs.map((p) => p[0]), ...pairs.map((p) => p[1])];
    const roundOne: ActualMatch[] = r1.map((m) => ({ stage, round: 1, a: m.opponents[0].name, b: m.opponents[1].name, winner: null }));

    // What really happened.
    const records = new Map<TeamId, { w: number; l: number }>(seeds.map((t) => [t, { w: 0, l: 0 }]));
    for (const m of stageMatches) {
      const [o1, o2] = m.opponents;
      const w = m.winner === 1 ? o1.name : o2.name;
      const l = m.winner === 1 ? o2.name : o1.name;
      records.get(w)!.w++;
      records.get(l)!.l++;
      const bo = m.bestof;
      matchPreds.push({ p: seriesWinProb(mapProb(o1.name, o2.name), bo), won: m.winner === 1, date: m.date, tier: 1 });
    }

    const config: MajorConfig = { stages: [{ id: stage, name: page, seeds, allBo3: stageMatches.every((m) => m.bestof === 3) }], mapProb };
    const sum = simulate(config, seeds, roundOne, {}, SIMS, 7);
    const model = recommendStagePicks(sum, stage)!;
    const fav = runMajor(config, makeResolver(roundOne, {}, "favorite"), roundOne).stages[0].standings;
    const chalk: Picks = {
      threeZero: fav.filter((s) => s.wins === 3 && s.losses === 0).map((s) => s.team),
      advance: fav.filter((s) => s.wins === 3 && s.losses > 0).map((s) => s.team),
      zeroThree: fav.filter((s) => s.wins === 0).map((s) => s.team),
    };
    // Pre-stage seeding order as a stand-in for "pick by ranking".
    const bySeed = [...seeds].sort((a, b) => r(b) - r(a));
    const seedPicks: Picks = { threeZero: bySeed.slice(0, 2), advance: bySeed.slice(2, 8), zeroThree: bySeed.slice(14) };

    const sm = scorePicks(model, records);
    const sc = scorePicks(chalk, records);
    const ss = scorePicks(seedPicks, records);
    total.model += sm;
    total.chalk += sc;
    total.seed += ss;
    total.max += 10;
    const rec = (t: TeamId) => `${t} (${records.get(t)!.w}-${records.get(t)!.l})`;
    console.log(`Stage ${si + 1} (from ${start.slice(0, 10)}):`);
    console.log(`  model picks  ${sm}/10  [expected ${model.expected.toFixed(1)}, P(5+) ${(model.pAtLeast5 * 100).toFixed(0)}%]`);
    console.log(`    3-0: ${model.threeZero.map(rec).join(", ")}`);
    console.log(`    3-x: ${model.advance.map(rec).join(", ")}`);
    console.log(`    0-3: ${model.zeroThree.map(rec).join(", ")}`);
    console.log(`  favourites bracket ${sc}/10   |   top-rated-by-Elo ${ss}/10`);
    console.log(`  actual 3-0: ${seeds.filter((t) => records.get(t)!.w === 3 && records.get(t)!.l === 0).join(", ")}; 0-3: ${seeds.filter((t) => records.get(t)!.w === 0).join(", ")}\n`);
  }

  // Playoffs: real quarterfinal bracket, ratings as of the playoff start.
  const po = event.matches.filter((m) => m.page.endsWith("/Playoffs") && m.opponents.every((o) => o.name));
  let playoffHits = -1;
  if (po.length >= 7) {
    const start = po.map((m) => m.date).sort()[0];
    const { ratings } = runElo(rows, params, { until: start, mode });
    const lineup = lineups(rows, event, start, po[0].page);
    const r = (t: TeamId) => teamRating(mode, ratings, params, t, lineup.get(t));
    const mapProb: MajorConfig["mapProb"] = (a, b) => mapWinProb(r(a), r(b), params.scale);
    const round = (m: (typeof po)[number]) => m.bracket.coordinates?.roundIndex ?? 0;
    const idx = (m: (typeof po)[number]) => (m.bracket as { coordinates?: { matchIndexInRound?: number } }).coordinates?.matchIndexInRound ?? 0;
    const qf = po.filter((m) => round(m) === 0).sort((a, b) => idx(a) - idx(b));
    const sf = po.filter((m) => round(m) === 1).sort((a, b) => idx(a) - idx(b));
    const fi = po.filter((m) => round(m) === 2 && !m.id.endsWith("RxMTP"));
    // engine bracket: QF1=1v8, QF2=4v5 -> SF1; QF3=2v7, QF4=3v6 -> SF2
    const seeds: TeamId[] = new Array(8);
    const slotSeeds = [[0, 7], [3, 4], [1, 6], [2, 5]];
    qf.forEach((m, i) => {
      seeds[slotSeeds[i][0]] = m.opponents[0].name;
      seeds[slotSeeds[i][1]] = m.opponents[1].name;
    });
    const winner = (m: (typeof po)[number]) => m.opponents[m.winner - 1].name;
    const actualSlots: Record<string, TeamId> = {
      QF1: winner(qf[0]), QF2: winner(qf[1]), QF3: winner(qf[2]), QF4: winner(qf[3]),
      SF1: winner(sf[0]), SF2: winner(sf[1]), F: winner(fi[0]),
    };
    for (const m of po) matchPreds.push({ p: seriesWinProb(mapProb(m.opponents[0].name, m.opponents[1].name), m.bestof), won: m.winner === 1, date: m.date, tier: 1 });
    // Simulate the playoffs alone: a dummy config whose Swiss stages are skipped.
    const sum = simulatePlayoffs(seeds, mapProb, SIMS);
    const picks = recommendPlayoffPicks(sum)!;
    const hits = PLAYOFF_SLOTS.filter((s) => picks.picks[s] === actualSlots[s]).length;
    playoffHits = hits;
    console.log(`Playoffs: model ${hits}/7 [expected ${picks.expected.toFixed(1)}]`);
    console.log(`  picks:  ${PLAYOFF_SLOTS.map((s) => `${s} ${picks.picks[s]}`).join(", ")}`);
    console.log(`  actual: ${PLAYOFF_SLOTS.map((s) => `${s} ${actualSlots[s]}`).join(", ")}\n`);
  }

  const mp = scorePredictions(matchPreds);
  return (
    `Swiss Pick'em model ${total.model}/${total.max} (favourites bracket ${total.chalk}, top-rated ${total.seed}), ` +
    `playoffs ${playoffHits}/7, ${mp.n} Major matches: favourite won ${(mp.accuracy * 100).toFixed(1)}%, log loss ${mp.logLoss.toFixed(3)}`
  );
  }
}

/** Monte Carlo of the 8-team bracket alone, in the SimSummary shape the recommender reads. */
function simulatePlayoffs(seeds: TeamId[], mapProb: MajorConfig["mapProb"], sims: number): SimSummary {
  const idx = new Map(seeds.map((t, i) => [t, i]));
  const slots: Record<string, Int16Array> = {};
  for (const s of PLAYOFF_SLOTS) slots[s] = new Int16Array(sims).fill(-1);
  const rand = mulberry32(11);
  const resolve = makeResolver([], {}, "random", rand);
  for (let i = 0; i < sims; i++) {
    const res = runPlayoffs(seeds, mapProb, resolve);
    for (const m of res.matches) if (m.pool in slots) slots[m.pool][i] = idx.get(m.winner)!;
  }
  const z = () => new Int32Array(seeds.length);
  return {
    sims,
    teams: seeds,
    records: { s1: new Int8Array(0), s2: new Int8Array(0), s3: new Int8Array(0) },
    slots,
    reach: { s2: z(), s3: z(), playoffs: z(), sf: z(), final: z(), champion: z() },
  };
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
