"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  bracketForPicks,
  makeResolver,
  pairKey,
  recommendPlayoffPicks,
  recommendStagePicks,
  runMajor,
  simulate,
  stageOdds,
  PLAYOFF_SLOTS,
  type Match,
  type SimSummary,
  type StageId,
  type TeamId,
} from "@/lib/major/engine";
import { buildConfig, pct, type MajorData } from "@/lib/major/data";
import SwissView from "./SwissView";
import PlayoffView from "./PlayoffView";
import PickemPanel from "./PickemPanel";
import OddsTable from "./OddsTable";
import RatingsTable from "./RatingsTable";
import TeamLogo from "./TeamLogo";
import StreamersView from "./StreamersView";
import MyPickemPanel from "./MyPickemPanel";
import { normalizeStreamer, type PickemsFile, type StreamerPickem } from "@/lib/major/pickems";

type Tab = StageId | "po" | "streamers" | "ratings";
const TABS: { id: Tab; label: string }[] = [
  { id: "s1", label: "Stage 1" },
  { id: "s2", label: "Stage 2" },
  { id: "s3", label: "Stage 3" },
  { id: "po", label: "Playoffs" },
  { id: "streamers", label: "Streamers" },
  { id: "ratings", label: "Ratings" },
];
const SIM_OPTIONS = [2000, 10000, 30000];

