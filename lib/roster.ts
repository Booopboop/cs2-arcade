import { Player } from "@/data/players";

const MIN_ROSTER_SIZE = 3;

export function eligibleTeams(pool: Player[]): string[] {
  const counts = new Map<string, number>();
  for (const p of pool) {
    if (p.team === "Free Agent") continue;
    counts.set(p.team, (counts.get(p.team) ?? 0) + 1);
  }
  return [...counts.entries()].filter(([, count]) => count >= MIN_ROSTER_SIZE).map(([team]) => team);
}

export function pickTeam(pool: Player[], excludeTeam?: string): string {
  const teams = eligibleTeams(pool).filter((t) => t !== excludeTeam);
  return teams[Math.floor(Math.random() * teams.length)];
}

export function getRoster(pool: Player[], team: string): Player[] {
  return pool.filter((p) => p.team === team);
}
