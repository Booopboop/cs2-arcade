import { Player } from "@/data/players";

export interface MemoryCard {
  cardId: string;
  playerId: string;
  playerName: string;
  pairKey: string;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Builds a deck of `pairCount` pairs, each pair being two different players
// from the same team (so matching means "these two are teammates", not just
// finding an identical duplicate card).
export function generateMemoryDeck(pool: Player[], pairCount = 8): MemoryCard[] {
  const byTeam = new Map<string, Player[]>();
  for (const p of pool) {
    if (p.team === "Free Agent") continue;
    const arr = byTeam.get(p.team) ?? [];
    arr.push(p);
    byTeam.set(p.team, arr);
  }

  const eligibleTeams = shuffle([...byTeam.entries()].filter(([, members]) => members.length >= 2));
  const chosen = eligibleTeams.slice(0, pairCount);

  const cards: MemoryCard[] = [];
  for (const [team, members] of chosen) {
    const [a, b] = shuffle(members).slice(0, 2);
    cards.push({ cardId: `${a.id}-1`, playerId: a.id, playerName: a.name, pairKey: team });
    cards.push({ cardId: `${b.id}-2`, playerId: b.id, playerName: b.name, pairKey: team });
  }

  return shuffle(cards);
}
