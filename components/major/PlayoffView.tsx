import type { Match, PlayoffResult, TeamId } from "@/lib/major/engine";
import type { MajorTeam } from "@/lib/major/data";
import MatchCard, { type GameInfo } from "./MatchCard";
import TeamLogo from "./TeamLogo";

interface Props {
  result: PlayoffResult;
  teams: Map<TeamId, MajorTeam>;
  onPick: (match: Match, team: TeamId) => void;
  when: (match: Match) => string | null;
  info?: (match: Match) => GameInfo | null;
}

export default function PlayoffView({ result, teams, onPick, when, info }: Props) {
  const by = new Map(result.matches.map((m) => [m.pool, m]));
  const card = (pool: string, label: string) => {
    const m = by.get(pool);
    return m ? <MatchCard match={m} teams={teams} onPick={onPick} label={label} when={when(m)} info={info?.(m)} /> : null;
  };
  const final = by.get("F")!;
  const third = by.get("3RD")!;
  const loser = (m: Match) => (m.winner === m.a ? m.b : m.a);
  const podium: [string, TeamId][] = [
    ["Champion", final.winner],
    ["Runner-up", loser(final)],
    ["3rd", third.winner],
    ["4th", loser(third)],
  ];
  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex min-w-max items-stretch gap-8 px-1">
        <div className="flex w-[176px] flex-col gap-3">
          <div className="text-center text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--text-tertiary)]">Quarterfinals</div>
          <div className="flex flex-1 flex-col justify-around gap-4">
            {card("QF1", "QF1 · 1v8")}
            {card("QF2", "QF2 · 4v5")}
            {card("QF3", "QF3 · 2v7")}
            {card("QF4", "QF4 · 3v6")}
          </div>
        </div>
        <div className="flex w-[176px] flex-col gap-3">
          <div className="text-center text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--text-tertiary)]">Semifinals</div>
          <div className="flex flex-1 flex-col justify-around gap-4">
            {card("SF1", "SF1")}
            {card("SF2", "SF2")}
          </div>
        </div>
        <div className="flex w-[176px] flex-col gap-3">
          <div className="text-center text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--text-tertiary)]">Grand final</div>
          <div className="flex flex-1 flex-col justify-center gap-6">
            {card("F", "Final")}
            <div>
              <div className="mb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">Third place</div>
              {card("3RD", "3rd")}
            </div>
          </div>
        </div>
        <div className="flex w-[200px] flex-col gap-3">
          <div className="text-center text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--text-tertiary)]">Final results</div>
          <div className="flex flex-1 flex-col justify-center gap-2">
            {podium.map(([label, id], i) => (
              <div
                key={label}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 ${
                  i === 0 ? "border-2 border-[var(--warning)] bg-[#ff95000f]" : "card-surface"
                }`}
              >
                <TeamLogo team={teams.get(id)} size={i === 0 ? 32 : 24} />
                <div className="min-w-0">
                  <div className={`text-[10px] font-bold uppercase tracking-wider ${i === 0 ? "text-[var(--warning)]" : "text-[var(--text-tertiary)]"}`}>{label}</div>
                  <div className={`truncate ${i === 0 ? "text-base font-black" : "text-sm font-semibold"}`}>{teams.get(id)?.short ?? id}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
