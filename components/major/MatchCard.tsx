import type { Match, TeamId } from "@/lib/major/engine";
import type { MajorTeam } from "@/lib/major/data";
import { pct } from "@/lib/major/data";
import TeamLogo from "./TeamLogo";

export interface GameInfo {
  live: boolean;
  /** maps oriented to the card: sa = left team (match.a) */
  maps: { map: string; sa: number; sb: number; done: boolean }[];
}

interface Props {
  match: Match;
  info?: GameInfo | null;
  teams: Map<TeamId, MajorTeam>;
  onPick: (match: Match, team: TeamId) => void;
  label?: string;
  when?: string | null;
}

function sourceLabel(m: Match) {
  if (m.source === "actual") return m.score ? `Final ${m.score[0]}-${m.score[1]}` : "Final";
  if (m.source === "pick") return "Your pick";
  return "Model pick";
}

export default function MatchCard({ match, teams, onPick, label, when, info }: Props) {
  const locked = match.source === "actual";
  const rows: { id: TeamId; p: number }[] = [
    { id: match.a, p: match.pA },
    { id: match.b, p: 1 - match.pA },
  ];
  return (
    <div
      className={`card-surface w-[176px] overflow-hidden rounded-xl ${
        match.source === "pick" ? "ring-2 ring-[var(--accent)]" : ""
      }`}
    >
      <div className="flex items-center justify-between bg-[var(--surface-header)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
        <span>
          {label ? `${label} · ` : ""}Bo{match.bo}
        </span>
        <span
          className={
            match.source === "actual"
              ? "text-[var(--foreground)]"
              : match.source === "pick"
                ? "text-[var(--accent)]"
                : ""
          }
        >
          {info?.live ? (
            <span className="inline-flex items-center gap-1 font-bold text-[var(--danger)]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--danger)]" />
              Live
            </span>
          ) : when && match.source !== "actual" ? (
            when
          ) : (
            sourceLabel(match)
          )}
        </span>
      </div>
      {rows.map(({ id, p }, i) => {
        const team = teams.get(id);
        const won = match.winner === id;
        const confirmed = match.source !== "auto";
        return (
          <button
            key={id}
            type="button"
            disabled={locked}
            onClick={() => onPick(match, id)}
            title={locked ? `${id} (result)` : `Pick ${id} to win`}
            className={`flex w-full items-center gap-2 border-l-4 px-2 py-1.5 text-left transition-colors ${
              won
                ? confirmed
                  ? "border-[var(--success)] bg-[#1f9e4a14]"
                  : "border-[#1f9e4a66] bg-[#1f9e4a0a]"
                : "border-transparent opacity-55"
            } ${locked ? "cursor-default" : "hover:bg-[var(--surface-muted)]"}`}
          >
            <TeamLogo team={team} size={22} />
            <span className={`min-w-0 flex-1 truncate text-[13px] ${won ? "font-bold" : "font-medium"}`}>
              {team?.short ?? id}
            </span>
            <span className="text-[11px] tabular-nums text-[var(--text-secondary)]">
              {locked && match.score ? <b className="text-[13px] text-[var(--foreground)]">{match.score[i]}</b> : pct(p)}
            </span>
          </button>
        );
      })}
      {info && info.maps.length > 0 && (
        <div className="flex flex-wrap gap-x-2 border-t border-[var(--hairline)] px-2.5 py-1 text-[10px] tabular-nums text-[var(--text-secondary)]">
          {info.maps.map((g, i) => (
            <span key={i} className={!g.done && info.live ? "font-bold text-[var(--danger)]" : ""}>
              {g.map || `Map ${i + 1}`} {g.sa}-{g.sb}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
