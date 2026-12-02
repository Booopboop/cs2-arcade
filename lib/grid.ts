import { Player } from "@/data/players";
import { countryName } from "@/lib/countries";

export type ConstraintType = "team" | "role" | "nationality";

export interface GridConstraint {
  type: ConstraintType;
  value: string;
  label: string;
}

export interface Grid {
  rows: GridConstraint[];
  cols: GridConstraint[];
}

export function playerMatchesConstraint(player: Player, c: GridConstraint): boolean {
  if (c.type === "team") return player.team === c.value;
  if (c.type === "role") return player.role === c.value;
  return player.nationality === c.value;
}

export function isValidCellAnswer(player: Player, row: GridConstraint, col: GridConstraint): boolean {
  return playerMatchesConstraint(player, row) && playerMatchesConstraint(player, col);
}

const MIN_CONSTRAINT_POOL = 4;

function teamCandidates(pool: Player[]): GridConstraint[] {
  const counts = new Map<string, number>();
  for (const p of pool) counts.set(p.team, (counts.get(p.team) ?? 0) + 1);
  return [...counts]
    .filter(([team, count]) => team !== "Free Agent" && count >= MIN_CONSTRAINT_POOL)
    .map(([team]) => ({ type: "team" as const, value: team, label: team }));
}

function nationalityCandidates(pool: Player[]): GridConstraint[] {
  const counts = new Map<string, number>();
  for (const p of pool) counts.set(p.nationality, (counts.get(p.nationality) ?? 0) + 1);
  return [...counts]
    .filter(([, count]) => count >= MIN_CONSTRAINT_POOL)
    .map(([nat]) => ({ type: "nationality" as const, value: nat, label: countryName(nat) }));
}

function roleCandidates(pool: Player[]): GridConstraint[] {
  const roles: Player["role"][] = ["Rifler", "AWPer", "IGL", "Support"];
  return roles
    .filter((role) => pool.filter((p) => p.role === role).length >= MIN_CONSTRAINT_POOL)
    .map((role) => ({ type: "role" as const, value: role, label: role }));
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

// Generates a 3x3 grid of row/column constraints, verified solvable (every
// row x col intersection has at least one real player) against the given
// pool. Empirically, pairing "role" against "team" or "nationality" as
// whole axes (all 3 rows one type, all 3 columns the other) is reliably
// solvable; mixing types within an axis, or pairing team against
// nationality, essentially never is (rosters are usually multinational
// enough that no single nationality dominates a single team) — so this
// always builds one axis from roles and the other from team or nationality.
export function generateGrid(pool: Player[]): Grid {
  const roles = roleCandidates(pool);
  const teams = teamCandidates(pool);
  const nationalities = nationalityCandidates(pool);

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const otherPool = Math.random() < 0.5 ? teams : nationalities;
    if (otherPool.length < 3) continue;

    const roleSet = shuffle(roles).slice(0, 3);
    const otherSet = shuffle(otherPool).slice(0, 3);
    if (roleSet.length < 3) break;

    const solvable = roleSet.every((r) =>
      otherSet.every((c) => pool.some((p) => isValidCellAnswer(p, r, c)))
    );

    if (solvable) {
      return Math.random() < 0.5 ? { rows: roleSet, cols: otherSet } : { rows: otherSet, cols: roleSet };
    }
  }

  throw new Error("Could not generate a solvable grid from this player pool.");
}
