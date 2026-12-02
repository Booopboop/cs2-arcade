import { dailyIndex } from "@/lib/daily";

export type LetterState = "correct" | "present" | "absent";

export function getDailyWord(date: Date, words: string[]): string {
  return words[dailyIndex(date, words.length)];
}

// Standard two-pass Wordle scoring: exact matches first (so they claim their
// letter from the shared pool), then present/absent for the rest. This is
// what correctly handles repeated letters (e.g. guessing "SAVES" against
// target "ROUND" shouldn't double-count the two S's as "present").
export function evaluateGuess(guess: string, target: string): LetterState[] {
  const g = guess.toUpperCase().split("");
  const t = target.toUpperCase().split("");
  const result: LetterState[] = new Array(g.length).fill("absent");

  const remaining: Record<string, number> = {};
  t.forEach((letter) => {
    remaining[letter] = (remaining[letter] ?? 0) + 1;
  });

  g.forEach((letter, i) => {
    if (letter === t[i]) {
      result[i] = "correct";
      remaining[letter] -= 1;
    }
  });

  g.forEach((letter, i) => {
    if (result[i] === "correct") return;
    if (remaining[letter] > 0) {
      result[i] = "present";
      remaining[letter] -= 1;
    }
  });

  return result;
}
