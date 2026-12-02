import type { Match, Standing, SwissResult, TeamId } from "@/lib/major/engine";
import type { MajorTeam } from "@/lib/major/data";
import MatchCard, { type GameInfo } from "./MatchCard";
import TeamLogo from "./TeamLogo";

interface Props {
  result: SwissResult;
  teams: Map<TeamId, MajorTeam>;
  onPick: (match: Match, team: TeamId) => void;
  when: (match: Match) => string | null;
  info?: (match: Match) => GameInfo | null;
}

function RecordBox({ kind, record, standings, teams }: { kind: "adv" | "out"; record: string; standings: Standing[]; teams: Map<TeamId, MajorTeam> }) {
  if (standings.length === 0) return null;
  const adv = kind === "adv";
  return (
    <div
      className={`w-[176px] rounded-xl border-2 px-2.5 py-2 ${
        adv ? "border-[var(--success)] bg-[#1f9e4a0f]" : "border-[var(--danger)] bg-[#ff3b300d]"
      }`}
    >
      <div className={`mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider ${adv ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
        <span>{adv ? "Advance" : "Eliminated"}</span>
        <span className="text-[13px] tabular-nums">{record}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {standings.map((s) => (
          <span key={s.team} className="flex items-center gap-1 rounded-md bg-[var(--surface)] px-1.5 py-1 text-[11px] font-semibold" title={s.team}>
            <TeamLogo team={teams.get(s.team)} size={18} />
            {teams.get(s.team)?.short ?? s.team}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function SwissView({ result, teams, onPick, when, info }: Props) {
  // Record of each team after each round, to know who finished when.
  const finishedAfter = new Map<number, { adv: Standing[]; out: Standing[] }>();
  const tally = new Map<TeamId, { w: number; l: number }>();
  result.rounds.forEach((round, i) => {
    for (const m of round) {
      for (const t of [m.a, m.b]) {
        const r = tally.get(t) ?? { w: 0, l: 0 };
        if (m.winner === t) r.w++;
        else r.l++;
        tally.set(t, r);
      }
    }
    const byTeam = new Map(result.standings.map((s) => [s.team, s]));
    const adv: Standing[] = [];
    const out: Standing[] = [];
    for (const m of round) {
      for (const t of [m.a, m.b]) {
        const r = tally.get(t)!;
        if (r.w === 3) adv.push(byTeam.get(t)!);
        if (r.l === 3) out.push(byTeam.get(t)!);
      }
    }
    const order = (x: Standing, y: Standing) => result.standings.indexOf(x) - result.standings.indexOf(y);
    finishedAfter.set(i + 1, { adv: adv.sort(order), out: out.sort(order) });
  });

  const columns = [1, 2, 3, 4, 5, 6];
  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex min-w-max gap-5 px-1">
        {columns.map((col) => {
          const round = result.rounds[col - 1] ?? [];
          const done = finishedAfter.get(col - 1);
          const pools: { pool: string; matches: Match[] }[] = [];
          for (const m of round) {
            const last = pools.at(-1);
            if (last && last.pool === m.pool) last.matches.push(m);
            else pools.push({ pool: m.pool, matches: [m] });
          }
          return (
            <div key={col} className="flex w-[176px] flex-col gap-3">
              <div className="text-center text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--text-tertiary)]">
                {col <= 5 ? `Round ${col}` : "Final results"}
              </div>
              {done && <RecordBox kind="adv" record={`3-${col - 4}`} standings={done.adv} teams={teams} />}
              {pools.map(({ pool, matches }) => (
                <div key={pool} className="flex flex-col gap-2">
                  {col > 1 && (
                    <div className="text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">{pool}</div>
                  )}
                  {matches.map((m) => (
                    <MatchCard key={m.key} match={m} teams={teams} onPick={onPick} when={when(m)} info={info?.(m)} />
                  ))}
                </div>
              ))}
              {done && <RecordBox kind="out" record={`${col - 4}-3`} standings={done.out} teams={teams} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
