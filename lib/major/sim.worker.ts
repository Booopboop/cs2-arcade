// Runs the Monte Carlo off the main thread so clicking stays instant.
import { simulate, type TeamId } from "./engine";
import { buildConfig, type MajorData } from "./data";

export interface SimRequest {
  id: number;
  /** "main" = with the user's clicks, "base" = no clicks (honest odds for Pick'ems) */
  kind: "main" | "base";
  data: MajorData;
  picks: Record<string, TeamId>;
  sims: number;
  seed: number;
}

self.onmessage = (e: MessageEvent<SimRequest>) => {
  const { id, kind, data, picks, sims, seed } = e.data;
  const summary = simulate(buildConfig(data), data.teams.map((t) => t.id), data.actual, picks, sims, seed);
  const buffers = [
    ...Object.values(summary.records),
    ...Object.values(summary.slots),
    ...Object.values(summary.reach),
  ].map((a) => a.buffer as ArrayBuffer);
  (self as unknown as Worker).postMessage({ id, kind, summary }, buffers);
};
