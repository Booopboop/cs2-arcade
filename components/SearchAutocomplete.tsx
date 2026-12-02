"use client";

import { useMemo, useState } from "react";
import { Player } from "@/data/players";

interface SearchAutocompleteProps {
  players: Player[];
  guessedIds: string[];
  disabled: boolean;
  onGuess: (player: Player) => void;
}

export default function SearchAutocomplete({
  players,
  guessedIds,
  disabled,
  onGuess,
}: SearchAutocompleteProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return players
      .filter((p) => !guessedIds.includes(p.id))
      .filter((p) => p.name.toLowerCase().includes(q))
      .slice(0, 8);
  }, [query, players, guessedIds]);

  function handleSelect(player: Player) {
    onGuess(player);
    setQuery("");
    setOpen(false);
  }

  return (
    <div className="relative w-full">
      <div className="flex items-center gap-3 rounded-xl border border-[var(--hairline)] bg-white px-4 py-3 focus-within:ring-2 focus-within:ring-[var(--accent)]/30">
        <span className="text-[var(--accent)]">&#128269;</span>
        <input
          type="text"
          value={query}
          disabled={disabled}
          placeholder={disabled ? "Game over" : "ah... try another"}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          className="w-full bg-transparent text-[var(--foreground)] placeholder:text-[var(--text-tertiary)] outline-none disabled:cursor-not-allowed"
        />
      </div>
      {open && matches.length > 0 && (
        <ul className="card-surface absolute z-10 mt-1 w-full overflow-hidden rounded-xl">
          {matches.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => handleSelect(p)}
                className="flex w-full items-center justify-between px-4 py-2 text-left text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
              >
                <span className="font-semibold">{p.name}</span>
                <span className="text-sm text-[var(--text-secondary)]">{p.team}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
