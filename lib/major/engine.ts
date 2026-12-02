// CS2 Major tournament engine: 16-team Valve Swiss stages (3 wins advance,
// 3 losses out), three stages feeding each other, then an 8-team single
// elimination playoff. Pure functions, no imports, so it runs in the browser,
// in Monte Carlo loops, and from Node scripts (the backtest) alike.

export type TeamId = string;
export type StageId = "s1" | "s2" | "s3";
export type Source = "actual" | "pick" | "auto";

export interface StageConfig {
  id: StageId;
  name: string;
  /** 16 slots in seed order; null = filled by an advancing team from the previous stage. */
  seeds: (TeamId | null)[];
  /** true: every match is Bo3. false: only advancement/elimination matches are Bo3. */
  allBo3: boolean;
}

export interface MajorConfig {
  stages: StageConfig[];
  /** Map win probability of a vs b (one map). */
  mapProb: (a: TeamId, b: TeamId) => number;
}

export interface ActualMatch {
  stage: StageId | "po";
  round: number; // Swiss round (1-5) or playoff round (1=QF, 2=SF, 3=F, 4=3rd place)
  a: TeamId;
  b: TeamId;
  winner: TeamId | null; // null = scheduled, not played
  score?: [number, number];
}

export interface Match {
  key: string;
  stage: StageId | "po";
  round: number;
  pool: string; // "1-0" for Swiss, "QF1" etc. for playoffs
  bo: 1 | 3 | 5;
  a: TeamId;
  b: TeamId;
  pA: number; // probability a wins this series
  winner: TeamId;
  source: Source;
  score?: [number, number];
}

export interface Standing {
  team: TeamId;
  seed: number;
  wins: number;
  losses: number;
  buchholz: number;
  opponents: TeamId[];
}

export interface SwissResult {
  stage: StageId;
  rounds: Match[][];
  standings: Standing[]; // final order: record, then Buchholz, then seed
}

export interface PlayoffResult {
  seeds: TeamId[];
  matches: Match[]; // QF1..QF4, SF1, SF2, F, 3RD
  champion: TeamId;
}

export interface MajorResult {
  stages: SwissResult[];
  playoffs: PlayoffResult | null;
}

/** Decides a match: returns winner + where the decision came from. */
export type Resolver = (m: Omit<Match, "winner" | "source">) => { winner: TeamId; source: Source; score?: [number, number] };

export function pairKey(stage: string, a: TeamId, b: TeamId): string {
  return a < b ? `${stage}|${a}|${b}` : `${stage}|${b}|${a}`;
}

export function seriesProb(p: number, bo: number): number {
  const q = 1 - p;
  if (bo === 3) return p * p * (1 + 2 * q);
  if (bo === 5) return p * p * p * (1 + 3 * q + 6 * q * q);
  return p;
}

function buchholz(s: Standing, table: Map<TeamId, Standing>): number {
  let sum = 0;
  for (const o of s.opponents) {
    const os = table.get(o)!;
    sum += os.wins - os.losses;
  }
  return sum;
}

function compareStanding(x: Standing, y: Standing): number {
  return (
    y.wins - x.wins || x.losses - y.losses || y.buchholz - x.buchholz || x.seed - y.seed
  );
}

/**
 * Pairs a pool sorted best-first. Prefers top vs bottom (1v6, 2v5, 3v4 for six
 * teams) and backtracks to avoid rematches, as in Valve's Swiss rules.
 */
function pairPool(pool: Standing[]): [Standing, Standing][] {
  const out: [Standing, Standing][] = [];
  const rec = (rest: Standing[]): boolean => {
    if (rest.length === 0) return true;
    const [top, ...others] = rest;
    for (let i = others.length - 1; i >= 0; i--) {
      const opp = others[i];
      if (top.opponents.includes(opp.team)) continue;
      out.push([top, opp]);
      if (rec(others.filter((_, j) => j !== i))) return true;
      out.pop();
    }
    return false;
  };
  if (rec(pool)) return out;
  // No rematch-free pairing exists: fall back to plain top-vs-bottom.
  const res: [Standing, Standing][] = [];
  for (let i = 0; i < pool.length / 2; i++) res.push([pool[i], pool[pool.length - 1 - i]]);
  return res;
}

