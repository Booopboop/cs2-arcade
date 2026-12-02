"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { players, Player } from "@/data/players";
import { pickTeam, getRoster } from "@/lib/roster";

export default function RosterRecallPage() {
  const [team, setTeam] = useState<string | null>(null);
  const [roster, setRoster] = useState<Player[]>([]);
  const [found, setFound] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"playing" | "won" | "gaveUp">("playing");
  const [hydrated, setHydrated] = useState(false);

  function startNewGame() {
    setTeam((prev) => {
      const next = pickTeam(players, prev ?? undefined);
      setRoster(getRoster(players, next));
      return next;
    });
    setFound([]);
    setInput("");
    setError(null);
    setStatus("playing");
  }

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const t = pickTeam(players);
    setTeam(t);
    setRoster(getRoster(players, t));
    setHydrated(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (status !== "playing") return;
    const name = input.trim();
    if (!name) return;

    const match = roster.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (!match) {
      const isRealPlayer = players.some((p) => p.name.toLowerCase() === name.toLowerCase());
      setError(isRealPlayer ? `Not on ${team}.` : "Not a recognized CS2 pro player.");
      return;
    }
    if (found.includes(match.id)) {
      setError(`${match.name} already found.`);
      return;
    }

    const nextFound = [...found, match.id];
    setFound(nextFound);
    setInput("");
    setError(null);
    if (nextFound.length === roster.length) setStatus("won");
  }

  function handleGiveUp() {
    setStatus("gaveUp");
  }

  if (!hydrated || !team) return null;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center gap-6 px-4 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">
          Roster Recall
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Name every player on the roster. No hints.
        </p>
        <Link href="/" className="text-sm text-[var(--accent)] hover:underline">
          &larr; All games
        </Link>
      </div>

      <p className="text-lg font-bold text-[var(--foreground)]">{team}</p>
      <p className="text-sm text-[var(--text-secondary)]">
        {found.length}/{roster.length} found
      </p>

      <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3">
        {roster.map((p) => {
          const isFound = found.includes(p.id);
          const revealed = isFound || status !== "playing";
          return (
            <div
              key={p.id}
              className={`flex h-14 items-center justify-center rounded-md px-2 text-center text-sm font-bold leading-tight ${
                isFound
                  ? "bg-[var(--success)] text-white"
                  : status !== "playing"
                  ? "border border-[var(--danger)]/60 bg-white text-[var(--danger)]"
                  : "border border-[var(--hairline)] bg-white text-[var(--text-tertiary)]"
              }`}
            >
              {revealed ? p.name : "?"}
            </div>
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
              placeholder="any player on this roster..."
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
          <button
            type="button"
            onClick={handleGiveUp}
            className="rounded-lg border border-[var(--hairline)] px-4 py-2 text-sm font-bold uppercase text-[var(--text-secondary)] hover:bg-white"
          >
            Give Up
          </button>
        </>
      ) : (
        <div className="card-surface flex flex-col items-center gap-3 rounded-2xl px-6 py-5 text-center">
          <p className="text-lg font-bold text-[var(--foreground)]">
            {status === "won"
              ? "Full roster! 🎉"
              : `Found ${found.length}/${roster.length}.`}
          </p>
          <button
            type="button"
            onClick={startNewGame}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
          >
            New Team
          </button>
        </div>
      )}
    </main>
  );
}
