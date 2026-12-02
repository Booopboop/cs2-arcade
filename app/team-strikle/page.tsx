"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { players } from "@/data/players";
import { buildTeamProfiles, compareTeamGuess, TeamProfile, TeamGuessResult } from "@/lib/teams";
import { dailyIndex, todayDateKey } from "@/lib/daily";
import ModeToggle, { GameMode } from "@/components/ModeToggle";

const MAX_GUESSES = 8;
const teams = buildTeamProfiles(players);

function getDailyTeam(date: Date): TeamProfile {
  return teams[dailyIndex(date, teams.length)];
}

function getRandomTeam(excludeId?: string): TeamProfile {
  const candidates = excludeId ? teams.filter((t) => t.id !== excludeId) : teams;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

interface DailySave {
  dateKey: string;
  targetId: string;
  guessIds: string[];
  status: "playing" | "won" | "lost";
}

function loadDailySave(): DailySave | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(`teamstrikle:daily:${todayDateKey()}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DailySave;
  } catch {
    return null;
  }
}

function saveDailySave(save: DailySave) {
  window.localStorage.setItem(`teamstrikle:daily:${save.dateKey}`, JSON.stringify(save));
}

function TeamSearch({
  guessedIds,
  disabled,
  onGuess,
}: {
  guessedIds: string[];
  disabled: boolean;
  onGuess: (team: TeamProfile) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return teams
      .filter((t) => !guessedIds.includes(t.id))
      .filter((t) => t.name.toLowerCase().includes(q))
      .slice(0, 8);
  }, [query, guessedIds]);

  function handleSelect(team: TeamProfile) {
    onGuess(team);
    setQuery("");
    setOpen(false);
  }

  return (
    <div className="relative w-full">
      <div className="flex items-center gap-3 rounded-xl border border-[var(--hairline)] bg-white px-4 py-3 focus-within:ring-2 focus-within:ring-[var(--accent)]/30">
        <span className="text-[var(--accent)]">&#128269;</span>
        <input
          type="text"
          value={query}
          disabled={disabled}
          placeholder={disabled ? "Game over" : "ah... try another team"}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          className="w-full bg-transparent text-[var(--foreground)] placeholder:text-[var(--text-tertiary)] outline-none disabled:cursor-not-allowed"
        />
      </div>
      {open && matches.length > 0 && (
        <ul className="card-surface absolute z-10 mt-1 w-full overflow-hidden rounded-xl">
          {matches.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => handleSelect(t)}
                className="flex w-full items-center justify-between px-4 py-2 text-left text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
              >
                <span className="font-semibold">{t.name}</span>
                <span className="text-sm text-[var(--text-secondary)]">{t.region}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Arrow({ direction }: { direction: "match" | "higher" | "lower" }) {
  if (direction === "match") return null;
  return <span className="ml-1">{direction === "higher" ? "↑" : "↓"}</span>;
}

function Cell({ children, match }: { children: React.ReactNode; match: boolean }) {
  return (
    <div
      className={`flex h-16 min-w-0 flex-1 items-center justify-center overflow-hidden rounded-md px-1 text-center text-xs font-bold leading-tight sm:text-sm ${
        match ? "bg-[var(--success)] text-white" : "bg-[var(--surface-muted)] text-[var(--foreground)]"
      }`}
    >
      <span className="line-clamp-2 break-words">{children}</span>
    </div>
  );
}

function TeamGuessRow({ result }: { result: TeamGuessResult }) {
  const { team, region, playerCount, avgAge, totalMajors } = result;
  return (
    <div className="flex gap-2">
      <Cell match={result.correct}>{team.name}</Cell>
      <Cell match={region === "match"}>{team.region}</Cell>
      <Cell match={avgAge === "match"}>
        {team.avgAge}
        <Arrow direction={avgAge} />
      </Cell>
      <Cell match={playerCount === "match"}>
        {team.playerCount}
        <Arrow direction={playerCount} />
      </Cell>
      <Cell match={totalMajors === "match"}>
        {team.totalMajors}
        <Arrow direction={totalMajors} />
      </Cell>
    </div>
  );
}

export default function TeamStriklePage() {
  const [mode, setMode] = useState<GameMode>("daily");
  const [target, setTarget] = useState<TeamProfile | null>(null);
  const [guesses, setGuesses] = useState<TeamProfile[]>([]);
  const [status, setStatus] = useState<"playing" | "won" | "lost">("playing");
  const [hydrated, setHydrated] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (mode === "daily") {
      const dailyTeam = getDailyTeam(new Date());
      const saved = loadDailySave();
      if (saved && saved.targetId === dailyTeam.id) {
        setTarget(dailyTeam);
        setGuesses(
          saved.guessIds
            .map((id) => teams.find((t) => t.id === id))
            .filter((t): t is TeamProfile => Boolean(t))
        );
        setStatus(saved.status);
      } else {
        setTarget(dailyTeam);
        setGuesses([]);
        setStatus("playing");
      }
    } else {
      setTarget(getRandomTeam());
      setGuesses([]);
      setStatus("playing");
    }
    setHydrated(true);
  }, [mode]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const results: TeamGuessResult[] = useMemo(() => {
    if (!target) return [];
    return guesses.map((g) => compareTeamGuess(g, target));
  }, [guesses, target]);

  function handleGuess(guess: TeamProfile) {
    if (!target || status !== "playing") return;
    const nextGuesses = [...guesses, guess];
    const correct = guess.id === target.id;
    const nextStatus: "playing" | "won" | "lost" = correct
      ? "won"
      : nextGuesses.length >= MAX_GUESSES
      ? "lost"
      : "playing";

    setGuesses(nextGuesses);
    setStatus(nextStatus);

    if (mode === "daily") {
      saveDailySave({
        dateKey: todayDateKey(),
        targetId: target.id,
        guessIds: nextGuesses.map((g) => g.id),
        status: nextStatus,
      });
    }
  }

  function handleNewGame() {
    setTarget(getRandomTeam(target?.id));
    setGuesses([]);
    setStatus("playing");
  }

  if (!hydrated || !target) return null;

  const guessedIds = guesses.map((g) => g.id);
  const guessesLeft = MAX_GUESSES - guesses.length;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center gap-6 px-4 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">
          Team Strikle
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Guess the CS2 team. Region, average age, roster size, and total major appearances
          narrow it down after every guess.
        </p>
        <Link href="/" className="text-sm text-[var(--accent)] hover:underline">
          &larr; All games
        </Link>
      </div>

      <ModeToggle mode={mode} onChange={setMode} />

      <div className="w-full">
        <TeamSearch guessedIds={guessedIds} disabled={status !== "playing"} onGuess={handleGuess} />
      </div>

      {status === "playing" && (
        <p className="text-sm text-[var(--text-secondary)]">
          {guessesLeft} guess{guessesLeft === 1 ? "" : "es"} left
        </p>
      )}

      {status !== "playing" && (
        <div className="card-surface flex flex-col items-center gap-3 rounded-2xl px-6 py-5 text-center">
          <p className="text-lg font-bold text-[var(--foreground)]">
            {status === "won" ? "You got it! 🎉" : "Out of guesses."} The team was{" "}
            <span className="text-[var(--accent)]">{target.name}</span>.
          </p>
          {mode === "practice" ? (
            <button
              type="button"
              onClick={handleNewGame}
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
            >
              New Game
            </button>
          ) : (
            <p className="text-sm text-[var(--text-secondary)]">Come back tomorrow for a new daily team.</p>
          )}
        </div>
      )}

      {results.length > 0 && (
        <div className="w-full overflow-x-auto">
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              {["NAME", "REGION", "AVG AGE", "PLAYERS", "MAJORS"].map((h) => (
                <div
                  key={h}
                  className="min-w-0 flex-1 rounded-md bg-[var(--surface-header)] px-1 py-2 text-center text-xs font-bold tracking-wide text-[var(--text-secondary)] sm:text-sm"
                >
                  {h}
                </div>
              ))}
            </div>
            {[...results].reverse().map((r) => (
              <TeamGuessRow key={r.team.id} result={r} />
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
