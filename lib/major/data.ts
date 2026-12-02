import type { ActualMatch, MajorConfig, StageConfig, TeamId } from "./engine";

export interface TeamRecent {
  date: string;
  opponent: string;
  won: boolean;
  score: string;
  tournament: string;
  tier: number;
}

export interface MajorTeam {
  id: TeamId;
  short: string;
  logo: string | null;
  region: string;
  rating: number;
  worldRank: number | null;
  series: { w: number; l: number };
  maps: { w: number; l: number };
  tier1: { w: number; l: number };
  lastPlayed: string | null;
  recent: TeamRecent[];
  /** Current lineup; ratings only when the model rates players. */
  roster?: { name: string; rating: number | null }[];
}

export interface MajorData {
  event: { page: string; name: string; start: string; end: string };
  generatedAt: string;
  dataAsOf: string;
  model: {
    mode?: "team" | "player";
    k: number;
    scale: number;
    init: Record<string, number>;
    holdout: { from: string; n: number; logLoss: number; brier: number; accuracy: number };
    series: number;
  };
  teams: MajorTeam[];
  stages: StageConfig[];
  actual: ActualMatch[];
  schedule: { stage: string; round: number; a: string; b: string; date: string }[];
  /** map-by-map scores of live and finished matches */
  games?: { stage: string; a: string; b: string; live: boolean; maps: { map: string; sa: number; sb: number; done: boolean }[] }[];
}

export function buildConfig(data: MajorData): MajorConfig {
  const rating = new Map(data.teams.map((t) => [t.id, t.rating]));
  const scale = data.model.scale;
  const cache = new Map<string, number>();
  return {
    stages: data.stages,
    mapProb: (a, b) => {
      const k = `${a}|${b}`;
      let p = cache.get(k);
      if (p === undefined) {
        p = 1 / (1 + Math.pow(10, ((rating.get(b) ?? 1450) - (rating.get(a) ?? 1450)) / scale));
        cache.set(k, p);
      }
      return p;
    },
  };
}

export const pct = (p: number, digits = 0) => {
  if (p > 0 && p < 0.005 && digits === 0) return "<1%";
  if (p < 1 && p > 0.995 && digits === 0) return ">99%";
  return `${(p * 100).toFixed(digits)}%`;
};
