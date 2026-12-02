import { Player } from "@/data/players";
import { dailyIndex } from "@/lib/daily";
import { sameRegion } from "@/lib/geo";

export type FieldResult = "match" | "no-match";
export type NationalityResult = "match" | "same-region" | "no-match";
export type NumericResult = "match" | "higher" | "lower";

export interface GuessResult {
  guess: Player;
  correct: boolean;
  team: FieldResult;
  nationality: NationalityResult;
  role: FieldResult;
  age: NumericResult;
  majorAppearances: NumericResult;
}

export function getDailyTarget(date: Date, pool: Player[]): Player {
  return pool[dailyIndex(date, pool.length)];
}

export function getRandomTarget(pool: Player[], excludeId?: string): Player {
  const candidates = excludeId ? pool.filter((p) => p.id !== excludeId) : pool;
  const index = Math.floor(Math.random() * candidates.length);
  return candidates[index];
}

function compareNumeric(guessValue: number, targetValue: number): NumericResult {
  if (guessValue === targetValue) return "match";
  return guessValue < targetValue ? "higher" : "lower";
}

export function compareGuess(guess: Player, target: Player): GuessResult {
  return {
    guess,
    correct: guess.id === target.id,
    team: guess.team === target.team ? "match" : "no-match",
    nationality:
      guess.nationality === target.nationality
        ? "match"
        : sameRegion(guess.nationality, target.nationality)
        ? "same-region"
        : "no-match",
    role: guess.role === target.role ? "match" : "no-match",
    age: compareNumeric(guess.age, target.age),
    majorAppearances: compareNumeric(guess.majorAppearances, target.majorAppearances),
  };
}

export { todayDateKey } from "@/lib/daily";
