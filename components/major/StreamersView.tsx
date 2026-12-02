"use client";

import { useMemo, useState } from "react";
import {
  recommendStagePicks,
  stageOdds,
  PLAYOFF_SLOTS,
  type SimSummary,
  type StageId,
  type StagePickSet,
  type TeamId,
} from "@/lib/major/engine";
import { pct, type MajorData, type MajorTeam } from "@/lib/major/data";
import {
  crowdPicks,
  modelPlayoffs,
  modelSwiss,
  playoffPickStatus,
  playoffVotes,
  scorePlayoffs,
  scoreSwiss,
  stageRecords,
  swissPickStatus,
  swissVotes,
  SLOT_LABELS,
  type PickStatus,
  type ScoreLine,
  type StreamerPickem,
  type SwissSlot,
} from "@/lib/major/pickems";
import TeamLogo from "./TeamLogo";
import PickemEditor from "./PickemEditor";

type View = StageId | "po";

interface Props {
  data: MajorData;
  teams: Map<TeamId, MajorTeam>;
  summary: SimSummary | null;
  streamers: StreamerPickem[];
  unknownNames: string[];
  credit?: string;
  candidates: Record<StageId, TeamId[]>;
  onSave: (s: StreamerPickem) => void;
  onDelete: (id: string) => void;
}

const STATUS_STYLE: Record<PickStatus, string> = {
  correct: "bg-[#1f9e4a1f] text-[var(--success)] ring-1 ring-[var(--success)]",
  wrong: "bg-[#ff3b3014] text-[var(--danger)] line-through decoration-2",
  pending: "bg-[var(--surface-muted)] text-[var(--foreground)]",
};
const SLOTS: SwissSlot[] = ["threeZero", "advance", "zeroThree"];

