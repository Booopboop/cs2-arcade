// Streamer / community Pick'em: storage format, live scoring against real
// results, and crowd consensus.
import {
  pickSetStats,
  rankPickSets,
  PLAYOFF_SLOTS,
  type ActualMatch,
  type SimSummary,
  type StageId,
  type StagePickSet,
  type TeamId,
} from "./engine";
import type { MajorTeam } from "./data";

export type PlayoffSlot = (typeof PLAYOFF_SLOTS)[number];
export type PlayoffPickSet = Partial<Record<PlayoffSlot, TeamId>>;

export interface StreamerPickem {
  id: string;
  name: string;
  link?: string;
  /** where the picks came from, e.g. "stream VOD 24 Nov" */
  source?: string;
  /** optional list the streamer belongs to, e.g. "国内" / "国外" */
  group?: string;
  /** the site owner's own Pick'em: shown on the stage tabs and playable into the bracket */
  me?: boolean;
  picks: Partial<Record<StageId, StagePickSet>> & { po?: PlayoffPickSet };
  /** true = added in this browser (editable), false/undefined = from data/major/pickems.json */
  local?: boolean;
}

export interface PickemsFile {
  event: string;
  /** attribution shown under the leaderboard */
  credit?: string;
  streamers: StreamerPickem[];
}

export type PickStatus = "correct" | "wrong" | "pending";
export type SwissSlot = "threeZero" | "advance" | "zeroThree";
export const SLOT_LIMITS: Record<SwissSlot, number> = { threeZero: 2, advance: 6, zeroThree: 2 };
export const SLOT_LABELS: Record<SwissSlot, string> = { threeZero: "3-0", advance: "3-1/3-2", zeroThree: "0-3" };

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Common names people write that differ from Liquipedia's. */
const NICKNAMES: Record<string, string> = {
  navi: "Natus Vincere",
  vita: "Team Vitality",
  vitality: "Team Vitality",
  spirit: "Team Spirit",
  falcons: "Team Falcons",
  liquid: "Team Liquid",
  faze: "FaZe Clan",
  nip: "Ninjas in Pyjamas",
  ef: "Eternal Fire",
  "100t": "100 Thieves",
  mongolz: "The MongolZ",
  aurora: "Aurora Gaming",
  betboom: "BetBoom Team",
  bb: "BetBoom Team",
  gosh: "BC.Game Esports",
  bcgame: "BC.Game Esports",
  "1win": "1w Team",
  pv: "PARIVISION",
  lvg: "Lynn Vision Gaming",
  lynnvision: "Lynn Vision Gaming",
  cw: "Chinggis Warriors",
  fut: "FUT Esports",
  nemiga: "Nemiga Gaming",
  g2: "G2 Esports",
  "9z": "9z Team",
  imperial: "Imperial Esports",
  dendele: "DENDELE CS",
  fly: "FlyQuest",
};

/** Finds the team a free-text name refers to (full name, short name or nickname). */
export function resolveTeam(name: string, teams: MajorTeam[]): TeamId | null {
  const q = squash(name);
  if (!q) return null;
  for (const t of teams) if (squash(t.id) === q || squash(t.short) === q) return t.id;
  const nick = NICKNAMES[q];
  if (nick && teams.some((t) => t.id === nick)) return nick;
  return null;
}

/** Maps every team name in a pick set to a known team; returns the names that didn't match. */
export function normalizeStreamer(s: StreamerPickem, teams: MajorTeam[]): { streamer: StreamerPickem; unknown: string[] } {
  const unknown: string[] = [];
  const fix = (n: TeamId) => {
    const id = resolveTeam(n, teams);
    if (!id) unknown.push(n);
    return id;
  };
  const picks: StreamerPickem["picks"] = {};
  for (const st of ["s1", "s2", "s3"] as const) {
    const p = s.picks[st];
    if (!p) continue;
    const clean = (list: TeamId[] | undefined) => (list ?? []).map(fix).filter((t): t is TeamId => !!t);
    picks[st] = { threeZero: clean(p.threeZero), advance: clean(p.advance), zeroThree: clean(p.zeroThree) };
  }
  if (s.picks.po) {
    const po: PlayoffPickSet = {};
    for (const slot of PLAYOFF_SLOTS) {
      const t = s.picks.po[slot];
      if (!t) continue;
      const id = fix(t);
      if (id) po[slot] = id;
    }
    picks.po = po;
  }
  return { streamer: { ...s, picks }, unknown };
}

// ---------------------------------------------------------------------------
// Live scoring

export function stageRecords(actual: ActualMatch[], stage: StageId) {
  const rec = new Map<TeamId, { w: number; l: number }>();
  for (const m of actual) {
    if (m.stage !== stage || !m.winner) continue;
    const loser = m.winner === m.a ? m.b : m.a;
    const w = rec.get(m.winner) ?? { w: 0, l: 0 };
    const l = rec.get(loser) ?? { w: 0, l: 0 };
    w.w++;
    l.l++;
    rec.set(m.winner, w);
    rec.set(loser, l);
  }
  return rec;
}

