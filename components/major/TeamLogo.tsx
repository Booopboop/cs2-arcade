import type { MajorTeam } from "@/lib/major/data";

// Shows team initials rather than logo images: team logos are the teams'
// trademarks and aren't covered by Liquipedia's CC BY-SA license, so they
// aren't published with this repo (public/major/logos/ is gitignored).
export default function TeamLogo({ team, size = 24 }: { team: MajorTeam | undefined; size?: number }) {
  if (!team) {
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center rounded bg-[var(--surface-muted)] text-[10px] font-bold text-[var(--text-tertiary)]"
        style={{ width: size, height: size }}
      >
        ?
      </span>
    );
  }
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded bg-[var(--surface-muted)] text-[9px] font-black text-[var(--text-secondary)]"
      style={{ width: size, height: size }}
      title={team.id}
    >
      {team.short.slice(0, 3).toUpperCase()}
    </span>
  );
}
