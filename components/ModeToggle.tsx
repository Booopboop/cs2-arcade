export type GameMode = "daily" | "practice";

export default function ModeToggle({
  mode,
  onChange,
}: {
  mode: GameMode;
  onChange: (mode: GameMode) => void;
}) {
  return (
    <div className="inline-flex rounded-xl border border-[var(--hairline)] bg-white p-1">
      {(["daily", "practice"] as const).map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => onChange(m)}
          className={`rounded-lg px-4 py-1.5 text-sm font-bold uppercase tracking-wide transition-colors ${
            mode === m
              ? "bg-[var(--accent)] text-white"
              : "text-[var(--text-secondary)] hover:text-[var(--foreground)]"
          }`}
        >
          {m === "daily" ? "Daily" : "Practice"}
        </button>
      ))}
    </div>
  );
}
