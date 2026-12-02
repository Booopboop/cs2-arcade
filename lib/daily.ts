// Shared date-seeded "pick one of N things for today" logic, used by any
// daily-mode game (Strikle's target player, Wordle's word of the day, etc.)
// so every game lands on the same daily rotation approach.
function dateSeed(date: Date): number {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  return y * 10000 + m * 100 + d;
}

export function dailyIndex(date: Date, length: number): number {
  return dateSeed(date) % length;
}

export function todayDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
