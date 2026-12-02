import type { StageOdds, StagePicks, TeamId } from "@/lib/major/engine";
import type { MajorTeam } from "@/lib/major/data";
import { pct } from "@/lib/major/data";
import TeamLogo from "./TeamLogo";

interface Props {
  picks: StagePicks | null;
  odds: StageOdds[];
  teams: Map<TeamId, MajorTeam>;
  sims: number;
  note?: string;
}

function Slot({ id, label, p, tone, teams }: { id: TeamId; label: string; p: number; tone: "green" | "blue" | "red"; teams: Map<TeamId, MajorTeam> }) {
  const ring = tone === "green" ? "border-[var(--success)]" : tone === "red" ? "border-[var(--danger)]" : "border-[var(--accent)]";
  const text = tone === "green" ? "text-[var(--success)]" : tone === "red" ? "text-[var(--danger)]" : "text-[var(--accent)]";
  const team = teams.get(id);
  return (
    <div className="flex w-[68px] flex-col items-center gap-1" title={`${id}: ${pct(p, 1)} chance to finish ${label}`}>
      <div className={`flex h-14 w-14 items-center justify-center rounded-full border-2 bg-[var(--surface)] ${ring}`}>
        <TeamLogo team={team} size={30} />
      </div>
      <div className="w-full truncate text-center text-[11px] font-semibold">{team?.short ?? id}</div>
      <div className={`text-[10px] font-bold tabular-nums ${text}`}>
        {label} · {pct(p)}
      </div>
    </div>
  );
}

export default function PickemPanel({ picks, odds, teams, sims, note }: Props) {
  if (!picks) return null;
  const o = new Map(odds.map((x) => [x.team, x]));
  return (
    <div className="card-surface rounded-2xl p-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">Recommended Pick&apos;em</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            {note ?? `Best 10 picks over ${sims.toLocaleString()} simulations, respecting real results and the winners you clicked.`}
          </p>
        </div>
        <div className="flex gap-4 text-right">
          <div>
            <div className="text-xl font-black tabular-nums">{picks.expected.toFixed(1)}<span className="text-sm text-[var(--text-tertiary)]">/10</span></div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">Expected correct</div>
          </div>
          <div>
            <div className="text-xl font-black tabular-nums">{pct(picks.pAtLeast5)}</div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">Chance of 5+</div>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-2 sm:justify-between">
        {picks.threeZero.map((t) => (
          <Slot key={t} id={t} label="3-0" p={o.get(t)?.p30 ?? 0} tone="green" teams={teams} />
        ))}
        {picks.advance.map((t) => (
          <Slot key={t} id={t} label="3-1/3-2" p={o.get(t)?.p3x ?? 0} tone="blue" teams={teams} />
        ))}
        {picks.zeroThree.map((t) => (
          <Slot key={t} id={t} label="0-3" p={o.get(t)?.p03 ?? 0} tone="red" teams={teams} />
        ))}
      </div>
    </div>
  );
}
