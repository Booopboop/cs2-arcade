import type { SimSummary, StageId, StagePicks, TeamId } from "@/lib/major/engine";
import { pickSetStats, stageOdds } from "@/lib/major/engine";
import { pct, type MajorData, type MajorTeam } from "@/lib/major/data";
import { scoreSwiss, stageRecords, swissPickStatus, SLOT_LABELS, type StreamerPickem, type SwissSlot } from "@/lib/major/pickems";
import TeamLogo from "./TeamLogo";

interface Props {
  me: StreamerPickem;
  stage: StageId;
  data: MajorData;
  teams: Map<TeamId, MajorTeam>;
  /** simulation with no clicked results: the honest odds of the Pick'em */
  base: SimSummary | null;
  recommended: StagePicks | null;
  /** true when the bracket on screen ends exactly in this Pick'em */
  inBracket: boolean;
  onShow: () => void;
  onClear: () => void;
  showError: string | null;
}

const SLOTS: SwissSlot[] = ["threeZero", "advance", "zeroThree"];
const RING: Record<SwissSlot, string> = {
  threeZero: "border-[var(--success)]",
  advance: "border-[var(--accent)]",
  zeroThree: "border-[var(--danger)]",
};

export default function MyPickemPanel({ me, stage, data, teams, base, recommended, inBracket, onShow, onClear, showError }: Props) {
  const p = me.picks[stage]!;
  const odds = new Map((base ? stageOdds(base, stage) : []).map((o) => [o.team, o]));
  const stats = base ? pickSetStats(base, stage, p) : null;
  const rec = stageRecords(data.actual, stage);
  const line = scoreSwiss(p, data.actual, stage);
  const played = line.correct + line.wrong > 0;
  const chance = (slot: SwissSlot, t: TeamId) => {
    const o = odds.get(t);
    return o ? (slot === "threeZero" ? o.p30 : slot === "advance" ? o.p3x : o.p03) : 0;
  };
  return (
    <div className="card-surface rounded-2xl border-2 border-[var(--accent)] p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{me.name}</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            % under each pick = the model&apos;s chance it comes true.{" "}
            {inBracket
              ? "The bracket above is playing out your Pick'em (the most likely way it all comes true), and the later stages are simulated from it."
              : "Press “Show in bracket” to play your Pick'em into the bracket and simulate the rest of the Major from it."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {played && (
            <div className="text-right tabular-nums">
              <div className="text-xl font-black">
                <span className="text-[var(--success)]">{line.correct}</span>
                <span className="text-sm text-[var(--text-tertiary)]"> / 10</span>
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                {line.wrong} wrong · {line.pending} open
              </div>
            </div>
          )}
          {stats && (
            <>
              <div className="text-right">
                <div className="text-xl font-black tabular-nums">
                  {stats.expected.toFixed(1)}
                  <span className="text-sm text-[var(--text-tertiary)]">/10</span>
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                  Expected{recommended ? ` (model best ${recommended.expected.toFixed(1)})` : ""}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xl font-black tabular-nums">{pct(stats.pAtLeast5)}</div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                  Chance of 5+{recommended ? ` (best ${pct(recommended.pAtLeast5)})` : ""}
                </div>
              </div>
            </>
          )}
          {inBracket ? (
            <button type="button" onClick={onClear} className="rounded-full bg-[var(--surface-muted)] px-4 py-1.5 text-sm font-semibold">
              Remove from bracket
            </button>
          ) : (
            <button type="button" onClick={onShow} className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-sm font-semibold text-white">
              Show in bracket
            </button>
          )}
        </div>
      </div>
      {showError && <p className="mb-3 text-xs font-semibold text-[var(--danger)]">{showError}</p>}
      <div className="flex flex-wrap justify-center gap-2 sm:justify-between">
        {SLOTS.flatMap((slot) =>
          p[slot].map((t) => {
            const status = swissPickStatus(slot, rec.get(t));
            const team = teams.get(t);
            return (
              <div key={`${slot}-${t}`} className="flex w-[68px] flex-col items-center gap-1" title={`${t}: ${SLOT_LABELS[slot]} (${status})`}>
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-full border-2 ${RING[slot]} ${
                    status === "correct" ? "bg-[#1f9e4a26]" : status === "wrong" ? "bg-[#ff3b301f] opacity-60" : "bg-[var(--surface)]"
                  }`}
                >
                  <TeamLogo team={team} size={30} />
                </div>
                <div className={`w-full truncate text-center text-[11px] font-semibold ${status === "wrong" ? "line-through" : ""}`}>
                  {team?.short ?? t}
                </div>
                <div className="text-[10px] font-bold tabular-nums text-[var(--text-secondary)]">
                  {SLOT_LABELS[slot]} · {pct(chance(slot, t))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
