import { Player } from "@/data/players";
import { countryName } from "@/lib/countries";

export interface OddOneOutRound {
  players: Player[]; // 4, shuffled, one is the odd one out
  oddPlayerId: string;
  category: string;
}

interface CategoryDef {
  label: string;
  matches: (p: Player) => boolean;
}

const MIN_GROUP_SIZE = 3;

function buildCategoryDefs(pool: Player[]): CategoryDef[] {
  const defs: CategoryDef[] = [];

  const teamCounts = new Map<string, number>();
  const natCounts = new Map<string, number>();
  for (const p of pool) {
    teamCounts.set(p.team, (teamCounts.get(p.team) ?? 0) + 1);
    natCounts.set(p.nationality, (natCounts.get(p.nationality) ?? 0) + 1);
  }

  for (const [team, count] of teamCounts) {
    if (team === "Free Agent" || count < MIN_GROUP_SIZE) continue;
    defs.push({ label: team, matches: (p) => p.team === team });
  }

  for (const [nat, count] of natCounts) {
    if (count < MIN_GROUP_SIZE) continue;
    defs.push({ label: countryName(nat), matches: (p) => p.nationality === nat });
  }

  const roles: Player["role"][] = ["Rifler", "AWPer", "IGL", "Support"];
  for (const role of roles) {
    if (pool.filter((p) => p.role === role).length < MIN_GROUP_SIZE) continue;
    defs.push({ label: role, matches: (p) => p.role === role });
  }

  return defs;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const MAX_ATTEMPTS = 200;

export function generateRound(pool: Player[]): OddOneOutRound {
  const defs = buildCategoryDefs(pool);

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const def = defs[Math.floor(Math.random() * defs.length)];
    const inGroup = shuffle(pool.filter((p) => def.matches(p)));
    const outGroup = shuffle(pool.filter((p) => !def.matches(p)));
    if (inGroup.length < 3 || outGroup.length < 1) continue;

    const same = inGroup.slice(0, 3);
    const odd = outGroup[0];
    return { players: shuffle([...same, odd]), oddPlayerId: odd.id, category: def.label };
  }

  throw new Error("Could not generate an odd-one-out round from this player pool.");
}