export function runSwiss(
  stage: StageId,
  seeds: TeamId[],
  allBo3: boolean,
  mapProb: MajorConfig["mapProb"],
  resolve: Resolver,
  actual: ActualMatch[] = []
): SwissResult {
  const table = new Map<TeamId, Standing>();
  seeds.forEach((team, i) => table.set(team, { team, seed: i + 1, wins: 0, losses: 0, buchholz: 0, opponents: [] }));
  const rounds: Match[][] = [];

  for (let round = 1; round <= 5; round++) {
    const alive = [...table.values()].filter((s) => s.wins < 3 && s.losses < 3);
    if (alive.length === 0) break;
    for (const s of alive) s.buchholz = buchholz(s, table);

    // Real pairings published on Liquipedia win over the algorithm.
    const pairs: [Standing, Standing][] = [];
    const used = new Set<TeamId>();
    for (const am of actual) {
      if (am.stage !== stage || am.round !== round) continue;
      const sa = table.get(am.a);
      const sb = table.get(am.b);
      if (!sa || !sb || used.has(am.a) || used.has(am.b)) continue;
      pairs.push([sa, sb]);
      used.add(am.a);
      used.add(am.b);
    }
    const free = alive.filter((s) => !used.has(s.team));
    if (round === 1) {
      const bySeed = [...free].sort((x, y) => x.seed - y.seed);
      const half = bySeed.length / 2;
      for (let i = 0; i < half; i++) pairs.push([bySeed[i], bySeed[i + half]]);
    } else {
      const pools = new Map<string, Standing[]>();
      for (const s of free) {
        const k = `${s.wins}-${s.losses}`;
        if (!pools.has(k)) pools.set(k, []);
        pools.get(k)!.push(s);
      }
      for (const pool of pools.values()) {
        pool.sort((x, y) => y.buchholz - x.buchholz || x.seed - y.seed);
        pairs.push(...pairPool(pool));
      }
    }

    const matches: Match[] = [];
    for (const [x, y] of pairs) {
      // Better seed / record on the left, like a bracket graphic.
      const [sa, sb] = x.seed <= y.seed ? [x, y] : [y, x];
      const decisive = sa.wins === 2 || sa.losses === 2;
      const bo: 1 | 3 = allBo3 || decisive ? 3 : 1;
      const pA = seriesProb(mapProb(sa.team, sb.team), bo);
      const base = { key: pairKey(stage, sa.team, sb.team), stage, round, pool: `${sa.wins}-${sa.losses}`, bo, a: sa.team, b: sb.team, pA };
      const r = resolve(base);
      matches.push({ ...base, winner: r.winner, source: r.source, score: r.score });
    }
    for (const m of matches) {
      const wa = table.get(m.a)!;
      const wb = table.get(m.b)!;
      wa.opponents.push(m.b);
      wb.opponents.push(m.a);
      if (m.winner === m.a) {
        wa.wins++;
        wb.losses++;
      } else {
        wb.wins++;
        wa.losses++;
      }
    }
    matches.sort((m1, m2) => poolRank(m1.pool) - poolRank(m2.pool));
    rounds.push(matches);
  }
  const standings = [...table.values()];
  for (const s of standings) s.buchholz = buchholz(s, table);
  standings.sort(compareStanding);
  return { stage, rounds, standings };
}

function poolRank(pool: string): number {
  const [w, l] = pool.split("-").map(Number);
  return -(w - l) * 10 + l;
}

export function runPlayoffs(
  seeds: TeamId[],
  mapProb: MajorConfig["mapProb"],
  resolve: Resolver
): PlayoffResult {
  const play = (pool: string, round: number, bo: 1 | 3 | 5, a: TeamId, b: TeamId): Match => {
    const pA = seriesProb(mapProb(a, b), bo);
    const base = { key: pairKey("po", a, b), stage: "po" as const, round, pool, bo, a, b, pA };
    const r = resolve(base);
    return { ...base, winner: r.winner, source: r.source, score: r.score };
  };
  const s = (n: number) => seeds[n - 1];
  const qf = [
    play("QF1", 1, 3, s(1), s(8)),
    play("QF2", 1, 3, s(4), s(5)),
    play("QF3", 1, 3, s(2), s(7)),
    play("QF4", 1, 3, s(3), s(6)),
  ];
  const sf1 = play("SF1", 2, 3, qf[0].winner, qf[1].winner);
  const sf2 = play("SF2", 2, 3, qf[2].winner, qf[3].winner);
  const final = play("F", 3, 5, sf1.winner, sf2.winner);
  const loser = (m: Match) => (m.winner === m.a ? m.b : m.a);
  const third = play("3RD", 4, 3, loser(sf1), loser(sf2));
  return { seeds, matches: [...qf, sf1, sf2, final, third], champion: final.winner };
}

