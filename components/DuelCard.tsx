interface DuelCardProps {
  name: string;
  team: string;
  value: number;
  statLabel: string;
  revealed: boolean;
  highlight?: "correct" | "incorrect";
}

export default function DuelCard({ name, team, value, statLabel, revealed, highlight }: DuelCardProps) {
  const borderClass =
    highlight === "correct"
      ? "border-[var(--success)]"
      : highlight === "incorrect"
      ? "border-[var(--danger)]"
      : "border-transparent";

  return (
    <div className={`card-surface flex flex-col items-center gap-3 rounded-xl border-2 ${borderClass} p-6 text-center`}>
      <span className="text-lg font-bold text-[var(--foreground)]">{name}</span>
      <span className="text-sm text-[var(--text-secondary)]">{team}</span>
      <span className="text-4xl font-black text-[var(--accent)]">{revealed ? value : "?"}</span>
      <span className="text-xs uppercase tracking-widest text-[var(--text-tertiary)]">{statLabel}</span>
    </div>
  );
}
