"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { players } from "@/data/players";
import { generateRound, OddOneOutRound } from "@/lib/oddoneout";

const ROUND_COUNT = 10;

export default function OddOneOutPage() {
  const [round, setRound] = useState<OddOneOutRound | null>(null);
  const [roundNum, setRoundNum] = useState(1);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  function startNewGame() {
    setRound(generateRound(players));
    setRoundNum(1);
    setScore(0);
    setSelected(null);
  }

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    startNewGame();
    setHydrated(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  if (!hydrated || !round) return null;

  const finished = roundNum > ROUND_COUNT;

  function handleSelect(playerId: string) {
    if (selected !== null || !round) return;
    setSelected(playerId);
    if (playerId === round.oddPlayerId) setScore((s) => s + 1);
  }

  function handleNext() {
    setRound(generateRound(players));
    setRoundNum((n) => n + 1);
    setSelected(null);
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center gap-6 px-4 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">
          Odd One Out
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          3 of these 4 pros share something. Pick the one that doesn&apos;t belong.
        </p>
        <Link href="/" className="text-sm text-[var(--accent)] hover:underline">
          &larr; All games
        </Link>
      </div>

      {!finished ? (
        <>
          <p className="text-sm text-[var(--text-secondary)]">
            Round {roundNum}/{ROUND_COUNT} &middot; Score: {score}
          </p>

          <div className="grid w-full grid-cols-2 gap-3">
            {round.players.map((p) => {
              const isOdd = p.id === round.oddPlayerId;
              const isSelected = p.id === selected;
              const style =
                selected === null
                  ? "border-[var(--hairline)] bg-white text-[var(--foreground)] hover:border-[var(--accent)]/50"
                  : isOdd
                  ? "border-[var(--success)] bg-[var(--success)] text-white"
                  : isSelected
                  ? "border-[var(--danger)] bg-white text-[var(--danger)]"
                  : "border-[var(--hairline)] bg-white text-[var(--text-tertiary)]";
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelect(p.id)}
                  disabled={selected !== null}
                  className={`rounded-lg border-2 px-4 py-6 text-center text-sm font-bold ${style}`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>

          {selected !== null && (
            <>
              <p className="text-sm font-bold text-[var(--accent)]">
                The other three share: {round.category}
              </p>
              <button
                type="button"
                onClick={handleNext}
                className="rounded-lg bg-[var(--accent)] px-6 py-3 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
              >
                {roundNum === ROUND_COUNT ? "See Results" : "Next"} &rarr;
              </button>
            </>
          )}
        </>
      ) : (
        <div className="card-surface flex flex-col items-center gap-3 rounded-2xl px-6 py-5 text-center">
          <p className="text-lg font-bold text-[var(--foreground)]">
            You scored {score}/{ROUND_COUNT}!
          </p>
          <button
            type="button"
            onClick={startNewGame}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
          >
            Play Again
          </button>
        </div>
      )}
    </main>
  );
}