/** Runs the whole Major. Stops early (returns partial) if a stage can't be filled. */
export function runMajor(config: MajorConfig, resolve: Resolver, actual: ActualMatch[] = []): MajorResult {
  const stages: SwissResult[] = [];
  let carry: TeamId[] = [];
  for (const sc of config.stages) {
    const seeds = sc.seeds.slice();
    let k = 0;
    for (let i = 0; i < seeds.length; i++) if (seeds[i] === null) seeds[i] = carry[k++] ?? null;
    if (seeds.some((t) => t === null)) return { stages, playoffs: null };
    const res = runSwiss(sc.id, seeds as TeamId[], sc.allBo3, config.mapProb, resolve, actual);
    stages.push(res);
    carry = res.standings.filter((s) => s.wins === 3).map((s) => s.team);
  }
  if (carry.length !== 8) return { stages, playoffs: null };
  return { stages, playoffs: runPlayoffs(carry, config.mapProb, resolve) };
}

/** Builds a resolver: real result > user pick > favourite (or a random draw). */
export function makeResolver(
  actual: ActualMatch[],
  picks: Record<string, TeamId>,
  mode: "favorite" | "random",
  rand: () => number = Math.random
): Resolver {
  const results = new Map<string, ActualMatch>();
  for (const am of actual) if (am.winner) results.set(pairKey(am.stage, am.a, am.b), am);
  return (m) => {
    const am = results.get(m.key);
    if (am && am.winner) {
      const score: [number, number] | undefined = am.score
        ? am.a === m.a
          ? am.score
          : [am.score[1], am.score[0]]
        : undefined;
      return { winner: am.winner, source: "actual", score };
    }
    const pick = picks[m.key];
    if (pick === m.a || pick === m.b) return { winner: pick, source: "pick" };
    if (mode === "favorite") return { winner: m.pA >= 0.5 ? m.a : m.b, source: "auto" };
    return { winner: rand() < m.pA ? m.a : m.b, source: "auto" };
  };
}

/** Small fast seeded PRNG (mulberry32) so simulations are reproducible. */
export function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Monte Carlo + Pick'em recommendation

/** Swiss outcome codes stored per sim: wins*4 + losses, or -1 = not in stage. */
export type RecordCode = number;
export const recordLabel = (code: RecordCode) => `${code >> 2}-${code & 3}`;

export interface SimSummary {
  sims: number;
  teams: TeamId[];
  /** stage -> team index -> sims; each entry is a RecordCode */
  records: Record<StageId, Int8Array>;
  /** playoff slot winners: slot -> team index per sim (-1 if none) */
  slots: Record<string, Int16Array>;
  /** team index -> reach counts */
  reach: { s2: Int32Array; s3: Int32Array; playoffs: Int32Array; sf: Int32Array; final: Int32Array; champion: Int32Array };
}

export const PLAYOFF_SLOTS = ["QF1", "QF2", "QF3", "QF4", "SF1", "SF2", "F"] as const;

