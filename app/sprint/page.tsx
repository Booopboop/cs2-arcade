"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { players, Player } from "@/data/players";

const DURATION = 60;
const BEST_KEY = "sprint:best";

function loadBest(): number {
  if (typeof window === "undefined") return 0;
  const raw = window.localStorage.getItem(BEST_KEY);
  return raw ? parseInt(raw, 10) || 0 : 0;
}

function saveBest(value: number) {
  window.localStorage.setItem(BEST_KEY, String(value));
}

function playerById(id: string): Player {
  const p = players.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown player id: ${id}`);
  return p;
}

export default function SprintPage() {
  const [status, setStatus] = useState<"idle" | "playing" | "finished">("idle");
  const [timeLeft, setTimeLeft] = useState(DURATION);
  const [input, setInput] = useState("");
  const [found, setFound] = useState<string[]>([]);
  const [best, setBest] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const foundRef = useRef<string[]>([]);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setBest(loadBest());
    setHydrated(true);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  function finishRound() {
    setStatus("finished");
    const finalCount = foundRef.current.length;
    setBest((b) => {
      if (finalCount > b) {
        saveBest(finalCount);
        return finalCount;
      }
      return b;
    });
  }

  function handleStart() {
    setStatus("playing");
    setTimeLeft(DURATION);
    setInput("");
    setFound([]);
    foundRef.current = [];
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          finishRound();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (status !== "playing") return;
    const name = input.trim();
    if (!name) return;
    const match = players.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (match && !found.includes(match.id)) {
      const next = [...found, match.id];
      foundRef.current = next;
      setFound(next);
    }
    setInput("");
  }

  if (!hydrated) return null;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center gap-6 px-4 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">
          Name Sprint
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Name as many CS2 pro players as you can in {DURATION} seconds.
        </p>
        <Link href="/" className="text-sm text-[var(--accent)] hover:underline">
          &larr; All games
        </Link>
      </div>

      {status === "idle" && (
        <div className="card-surface flex flex-col items-center gap-3 rounded-2xl px-6 py-5 text-center">
          <p className="text-sm text-[var(--text-secondary)]">Best: {best}</p>
          <button
            type="button"
            onClick={handleStart}
            className="rounded-lg bg-[var(--accent)] px-6 py-3 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
          >
            Start
          </button>
        </div>
      )}

      {status === "playing" && (
        <>
          <p className="text-2xl font-black text-[var(--accent)]">{timeLeft}s</p>
          <p className="text-sm text-[var(--text-secondary)]">Found: {found.length}</p>

          <form onSubmit={handleSubmit} className="flex w-full max-w-sm gap-2">
            <input
              type="text"
              value={input}
              autoFocus
              onChange={(e) => setInput(e.target.value)}
              placeholder="type a pro player..."
              className="w-full rounded-xl border border-[var(--hairline)] bg-white px-4 py-3 text-[var(--foreground)] placeholder:text-[var(--text-tertiary)] outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
            />
            <button
              type="submit"
              className="rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
            >
              Go
            </button>
          </form>

          <div className="flex w-full flex-wrap gap-2">
            {found.map((id) => (
              <span key={id} className="rounded-md bg-[var(--success)] px-2.5 py-1 text-sm font-bold text-white">
                {playerById(id).name}
              </span>
            ))}
          </div>
        </>
      )}

      {status === "finished" && (
        <div className="card-surface flex flex-col items-center gap-3 rounded-2xl px-6 py-5 text-center">
          <p className="text-lg font-bold text-[var(--foreground)]">
            Time&apos;s up! You named {found.length} player{found.length === 1 ? "" : "s"}.
          </p>
          <p className="text-sm text-[var(--text-secondary)]">Best: {best}</p>
          <button
            type="button"
            onClick={handleStart}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
          >
            Play Again
          </button>
        </div>
      )}
    </main>
  );
}
