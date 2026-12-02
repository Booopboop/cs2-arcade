import type { TeamId } from "@/lib/major/engine";
import type { MajorData, MajorTeam } from "@/lib/major/data";
import { pct } from "@/lib/major/data";
import TeamLogo from "./TeamLogo";

interface Props {
  data: MajorData;
  champion: Map<TeamId, number>;
  stageOf: Map<TeamId, string>;
}

const wl = (r: { w: number; l: number }) => `${r.w}-${r.l}`;
const rate = (r: { w: number; l: number }) => (r.w + r.l ? r.w / (r.w + r.l) : 0);

function Form({ team }: { team: MajorTeam }) {
  return (
    <div className="flex gap-0.5">
      {team.recent
        .slice()
        .reverse()
        .map((r, i) => (
          <span
            key={i}
            title={`${r.date} ${r.won ? "W" : "L"} ${r.score} vs ${r.opponent} (${r.tournament})`}
            className={`h-4 w-2 rounded-sm ${r.won ? "bg-[var(--success)]" : "bg-[var(--danger)]"} ${r.tier === 1 ? "" : "opacity-50"}`}
          />
        ))}
    </div>
  );
}

export default function RatingsTable({ data, champion, stageOf }: Props) {
  return (
    <div className="card-surface overflow-hidden rounded-2xl">
      <div className="px-5 pt-4 pb-3">
        <h2 className="text-lg font-bold">Team strength</h2>
        <p className="text-xs text-[var(--text-secondary)]">
          {data.model.mode === "player"
            ? "Player-based map Elo: every player carries a rating from all teams they played for, and a team is the average of its current five (hover a lineup for each player's rating). "
            : "Map-level Elo per team. "}
          Built from {data.model.series.toLocaleString()} tier 1–3 series on Liquipedia (data to {data.dataAsOf}).
          Hold-out check on tier-1 series since {data.model.holdout.from}: picks the winner {pct(data.model.holdout.accuracy)} of the time
          over {data.model.holdout.n.toLocaleString()} series (log loss {data.model.holdout.logLoss.toFixed(3)}). Form bars: last 10 series,
          newest right, faded = below tier 1.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-y border-[var(--hairline)] bg-[var(--surface-header)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              <th className="px-4 py-2 text-left">#</th>
              <th className="px-2 py-2 text-left">Team</th>
              <th className="px-2 py-2 text-left">Starts</th>
              <th className="px-2 py-2 text-right">Elo</th>
              <th className="px-2 py-2 text-right" title="Rank among all teams with 10+ series in the last 6 months">World</th>
              <th className="px-2 py-2 text-right" title="Series won-lost, last 12 months">Series</th>
              <th className="px-2 py-2 text-right" title="Maps won-lost, last 12 months">Maps</th>
              <th className="px-2 py-2 text-right" title="Tier-1 series won-lost, last 12 months">Tier 1</th>
              <th className="px-3 py-2 text-left">Form</th>
              <th className="px-4 py-2 text-right">Win Major</th>
            </tr>
          </thead>
          <tbody>
            {data.teams.map((t, i) => (
              <tr key={t.id} className="border-b border-[var(--hairline)] last:border-0">
                <td className="px-4 py-1.5 tabular-nums text-[var(--text-tertiary)]">{i + 1}</td>
                <td className="px-2 py-1.5">
                  <div className="flex items-center gap-2">
                    <TeamLogo team={t} size={22} />
                    <div className="min-w-0">
                      <div className="font-semibold">{t.id}</div>
                      <div className="max-w-[260px] truncate text-[11px] text-[var(--text-tertiary)]" title={t.roster?.map((r) => `${r.name}${r.rating ? ` (${r.rating})` : ""}`).join(", ")}>
                        {t.roster?.length ? t.roster.map((r) => r.name).join(" · ") : t.region}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-2 py-1.5 text-[var(--text-secondary)]">{stageOf.get(t.id)}</td>
                <td className="px-2 py-1.5 text-right font-bold tabular-nums">{t.rating}</td>
                <td className="px-2 py-1.5 text-right tabular-nums text-[var(--text-secondary)]">{t.worldRank ?? "–"}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">
                  {wl(t.series)} <span className="text-[11px] text-[var(--text-tertiary)]">{pct(rate(t.series))}</span>
                </td>
                <td className="px-2 py-1.5 text-right tabular-nums">{wl(t.maps)}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{wl(t.tier1)}</td>
                <td className="px-3 py-1.5">
                  <Form team={t} />
                </td>
                <td className="px-4 py-1.5 text-right font-semibold tabular-nums">{pct(champion.get(t.id) ?? 0, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