export function swissPickStatus(slot: SwissSlot, rec: { w: number; l: number } | undefined): PickStatus {
  const w = rec?.w ?? 0;
  const l = rec?.l ?? 0;
  if (slot === "threeZero") return l > 0 ? "wrong" : w === 3 ? "correct" : "pending";
  if (slot === "zeroThree") return w > 0 ? "wrong" : l === 3 ? "correct" : "pending";
  if (w === 3) return l > 0 ? "correct" : "wrong";
  if (l === 3) return "wrong";
  return "pending";
}

const SLOT_ROUND: Record<PlayoffSlot, number> = { QF1: 1, QF2: 1, QF3: 1, QF4: 1, SF1: 2, SF2: 2, F: 3 };

/** A playoff pick is right when the team wins its match in that round. */
export function playoffPickStatus(slot: PlayoffSlot, team: TeamId, actual: ActualMatch[]): PickStatus {
  const round = SLOT_ROUND[slot];
  for (const m of actual) {
    if (m.stage !== "po" || !m.winner || m.round > round || (m.a !== team && m.b !== team)) continue;
    if (m.round === round) return m.winner === team ? "correct" : "wrong";
    if (m.winner !== team) return "wrong"; // knocked out earlier
  }
  return "pending";
}

export interface ScoreLine {
  correct: number;
  wrong: number;
  pending: number;
  total: number;
}

export function scoreSwiss(p: StagePickSet, actual: ActualMatch[], stage: StageId): ScoreLine {
  const rec = stageRecords(actual, stage);
  const line: ScoreLine = { correct: 0, wrong: 0, pending: 0, total: 0 };
  for (const slot of ["threeZero", "advance", "zeroThree"] as const) {
    for (const t of p[slot]) {
      line[swissPickStatus(slot, rec.get(t))]++;
      line.total++;
    }
  }
  return line;
}

export function scorePlayoffs(p: PlayoffPickSet, actual: ActualMatch[]): ScoreLine {
  const line: ScoreLine = { correct: 0, wrong: 0, pending: 0, total: 0 };
  for (const slot of PLAYOFF_SLOTS) {
    const t = p[slot];
    if (!t) continue;
    line[playoffPickStatus(slot, t, actual)]++;
    line.total++;
  }
  return line;
}

/** Model view of a pick set: expected correct and chance of 5+ (Swiss) from the simulations. */
export function modelSwiss(sum: SimSummary | null, stage: StageId, p: StagePickSet) {
  return sum ? pickSetStats(sum, stage, p) : null;
}

export function modelPlayoffs(sum: SimSummary | null, p: PlayoffPickSet) {
  if (!sum) return null;
  const idx = new Map(sum.teams.map((t, i) => [t, i]));
  let expected = 0;
  for (const slot of PLAYOFF_SLOTS) {
    const t = p[slot];
    const ti = t ? idx.get(t) : undefined;
    if (ti === undefined) continue;
    let c = 0;
    for (const v of sum.slots[slot]) if (v === ti) c++;
    expected += c / sum.sims;
  }
  return { expected };
}

// ---------------------------------------------------------------------------
// Crowd consensus

export interface Votes {
  team: TeamId;
  threeZero: number;
  advance: number;
  zeroThree: number;
}

export function swissVotes(streamers: StreamerPickem[], stage: StageId): { voters: number; votes: Votes[] } {
  const by = new Map<TeamId, Votes>();
  let voters = 0;
  for (const s of streamers) {
    const p = s.picks[stage];
    if (!p || p.threeZero.length + p.advance.length + p.zeroThree.length === 0) continue;
    voters++;
    for (const slot of ["threeZero", "advance", "zeroThree"] as const) {
      for (const t of p[slot]) {
        const v = by.get(t) ?? { team: t, threeZero: 0, advance: 0, zeroThree: 0 };
        v[slot]++;
        by.set(t, v);
      }
    }
  }
  return { voters, votes: [...by.values()] };
}

/** The 10 picks most streamers agree on (each team used once). */
export function crowdPicks(voters: number, votes: Votes[]): StagePickSet | null {
  if (voters === 0) return null;
  const rows = votes.map((v) => ({ team: v.team, p30: v.threeZero / voters, p3x: v.advance / voters, p03: v.zeroThree / voters }));
  // pad with zero rows so a small crowd still yields a legal set
  return rankPickSets(rows.length >= 10 ? rows : [...rows, ...Array.from({ length: 10 - rows.length }, (_, i) => ({ team: `__${i}`, p30: 0, p3x: 0, p03: 0 }))], 1)[0] ?? null;
}

export function playoffVotes(streamers: StreamerPickem[]) {
  const out: Record<string, Map<TeamId, number>> = {};
  let voters = 0;
  for (const slot of PLAYOFF_SLOTS) out[slot] = new Map();
  for (const s of streamers) {
    const p = s.picks.po;
    if (!p || Object.keys(p).length === 0) continue;
    voters++;
    for (const slot of PLAYOFF_SLOTS) {
      const t = p[slot];
      if (t) out[slot].set(t, (out[slot].get(t) ?? 0) + 1);
    }
  }
  return { voters, slots: out };
}

export function newStreamerId(name: string) {
  return `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "streamer"}-${Date.now().toString(36)}`;
}
