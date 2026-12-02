import type { TeamId } from "@/lib/major/engine";
import type { MajorTeam } from "@/lib/major/data";
import { pct } from "@/lib/major/data";
import TeamLogo from "./TeamLogo";

export interface OddsColumn {
  key: string;
  label: string;
  title?: string;
}

interface Props {
  title: string;
  subtitle?: string;
  columns: OddsColumn[];
  rows: { team: TeamId; values: Record<string, number> }[];
  teams: Map<TeamId, MajorTeam>;
  highlight?: Set<TeamId>;
}

function cellStyle(p: number) {
  // light green wash proportional to probability
  return { background: `rgba(31, 158, 74, ${Math.min(0.32, p * 0.32).toFixed(3)})` };
}

export default function OddsTable({ title, subtitle, columns, rows, teams, highlight }: Props) {
  return (
    <div className="card-surface overflow-hidden rounded-2xl">
      <div className="px-5 pt-4 pb-3">
        <h2 className="text-lg font-bold">{title}</h2>
        {subtitle && <p className="text-xs text-[var(--text-secondary)]">{subtitle}</p>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-y border-[var(--hairline)] bg-[var(--surface-header)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              <th className="px-4 py-2 text-left">Team</th>
              <th className="px-2 py-2 text-right">Elo</th>
              {columns.map((c) => (
                <th key={c.key} className="px-2 py-2 text-right" title={c.title}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ team, values }) => {
              const t = teams.get(team);
              return (
                <tr key={team} className="border-b border-[var(--hairline)] last:border-0">
                  <td className="px-4 py-1.5">
                    <div className="flex items-center gap-2">
                      <TeamLogo team={t} size={20} />
                      <span className={`font-semibold ${highlight?.has(team) ? "text-[var(--accent)]" : ""}`}>{t?.id ?? team}</span>
                    </div>
                  </td>
                  <td className="px-2 py-1.5 text-right tabular-nums text-[var(--text-secondary)]">{t?.rating}</td>
                  {columns.map((c) => (
                    <td key={c.key} className="px-2 py-1.5 text-right tabular-nums" style={cellStyle(values[c.key] ?? 0)}>
                      {values[c.key] ? pct(values[c.key]) : "–"}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
