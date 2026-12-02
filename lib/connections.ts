import { Player } from "@/data/players";
import { countryName } from "@/lib/countries";

export type ConnectionCategoryType = "team" | "nationality" | "role" | "majors";

export interface ConnectionGroup {
  type: ConnectionCategoryType;
  label: string;
  playerIds: string[];
}

interface CategoryDef {
  type: ConnectionCategoryType;
  label: string;
  matches: (p: Player) => boolean;
}

const MIN_CATEGORY_POOL = 5;
const GROUP_SIZE = 4;

const MAJOR_BUCKETS: { label: string; test: (m: number) => boolean }[] = [
  { label: "0 Majors", test: (m) => m === 0 },
  { label: "1-4 Majors", test: (m) => m >= 1 && m <= 4 },
  { label: "5-9 Majors", test: (m) => m >= 5 && m <= 9 },
  { label: "10+ Majors", test: (m) => m >= 10 },
];

function buildCategoryDefs(pool: Player[]): CategoryDef[] {
  const defs: CategoryDef[] = [];

  const teamCounts = new Map<string, number>();
  const natCounts = new Map<string, number>();
  for (const p of pool) {
    teamCounts.set(p.team, (teamCounts.get(p.team) ?? 0) + 1);
    natCounts.set(p.nationality, (natCounts.get(p.nationality) ?? 0) + 1);
  }

  for (const [team, count] of teamCounts) {
    if (team === "Free Agent" || count < MIN_CATEGORY_POOL) continue;
    defs.push({ type: "team", label: team, matches: (p) => p.team === team });
  }

  for (const [nat, count] of natCounts) {
    if (count < MIN_CATEGORY_POOL) continue;
    defs.push({ type: "nationality", label: countryName(nat), matches: (p) => p.nationality === nat });
  }

  const roles: Player["role"][] = ["Rifler", "AWPer", "IGL", "Support"];
  for (const role of roles) {
    if (pool.filter((p) => p.role === role).length < MIN_CATEGORY_POOL) continue;
    defs.push({ type: "role", label: role, matches: (p) => p.role === role });
  }

  for (const bucket of MAJOR_BUCKETS) {
    if (pool.filter((p) => bucket.test(p.majorAppearances)).length < MIN_CATEGORY_POOL) continue;
    defs.push({ type: "majors", label: bucket.label, matches: (p) => bucket.test(p.majorAppearances) });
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

const MAX_ATTEMPTS = 300;

// Picks 4 distinct categories and 4 players from each, guaranteeing no
// player appears in more than one group (retrying with a fresh category
// combo if an overlap leaves a category short).
export function generatePuzzle(pool: Player[]): ConnectionGroup[] {
  const defs = buildCategoryDefs(pool);

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const chosen = shuffle(defs).slice(0, 4);
    if (chosen.length < 4) break;

    const used = new Set<string>();
    const groups: ConnectionGroup[] = [];
    let ok = true;

    for (const def of chosen) {
      const candidates = shuffle(pool.filter((p) => def.matches(p) && !used.has(p.id)));
      if (candidates.length < GROUP_SIZE) {
        ok = false;
        break;
      }
      const picked = candidates.slice(0, GROUP_SIZE);
      picked.forEach((p) => used.add(p.id));
      groups.push({ type: def.type, label: def.label, playerIds: picked.map((p) => p.id) });
    }

    if (ok) return groups;
  }

  throw new Error("Could not generate a solvable connections puzzle from this player pool.");
}