export function simulate(
  config: MajorConfig,
  teams: TeamId[],
  actual: ActualMatch[],
  picks: Record<string, TeamId>,
  sims: number,
  seed = 1
): SimSummary {
  const idx = new Map(teams.map((t, i) => [t, i]));
  const n = teams.length;
  const records = {
    s1: new Int8Array(sims * n).fill(-1),
    s2: new Int8Array(sims * n).fill(-1),
    s3: new Int8Array(sims * n).fill(-1),
  };
  const slots: Record<string, Int16Array> = {};
  for (const s of PLAYOFF_SLOTS) slots[s] = new Int16Array(sims).fill(-1);
  const reach = {
    s2: new Int32Array(n), s3: new Int32Array(n), playoffs: new Int32Array(n),
    sf: new Int32Array(n), final: new Int32Array(n), champion: new Int32Array(n),
  };
  const rand = mulberry32(seed);
  const resolve = makeResolver(actual, picks, "random", rand);
  for (let i = 0; i < sims; i++) {
    const res = runMajor(config, resolve, actual);
    for (const st of res.stages) {
      const arr = records[st.stage];
      for (const s of st.standings) {
        const ti = idx.get(s.team);
        if (ti === undefined) continue;
        arr[i * n + ti] = s.wins * 4 + s.losses;
      }
      if (st.stage !== "s3") {
        const next = st.stage === "s1" ? reach.s2 : reach.s3;
        for (const s of st.standings) if (s.wins === 3) next[idx.get(s.team)!]++;
      }
    }
    const po = res.playoffs;
    if (po) {
      for (const t of po.seeds) reach.playoffs[idx.get(t)!]++;
      for (const m of po.matches) {
        const wi = idx.get(m.winner)!;
        if (m.pool in slots) slots[m.pool][i] = wi;
        if (m.round === 1) reach.sf[wi]++;
        if (m.round === 2) reach.final[wi]++;
      }
      reach.champion[idx.get(po.champion)!]++;
    }
  }
  // invited teams are "in" their stage in every sim
  for (const st of config.stages) {
    for (const t of st.seeds) {
      if (!t) continue;
      const ti = idx.get(t)!;
      if (st.id === "s2") reach.s2[ti] = sims;
      if (st.id === "s3") reach.s3[ti] = sims;
    }
  }
  return { sims, teams, records, slots, reach };
}

export interface StageOdds {
  team: TeamId;
  inStage: number; // probability the team plays this stage
  p30: number;
  p3x: number; // 3-1 or 3-2
  adv: number;
  p03: number;
  pOut: number; // 0-3, 1-3 or 2-3
}

export function stageOdds(sum: SimSummary, stage: StageId): StageOdds[] {
  const n = sum.teams.length;
  const arr = sum.records[stage];
  const out: StageOdds[] = [];
  for (let t = 0; t < n; t++) {
    let inS = 0, p30 = 0, p3x = 0, p03 = 0;
    for (let i = 0; i < sum.sims; i++) {
      const c = arr[i * n + t];
      if (c < 0) continue;
      inS++;
      if (c === 12) p30++;
      else if (c >> 2 === 3) p3x++;
      else if (c === 3) p03++;
    }
    if (inS === 0) continue;
    const S = sum.sims;
    out.push({ team: sum.teams[t], inStage: inS / S, p30: p30 / S, p3x: p3x / S, adv: (p30 + p3x) / S, p03: p03 / S, pOut: (inS - p30 - p3x) / S });
  }
  return out;
}

export interface StagePickSet {
  threeZero: TeamId[];
  advance: TeamId[]; // the six 3-1/3-2 picks
  zeroThree: TeamId[];
}

export interface StagePicks extends StagePickSet {
  expected: number; // expected correct picks out of 10
  pAtLeast5: number; // chance of >= 5 correct (Valve's pass mark)
}

/** Anything with a per-team score for each pick slot: probabilities, or vote shares. */
export interface PickRow {
  team: TeamId;
  p30: number;
  p3x: number;
  p03: number;
}

/**
 * Exact search over every legal set of 10 picks (2x 3-0, 6x 3-1/3-2, 2x 0-3,
 * no team twice), best total score first.
 */
export function rankPickSets(rows: PickRow[], limit = 40): (StagePickSet & { score: number })[] {
  const n = rows.length;
  if (n < 10) return [];
  const cands: { score: number; z: [number, number]; o: [number, number]; adv: number[] }[] = [];
  const order3x = rows.map((_, i) => i).sort((x, y) => rows[y].p3x - rows[x].p3x);
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++)
      for (let c = 0; c < n; c++) {
        if (c === a || c === b) continue;
        for (let d = c + 1; d < n; d++) {
          if (d === a || d === b) continue;
          const adv: number[] = [];
          let score = rows[a].p30 + rows[b].p30 + rows[c].p03 + rows[d].p03;
          for (const i of order3x) {
            if (adv.length === 6) break;
            if (i === a || i === b || i === c || i === d) continue;
            adv.push(i);
            score += rows[i].p3x;
          }
          cands.push({ score, z: [a, b], o: [c, d], adv });
        }
      }
  cands.sort((x, y) => y.score - x.score);
  return cands.slice(0, limit).map((c) => ({
    score: c.score,
    threeZero: c.z.map((i) => rows[i].team),
    advance: c.adv.map((i) => rows[i].team),
    zeroThree: c.o.map((i) => rows[i].team),
  }));
}

