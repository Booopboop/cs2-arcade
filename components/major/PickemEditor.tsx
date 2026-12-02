"use client";

import { useState } from "react";
import { PLAYOFF_SLOTS, type StageId, type StagePickSet, type TeamId } from "@/lib/major/engine";
import type { MajorTeam } from "@/lib/major/data";
import { newStreamerId, SLOT_LABELS, SLOT_LIMITS, type PlayoffPickSet, type StreamerPickem, type SwissSlot } from "@/lib/major/pickems";
import TeamLogo from "./TeamLogo";

type EditStage = StageId | "po";

interface Props {
  teams: Map<TeamId, MajorTeam>;
  /** teams that can appear in each stage, best first */
  candidates: Record<StageId, TeamId[]>;
  initial?: StreamerPickem;
  initialStage: EditStage;
  onSave: (s: StreamerPickem) => void;
  onCancel: () => void;
}

const EMPTY: StagePickSet = { threeZero: [], advance: [], zeroThree: [] };
const SLOT_TONE: Record<SwissSlot, string> = {
  threeZero: "bg-[var(--success)] text-white",
  advance: "bg-[var(--accent)] text-white",
  zeroThree: "bg-[var(--danger)] text-white",
};

export default function PickemEditor({ teams, candidates, initial, initialStage, onSave, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [link, setLink] = useState(initial?.link ?? "");
  const [picks, setPicks] = useState<StreamerPickem["picks"]>(initial?.picks ?? {});
  const [stage, setStage] = useState<EditStage>(initialStage);
  const [slot, setSlot] = useState<SwissSlot>("threeZero");
  const [isMe, setIsMe] = useState(initial?.me ?? false);

  const current: StagePickSet = stage !== "po" ? (picks[stage] ?? EMPTY) : EMPTY;
  const slotOf = (t: TeamId): SwissSlot | null =>
    current.threeZero.includes(t) ? "threeZero" : current.advance.includes(t) ? "advance" : current.zeroThree.includes(t) ? "zeroThree" : null;

  function toggle(t: TeamId) {
    if (stage === "po") return;
    const next: StagePickSet = { threeZero: [...current.threeZero], advance: [...current.advance], zeroThree: [...current.zeroThree] };
    const had = slotOf(t);
    if (had) next[had] = next[had].filter((x) => x !== t);
    if (had !== slot) {
      if (next[slot].length >= SLOT_LIMITS[slot]) return;
      next[slot].push(t);
      // move on to the next slot type once this one is full
      if (next[slot].length === SLOT_LIMITS[slot]) {
        const order: SwissSlot[] = ["threeZero", "advance", "zeroThree"];
        const free = order.find((s) => next[s].length < SLOT_LIMITS[s]);
        if (free) setSlot(free);
      }
    }
    setPicks({ ...picks, [stage]: next });
  }

  function setPlayoff(s: (typeof PLAYOFF_SLOTS)[number], t: string) {
    const po: PlayoffPickSet = { ...(picks.po ?? {}) };
    if (t) po[s] = t;
    else delete po[s];
    setPicks({ ...picks, po });
  }

  const count = (p?: StagePickSet) => (p ? p.threeZero.length + p.advance.length + p.zeroThree.length : 0);
  const playoffTeams = [...new Set([...candidates.s3])];
  const canSave = name.trim().length > 0;

  return (
    <div className="card-surface flex flex-col gap-4 rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{initial ? `Edit ${initial.name}` : "Add a streamer's Pick'em"}</h2>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="rounded-full bg-[var(--surface-muted)] px-4 py-1.5 text-sm font-semibold">
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSave}
            onClick={() =>
              onSave({ id: initial?.id ?? newStreamerId(name), name: name.trim(), link: link.trim() || undefined, picks, local: true, me: isMe || undefined })
            }
            className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-40"
          >
            Save
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--text-secondary)]">
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. ohnePixel, or Me"
            className="rounded-lg border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-sm font-medium text-[var(--foreground)] outline-none focus:border-[var(--accent)]"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--text-secondary)]">
          Link (optional)
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="Twitch / YouTube / X post"
            className="rounded-lg border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-sm font-medium text-[var(--foreground)] outline-none focus:border-[var(--accent)]"
          />
        </label>
      </div>

      <label className="flex w-fit items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={isMe} onChange={(e) => setIsMe(e.target.checked)} />
        This is my Pick&apos;em (show it on the stage tabs and in the bracket)
      </label>

      <div className="flex flex-wrap gap-1 rounded-full bg-[var(--surface-muted)] p-1 text-sm">
        {(["s1", "s2", "s3", "po"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStage(s)}
            className={`rounded-full px-3 py-1 font-semibold ${stage === s ? "bg-[var(--surface)] shadow-sm" : "text-[var(--text-secondary)]"}`}
          >
            {s === "po" ? "Playoffs" : `Stage ${s.slice(1)}`}
            <span className="ml-1 text-[11px] text-[var(--text-tertiary)]">
              {s === "po" ? `${Object.keys(picks.po ?? {}).length}/7` : `${count(picks[s])}/10`}
            </span>
          </button>
        ))}
      </div>

      {stage !== "po" ? (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-xs text-[var(--text-secondary)]">Choose a slot, then click teams:</span>
            {(["threeZero", "advance", "zeroThree"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSlot(s)}
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  slot === s ? SLOT_TONE[s] : "bg-[var(--surface-muted)] text-[var(--text-secondary)]"
                }`}
              >
                {SLOT_LABELS[s]} · {current[s].length}/{SLOT_LIMITS[s]}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {candidates[stage].map((t) => {
              const s = slotOf(t);
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggle(t)}
                  className={`flex items-center gap-2 rounded-xl border-2 px-2 py-1.5 text-left text-[13px] font-semibold transition-colors ${
                    s === "threeZero"
                      ? "border-[var(--success)] bg-[#1f9e4a14]"
                      : s === "advance"
                        ? "border-[var(--accent)] bg-[#0071e314]"
                        : s === "zeroThree"
                          ? "border-[var(--danger)] bg-[#ff3b3014]"
                          : "border-transparent bg-[var(--surface-muted)] hover:border-[var(--hairline)]"
                  }`}
                >
                  <TeamLogo team={teams.get(t)} size={20} />
                  <span className="min-w-0 flex-1 truncate">{teams.get(t)?.short ?? t}</span>
                  {s && <span className="text-[10px] font-bold text-[var(--text-secondary)]">{SLOT_LABELS[s]}</span>}
                </button>
              );
            })}
          </div>
          {stage !== "s1" && (
            <p className="text-xs text-[var(--text-tertiary)]">
              Showing every team that could reach this stage; once the earlier stage ends, pick only the 16 who made it.
            </p>
          )}
        </>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {PLAYOFF_SLOTS.map((s) => (
            <label key={s} className="flex items-center gap-2 rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-sm">
              <span className="w-8 text-[11px] font-bold uppercase text-[var(--text-tertiary)]">{s}</span>
              <TeamLogo team={picks.po?.[s] ? teams.get(picks.po[s]!) : undefined} size={20} />
              <select
                value={picks.po?.[s] ?? ""}
                onChange={(e) => setPlayoff(s, e.target.value)}
                className="min-w-0 flex-1 bg-transparent font-semibold outline-none"
              >
                <option value="">—</option>
                {playoffTeams.map((t) => (
                  <option key={t} value={t}>
                    {teams.get(t)?.id ?? t}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
