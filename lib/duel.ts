import { Player } from "@/data/players";

export type DuelStat = "age" | "majorAppearances";
export type DuelGuess = "higher" | "lower";

export const DUEL_STAT_LABELS: Record<DuelStat, string> = {
  age: "OLDER",
  majorAppearances: "MORE MAJOR APPEARANCES",
};

export const DUEL_STAT_SHORT_LABELS: Record<DuelStat, string> = {
  age: "Age",
  majorAppearances: "Majors",
};

export function randomStat(): DuelStat {
  return Math.random() < 0.5 ? "age" : "majorAppearances";
}

export function pickChallenger(pool: Player[], excludeIds: string[]): Player {
  const candidates = pool.filter((p) => !excludeIds.includes(p.id));
  return candidates[Math.floor(Math.random() * candidates.length)];
}

// Ties count as correct either way — the guess isn't wrong, the stat just
// doesn't distinguish them.
export function evaluateDuelGuess(
  current: Player,
  challenger: Player,
  stat: DuelStat,
  guess: DuelGuess
): boolean {
  const currentValue = current[stat];
  const challengerValue = challenger[stat];
  if (challengerValue === currentValue) return true;
  const actual: DuelGuess = challengerValue > currentValue ? "higher" : "lower";
  return actual === guess;
}
