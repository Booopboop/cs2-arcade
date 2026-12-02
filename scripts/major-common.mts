// Shared helpers for the Major scripts: raw Liquipedia cache types, loading,
// and re-keying history rows onto Major participants.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lineupRating, type EloMode, type EloParams, type SeriesRow } from "../lib/major/elo.ts";

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const RAW = path.join(ROOT, "data", "major", "raw");

export const eventSlug = (event: string) => event.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const readRaw = async <T,>(f: string): Promise<T> => JSON.parse(await readFile(path.join(RAW, f), "utf-8")) as T;

export function addDays(date: string, days: number) {
  return new Date(new Date(date.replace(" ", "T") + "Z").getTime() + days * 864e5).toISOString().slice(0, 19).replace("T", " ");
}

export interface RawHistoryRow extends SeriesRow {
  aName: string;
  bName: string;
  aTemplate: string;
  bTemplate: string;
  tierType: string;
  winner: "a" | "b" | null;
}
export interface RawEvent {
  event: string;
  fetchedAt: string;
  stages: Record<string, { seed: number; name: string; template: string }[]>;
  participants: { name: string; template: string; qualifier: string; aliases: string[] }[];
  matches: {
    id: string;
    page: string;
    date: string;
    section: string;
    bestof: number;
    finished: boolean;
    winner: number;
    bracket: { coordinates?: { roundIndex?: number } };
    games?: { map: string; scores: number[]; winner: number }[];
    opponents: { name: string; template: string; score: number; status: string; players?: string[] }[];
  }[];
}
export interface Template { page: string; shortname: string; name: string; seen: string }

export function canonicalize(
  history: RawHistoryRow[],
  event: RawEvent,
  templates: Record<string, Template>,
  { dropEvent = true }: { dropEvent?: boolean } = {}
) {
  const byTemplate = new Map<string, string>();
  const byPage = new Map<string, string>();
  const shortOf = new Map<string, string>();
  for (const p of event.participants) {
    const tpls = [p.template, ...p.aliases];
    for (const t of tpls) {
      byTemplate.set(t, p.name);
      const page = templates[t]?.page;
      if (page && !byPage.has(page)) byPage.set(page, p.name);
    }
    byPage.set(p.name, p.name);
    const cur = templates[p.template] ?? tpls.map((t) => templates[t]).find(Boolean);
    shortOf.set(p.name, cur?.shortname || p.name);
  }
  const key = (template: string, page: string) => byTemplate.get(template) ?? byPage.get(page) ?? page;
  // Drop the Major's own matches: real results are locked in, not rated twice.
  const rows = history
    .filter((r) => !dropEvent || (!r.id.startsWith(`${event.event}/`) && !r.id.startsWith(`${event.event}#`)))
    .map((r) => ({ ...r, a: key(r.aTemplate, r.a), b: key(r.bTemplate, r.b) }));
  return { rows, shortOf };
}


/**
 * Each team's lineup as of `before`: the lineup it fields in the event's own
 * matches if Liquipedia already lists one, else its most recent match lineup.
 */
export function lineups(rows: SeriesRow[], event: RawEvent, before?: string, stagePage?: string) {
  const out = new Map<string, string[]>();
  for (const r of rows) {
    if (before && r.date >= before) break;
    if (r.ap && r.ap.length >= 3) out.set(r.a, r.ap);
    if (r.bp && r.bp.length >= 3) out.set(r.b, r.bp);
  }
  const ms = event.matches
    .filter((m) => (!stagePage || m.page === stagePage) && (!before || m.date >= before || !m.finished))
    .sort((x, y) => (x.date < y.date ? -1 : 1));
  for (const m of ms) for (const o of m.opponents) if (o.name && o.players && o.players.length >= 3) out.set(o.name, o.players);
  return out;
}

/** Rating of a team: its lineup's mean player rating (player mode) or its own rating (team mode). */
export function teamRating(mode: EloMode, ratings: Map<string, number>, params: EloParams, team: string, lineup?: string[]) {
  const fallback = params.init[2] ?? 1500;
  if (mode === "player" && lineup && lineup.length >= 3) return lineupRating(ratings, lineup.map((p) => p.toLowerCase()), fallback);
  return ratings.get(`team:${team}`) ?? fallback;
}
