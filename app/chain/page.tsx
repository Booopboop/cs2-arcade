"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { players, Player } from "@/data/players";
import { firstLetter, lastLetter } from "@/lib/chain";

type Turn = 1 | 2;

export default function ChainPage() {
  const [chain, setChain] = useState<Player[]>([]);
  const [turn, setTurn] = useState<Turn>(1);
  const [status, setStatus] = useState<"playing" | "finished">("playing");
  const [loser, setLoser] = useState<Turn | null>(null);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const previous = chain[chain.length - 1] ?? null;
  const requiredLetter = previous ? lastLetter(previous.name) : null;
  const usedIds = chain.map((p) => p.id);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const name = input.trim();
    if (!name) return;

    const match = players.find((p) => p.name.toLowerCase() === name.toLowerCase());

    if (!match) {
      setError("Not a recognized CS2 pro player.");
      return;
    }
    if (usedIds.includes(match.id)) {
      setError(`${match.name} was already used.`);
      return;
    }
    if (requiredLetter && firstLetter(match.name) !== requiredLetter) {
      setError(`Name must start with ${requiredLetter}.`);
      return;
    }

    setChain([...chain, match]);
    setTurn(turn === 1 ? 2 : 1);
    setInput("");
    setError(null);
  }

  function handleStuck() {
    setStatus("finished");
    setLoser(turn);
  }

  function handleReset() {
    setChain([]);
    setTurn(1);
    setStatus("playing");
    setLoser(null);
    setInput("");
    setError(null);
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center gap-6 px-4 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">
          Frag Chain
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Pass the device back and forth. Each new pro player&apos;s name must
          start with the last letter of the one before it &mdash; no repeats,
          no hints, you have to know it.
        </p>
        <Link href="/" className="text-sm text-[var(--accent)] hover:underline">
          &larr; All games
        </Link>
      </div>

      {status === "playing" ? (
        <>
          <p className="text-lg font-bold text-[var(--foreground)]">
            Player {turn}&apos;s turn
            {requiredLetter && (
              <span className="text-[var(--text-secondary)]">
                {" "}
                &mdash; name must start with{" "}
                <span className="text-[var(--accent)]">{requiredLetter}</span>
              </span>
            )}
          </p>

          <form onSubmit={handleSubmit} className="flex w-full gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setError(null);
              }}
              placeholder={
                requiredLetter ? `a player starting with ${requiredLetter}...` : "any pro player..."
              }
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
            onClick={handleStuck}
            className="rounded-lg border border-[var(--hairline)] px-4 py-2 text-sm font-bold uppercase text-[var(--text-secondary)] hover:bg-white"
          >
            I&apos;m stuck
          </button>
        </>
      ) : (
        <div className="card-surface flex flex-col items-center gap-3 rounded-2xl px-6 py-5 text-center">
          <p className="text-lg font-bold text-[var(--foreground)]">
            Player {loser} got stuck! Player {loser === 1 ? 2 : 1} wins with a
            chain of {chain.length}.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
          >
            New Chain
          </button>
        </div>
      )}

      {chain.length > 0 && (
        <div className="flex w-full flex-wrap items-center justify-center gap-2">
          {chain.map((p, i) => (
            <span key={p.id} className="flex items-center gap-2">
              <span className="rounded-md bg-[var(--surface-muted)] px-3 py-1.5 text-sm font-bold text-[var(--foreground)]">
                {p.name}
              </span>
              {i < chain.length - 1 && <span className="text-[var(--text-tertiary)]">&rarr;</span>}
            </span>
          ))}
        </div>
      )}
    </main>
  );
}
