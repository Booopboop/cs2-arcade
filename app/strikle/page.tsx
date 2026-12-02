"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { players, Player } from "@/data/players";
import {
  compareGuess,
  getDailyTarget,
  getRandomTarget,
  GuessResult,
  todayDateKey,
} from "@/lib/game";
import SearchAutocomplete from "@/components/SearchAutocomplete";
import GuessTable from "@/components/GuessTable";
import ModeToggle, { GameMode } from "@/components/ModeToggle";
import GameStatusBanner from "@/components/GameStatusBanner";

const MAX_GUESSES = 8;

interface DailySave {
  dateKey: string;
  targetId: string;
  guessIds: string[];
  status: "playing" | "won" | "lost";
}

function loadDailySave(): DailySave | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(`strikle:daily:${todayDateKey()}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DailySave;
  } catch {
    return null;
  }
}

function saveDailySave(save: DailySave) {
  window.localStorage.setItem(`strikle:daily:${save.dateKey}`, JSON.stringify(save));
}

export default function StriklePage() {
  const [mode, setMode] = useState<GameMode>("daily");
  const [target, setTarget] = useState<Player | null>(null);
  const [guesses, setGuesses] = useState<Player[]>([]);
  const [status, setStatus] = useState<"playing" | "won" | "lost">("playing");
  const [hydrated, setHydrated] = useState(false);

  // Initialize / restore whenever mode changes. This syncs component state
  // with external systems (localStorage, wall-clock date) that aren't
  // available during server render, so it can't be computed inline.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (mode === "daily") {
      const dailyTarget = getDailyTarget(new Date(), players);
      const saved = loadDailySave();
      if (saved && saved.targetId === dailyTarget.id) {
        setTarget(dailyTarget);
        setGuesses(
          saved.guessIds
            .map((id) => players.find((p) => p.id === id))
            .filter((p): p is Player => Boolean(p))
        );
        setStatus(saved.status);
      } else {
        setTarget(dailyTarget);
        setGuesses([]);
        setStatus("playing");
      }
    } else {
      setTarget(getRandomTarget(players));
      setGuesses([]);
      setStatus("playing");
    }
    setHydrated(true);
  }, [mode]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const results: GuessResult[] = useMemo(() => {
    if (!target) return [];
    return guesses.map((g) => compareGuess(g, target));
  }, [guesses, target]);

  function handleGuess(guess: Player) {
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
    setTarget(getRandomTarget(players, target?.id));
    setGuesses([]);
    setStatus("playing");
  }

  if (!hydrated || !target) {
    return null;
  }

  const guessedIds = guesses.map((g) => g.id);
  const guessesLeft = MAX_GUESSES - guesses.length;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center gap-6 px-4 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">
          CS2 Strikle
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Guess the CS2 pro player. Team, nationality, age, role, and major
          appearances narrow it down after every guess.
        </p>
        <Link href="/" className="text-sm text-[var(--accent)] hover:underline">
          &larr; All games
        </Link>
      </div>

      <ModeToggle mode={mode} onChange={setMode} />

      <div className="w-full">
        <SearchAutocomplete
          players={players}
          guessedIds={guessedIds}
          disabled={status !== "playing"}
          onGuess={handleGuess}
        />
      </div>

      {status === "playing" && (
        <p className="text-sm text-[var(--text-secondary)]">
          {guessesLeft} guess{guessesLeft === 1 ? "" : "es"} left
        </p>
      )}

      {status !== "playing" && (
        <GameStatusBanner
          status={status}
          target={target}
          mode={mode}
          onNewGame={handleNewGame}
        />
      )}

      {results.length > 0 && (
        <div className="w-full overflow-x-auto">
          <GuessTable results={[...results].reverse()} />
        </div>
      )}
    </main>
  );
}
