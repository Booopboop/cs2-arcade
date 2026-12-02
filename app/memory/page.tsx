"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { players } from "@/data/players";
import { generateMemoryDeck, MemoryCard } from "@/lib/memory";

const MISMATCH_DELAY_MS = 700;

export default function MemoryPage() {
  const [deck, setDeck] = useState<MemoryCard[]>([]);
  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function startNewGame() {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setDeck(generateMemoryDeck(players));
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setLocked(false);
  }

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    startNewGame();
    setHydrated(true);
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  function handleFlip(cardId: string) {
    if (locked || flipped.includes(cardId) || matched.includes(cardId)) return;

    const nextFlipped = [...flipped, cardId];
    setFlipped(nextFlipped);

    if (nextFlipped.length !== 2) return;

    setMoves((m) => m + 1);
    const [firstId, secondId] = nextFlipped;
    const first = deck.find((c) => c.cardId === firstId);
    const second = deck.find((c) => c.cardId === secondId);

    if (first && second && first.pairKey === second.pairKey) {
      setMatched((prev) => [...prev, firstId, secondId]);
      setFlipped([]);
      return;
    }

    setLocked(true);
    timeoutRef.current = setTimeout(() => {
      setFlipped([]);
      setLocked(false);
    }, MISMATCH_DELAY_MS);
  }

  if (!hydrated) return null;

  const complete = deck.length > 0 && matched.length === deck.length;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center gap-6 px-4 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">
          Memory Match
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Flip two cards at a time — a match means those two pros are teammates.
        </p>
        <Link href="/" className="text-sm text-[var(--accent)] hover:underline">
          &larr; All games
        </Link>
      </div>

      <p className="text-sm text-[var(--text-secondary)]">Moves: {moves}</p>

      <div className="grid w-full grid-cols-4 gap-2">
        {deck.map((card) => {
          const isFaceUp = flipped.includes(card.cardId) || matched.includes(card.cardId);
          const isMatched = matched.includes(card.cardId);
          return (
            <button
              key={card.cardId}
              type="button"
              onClick={() => handleFlip(card.cardId)}
              disabled={isFaceUp}
              className={`flex aspect-square min-w-0 items-center justify-center rounded-md p-1 text-center text-xs font-bold leading-tight ${
                isMatched
                  ? "bg-[var(--success)] text-white"
                  : isFaceUp
                  ? "border-2 border-[var(--accent)] bg-white text-[var(--accent)]"
                  : "border border-[var(--hairline)] bg-white text-[var(--text-tertiary)] hover:border-[var(--accent)]/50"
              }`}
            >
              <span className="line-clamp-3 break-words">{isFaceUp ? card.playerName : "?"}</span>
            </button>
          );
        })}
      </div>

      {complete && (
        <div className="card-surface flex flex-col items-center gap-3 rounded-2xl px-6 py-5 text-center">
          <p className="text-lg font-bold text-[var(--foreground)]">Matched everything in {moves} moves!</p>
        </div>
      )}

      <button
        type="button"
        onClick={startNewGame}
        className="rounded-lg border border-[var(--hairline)] px-4 py-2 text-sm font-bold uppercase text-[var(--text-secondary)] hover:bg-white"
      >
        New Game
      </button>
    </main>
  );
}