export default function MajorSimulator({ data: initialData, pickems }: { data: MajorData; pickems: PickemsFile }) {
  // Live updates: poll the API route for data rebuilt by `npm run major:live`.
  const [data, setData] = useState(initialData);
  useEffect(() => {
    let stop = false;
    const poll = async () => {
      try {
        const res = await fetch("/api/major", { cache: "no-store" });
        if (!res.ok) return;
        const next = (await res.json()) as MajorData;
        if (!stop && next.generatedAt) setData((cur) => (next.generatedAt !== cur.generatedAt ? next : cur));
      } catch {
        // offline or dev server restarting: try again next time
      }
    };
    poll();
    const timer = setInterval(poll, 30_000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, []);
  const storageKey = `major:${data.event.page}:picks`;
  const streamersKey = `major:${data.event.page}:streamers`;
  const [localStreamers, setLocalStreamers] = useState<StreamerPickem[]>([]);
  const [tab, setTab] = useState<Tab>("s1");
  const [picks, setPicks] = useState<Record<string, TeamId>>({});
  const [sims, setSims] = useState(SIM_OPTIONS[1]);
  const [hydrated, setHydrated] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) setPicks(JSON.parse(raw));
      const rawStreamers = window.localStorage.getItem(streamersKey);
      if (rawStreamers) setLocalStreamers(JSON.parse(rawStreamers));
    } catch {
      // ignore unreadable storage
    }
    setHydrated(true);
  }, [storageKey, streamersKey]);
  /* eslint-enable react-hooks/set-state-in-effect */

  function saveStreamers(next: StreamerPickem[]) {
    setLocalStreamers(next);
    try {
      window.localStorage.setItem(streamersKey, JSON.stringify(next));
    } catch {
      // storage blocked: entries last until reload
    }
  }

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(picks));
    } catch {
      // storage full or blocked: picks just won't persist
    }
  }, [picks, hydrated, storageKey]);

  const teams = useMemo(() => new Map(data.teams.map((t) => [t.id, t])), [data.teams]);
  const teamIds = useMemo(() => data.teams.map((t) => t.id), [data.teams]);
  const config = useMemo(() => buildConfig(data), [data]);

  // The bracket on screen: real results, then your clicks, then the model favourite.
  const bracket = useMemo(
    () => runMajor(config, makeResolver(data.actual, picks, "favorite"), data.actual),
    [config, data.actual, picks]
  );
  // Monte Carlo over everything that isn't decided yet (what-if aware), in a
  // Web Worker so the bracket redraws instantly on every click.
  const [summary, setSummary] = useState<SimSummary | null>(null);
  const [baseSummary, setBaseSummary] = useState<SimSummary | null>(null);
  const baseRequestRef = useRef(0);
  const [busy, setBusy] = useState(true);
  const workerRef = useRef<Worker | null>(null);
  const requestRef = useRef(0);
  useEffect(() => {
    if (typeof Worker === "undefined") return;
    const w = new Worker(new URL("../../lib/major/sim.worker.ts", import.meta.url));
    workerRef.current = w;
    w.onmessage = (e: MessageEvent<{ id: number; kind: "main" | "base"; summary: SimSummary }>) => {
      if (e.data.kind === "base") {
        if (e.data.id === baseRequestRef.current) setBaseSummary(e.data.summary);
        return;
      }
      if (e.data.id !== requestRef.current) return; // a newer request is in flight
      setSummary(e.data.summary);
      setBusy(false);
    };
    return () => {
      w.terminate();
      workerRef.current = null;
    };
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    const id = ++requestRef.current;
    const timer = setTimeout(() => {
      setBusy(true);
      const w = workerRef.current;
      if (w) w.postMessage({ id, kind: "main", data, picks, sims, seed: 20261124 });
      else {
        setSummary(simulate(config, teamIds, data.actual, picks, sims, 20261124));
        setBusy(false);
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [hydrated, data, config, teamIds, picks, sims]);

  // Same simulation without any clicked results, for honest Pick'em odds.
  useEffect(() => {
    if (!hydrated) return;
    const id = ++baseRequestRef.current;
    const timer = setTimeout(() => {
      const w = workerRef.current;
      if (w) w.postMessage({ id, kind: "base", data, picks: {}, sims, seed: 20261124 });
      else setBaseSummary(simulate(config, teamIds, data.actual, {}, sims, 20261124));
    }, 120);
    return () => clearTimeout(timer);
  }, [hydrated, data, config, teamIds, sims]);

  const scheduleWhen = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of data.schedule) m.set(pairKey(s.stage, s.a, s.b), s.date);
    return m;
  }, [data.schedule]);
  const when = (match: Match) => {
    if (!hydrated || match.source !== "auto") return null;
    const d = scheduleWhen.get(match.key);
    if (!d || d.startsWith("0000")) return null;
    return new Date(d.replace(" ", "T") + "Z").toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  const gameInfo = useMemo(() => {
    const m = new Map<string, NonNullable<MajorData["games"]>[number]>();
    for (const g of data.games ?? []) m.set(pairKey(g.stage, g.a, g.b), g);
    return (match: Match) => {
      const g = m.get(match.key);
      if (!g) return null;
      const flip = g.a !== match.a;
      return { live: g.live, maps: g.maps.map((x) => (flip ? { ...x, sa: x.sb, sb: x.sa } : x)) };
    };
  }, [data.games]);
  const liveCount = (data.games ?? []).filter((g) => g.live).length;

  function onPick(match: Match, team: TeamId) {
    setPicks((prev) => {
      const next = { ...prev };
      if (match.source === "pick" && match.winner === team) delete next[match.key];
      else next[match.key] = team;
      return next;
    });
  }

  const pickCount = Object.keys(picks).length;
  const stageId: StageId | null = tab === "s1" || tab === "s2" || tab === "s3" ? tab : null;
  const stageIndex = stageId ? ["s1", "s2", "s3"].indexOf(stageId) : -1;
  const swiss = stageIndex >= 0 ? bracket.stages[stageIndex] : undefined;

  // If every match of this stage is already decided (real results or clicks),
  // conditioning on them leaves nothing to predict: use the no-clicks run.
  const stageDecided = !!swiss && swiss.rounds.every((r) => r.every((m) => m.source !== "auto"));
  const stageSummary = stageDecided && baseSummary ? baseSummary : summary;
  const stagePicks = useMemo(
    () => (stageId && stageSummary ? recommendStagePicks(stageSummary, stageId) : null),
    [stageSummary, stageId]
  );
  const odds = useMemo(() => (stageId && stageSummary ? stageOdds(stageSummary, stageId) : []), [stageSummary, stageId]);
  const playoffPicks = useMemo(() => (summary ? recommendPlayoffPicks(summary) : null), [summary]);
  const champion = useMemo(() => {
    const m = new Map<TeamId, number>();
    summary?.teams.forEach((t, i) => m.set(t, summary.reach.champion[i] / summary.sims));
    return m;
  }, [summary]);
  const stageOf = useMemo(() => {
    const m = new Map<TeamId, string>();
    for (const st of data.stages) for (const t of st.seeds) if (t) m.set(t, st.name);
    return m;
  }, [data.stages]);

  // Shared list from data/major/pickems.json (names normalised) + this browser's entries.
  const shared = useMemo(() => {
    const unknown: string[] = [];
    const list = pickems.streamers.map((st) => {
      const r = normalizeStreamer(st, data.teams);
      unknown.push(...r.unknown);
      return { ...r.streamer, local: false };
    });
    return { list, unknown: [...new Set(unknown)] };
  }, [pickems, data.teams]);
  const allStreamers = useMemo(() => [...shared.list, ...localStreamers], [shared.list, localStreamers]);
  const candidates = useMemo(() => {
    const byRating = (ids: (TeamId | null)[]) =>
      ids.filter((t): t is TeamId => !!t).sort((a, b) => (teams.get(b)?.rating ?? 0) - (teams.get(a)?.rating ?? 0));
    const [s1, s2, s3] = data.stages.map((st) => st.seeds);
    return { s1: byRating(s1), s2: byRating([...s2, ...s1]), s3: byRating([...s3, ...s2, ...s1]) };
  }, [data.stages, teams]);

  // The owner's own Pick'em (a local entry marked "me" wins over the shared one).
  const myPickem = useMemo(() => {
    if (!stageId) return null;
    const mine = allStreamers.filter((st) => st.me && st.picks[stageId]);
    return mine.find((st) => st.local) ?? mine[0] ?? null;
  }, [allStreamers, stageId]);
  const [showError, setShowError] = useState<string | null>(null);
  const baseRecommended = useMemo(
    () => (baseSummary && stageId ? recommendStagePicks(baseSummary, stageId) : null),
    [baseSummary, stageId]
  );
  const myInBracket = useMemo(() => {
    if (!myPickem || !stageId || !swiss) return false;
    const p = myPickem.picks[stageId]!;
    return swiss.standings.every((st) =>
      p.threeZero.includes(st.team)
        ? st.wins === 3 && st.losses === 0
        : p.zeroThree.includes(st.team)
          ? st.wins === 0 && st.losses === 3
          : p.advance.includes(st.team)
            ? st.wins === 3 && st.losses > 0
            : st.losses === 3 && st.wins > 0
    );
  }, [myPickem, stageId, swiss]);
  const dropStagePicks = (prev: Record<string, TeamId>, st: string) =>
    Object.fromEntries(Object.entries(prev).filter(([k]) => !k.startsWith(`${st}|`)));
  function showMyPickem() {
    if (!myPickem || !stageId || !swiss) return;
    const seeds = [...swiss.standings].sort((a, b) => a.seed - b.seed).map((st) => st.team);
    const sc = data.stages[stageIndex];
    const found = bracketForPicks(stageId, seeds, sc.allBo3, config.mapProb, myPickem.picks[stageId]!, data.actual);
    if (!found) {
      setShowError("Can't play this Pick'em into the bracket: the real results so far already rule it out (or a team in it isn't in this stage).");
      return;
    }
    setShowError(null);
    setPicks((prev) => ({ ...dropStagePicks(prev, stageId), ...found.picks }));
  }

  const pickedSet = new Set(stagePicks ? [...stagePicks.threeZero, ...stagePicks.advance, ...stagePicks.zeroThree] : []);
  const finished = data.actual.filter((a) => a.winner).length;

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-4 py-6 sm:px-6">
      <header className="flex flex-col gap-3">
        <Link href="/" className="text-sm font-medium text-[var(--accent)] hover:underline">
          &larr; CS2 Arcade
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{data.event.name}</h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Pick&apos;em simulator · {data.event.start} → {data.event.end} · Liquipedia data to {data.dataAsOf}
              {finished > 0 ? ` · ${finished} results locked in` : " · no matches finished yet"}
              {liveCount > 0 && (
                <span className="ml-2 inline-flex items-center gap-1 font-bold text-[var(--danger)]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--danger)]" />
                  {liveCount} live
                </span>
              )}
              {hydrated && (
                <span className="ml-2 text-[var(--text-tertiary)]">
                  · updated {new Date(data.generatedAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className={`text-xs font-medium text-[var(--text-tertiary)] transition-opacity ${busy ? "opacity-100" : "opacity-0"}`}>
              Simulating…
            </span>
            <label className="flex items-center gap-2 rounded-full bg-[var(--surface)] px-3 py-1.5 shadow-sm">
              <span className="text-[var(--text-secondary)]">Simulations</span>
              <select
                value={sims}
                onChange={(e) => setSims(Number(e.target.value))}
                className="bg-transparent font-semibold outline-none"
              >
                {SIM_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n.toLocaleString()}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={pickCount === 0}
              onClick={() => setPicks({})}
              className="rounded-full bg-[var(--surface)] px-3 py-1.5 font-semibold shadow-sm disabled:opacity-40"
            >
              Reset my picks{pickCount ? ` (${pickCount})` : ""}
            </button>
          </div>
        </div>
      </header>

      <nav className="flex w-fit gap-1 rounded-full bg-[var(--surface-muted)] p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
              tab === t.id ? "bg-[var(--surface)] shadow-sm" : "text-[var(--text-secondary)] hover:text-[var(--foreground)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab !== "ratings" && tab !== "streamers" && (
        <p className="text-xs text-[var(--text-secondary)]">
          Click a team to make it win; click again to undo. Unclicked matches show the model favourite (faded green) and
          every downstream pairing re-seeds by Buchholz. Percentages are series win chances from the Elo ratings.
        </p>
      )}

      {swiss && (
        <>
          <SwissView result={swiss} teams={teams} onPick={onPick} when={when} info={gameInfo} />
          {myPickem && stageId && (
            <MyPickemPanel
              me={myPickem}
              stage={stageId}
              data={data}
              teams={teams}
              base={baseSummary}
              recommended={baseRecommended}
              inBracket={myInBracket}
              onShow={showMyPickem}
              onClear={() => setPicks((prev) => dropStagePicks(prev, stageId))}
              showError={showError}
            />
          )}
          {summary ? (
            <PickemPanel
              picks={stagePicks}
              odds={odds}
              teams={teams}
              sims={summary.sims}
              note={stageDecided ? "Every match of this stage is set in the bracket, so these odds ignore your clicks for this stage." : undefined}
            />
          ) : (
            <div className="card-surface rounded-2xl p-5 text-sm text-[var(--text-secondary)]">Simulating…</div>
          )}
          <OddsTable
            title={`${TABS[stageIndex].label} odds`}
            subtitle={
              stageIndex === 0
                ? "Chance of each Swiss outcome."
                : "Chance of each outcome, including the chance the team reaches this stage at all. Recommended picks in blue."
            }
            columns={[
              ...(stageIndex > 0 ? [{ key: "inStage", label: "Plays" }] : []),
              { key: "p30", label: "3-0" },
              { key: "p3x", label: "3-1/3-2" },
              { key: "adv", label: "Advance" },
              { key: "p03", label: "0-3" },
            ]}
            rows={odds
              .slice()
              .sort((x, y) => y.adv - x.adv)
              .map((o) => ({ team: o.team, values: o as unknown as Record<string, number> }))}
            teams={teams}
            highlight={pickedSet}
          />
        </>
      )}
      {stageIndex >= 0 && !swiss && (
        <div className="card-surface rounded-2xl p-6 text-sm text-[var(--text-secondary)]">This stage can&apos;t be filled yet.</div>
      )}

      {tab === "po" && bracket.playoffs && (
        <>
          <PlayoffView result={bracket.playoffs} teams={teams} onPick={onPick} when={when} info={gameInfo} />
          {playoffPicks && (
            <div className="card-surface rounded-2xl p-5">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold">Recommended playoff picks</h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Most likely winner of each bracket slot, kept consistent (semifinal picks come from your quarterfinal picks).
                    Seeding is uncertain until Stage 3 ends, so these firm up as results come in.
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-xl font-black tabular-nums">
                    {playoffPicks.expected.toFixed(1)}
                    <span className="text-sm text-[var(--text-tertiary)]">/7</span>
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">Expected correct</div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {PLAYOFF_SLOTS.map((slot) => {
                  const id = playoffPicks.picks[slot];
                  return (
                    <div key={slot} className="flex items-center gap-2 rounded-xl bg-[var(--surface-muted)] px-3 py-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-tertiary)]">{slot}</span>
                      <TeamLogo team={teams.get(id)} size={22} />
                      <span className="text-sm font-semibold">{teams.get(id)?.short ?? id}</span>
                      <span className="text-xs tabular-nums text-[var(--text-secondary)]">{pct(playoffPicks.prob[slot])}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {summary && <OddsTable
            title="Whole-event odds"
            subtitle="Chance to reach each point of the Major."
            columns={[
              { key: "s2", label: "Stage 2" },
              { key: "s3", label: "Stage 3" },
              { key: "playoffs", label: "Playoffs" },
              { key: "sf", label: "Semis" },
              { key: "final", label: "Final" },
              { key: "champion", label: "Win" },
            ]}
            rows={summary.teams
              .map((t, i) => {
                const S = summary.sims;
                const r = summary.reach;
                const inS1 = data.stages[0].seeds.includes(t);
                return {
                  team: t,
                  values: {
                    s2: inS1 ? r.s2[i] / S : 1,
                    s3: r.s3[i] / S,
                    playoffs: r.playoffs[i] / S,
                    sf: r.sf[i] / S,
                    final: r.final[i] / S,
                    champion: r.champion[i] / S,
                  },
                };
              })
              .map((row) => (data.stages[2].seeds.includes(row.team) ? { ...row, values: { ...row.values, s2: 1 } } : row))
              .sort((x, y) => y.values.champion - x.values.champion || y.values.playoffs - x.values.playoffs)}
            teams={teams}
          />}
        </>
      )}

      {tab === "streamers" && (
        <StreamersView
          data={data}
          teams={teams}
          summary={summary}
          streamers={allStreamers}
          unknownNames={shared.unknown}
          credit={pickems.credit}
          candidates={candidates}
          onSave={(st) => saveStreamers([...localStreamers.filter((x) => x.id !== st.id), st])}
          onDelete={(id) => saveStreamers(localStreamers.filter((x) => x.id !== id))}
        />
      )}

      {tab === "ratings" && <RatingsTable data={data} champion={champion} stageOf={stageOf} />}

      <footer className="pt-2 text-center text-xs text-[var(--text-tertiary)]">
        Data from{" "}
        <a href="https://liquipedia.net/counterstrike/" className="underline" target="_blank" rel="noreferrer">
          Liquipedia
        </a>{" "}
        (CC BY-SA). Swiss pairing follows Valve&apos;s rules (record pools, Buchholz, no rematches); simulations are estimates, not betting advice.
      </footer>
    </div>
  );
}
