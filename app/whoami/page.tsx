"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { players, Player } from "@/data/players";
import { HINTS, HintKey, pickTarget } from "@/lib/whoami";

export default function WhoAmIPage() {
  const [target, setTarget] = useState<Player | null>(null);
  const [revealed, setRevealed] = useState<HintKey[]>([]);
  const [guessCount, setGuessCount] = useState(0);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"playing" | "won">("playing");
  const [hydrated, setHydrated] = useState(false);

  function startNewGame() {
    setTarget((prev) => pickTarget(players, prev?.id));
    setRevealed([]);
    setGuessCount(0);
    setInput("");
    setError(null);
    setStatus("playing");
  }

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setTarget(pickTarget(players));
    setHydrated(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  function handleReveal(key: HintKey) {
    if (status !== "playing" || revealed.includes(key)) return;
    setRevealed((prev) => [...prev, key]);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!target || status !== "playing") return;
    const name = input.trim();
    if (!name) return;

    setGuessCount((c) => c + 1);

    if (name.toLowerCase() === target.name.toLowerCase()) {
      setStatus("won");
      setError(null);
      return;
    }

    const isRealPlayer = players.some((p) => p.name.toLowerCase() === name.toLowerCase());
    setError(isRealPlayer ? "Not this player — try again." : "Not a recognized CS2 pro player.");
    setInput("");
  }

  if (!hydrated || !target) return null;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center gap-6 px-4 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">
          Who Am I?
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Reveal hints one at a time, then guess the pro player. Fewer hints and guesses is better.
        </p>
        <Link href="/" className="text-sm text-[var(--accent)] hover:underline">
          &larr; All games
        </Link>
      </div>

      <p className="text-sm text-[var(--text-secondary)]">
        Hints used: {revealed.length}/{HINTS.length} &middot; Guesses: {guessCount}
      </p>

      <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
        {HINTS.map((hint) => {
          const isRevealed = revealed.includes(hint.key);
          return (
            <button
              key={hint.key}
              type="button"
              onClick={() => handleReveal(hint.key)}
              disabled={isRevealed || status !== "playing"}
              className={`flex flex-col items-center gap-1 rounded-lg border p-3 text-center ${
                isRevealed
                  ? "border-[var(--accent)]/40 bg-white"
                  : "border-[var(--hairline)] bg-white hover:border-[var(--accent)]/50"
              }`}
            >
              <span className="text-xs font-bold uppercase tracking-widest text-[var(--text-secondary)]">
                {hint.label}
              </span>
              <span className="text-lg font-black text-[var(--foreground)]">
                {isRevealed ? hint.reveal(target) : "?"}
              </span>
            </button>
          );
        })}
      </div>

      {status === "playing" ? (
        <>
          <form onSubmit={handleSubmit} className="flex w-full max-w-sm gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setError(null);
              }}
              placeholder="who is it?"
              className="w-full rounded-xl border border-[var(--hairline)] bg-white px-4 py-3 text-[var(--foreground)] placeholder:text-[var(--text-tertiary)] outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
            />
            <button
              type="submit"
              className="rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
            >
              Go
            </button>
          </form>
          {error && <p className="text-sm font-bold text-[var(--danger)]">{error}</p>}
        </>
      ) : (
        <div className="card-surface flex flex-col items-center gap-3 rounded-2xl px-6 py-5 text-center">
          <p className="text-lg font-bold text-[var(--foreground)]">
            It was <span className="text-[var(--accent)]">{target.name}</span>! Solved with{" "}
            {revealed.length} hint{revealed.length === 1 ? "" : "s"} and {guessCount} guess
            {guessCount === 1 ? "" : "es"}.
          </p>
          <button
            type="button"
            onClick={startNewGame}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
          >
            New Player
          </button>
        </div>
      )}
    </main>
  );
}