/** Expected correct picks and chance of 5+ for any pick set, from the simulations. */
export function pickSetStats(sum: SimSummary, stage: StageId, picks: StagePickSet): { expected: number; pAtLeast5: number } {
  const idx = new Map(sum.teams.map((t, i) => [t, i]));
  const N = sum.teams.length;
  const arr = sum.records[stage];
  const ids = (list: TeamId[]) => list.map((t) => idx.get(t)).filter((i): i is number => i !== undefined);
  const z = ids(picks.threeZero);
  const o = ids(picks.zeroThree);
  const adv = ids(picks.advance);
  let hits = 0;
  let total = 0;
  for (let s = 0; s < sum.sims; s++) {
    let k = 0;
    for (const t of z) if (arr[s * N + t] === 12) k++;
    for (const t of o) if (arr[s * N + t] === 3) k++;
    for (const t of adv) {
      const r = arr[s * N + t];
      if (r >= 0 && r >> 2 === 3 && r !== 12) k++;
    }
    total += k;
    if (k >= 5) hits++;
  }
  return { expected: total / sum.sims, pAtLeast5: hits / sum.sims };
}

/**
 * Picks maximising the expected number correct; among sets within 0.15 of the
 * best, prefers the one most likely to reach 5+.
 */
export function recommendStagePicks(sum: SimSummary, stage: StageId): StagePicks | null {
  const odds = stageOdds(sum, stage).filter((o) => o.inStage > 0.001);
  const ranked = rankPickSets(odds);
  if (ranked.length === 0) return null;
  let best = ranked[0];
  let bestStats = pickSetStats(sum, stage, best);
  for (const c of ranked.slice(1)) {
    if (c.score < ranked[0].score - 0.15) break; // only trade a little EV for pass rate
    const st = pickSetStats(sum, stage, c);
    if (st.pAtLeast5 > bestStats.pAtLeast5 + 1e-9) {
      best = c;
      bestStats = st;
    }
  }
  return { threeZero: best.threeZero, advance: best.advance, zeroThree: best.zeroThree, ...bestStats };
}

export interface PlayoffPicks {
  picks: Record<(typeof PLAYOFF_SLOTS)[number], TeamId>;
  prob: Record<string, number>;
  expected: number;
}

/**
 * Bracket picks (QF1-4, SF1-2, F): four different quarterfinal winners, then
 * semifinal/final picks drawn from them, maximising expected correct picks.
 */
export function recommendPlayoffPicks(sum: SimSummary): PlayoffPicks | null {
  const counts: Record<string, Map<number, number>> = {};
  for (const slot of PLAYOFF_SLOTS) {
    const c = new Map<number, number>();
    for (const v of sum.slots[slot]) if (v >= 0) c.set(v, (c.get(v) ?? 0) + 1);
    counts[slot] = c;
  }
  const p = (slot: string, t: number) => (counts[slot].get(t) ?? 0) / sum.sims;
  const top = (slot: string) =>
    [...counts[slot].entries()].sort((x, y) => y[1] - x[1]).slice(0, 6).map(([t]) => t);
  const cands = ["QF1", "QF2", "QF3", "QF4"].map(top);
  if (cands.some((c) => c.length === 0)) return null;
  let best: { ev: number; picks: number[] } | null = null;
  for (const a of cands[0])
    for (const b of cands[1]) {
      if (b === a) continue;
      for (const c of cands[2]) {
        if (c === a || c === b) continue;
        for (const d of cands[3]) {
          if (d === a || d === b || d === c) continue;
          const s1 = p("SF1", a) >= p("SF1", b) ? a : b;
          const s2 = p("SF2", c) >= p("SF2", d) ? c : d;
          const f = p("F", s1) >= p("F", s2) ? s1 : s2;
          const ev = p("QF1", a) + p("QF2", b) + p("QF3", c) + p("QF4", d) + p("SF1", s1) + p("SF2", s2) + p("F", f);
          if (!best || ev > best.ev) best = { ev, picks: [a, b, c, d, s1, s2, f] };
        }
      }
    }
  if (!best) return null;
  const picks = {} as PlayoffPicks["picks"];
  const prob: Record<string, number> = {};
  PLAYOFF_SLOTS.forEach((slot, i) => {
    picks[slot] = sum.teams[best!.picks[i]];
    prob[slot] = p(slot, best!.picks[i]);
  });
  return { picks, prob, expected: best.ev };
}

