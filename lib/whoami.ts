import { Player } from "@/data/players";
import { countryName } from "@/lib/countries";

export type HintKey = "role" | "nationality" | "team" | "age" | "majorAppearances";

export interface HintDef {
  key: HintKey;
  label: string;
  reveal: (p: Player) => string;
}

export const HINTS: HintDef[] = [
  { key: "role", label: "Role", reveal: (p) => p.role },
  { key: "nationality", label: "Nationality", reveal: (p) => countryName(p.nationality) },
  { key: "team", label: "Team", reveal: (p) => p.team },
  { key: "age", label: "Age", reveal: (p) => String(p.age) },
  { key: "majorAppearances", label: "Major Appearances", reveal: (p) => String(p.majorAppearances) },
];

export function pickTarget(pool: Player[], excludeId?: string): Player {
  const candidates = excludeId ? pool.filter((p) => p.id !== excludeId) : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}
