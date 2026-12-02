import { LetterState } from "@/lib/wordle";

interface SubmittedRow {
  word: string;
  results: LetterState[];
}

interface DisplayRow {
  word: string;
  results: LetterState[] | null;
}

const STATE_STYLES: Record<LetterState, string> = {
  correct: "bg-[var(--success)] border-[var(--success)] text-white",
  present: "bg-[var(--warning)] border-[var(--warning)] text-white",
  absent: "bg-[var(--surface-muted)] border-[var(--hairline)] text-[var(--text-secondary)]",
};

export default function WordleGrid({
  guesses,
  currentInput,
  maxGuesses,
  wordLength,
}: {
  guesses: SubmittedRow[];
  currentInput: string;
  maxGuesses: number;
  wordLength: number;
}) {
  const rows: DisplayRow[] = Array.from({ length: maxGuesses }, (_, i) => {
    if (i < guesses.length) return guesses[i];
    if (i === guesses.length) return { word: currentInput, results: null };
    return { word: "", results: null };
  });

  return (
    <div className="flex flex-col gap-1.5 sm:gap-2">
      {rows.map((row, rowIndex) => (
        <div key={rowIndex} className="flex gap-1.5 sm:gap-2">
          {Array.from({ length: wordLength }, (_, colIndex) => {
            const letter = row.word[colIndex] ?? "";
            const state = row.results?.[colIndex];
            const style = state
              ? STATE_STYLES[state]
              : "bg-white border-[var(--hairline)] text-[var(--foreground)]";
            return (
              <div
                key={colIndex}
                className={`flex h-11 w-11 items-center justify-center rounded-md border-2 text-lg font-black uppercase sm:h-14 sm:w-14 sm:text-xl ${style}`}
              >
                {letter}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
