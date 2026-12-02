"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { players } from "@/data/players";
import { generateQuiz, TriviaQuestion } from "@/lib/trivia";

const QUESTION_COUNT = 10;

export default function TriviaPage() {
  const [questions, setQuestions] = useState<TriviaQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [hydrated, setHydrated] = useState(false);

  function startNewQuiz() {
    setQuestions(generateQuiz(players, QUESTION_COUNT));
    setIndex(0);
    setScore(0);
    setSelected(null);
  }

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    startNewQuiz();
    setHydrated(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  if (!hydrated || !questions) return null;

  const finished = index >= questions.length;
  const question = !finished ? questions[index] : null;

  function handleSelect(optionIndex: number) {
    if (selected !== null || !question) return;
    setSelected(optionIndex);
    if (optionIndex === question.correctIndex) setScore((s) => s + 1);
  }

  function handleNext() {
    setSelected(null);
    setIndex((i) => i + 1);
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center gap-6 px-4 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">
          Pro Trivia
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Multiple choice, {QUESTION_COUNT} questions about CS2 pro players.
        </p>
        <Link href="/" className="text-sm text-[var(--accent)] hover:underline">
          &larr; All games
        </Link>
      </div>

      {!finished && question && (
        <>
          <p className="text-sm text-[var(--text-secondary)]">
            Question {index + 1}/{questions.length} &middot; Score: {score}
          </p>

          <p className="text-center text-lg font-bold text-[var(--foreground)]">{question.prompt}</p>

          <div className="grid w-full max-w-sm gap-3">
            {question.options.map((option, i) => {
              const isCorrect = i === question.correctIndex;
              const isSelected = i === selected;
              const style =
                selected === null
                  ? "border-[var(--hairline)] bg-white text-[var(--foreground)] hover:border-[var(--accent)]/50"
                  : isCorrect
                  ? "border-[var(--success)] bg-[var(--success)] text-white"
                  : isSelected
                  ? "border-[var(--danger)] bg-white text-[var(--danger)]"
                  : "border-[var(--hairline)] bg-white text-[var(--text-tertiary)]";
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleSelect(i)}
                  disabled={selected !== null}
                  className={`rounded-lg border-2 px-4 py-3 text-sm font-bold ${style}`}
                >
                  {option}
                </button>
              );
            })}
          </div>

          {selected !== null && (
            <button
              type="button"
              onClick={handleNext}
              className="rounded-lg bg-[var(--accent)] px-6 py-3 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
            >
              {index + 1 === questions.length ? "See Results" : "Next"} &rarr;
            </button>
          )}
        </>
      )}

      {finished && (
        <div className="card-surface flex flex-col items-center gap-3 rounded-2xl px-6 py-5 text-center">
          <p className="text-lg font-bold text-[var(--foreground)]">
            You scored {score}/{questions.length}!
          </p>
          <button
            type="button"
            onClick={startNewQuiz}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
          >
            Play Again
          </button>
        </div>
      )}
    </main>
  );
}
