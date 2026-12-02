"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { players, Player } from "@/data/players";
import { buildClue, pickTarget, EmojiClue } from "@/lib/emojiclue";

export default function EmojiCluePage() {
  const [target, setTarget] = useState<Player | null>(null);
  const [clue, setClue] = useState<EmojiClue | null>(null);
  const [guessCount, setGuessCount] = useState(0);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"playing" | "won">("playing");
  const [hydrated, setHydrated] = useState(false);

  function startNewGame() {
    setTarget((prev) => {
      const next = pickTarget(players, prev?.id);
      setClue(buildClue(next));
      return next;
    });
    setGuessCount(0);
    setInput("");
    setError(null);
    setStatus("playing");
  }

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const t = pickTarget(players);
    setTarget(t);
    setClue(buildClue(t));
    setHydrated(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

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

  if (!hydrated || !target || !clue) return null;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center gap-6 px-4 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">
          Emoji Clue
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Flag, role, and team initials — guess the pro player.
        </p>
        <Link href="/" className="text-sm text-[var(--accent)] hover:underline">
          &larr; All games
        </Link>
      </div>

      <div className="card-surface flex items-center gap-4 rounded-2xl px-8 py-6 text-5xl">
        <span>{clue.flag}</span>
        <span>{clue.role}</span>
        <span className="text-2xl font-black text-[var(--accent)]">{clue.teamInitials}</span>
      </div>

      <p className="text-sm text-[var(--text-secondary)]">Guesses: {guessCount}</p>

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
            It was <span className="text-[var(--accent)]">{target.name}</span>! Solved in {guessCount}{" "}
            guess{guessCount === 1 ? "" : "es"}.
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
