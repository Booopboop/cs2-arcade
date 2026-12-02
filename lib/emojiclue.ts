import { Player } from "@/data/players";
import { flagEmoji } from "@/lib/flag";

const ROLE_EMOJI: Record<Player["role"], string> = {
  Rifler: "\u{1F52B}",
  AWPer: "\u{1F52D}",
  IGL: "\u{1F9E0}",
  Support: "\u{1F6E1}\u{FE0F}",
};

export interface EmojiClue {
  flag: string;
  role: string;
  teamInitials: string;
}

export function buildClue(p: Player): EmojiClue {
  const teamInitials = p.team
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 3);
  return { flag: flagEmoji(p.nationality), role: ROLE_EMOJI[p.role], teamInitials };
}

export function pickTarget(pool: Player[], excludeId?: string): Player {
  const candidates = excludeId ? pool.filter((p) => p.id !== excludeId) : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}
