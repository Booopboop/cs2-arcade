import { GuessResult } from "@/lib/game";
import { flagEmoji } from "@/lib/flag";

type CellState = "match" | "partial" | "no-match";

const CELL_STYLES: Record<CellState, string> = {
  match: "bg-[var(--success)] text-white",
  partial: "bg-[var(--warning)] text-white",
  "no-match": "bg-[var(--surface-muted)] text-[var(--foreground)]",
};

function Cell({
  children,
  state,
}: {
  children: React.ReactNode;
  state: CellState;
}) {
  return (
    <div
      className={`flex h-16 min-w-0 flex-1 items-center justify-center overflow-hidden rounded-md px-1 text-center text-xs font-bold leading-tight sm:text-sm ${CELL_STYLES[state]}`}
    >
      <span className="line-clamp-2 break-words">{children}</span>
    </div>
  );
}

function Arrow({ direction }: { direction: "match" | "higher" | "lower" }) {
  if (direction === "match") return null;
  return <span className="ml-1">{direction === "higher" ? "↑" : "↓"}</span>;
}

export default function GuessRow({ result }: { result: GuessResult }) {
  const { guess, team, nationality, role, age, majorAppearances } = result;
  return (
    <div className="flex gap-2">
      <Cell state={result.correct ? "match" : "no-match"}>{guess.name}</Cell>
      <Cell state={team === "match" ? "match" : "no-match"}>{guess.team}</Cell>
      <Cell
        state={
          nationality === "match" ? "match" : nationality === "same-region" ? "partial" : "no-match"
        }
      >
        {flagEmoji(guess.nationality)}
      </Cell>
      <Cell state={age === "match" ? "match" : "no-match"}>
        {guess.age}
        <Arrow direction={age} />
      </Cell>
      <Cell state={role === "match" ? "match" : "no-match"}>{guess.role}</Cell>
      <Cell state={majorAppearances === "match" ? "match" : "no-match"}>
        {guess.majorAppearances}
        <Arrow direction={majorAppearances} />
      </Cell>
    </div>
  );
}
