import { Player } from "@/data/players";
import { regionFor } from "@/lib/geo";
import { NumericResult, FieldResult } from "@/lib/game";

export interface TeamProfile {
  id: string;
  name: string;
  region: string;
  playerCount: number;
  avgAge: number;
  totalMajors: number;
}

export interface TeamGuessResult {
  team: TeamProfile;
  correct: boolean;
  region: FieldResult;
  playerCount: NumericResult;
  avgAge: NumericResult;
  totalMajors: NumericResult;
}

const MIN_ROSTER_SIZE = 3;

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function mostCommonRegion(members: Player[]): string {
  const counts = new Map<string, number>();
  for (const p of members) {
    const region = regionFor(p.nationality) ?? "Unknown";
    counts.set(region, (counts.get(region) ?? 0) + 1);
  }
  let best = "Unknown";
  let bestCount = -1;
  for (const [region, count] of counts) {
    if (count > bestCount) {
      best = region;
      bestCount = count;
    }
  }
  return best;
}

export function buildTeamProfiles(pool: Player[]): TeamProfile[] {
  const byTeam = new Map<string, Player[]>();
  for (const p of pool) {
    if (p.team === "Free Agent") continue;
    const arr = byTeam.get(p.team) ?? [];
    arr.push(p);
    byTeam.set(p.team, arr);
  }

  const profiles: TeamProfile[] = [];
  for (const [team, members] of byTeam) {
    if (members.length < MIN_ROSTER_SIZE) continue;
    const totalMajors = members.reduce((sum, p) => sum + p.majorAppearances, 0);
    const avgAge = Math.round(members.reduce((sum, p) => sum + p.age, 0) / members.length);
    profiles.push({
      id: slugify(team),
      name: team,
      region: mostCommonRegion(members),
      playerCount: members.length,
      avgAge,
      totalMajors,
    });
  }

  return profiles.sort((a, b) => a.name.localeCompare(b.name));
}

function compareNumeric(guessValue: number, targetValue: number): NumericResult {
  if (guessValue === targetValue) return "match";
  return guessValue < targetValue ? "higher" : "lower";
}

export function compareTeamGuess(guess: TeamProfile, target: TeamProfile): TeamGuessResult {
  return {
    team: guess,
    correct: guess.id === target.id,
    region: guess.region === target.region ? "match" : "no-match",
    playerCount: compareNumeric(guess.playerCount, target.playerCount),
    avgAge: compareNumeric(guess.avgAge, target.avgAge),
    totalMajors: compareNumeric(guess.totalMajors, target.totalMajors),
  };
}
