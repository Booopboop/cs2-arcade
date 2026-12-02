"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { players, Player } from "@/data/players";
import { generatePuzzle, ConnectionGroup } from "@/lib/connections";

const MAX_MISTAKES = 4;
const GROUP_COLORS = ["bg-emerald-700", "bg-yellow-600", "bg-sky-700", "bg-fuchsia-700"];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function playerById(id: string): Player {
  const p = players.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown player id in puzzle: ${id}`);
  return p;
}

export default function ConnectionsPage() {
  const [groups, setGroups] = useState<ConnectionGroup[] | null>(null);
  const [tiles, setTiles] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [solved, setSolved] = useState<ConnectionGroup[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [status, setStatus] = useState<"playing" | "won" | "lost">("playing");
  const [hydrated, setHydrated] = useState(false);

  function startNewPuzzle() {
    const puzzle = generatePuzzle(players);
    setGroups(puzzle);
    setTiles(shuffle(puzzle.flatMap((g) => g.playerIds)));
    setSelected([]);
    setSolved([]);
    setMistakes(0);
    setMessage(null);
    setStatus("playing");
  }

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    startNewPuzzle();
    setHydrated(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  function toggleTile(id: string) {
    if (status !== "playing") return;
    setMessage(null);
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  }

  function handleSubmit() {
    if (!groups || selected.length !== 4 || status !== "playing") return;

    const selectedSet = new Set(selected);
    const matchedGroup = groups.find(
      (g) => !solved.includes(g) && g.playerIds.every((id) => selectedSet.has(id))
    );

    if (matchedGroup) {
      const nextSolved = [...solved, matchedGroup];
      setSolved(nextSolved);
      setTiles((prev) => prev.filter((id) => !selected.includes(id)));
      setSelected([]);
      setMessage(null);
      if (nextSolved.length === 4) setStatus("won");
      return;
    }

    const oneAway = groups.some((g) => {
      const overlap = g.playerIds.filter((id) => selectedSet.has(id)).length;
      return overlap === 3;
    });
    setMessage(oneAway ? "One away!" : "Not a group.");

    const nextMistakes = mistakes + 1;
    setMistakes(nextMistakes);
    if (nextMistakes >= MAX_MISTAKES) {
      setSolved(groups);
      setTiles([]);
      setSelected([]);
      setStatus("lost");
    }
  }

  if (!hydrated || !groups) return null;

  const mistakesLeft = MAX_MISTAKES - mistakes;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center gap-6 px-4 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">
          Connections
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Find groups of 4 pro players that share something — team, nationality, role, or major count.
        </p>
        <Link href="/" className="text-sm text-[var(--accent)] hover:underline">
          &larr; All games
        </Link>
      </div>

      {status === "playing" && (
        <p className="text-sm text-[var(--text-secondary)]">
          Mistakes remaining: {"●".repeat(mistakesLeft)}
          {"○".repeat(MAX_MISTAKES - mistakesLeft)}
        </p>
      )}

      <div className="flex w-full flex-col gap-2">
        {solved.map((g, i) => (
          <div
            key={g.label}
            className={`flex flex-col items-center gap-1 rounded-lg p-3 text-center text-white ${GROUP_COLORS[i % GROUP_COLORS.length]}`}
          >
            <span className="text-xs font-bold uppercase tracking-widest">{g.label}</span>
            <span className="text-sm font-bold">
              {g.playerIds.map((id) => playerById(id).name).join(", ")}
            </span>
          </div>
        ))}

        {tiles.length > 0 && (
          <div className="grid grid-cols-4 gap-2">
            {tiles.map((id) => {
              const p = playerById(id);
              const isSelected = selected.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggleTile(id)}
                  className={`flex aspect-square min-w-0 items-center justify-center rounded-md p-1 text-center text-xs font-bold leading-tight ${
                    isSelected
                      ? "border-2 border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)]"
                      : "border border-[var(--hairline)] bg-white text-[var(--foreground)] hover:border-[var(--accent)]/50"
                  }`}
                >
                  <span className="line-clamp-3 break-words">{p.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {message && <p className="text-sm font-bold text-[var(--accent)]">{message}</p>}

      {status === "playing" && (
        <button
          type="button"
          onClick={handleSubmit}
          disabled={selected.length !== 4}
          className="rounded-lg bg-[var(--accent)] px-6 py-3 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Submit
        </button>
      )}

      {status !== "playing" && (
        <div className="card-surface flex flex-col items-center gap-3 rounded-2xl px-6 py-5 text-center">
          <p className="text-lg font-bold text-[var(--foreground)]">
            {status === "won" ? "Solved it! 🎉" : "Out of mistakes."}
          </p>
          <button
            type="button"
            onClick={startNewPuzzle}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
          >
            New Puzzle
          </button>
        </div>
      )}
    </main>
  );
}