function Chip({ team, status, teams, label }: { team: TeamId; status: PickStatus; teams: Map<TeamId, MajorTeam>; label?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[status]}`} title={`${team}: ${status}`}>
      {label && <span className="text-[9px] font-bold uppercase opacity-60">{label}</span>}
      <TeamLogo team={teams.get(team)} size={16} />
      {teams.get(team)?.short ?? team}
    </span>
  );
}

function Score({ line }: { line: ScoreLine }) {
  return (
    <div className="text-right tabular-nums">
      <div className="text-lg font-black">
        <span className="text-[var(--success)]">{line.correct}</span>
        <span className="text-sm font-semibold text-[var(--text-tertiary)]"> / {line.total}</span>
      </div>
      <div className="text-[10px] text-[var(--text-tertiary)]">
        {line.wrong} wrong · {line.pending} open
      </div>
    </div>
  );
}

export default function StreamersView({ data, teams, summary, streamers: allStreamers, unknownNames, credit, candidates, onSave, onDelete }: Props) {
  const [view, setView] = useState<View>("s1");
  const [group, setGroup] = useState<string>("all");
  const groups = useMemo(() => [...new Set(allStreamers.map((s) => s.group).filter((g): g is string => !!g))], [allStreamers]);
  const streamers = useMemo(
    () => (group === "all" ? allStreamers : group === "mine" ? allStreamers.filter((s) => s.local) : allStreamers.filter((s) => s.group === group)),
    [allStreamers, group]
  );
  const [editing, setEditing] = useState<StreamerPickem | "new" | null>(null);
  const [exported, setExported] = useState<string | null>(null);

  const stage = view === "po" ? null : view;
  const records = useMemo(() => (stage ? stageRecords(data.actual, stage) : new Map()), [data.actual, stage]);

  const rows = useMemo(() => {
    const has = (s: StreamerPickem) =>
      stage
        ? (s.picks[stage]?.threeZero.length ?? 0) + (s.picks[stage]?.advance.length ?? 0) + (s.picks[stage]?.zeroThree.length ?? 0) > 0
        : Object.keys(s.picks.po ?? {}).length > 0;
    return streamers
      .filter(has)
      .map((s) => {
        const line = stage ? scoreSwiss(s.picks[stage]!, data.actual, stage) : scorePlayoffs(s.picks.po!, data.actual);
        const model = stage ? modelSwiss(summary, stage, s.picks[stage]!) : modelPlayoffs(summary, s.picks.po!);
        return { s, line, model };
      })
      .sort((x, y) => y.line.correct - x.line.correct || x.line.wrong - y.line.wrong || (y.model?.expected ?? 0) - (x.model?.expected ?? 0));
  }, [streamers, stage, data.actual, summary]);

  const { voters, votes } = useMemo(() => (stage ? swissVotes(streamers, stage) : { voters: 0, votes: [] }), [streamers, stage]);
  const crowd = useMemo(() => crowdPicks(voters, votes), [voters, votes]);
  const model = useMemo(() => (stage && summary ? recommendStagePicks(summary, stage) : null), [summary, stage]);
  const odds = useMemo(() => new Map((stage && summary ? stageOdds(summary, stage) : []).map((o) => [o.team, o])), [summary, stage]);
  const po = useMemo(() => playoffVotes(streamers), [streamers]);

  function exportJson() {
    const file = {
      event: data.event.page,
      ...(credit ? { credit } : {}),
      streamers: allStreamers.map((s) => {
        const copy: Partial<StreamerPickem> = { ...s };
        delete copy.local;
        return copy;
      }),
    };
    const text = JSON.stringify(file, null, 2);
    setExported(text);
    navigator.clipboard?.writeText(text).catch(() => {});
  }

  const statusOf = (slot: SwissSlot, t: TeamId) => swissPickStatus(slot, records.get(t));
  const inSet = (p: StagePickSet | null | undefined, t: TeamId): SwissSlot | null =>
    !p ? null : p.threeZero.includes(t) ? "threeZero" : p.advance.includes(t) ? "advance" : p.zeroThree.includes(t) ? "zeroThree" : null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-full bg-[var(--surface-muted)] p-1 text-sm">
          {(["s1", "s2", "s3", "po"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`rounded-full px-3 py-1 font-semibold ${view === v ? "bg-[var(--surface)] shadow-sm" : "text-[var(--text-secondary)]"}`}
            >
              {v === "po" ? "Playoffs" : `Stage ${v.slice(1)}`}
            </button>
          ))}
        </div>
        {groups.length > 0 && (
          <div className="flex gap-1 rounded-full bg-[var(--surface-muted)] p-1 text-sm">
            {[["all", `All (${allStreamers.length})`], ...groups.map((g) => [g, `${g} (${allStreamers.filter((s) => s.group === g).length})`]),
              ...(allStreamers.some((s) => s.local) ? [["mine", "Added here"]] : [])].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setGroup(id)}
                className={`rounded-full px-3 py-1 font-semibold ${group === id ? "bg-[var(--surface)] shadow-sm" : "text-[var(--text-secondary)]"}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-2 text-sm">
          <button type="button" onClick={() => setEditing("new")} className="rounded-full bg-[var(--accent)] px-4 py-1.5 font-semibold text-white">
            + Add streamer
          </button>
          <button
            type="button"
            disabled={allStreamers.length === 0}
            onClick={exportJson}
            className="rounded-full bg-[var(--surface)] px-4 py-1.5 font-semibold shadow-sm disabled:opacity-40"
          >
            Export JSON
          </button>
        </div>
      </div>

      {unknownNames.length > 0 && (
        <div className="rounded-xl bg-[#ff95001a] px-4 py-2 text-xs text-[var(--foreground)]">
          Couldn&apos;t match these team names in data/major/pickems.json: {unknownNames.join(", ")}
        </div>
      )}

      {editing && (
        <PickemEditor
          teams={teams}
          candidates={candidates}
          initial={editing === "new" ? undefined : editing}
          initialStage={view}
          onCancel={() => setEditing(null)}
          onSave={(s) => {
            onSave(s);
            setEditing(null);
          }}
        />
      )}

      {exported && (
        <div className="card-surface flex flex-col gap-2 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[var(--text-secondary)]">
              Copied to clipboard. This is the format of <code>data/major/pickems.json</code>, so you can send it over or save it there.
            </p>
            <button type="button" onClick={() => setExported(null)} className="text-xs font-semibold text-[var(--accent)]">
              Close
            </button>
          </div>
          <textarea readOnly value={exported} className="h-40 w-full rounded-lg bg-[var(--surface-muted)] p-2 font-mono text-[11px]" />
        </div>
      )}

      {/* Leaderboard */}
      <div className="card-surface overflow-hidden rounded-2xl">
        <div className="px-5 pt-4 pb-3">
          <h2 className="text-lg font-bold">Streamer leaderboard · {view === "po" ? "Playoffs" : `Stage ${view.slice(1)}`}</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Picks turn green or red as real results come in from Liquipedia. &ldquo;Model&rdquo; is how many the simulation expects each set to get
            {stage ? ", and the chance of reaching 5/10" : ""}.
            {credit && <> Shared list: {credit}.</>}
          </p>
        </div>
        {rows.length === 0 ? (
          <div className="border-t border-[var(--hairline)] px-5 py-8 text-center text-sm text-[var(--text-secondary)]">
            No Pick&apos;ems for this stage yet. Add one with <b>+ Add streamer</b>, or send me screenshots of streamers&apos; picks and I&apos;ll add them to the shared list.
          </div>
        ) : (
          <div className="divide-y divide-[var(--hairline)] border-t border-[var(--hairline)]">
            {rows.map(({ s, line, model: m }, i) => (
              <div key={s.id} className={`flex flex-col gap-2 px-5 py-3 md:flex-row md:items-center ${s.me ? "bg-[#0071e30d]" : ""}`}>
                <div className="flex w-44 shrink-0 items-center gap-2">
                  <span className="w-5 text-sm tabular-nums text-[var(--text-tertiary)]">{i + 1}</span>
                  <div className="min-w-0">
                    <div className="truncate font-bold">
                      {s.link ? (
                        <a href={s.link} target="_blank" rel="noreferrer" className="hover:underline">
                          {s.name}
                        </a>
                      ) : (
                        s.name
                      )}
                    </div>
                    <div className="flex gap-2 text-[10px] text-[var(--text-tertiary)]">
                      {s.local ? (
                        <>
                          <span>this browser</span>
                          <button type="button" onClick={() => setEditing(s)} className="font-semibold text-[var(--accent)]">
                            edit
                          </button>
                          <button type="button" onClick={() => onDelete(s.id)} className="font-semibold text-[var(--danger)]">
                            delete
                          </button>
                        </>
                      ) : (
                        <span>{s.group ?? s.source ?? "shared list"}</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex min-w-0 flex-1 flex-wrap gap-1">
                  {stage
                    ? SLOTS.flatMap((slot) =>
                        s.picks[stage]![slot].map((t) => <Chip key={`${slot}-${t}`} team={t} status={statusOf(slot, t)} teams={teams} label={SLOT_LABELS[slot]} />)
                      )
                    : PLAYOFF_SLOTS.filter((slot) => s.picks.po?.[slot]).map((slot) => (
                        <Chip key={slot} team={s.picks.po![slot]!} status={playoffPickStatus(slot, s.picks.po![slot]!, data.actual)} teams={teams} label={slot} />
                      ))}
                </div>
                <div className="flex shrink-0 items-center gap-5">
                  <div className="text-right tabular-nums">
                    <div className="text-sm font-bold">{m ? m.expected.toFixed(1) : "…"}</div>
                    <div className="text-[10px] text-[var(--text-tertiary)]">
                      model{m && "pAtLeast5" in m ? ` · ${pct((m as { pAtLeast5: number }).pAtLeast5)} 5+` : ""}
                    </div>
                  </div>
                  <Score line={line} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Crowd vs model */}
      {stage && voters > 0 && crowd && (
        <div className="grid gap-5 lg:grid-cols-2">
          {[
            { title: `Crowd consensus (${voters} ${voters === 1 ? "streamer" : "streamers"})`, set: crowd, other: model, share: true },
            { title: "Model recommendation", set: model, other: crowd, share: false },
          ].map(({ title, set, other, share }) => (
            <div key={title} className="card-surface rounded-2xl p-5">
              <h3 className="mb-3 font-bold">{title}</h3>
              {set ? (
                <div className="flex flex-col gap-2">
                  {SLOTS.map((slot) => (
                    <div key={slot} className="flex flex-wrap items-center gap-1.5">
                      <span className="w-14 text-[11px] font-bold text-[var(--text-tertiary)]">{SLOT_LABELS[slot]}</span>
                      {set[slot]
                        .filter((t) => !t.startsWith("__"))
                        .map((t) => {
                          const v = votes.find((x) => x.team === t);
                          const o = odds.get(t);
                          const val = share ? (v ? v[slot] / voters : 0) : o ? (slot === "threeZero" ? o.p30 : slot === "advance" ? o.p3x : o.p03) : 0;
                          const agree = inSet(other, t) === slot;
                          return (
                            <span
                              key={t}
                              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${agree ? "bg-[var(--surface-muted)]" : "bg-[#ff95001f] ring-1 ring-[var(--warning)]"}`}
                              title={agree ? "Both agree" : "Only this side picks it here"}
                            >
                              <TeamLogo team={teams.get(t)} size={16} />
                              {teams.get(t)?.short ?? t}
                              <span className="text-[10px] font-normal text-[var(--text-secondary)]">{pct(val)}</span>
                            </span>
                          );
                        })}
                    </div>
                  ))}
                  <p className="text-[11px] text-[var(--text-tertiary)]">
                    {share ? "% = share of streamers making that pick." : "% = simulated chance."} Orange = the other side disagrees.
                  </p>
                </div>
              ) : (
                <p className="text-sm text-[var(--text-secondary)]">Simulating…</p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Consensus table */}
      {stage && voters > 0 && (
        <div className="card-surface overflow-hidden rounded-2xl">
          <div className="px-5 pt-4 pb-3">
            <h2 className="text-lg font-bold">Crowd vs model, team by team</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Share of streamers picking each outcome next to the model&apos;s chance. Big gaps are where the crowd knows something the
              numbers don&apos;t (roster form, map pool), or is just following hype.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-y border-[var(--hairline)] bg-[var(--surface-header)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  <th className="px-4 py-2 text-left">Team</th>
                  {SLOTS.map((slot) => (
                    <th key={slot} className="px-2 py-2 text-right" colSpan={1}>
                      {SLOT_LABELS[slot]} crowd / model
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...new Set([...votes.map((v) => v.team), ...odds.keys()])]
                  .filter((t) => odds.has(t) || votes.some((v) => v.team === t))
                  .map((t) => ({ t, v: votes.find((x) => x.team === t), o: odds.get(t) }))
                  .sort((x, y) => (y.v ? y.v.threeZero * 2 + y.v.advance : 0) - (x.v ? x.v.threeZero * 2 + x.v.advance : 0) || (y.o?.adv ?? 0) - (x.o?.adv ?? 0))
                  .map(({ t, v, o }) => (
                    <tr key={t} className="border-b border-[var(--hairline)] last:border-0">
                      <td className="px-4 py-1.5">
                        <div className="flex items-center gap-2">
                          <TeamLogo team={teams.get(t)} size={20} />
                          <span className="font-semibold">{teams.get(t)?.id ?? t}</span>
                        </div>
                      </td>
                      {SLOTS.map((slot) => {
                        const c = v ? v[slot] / voters : 0;
                        const mp = o ? (slot === "threeZero" ? o.p30 : slot === "advance" ? o.p3x : o.p03) : 0;
                        const gap = c - mp;
                        return (
                          <td key={slot} className="px-2 py-1.5 text-right tabular-nums">
                            <span className="font-semibold">{v?.[slot] ? pct(c) : "–"}</span>
                            <span className="text-[var(--text-tertiary)]"> / {pct(mp)}</span>
                            {Math.abs(gap) >= 0.25 && (
                              <span className={`ml-1 text-[10px] font-bold ${gap > 0 ? "text-[var(--warning)]" : "text-[var(--accent)]"}`}>
                                {gap > 0 ? "crowd ↑" : "model ↑"}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Playoff consensus */}
      {view === "po" && po.voters > 0 && (
        <div className="card-surface rounded-2xl p-5">
          <h3 className="mb-3 font-bold">Crowd playoff picks ({po.voters})</h3>
          <div className="flex flex-wrap gap-2">
            {PLAYOFF_SLOTS.map((slot) => {
              const top = [...po.slots[slot].entries()].sort((a, b) => b[1] - a[1])[0];
              if (!top) return null;
              return (
                <div key={slot} className="flex items-center gap-2 rounded-xl bg-[var(--surface-muted)] px-3 py-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-tertiary)]">{slot}</span>
                  <TeamLogo team={teams.get(top[0])} size={20} />
                  <span className="text-sm font-semibold">{teams.get(top[0])?.short ?? top[0]}</span>
                  <span className="text-xs tabular-nums text-[var(--text-secondary)]">{pct(top[1] / po.voters)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
