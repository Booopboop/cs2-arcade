// ISO 3166-1 alpha-2 -> display name, for showing nationality constraints as
// readable labels (data/players.json only stores the ISO code).
const ISO_TO_COUNTRY: Record<string, string> = {
  AR: "Argentina", AU: "Australia", BA: "Bosnia and Herzegovina", BE: "Belgium",
  BG: "Bulgaria", BR: "Brazil", BY: "Belarus", CA: "Canada", CH: "Switzerland",
  CL: "Chile", CN: "China", CZ: "Czechia", DE: "Germany", DK: "Denmark",
  EE: "Estonia", ES: "Spain", FI: "Finland", FR: "France", GB: "United Kingdom",
  GT: "Guatemala", HU: "Hungary", ID: "Indonesia", IL: "Israel", JO: "Jordan",
  KZ: "Kazakhstan", LT: "Lithuania", LV: "Latvia", ME: "Montenegro",
  MK: "North Macedonia", MN: "Mongolia", MX: "Mexico", MY: "Malaysia",
  NL: "Netherlands", NO: "Norway", NZ: "New Zealand", PL: "Poland",
  PT: "Portugal", RO: "Romania", RS: "Serbia", RU: "Russia", SE: "Sweden",
  SK: "Slovakia", TR: "Turkey", UA: "Ukraine", US: "United States",
  UY: "Uruguay", XK: "Kosovo", ZA: "South Africa", KR: "South Korea",
};

export function countryName(iso: string): string {
  return ISO_TO_COUNTRY[iso] ?? iso;
}
