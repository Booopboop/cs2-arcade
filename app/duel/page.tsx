"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { players, Player } from "@/data/players";
import {
  DuelStat,
  DuelGuess,
  DUEL_STAT_LABELS,
  DUEL_STAT_SHORT_LABELS,
  randomStat,
  pickChallenger,
  evaluateDuelGuess,
} from "@/lib/duel";
import DuelCard from "@/components/DuelCard";

const BEST_STREAK_KEY = "duel:bestStreak";

function loadBestStreak(): number {
  if (typeof window === "undefined") return 0;
  const raw = window.localStorage.getItem(BEST_STREAK_KEY);
  return raw ? parseInt(raw, 10) || 0 : 0;
}

function saveBestStreak(value: number) {
  window.localStorage.setItem(BEST_STREAK_KEY, String(value));
}

export default function DuelPage() {
  const [current, setCurrent] = useState<Player | null>(null);
  const [challenger, setChallenger] = useState<Player | null>(null);
  const [stat, setStat] = useState<DuelStat>("age");
  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [phase, setPhase] = useState<"guessing" | "revealed">("guessing");
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null);
  const [hydrated, setHydrated] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const a = pickChallenger(players, []);
    const b = pickChallenger(players, [a.id]);
    setCurrent(a);
    setChallenger(b);
    setUsedIds([a.id, b.id]);
    setStat(randomStat());
    setBestStreak(loadBestStreak());
    setHydrated(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  function handleGuess(guess: DuelGuess) {
    if (!current || !challenger || phase !== "guessing") return;
    const correct = evaluateDuelGuess(current, challenger, stat, guess);
    setLastCorrect(correct);
    setPhase("revealed");
    if (correct) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      if (nextStreak > bestStreak) {
        setBestStreak(nextStreak);
        saveBestStreak(nextStreak);
      }
    }
  }

  function handleNext() {
    if (!challenger) return;
    const remaining = players.length - usedIds.length;
    const baseUsed = remaining <= 1 ? [challenger.id] : usedIds;
    const next = pickChallenger(players, baseUsed);
    setCurrent(challenger);
    setChallenger(next);
    setUsedIds([...baseUsed, next.id]);
    setStat(randomStat());
    setPhase("guessing");
    setLastCorrect(null);
  }

  function handleNewGame() {
    const a = pickChallenger(players, []);
    const b = pickChallenger(players, [a.id]);
    setCurrent(a);
    setChallenger(b);
    setUsedIds([a.id, b.id]);
    setStat(randomStat());
    setStreak(0);
    setPhase("guessing");
    setLastCorrect(null);
  }

  if (!hydrated || !current || !challenger) return null;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center gap-6 px-4 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">
          Stat Duel
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Guess whether the next pro is higher or lower than the current one. Keep the streak alive.
        </p>
        <Link href="/" className="text-sm text-[var(--accent)] hover:underline">
          &larr; All games
        </Link>
      </div>

      <div className="flex items-center gap-6">
        <p className="text-lg font-bold text-[var(--foreground)]">Streak: {streak}</p>
        <p className="text-sm text-[var(--text-secondary)]">Best: {bestStreak}</p>
      </div>

      <p className="text-sm uppercase tracking-widest text-[var(--text-secondary)]">
        Who is <span className="text-[var(--accent)]">{DUEL_STAT_LABELS[stat]}</span>?
      </p>

      <div className="grid w-full grid-cols-2 gap-4">
        <DuelCard
          name={current.name}
          team={current.team}
          value={current[stat]}
          statLabel={DUEL_STAT_SHORT_LABELS[stat]}
          revealed
        />
        <DuelCard
          name={challenger.name}
          team={challenger.team}
          value={challenger[stat]}
          statLabel={DUEL_STAT_SHORT_LABELS[stat]}
          revealed={phase === "revealed"}
          highlight={phase === "revealed" ? (lastCorrect ? "correct" : "incorrect") : undefined}
        />
      </div>

      {phase === "guessing" ? (
        <div className="flex w-full max-w-sm gap-3">
          <button
            type="button"
            onClick={() => handleGuess("higher")}
            className="flex-1 rounded-lg bg-[var(--accent)] py-3 font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
          >
            Higher &uarr;
          </button>
          <button
            type="button"
            onClick={() => handleGuess("lower")}
            className="flex-1 rounded-lg bg-[var(--accent)] py-3 font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
          >
            Lower &darr;
          </button>
        </div>
      ) : lastCorrect ? (
        <button
          type="button"
          onClick={handleNext}
          className="rounded-lg bg-[var(--accent)] px-6 py-3 font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
        >
          Next &rarr;
        </button>
      ) : (
        <div className="card-surface flex flex-col items-center gap-3 rounded-2xl px-6 py-5 text-center">
          <p className="text-lg font-bold text-[var(--foreground)]">Streak over! You got {streak} right.</p>
          <button
            type="button"
            onClick={handleNewGame}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
          >
            New Game
          </button>
        </div>
      )}
    </main>
  );
}
