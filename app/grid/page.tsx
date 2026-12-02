"use client";

import { Fragment, FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { players, Player } from "@/data/players";
import { generateGrid, isValidCellAnswer, Grid } from "@/lib/grid";

export default function GridPage() {
  const [grid, setGrid] = useState<Grid | null>(null);
  const [cells, setCells] = useState<(Player | null)[]>(Array(9).fill(null));
  const [activeCell, setActiveCell] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setGrid(generateGrid(players));
    setHydrated(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  function handleNewGrid() {
    setGrid(generateGrid(players));
    setCells(Array(9).fill(null));
    setActiveCell(null);
    setInput("");
    setError(null);
  }

  function handleCellClick(index: number) {
    if (cells[index]) return;
    setActiveCell(index);
    setInput("");
    setError(null);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (activeCell === null || !grid) return;
    const name = input.trim();
    if (!name) return;

    const match = players.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (!match) {
      setError("Not a recognized CS2 pro player.");
      return;
    }
    if (cells.some((c) => c?.id === match.id)) {
      setError(`${match.name} is already used in this grid.`);
      return;
    }
    const row = grid.rows[Math.floor(activeCell / 3)];
    const col = grid.cols[activeCell % 3];
    if (!isValidCellAnswer(match, row, col)) {
      setError(`${match.name} doesn't fit both ${row.label} and ${col.label}.`);
      return;
    }

    const next = [...cells];
    next[activeCell] = match;
    setCells(next);
    setActiveCell(null);
    setInput("");
    setError(null);
  }

  if (!hydrated || !grid) return null;

  const filledCount = cells.filter(Boolean).length;
  const complete = filledCount === 9;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center gap-6 px-4 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">
          Immaculate Grid
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Fill all 9 cells with a pro player matching both the row and column — no repeats, no hints.
        </p>
        <Link href="/" className="text-sm text-[var(--accent)] hover:underline">
          &larr; All games
        </Link>
      </div>

      <p className="text-sm text-[var(--text-secondary)]">{filledCount}/9 filled</p>

      <div className="grid w-full grid-cols-[minmax(0,0.8fr)_repeat(3,minmax(0,1fr))] gap-1.5">
        <div />
        {grid.cols.map((c, i) => (
          <div
            key={i}
            className="flex items-center justify-center rounded-md bg-[var(--surface-header)] p-2 text-center text-[11px] font-bold uppercase leading-tight text-[var(--text-secondary)]"
          >
            <span className="line-clamp-2 break-words">{c.label}</span>
          </div>
        ))}

        {grid.rows.map((r, rowIdx) => (
          <Fragment key={rowIdx}>
            <div className="flex items-center justify-center rounded-md bg-[var(--surface-header)] p-2 text-center text-[11px] font-bold uppercase leading-tight text-[var(--text-secondary)]">
              <span className="line-clamp-2 break-words">{r.label}</span>
            </div>
            {grid.cols.map((_, colIdx) => {
              const index = rowIdx * 3 + colIdx;
              const filled = cells[index];
              const isActive = activeCell === index;
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => handleCellClick(index)}
                  disabled={!!filled}
                  className={`flex aspect-square min-w-0 flex-col items-center justify-center rounded-md p-1 text-center text-xs font-bold leading-tight ${
                    filled
                      ? "bg-[var(--success)] text-white"
                      : isActive
                      ? "border-2 border-[var(--accent)] bg-white text-[var(--accent)]"
                      : "border border-[var(--hairline)] bg-white text-[var(--text-tertiary)] hover:border-[var(--accent)]/50"
                  }`}
                >
                  <span className="line-clamp-3 break-words">
                    {filled ? filled.name : isActive ? "?" : ""}
                  </span>
                </button>
              );
            })}
          </Fragment>
        ))}
      </div>

      {!complete && activeCell !== null && (
        <form onSubmit={handleSubmit} className="flex w-full max-w-sm gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setError(null);
            }}
            placeholder="any pro player..."
            className="w-full rounded-xl border border-[var(--hairline)] bg-white px-4 py-3 text-[var(--foreground)] placeholder:text-[var(--text-tertiary)] outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
            autoFocus
          />
          <button
            type="submit"
            className="rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
          >
            Go
          </button>
        </form>
      )}

      {error && <p className="text-sm font-bold text-[var(--danger)]">{error}</p>}

      {complete && (
        <div className="card-surface flex flex-col items-center gap-3 rounded-2xl px-6 py-5 text-center">
          <p className="text-lg font-bold text-[var(--foreground)]">Immaculate! You filled the whole grid.</p>
        </div>
      )}

      <button
        type="button"
        onClick={handleNewGrid}
        className="rounded-lg border border-[var(--hairline)] px-4 py-2 text-sm font-bold uppercase text-[var(--text-secondary)] hover:bg-white"
      >
        New Grid
      </button>
    </main>
  );
}
