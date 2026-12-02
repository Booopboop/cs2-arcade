import { GuessResult } from "@/lib/game";
import GuessRow from "./GuessRow";

const HEADERS = ["NAME", "TEAM", "NAT", "AGE", "ROLE", "MAJ APP"];

export default function GuessTable({ results }: { results: GuessResult[] }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        {HEADERS.map((h) => (
          <div
            key={h}
            className="min-w-0 flex-1 rounded-md bg-[var(--surface-header)] px-1 py-2 text-center text-xs font-bold tracking-wide text-[var(--text-secondary)] sm:text-sm"
          >
            {h}
          </div>
        ))}
      </div>
      {results.map((r) => (
        <GuessRow key={r.guess.id} result={r} />
      ))}
    </div>
  );
}
