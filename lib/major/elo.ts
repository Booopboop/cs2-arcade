// Map-level Elo for CS2 teams, built from Liquipedia series results.
// Each series updates both teams once, using the maps won (a 2-1 counts as
// two map wins and one map loss), weighted by tournament tier.
// No imports, so Node scripts can run it directly with type stripping.

export interface SeriesRow {
  id: string;
  date: string; // "YYYY-MM-DD HH:MM:SS"
  tier: number;
  tournament: string;
  bo: number;
  a: string;
  b: string;
  sa: number;
  sb: number;
  /** Lineups (Liquipedia player pages). When present, ratings follow players, not team names. */
  ap?: string[];
  bp?: string[];
}

export interface EloParams {
  k: number; // rating points per map of surprise
  scale: number; // logistic scale (400 = classic Elo)
  init: Record<number, number>; // starting rating by tier of first appearance
  tierWeight: Record<number, number>;
}

export const DEFAULT_PARAMS: EloParams = {
  k: 24,
  scale: 400,
  init: { 1: 1600, 2: 1500, 3: 1400 },
  tierWeight: { 1: 1, 2: 0.85, 3: 0.7 },
};

export function mapWinProb(ra: number, rb: number, scale: number): number {
  return 1 / (1 + Math.pow(10, (rb - ra) / scale));
}

export function seriesWinProb(p: number, bo: number): number {
  const q = 1 - p;
  if (bo === 3) return p * p * (1 + 2 * q);
  if (bo === 5) return p * p * p * (1 + 3 * q + 6 * q * q);
  if (bo === 2) return p * p; // a 2-0 win; draws count as no-win
  return p;
}

export interface EloRun {
  /** Team-mode: rating per team key. Player-mode: rating per player (lowercased page name). */
  ratings: Map<string, number>;
  /** Pre-match predictions for every series on/after `scoreFrom`: series win prob of `a`, and outcome. */
  predictions: { p: number; won: boolean; date: string; tier: number }[];
}

export type EloMode = "team" | "player";

/** Key(s) a side of a match is rated under: its players, or the team itself. */
function sideKeys(mode: EloMode, team: string, lineup: string[] | undefined): string[] {
  if (mode === "player" && lineup && lineup.length >= 3) return lineup.map((p) => p.toLowerCase());
  return [`team:${team}`];
}

/** Rating of a lineup = mean of its players' ratings (unknown keys use `fallback`). */
export function lineupRating(ratings: Map<string, number>, keys: string[], fallback: number): number {
  let sum = 0;
  for (const k of keys) sum += ratings.get(k) ?? fallback;
  return sum / keys.length;
}

export function runElo(
  rows: SeriesRow[],
  params: EloParams,
  opts: { until?: string; scoreFrom?: string; mode?: EloMode } = {}
): EloRun {
  const mode = opts.mode ?? "team";
  const ratings = new Map<string, number>();
  const predictions: EloRun["predictions"] = [];
  const side = (keys: string[], tier: number) => {
    const start = params.init[tier] ?? params.init[3] ?? 1400;
    for (const k of keys) if (!ratings.has(k)) ratings.set(k, start);
    return lineupRating(ratings, keys, start);
  };
  for (const r of rows) {
    if (opts.until && r.date >= opts.until) break;
    const ka = sideKeys(mode, r.a, r.ap);
    const kb = sideKeys(mode, r.b, r.bp);
    const ra = side(ka, r.tier);
    const rb = side(kb, r.tier);
    const p = mapWinProb(ra, rb, params.scale);
    if (opts.scoreFrom && r.date >= opts.scoreFrom && r.sa !== r.sb) {
      predictions.push({ p: seriesWinProb(p, r.bo), won: r.sa > r.sb, date: r.date, tier: r.tier });
    }
    const n = r.sa + r.sb;
    const w = params.tierWeight[r.tier] ?? 0.5;
    const delta = params.k * w * (r.sa - n * p);
    // Every player moves by the full delta, so the lineup mean moves by delta.
    for (const k of ka) ratings.set(k, ratings.get(k)! + delta);
    for (const k of kb) ratings.set(k, ratings.get(k)! - delta);
  }
  return { ratings, predictions };
}

export function scorePredictions(preds: EloRun["predictions"]) {
  let ll = 0;
  let correct = 0;
  let brier = 0;
  for (const { p, won } of preds) {
    const pc = Math.min(1 - 1e-6, Math.max(1e-6, p));
    ll += -(won ? Math.log(pc) : Math.log(1 - pc));
    brier += (p - (won ? 1 : 0)) ** 2;
    if ((p >= 0.5) === won) correct++;
  }
  const n = preds.length || 1;
  return { n: preds.length, logLoss: ll / n, brier: brier / n, accuracy: correct / n };
}

/**
 * Grid search over K, logistic scale, starting-rating gap between tiers and
 * the tier-3 weight. Scored by log loss on hold-out tier-1 series only (the
 * matches that look like a Major), each predicted before its own update.
 */
export function tuneElo(rows: SeriesRow[], scoreFrom: string, until?: string, mode: EloMode = "team") {
  const results: { mode: EloMode; params: EloParams; score: ReturnType<typeof scorePredictions>; all: ReturnType<typeof scorePredictions> }[] = [];
  for (const k of [8, 12, 18, 24]) {
    for (const scale of [300, 400, 500]) {
      for (const spread of [50, 100, 150]) {
        for (const w3 of [0.5, 0.7]) {
          const params: EloParams = {
            k,
            scale,
            init: { 1: 1500 + spread, 2: 1500, 3: 1500 - spread },
            tierWeight: { 1: 1, 2: 0.85, 3: w3 },
          };
          const run = runElo(rows, params, { scoreFrom, until, mode });
          results.push({
            mode,
            params,
            score: scorePredictions(run.predictions.filter((p) => p.tier === 1)),
            all: scorePredictions(run.predictions),
          });
        }
      }
    }
  }
  results.sort((x, y) => x.score.logLoss - y.score.logLoss);
  return results;
}
