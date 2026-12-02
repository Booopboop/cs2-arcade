import raw from "./players.json";

export interface Player {
  id: string;
  name: string;
  team: string;
  nationality: string; // ISO 3166-1 alpha-2 code
  age: number;
  role: "Rifler" | "AWPer" | "IGL" | "Support";
  majorAppearances: number;
}

// Snapshot of active CS2 pro players sourced from the LiquipediaDB API.
// Regenerate with `npm run refresh:liquipedia` (see
// scripts/refresh-liquipedia.mjs).
export const players: Player[] = raw as Player[];
