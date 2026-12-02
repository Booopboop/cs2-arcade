"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { WORDS } from "@/data/words";
import { getDailyWord, evaluateGuess, LetterState } from "@/lib/wordle";
import { todayDateKey } from "@/lib/daily";
import WordleGrid from "@/components/WordleGrid";

const MAX_GUESSES = 6;
const WORD_LENGTH = 5;

interface SubmittedRow {
  word: string;
  results: LetterState[];
}

interface DailySave {
  dateKey: string;
  targetWord: string;
  guesses: string[];
  status: "playing" | "won" | "lost";
}

function loadDailySave(): DailySave | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(`wordle:daily:${todayDateKey()}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DailySave;
  } catch {
    return null;
  }
}

function saveDailySave(save: DailySave) {
  window.localStorage.setItem(`wordle:daily:${save.dateKey}`, JSON.stringify(save));
}

export default function WordlePage() {
  const [target, setTarget] = useState<string | null>(null);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [status, setStatus] = useState<"playing" | "won" | "lost">("playing");
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Syncs component state with external systems (localStorage, wall-clock
  // date) that aren't available during server render.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const dailyWord = getDailyWord(new Date(), WORDS);
    const saved = loadDailySave();
    if (saved && saved.targetWord === dailyWord) {
      setTarget(dailyWord);
      setGuesses(saved.guesses);
      setStatus(saved.status);
    } else {
      setTarget(dailyWord);
      setGuesses([]);
      setStatus("playing");
    }
    setHydrated(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!target || status !== "playing") return;

    const guess = input.trim().toUpperCase();
    if (!/^[A-Z]{5}$/.test(guess)) {
      setError("Enter a 5-letter word.");
      return;
    }

    const nextGuesses = [...guesses, guess];
    const nextStatus: "playing" | "won" | "lost" =
      guess === target ? "won" : nextGuesses.length >= MAX_GUESSES ? "lost" : "playing";

    setGuesses(nextGuesses);
    setStatus(nextStatus);
    setInput("");
    setError(null);

    saveDailySave({
      dateKey: todayDateKey(),
      targetWord: target,
      guesses: nextGuesses,
      status: nextStatus,
    });
  }

  if (!hydrated || !target) return null;

  const submittedRows: SubmittedRow[] = guesses.map((word) => ({
    word,
    results: evaluateGuess(word, target),
  }));
  const guessesLeft = MAX_GUESSES - guesses.length;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center gap-6 px-4 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">
          CS Wordle
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Guess the 5-letter CS word! {MAX_GUESSES} tries, CS terminology.
        </p>
        <Link href="/" className="text-sm text-[var(--accent)] hover:underline">
          &larr; All games
        </Link>
      </div>

      <WordleGrid
        guesses={submittedRows}
        currentInput={status === "playing" ? input : ""}
        maxGuesses={MAX_GUESSES}
        wordLength={WORD_LENGTH}
      />

      {status === "playing" ? (
        <>
          <form onSubmit={handleSubmit} className="flex w-full max-w-sm gap-2">
            <input
              type="text"
              value={input}
              maxLength={WORD_LENGTH}
              onChange={(e) => {
                setInput(e.target.value.toUpperCase());
                setError(null);
              }}
              placeholder="5-letter word..."
              className="w-full rounded-xl border border-[var(--hairline)] bg-white px-4 py-3 text-center text-lg font-bold uppercase tracking-widest text-[var(--foreground)] placeholder:text-[var(--text-tertiary)] outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
            />
            <button
              type="submit"
              className="rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
            >
              Go
            </button>
          </form>
          {error && <p className="text-sm font-bold text-[var(--danger)]">{error}</p>}
          <p className="text-sm text-[var(--text-secondary)]">
            {guessesLeft} guess{guessesLeft === 1 ? "" : "es"} left
          </p>
        </>
      ) : (
        <div className="card-surface flex flex-col items-center gap-3 rounded-2xl px-6 py-5 text-center">
          <p className="text-lg font-bold text-[var(--foreground)]">
            {status === "won" ? "You got it! \u{1F389}" : "Out of guesses."} The word was{" "}
            <span className="text-[var(--accent)]">{target}</span>.
          </p>
          <p className="text-sm text-[var(--text-secondary)]">Come back tomorrow for a new word.</p>
        </div>
      )}
    </main>
  );
}
