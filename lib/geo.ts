// ISO 3166-1 alpha-2 -> continent, covering the nationalities present in
// data/players.json. Used to give a partial ("same region") hint on
// nationality guesses, matching BLAST's Counter-Strikle behavior, instead of
// only a binary exact-match.
const NATIONALITY_TO_REGION: Record<string, string> = {
  AR: "South America", AU: "Oceania", BA: "Europe", BE: "Europe",
  BG: "Europe", BR: "South America", BY: "Europe", CA: "North America",
  CH: "Europe", CL: "South America", CN: "Asia", CZ: "Europe",
  DE: "Europe", DK: "Europe", EE: "Europe", ES: "Europe", FI: "Europe",
  FR: "Europe", GB: "Europe", GT: "North America", HU: "Europe",
  ID: "Asia", IL: "Asia", JO: "Asia", KZ: "Asia", LT: "Europe",
  LV: "Europe", ME: "Europe", MK: "Europe", MN: "Asia", MX: "North America",
  MY: "Asia", NL: "Europe", NO: "Europe", NZ: "Oceania", PL: "Europe",
  PT: "Europe", RO: "Europe", RS: "Europe", RU: "Europe", SE: "Europe",
  SK: "Europe", TR: "Asia", UA: "Europe", US: "North America",
  UY: "South America", XK: "Europe", ZA: "Africa", KR: "Asia",
};

export function regionFor(nationality: string): string | null {
  return NATIONALITY_TO_REGION[nationality] ?? null;
}

export function sameRegion(a: string, b: string): boolean {
  const ra = regionFor(a);
  const rb = regionFor(b);
  return ra !== null && ra === rb;
}
