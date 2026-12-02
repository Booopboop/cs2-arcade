// Shared helpers for the Liquipedia refresh scripts.
export const API_BASE = "https://api.liquipedia.net/api/v3";
export const WIKI = "counterstrike";

// Full country name (as returned by Liquipedia) -> ISO 3166-1 alpha-2.
export const NATIONALITY_TO_ISO = {
  Argentina: "AR", Australia: "AU", Belarus: "BY", Belgium: "BE",
  "Bosnia and Herzegovina": "BA", Brazil: "BR", Bulgaria: "BG", Canada: "CA",
  Chile: "CL", China: "CN", Czechia: "CZ", Denmark: "DK", Estonia: "EE",
  Finland: "FI", France: "FR", Germany: "DE", Guatemala: "GT", Hungary: "HU",
  Indonesia: "ID", Israel: "IL", Jordan: "JO", Kazakhstan: "KZ",
  Kosovo: "XK", Latvia: "LV", Lithuania: "LT", Malaysia: "MY", Mexico: "MX",
  Mongolia: "MN", Montenegro: "ME", Netherlands: "NL", "New Zealand": "NZ",
  "North Macedonia": "MK", Norway: "NO", Poland: "PL", Portugal: "PT",
  Romania: "RO", Russia: "RU", Serbia: "RS", Slovakia: "SK",
  "South Africa": "ZA", "South Korea": "KR", Spain: "ES", Sweden: "SE",
  Switzerland: "CH", Turkey: "TR", Ukraine: "UA", "United Kingdom": "GB",
  "United States": "US", Uruguay: "UY",
};

// Liquipedia's per-player in-game role -> our 4-way Player.role enum.
export const ROLE_MAP = {
  awp: "AWPer",
  igl: "IGL",
  support: "Support",
  rifle: "Rifler",
  entry: "Rifler",
  lurk: "Rifler",
};

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function liquipediaGet(endpoint, params, token) {
  const url = new URL(`${API_BASE}/${endpoint}`);
  url.searchParams.set("wiki", WIKI);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  const res = await fetch(url, {
    headers: { Authorization: `Apikey ${token}`, "Accept-Encoding": "gzip" },
  });
  if (!res.ok) {
    throw new Error(`Liquipedia request failed (${res.status} ${res.statusText}): ${url}`);
  }
  const body = await res.json();
  if (body.error) {
    throw new Error(`Liquipedia API error: ${body.error.join("; ")}`);
  }
  return body.result ?? [];
}

export function slugify(id) {
  return id.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function cleanTeamName(teampagename) {
  if (!teampagename) return "Free Agent";
  return teampagename.replace(/_/g, " ");
}

export function computeAge(birthdate) {
  const birth = new Date(birthdate);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const hasHadBirthdayThisYear =
    now.getMonth() > birth.getMonth() ||
    (now.getMonth() === birth.getMonth() && now.getDate() >= birth.getDate());
  if (!hasHadBirthdayThisYear) age -= 1;
  return age;
}

// Counts distinct tournaments containing "major" in the name (case-insensitive)
// among each player's tier-1 placements, excluding showmatches and Regional
// Major Ranking qualifiers (which aren't the Major itself). Takes a batch of
// player ids and does it in one request rather than one per player, to stay
// well under Liquipedia's rate limit.
export async function fetchMajorCountsForBatch(playerIds, token) {
  const orClauses = playerIds
    .flatMap((id) => [1, 2, 3, 4, 5].map((n) => `[[opponentplayers_p${n}dn::${id}]]`))
    .join(" OR ");
  const conditions = `(${orClauses}) AND [[liquipediatier::1]]`;

  const placements = await liquipediaGet(
    "placement",
    { conditions, limit: 1000, query: "tournament,opponentplayers" },
    token
  );

  const lowerToId = new Map(playerIds.map((id) => [id.toLowerCase(), id]));
  const majorsById = new Map(playerIds.map((id) => [id, new Set()]));

  for (const p of placements) {
    const name = p.tournament ?? "";
    const lower = name.toLowerCase();
    if (!lower.includes("major") || lower.includes("showmatch") || lower.includes("regional major rankings")) {
      continue;
    }
    const op = p.opponentplayers ?? {};
    for (let n = 1; n <= 5; n++) {
      const dn = op[`p${n}dn`];
      if (!dn) continue;
      const id = lowerToId.get(dn.toLowerCase());
      if (id) majorsById.get(id).add(name);
    }
  }

  const counts = new Map();
  for (const [id, set] of majorsById) counts.set(id, set.size);
  return counts;
}