// ---------------------------------------------------------------------------
// Pick'em -> bracket

type Target = "30" | "3x" | "out" | "03";

/**
 * Finds the most likely set of Swiss match results in which a Pick'em comes
 * true: the 3-0 picks never lose, the 0-3 picks never win, the 3-1/3-2 picks
 * advance after at least one loss, and every unpicked team goes out 1-3 or 2-3.
 * Real results already played are kept. Returns the winners as bracket picks
 * (match key -> team), or null if no path was found (e.g. a pick already failed).
 */
export function bracketForPicks(
  stage: StageId,
  seeds: TeamId[],
  allBo3: boolean,
  mapProb: MajorConfig["mapProb"],
  picks: StagePickSet,
  actual: ActualMatch[] = [],
  attempts = 3000,
  seed = 1
): { picks: Record<string, TeamId>; logProb: number } | null {
  const target = new Map<TeamId, Target>();
  for (const t of seeds) target.set(t, "out");
  for (const t of picks.threeZero) target.set(t, "30");
  for (const t of picks.advance) target.set(t, "3x");
  for (const t of picks.zeroThree) target.set(t, "03");
  const results = new Map<string, ActualMatch>();
  for (const am of actual) if (am.winner && am.stage === stage) results.set(pairKey(stage, am.a, am.b), am);

  // must = +1 has to win this match, -1 has to lose it, 0 either
  const must = (t: TeamId, w: number, l: number): number => {
    switch (target.get(t)) {
      case "30": return 1;
      case "03": return -1;
      case "3x": return l === 2 ? 1 : w === 2 && l === 0 ? -1 : 0;
      default: return w === 2 ? -1 : l === 2 && w === 0 ? 1 : 0; // "out": 1-3 or 2-3
    }
  };

  const rand = mulberry32(seed);
  let best: { picks: Record<string, TeamId>; logProb: number } | null = null;
  for (let k = 0; k < attempts; k++) {
    const rec = new Map<TeamId, { w: number; l: number }>(seeds.map((t) => [t, { w: 0, l: 0 }]));
    const chosen: Record<string, TeamId> = {};
    let logProb = 0;
    let failed = false;
    const resolve: Resolver = (m) => {
      const ra = rec.get(m.a)!;
      const rb = rec.get(m.b)!;
      let winner: TeamId;
      const am = results.get(m.key);
      if (am?.winner) winner = am.winner;
      else {
        const ma = must(m.a, ra.w, ra.l);
        const mb = must(m.b, rb.w, rb.l);
        if ((ma === 1 && mb === 1) || (ma === -1 && mb === -1)) failed = true;
        if (ma === 1 || mb === -1) winner = m.a;
        else if (mb === 1 || ma === -1) winner = m.b;
        else winner = rand() < m.pA ? m.a : m.b;
        chosen[m.key] = winner;
      }
      logProb += Math.log(winner === m.a ? m.pA : 1 - m.pA);
      if (winner === m.a) { ra.w++; rb.l++; } else { rb.w++; ra.l++; }
      return { winner, source: "pick" };
    };
    const res = runSwiss(stage, seeds, allBo3, mapProb, resolve, actual);
    if (failed) continue;
    const ok = res.standings.every((s) => {
      const t = target.get(s.team);
      return t === "30" ? s.wins === 3 && s.losses === 0
        : t === "03" ? s.wins === 0 && s.losses === 3
        : t === "3x" ? s.wins === 3 && s.losses > 0
        : s.losses === 3 && s.wins > 0;
    });
    if (ok && (!best || logProb > best.logProb)) best = { picks: chosen, logProb };
  }
  return best;
}
