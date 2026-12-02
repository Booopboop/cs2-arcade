import Link from "next/link";
import {
  TargetIcon,
  LinkIcon,
  GridIcon,
  DuelIcon,
  NineGridIcon,
  GroupIcon,
  CardsIcon,
  QuestionIcon,
  SearchIcon,
  ShieldIcon,
  OddOneOutIcon,
  StopwatchIcon,
  SmileyIcon,
  ClipboardIcon,
  TrophyIcon,
} from "@/components/icons";

function StriklePreview() {
  const rows = [
    ["match", "match", "no-match"],
    ["match", "no-match", "no-match"],
  ] as const;
  return (
    <div className="flex w-full flex-col gap-1.5">
      {rows.map((row, i) => (
        <div key={i} className="flex w-full gap-1.5">
          {row.map((state, j) => (
            <div
              key={j}
              className={`h-4 min-w-0 flex-1 rounded ${
                state === "match" ? "bg-[var(--success)]" : "bg-[var(--surface-muted)]"
              }`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

function ChainPreview() {
  return (
    <div className="flex items-center gap-2 text-sm font-bold text-[var(--foreground)]">
      <span className="rounded-md bg-[var(--surface-muted)] px-2.5 py-1">donk</span>
      <span className="text-[var(--text-tertiary)]">&rarr;</span>
      <span className="rounded-md bg-[var(--surface-muted)] px-2.5 py-1">karrigan</span>
    </div>
  );
}

function WordlePreview() {
  const letters = [
    { char: "S", state: "correct" },
    { char: "T", state: "absent" },
    { char: "E", state: "present" },
    { char: "A", state: "absent" },
    { char: "M", state: "correct" },
  ] as const;
  const styles = {
    correct: "bg-[var(--success)]",
    present: "bg-[var(--warning)]",
    absent: "bg-[var(--surface-muted)] text-[var(--text-secondary)]",
  };
  return (
    <div className="flex gap-1.5">
      {letters.map(({ char, state }, i) => (
        <div
          key={i}
          className={`flex h-8 w-8 items-center justify-center rounded text-sm font-black text-white ${styles[state]}`}
        >
          {char}
        </div>
      ))}
    </div>
  );
}

function DuelPreview() {
  return (
    <div className="flex w-full items-center justify-center gap-3">
      <div className="flex h-12 flex-1 items-center justify-center rounded-md bg-[var(--surface-muted)] text-lg font-black text-[var(--accent)]">
        24
      </div>
      <span className="text-sm font-bold text-[var(--text-tertiary)]">vs</span>
      <div className="flex h-12 flex-1 items-center justify-center rounded-md bg-[var(--surface-muted)] text-lg font-black text-[var(--text-tertiary)]">
        ?
      </div>
    </div>
  );
}

function ImmaculateGridPreview() {
  const cells = ["", "MOUZ", "AWPer", "France", "", "IGL", "Denmark", "Rifler", ""];
  return (
    <div className="grid w-full grid-cols-3 gap-1">
      {cells.map((c, i) => (
        <div
          key={i}
          className={`flex h-9 items-center justify-center rounded text-[10px] font-bold ${
            c ? "bg-[var(--success)] text-white" : "bg-[var(--surface-muted)]"
          }`}
        >
          {c}
        </div>
      ))}
    </div>
  );
}

function ConnectionsPreview() {
  const rows = [
    { color: "bg-[var(--success)]", label: "VITALITY" },
    { color: "bg-[var(--warning)]", label: "FRANCE" },
  ];
  return (
    <div className="flex w-full flex-col gap-1.5">
      {rows.map((r) => (
        <div key={r.label} className={`flex h-8 w-full items-center justify-center rounded text-[10px] font-bold text-white ${r.color}`}>
          {r.label}
        </div>
      ))}
    </div>
  );
}

function MemoryPreview() {
  const cards = ["?", "ZywOo", "?", "?"];
  return (
    <div className="grid w-full grid-cols-4 gap-1.5">
      {cards.map((c, i) => (
        <div
          key={i}
          className={`flex h-10 items-center justify-center rounded text-[10px] font-bold ${
            c === "?"
              ? "bg-[var(--surface-muted)] text-[var(--text-tertiary)]"
              : "border-2 border-[var(--success)] text-[var(--success)]"
          }`}
        >
          {c}
        </div>
      ))}
    </div>
  );
}

function TriviaPreview() {
  return (
    <div className="flex w-full flex-col gap-1.5 text-[10px] font-bold">
      <div className="flex h-6 items-center justify-center rounded bg-[var(--success)] text-white">Vitality</div>
      <div className="flex h-6 items-center justify-center rounded bg-[var(--surface-muted)] text-[var(--text-secondary)]">G2</div>
    </div>
  );
}

function WhoAmIPreview() {
  const hints = ["AWPer", "?", "?"];
  return (
    <div className="flex w-full items-center justify-center gap-1.5">
      {hints.map((h, i) => (
        <div
          key={i}
          className={`flex h-9 flex-1 items-center justify-center rounded text-[10px] font-bold ${
            h === "?"
              ? "bg-[var(--surface-muted)] text-[var(--text-tertiary)]"
              : "bg-[var(--success)] text-white"
          }`}
        >
          {h}
        </div>
      ))}
    </div>
  );
}

function TeamStriklePreview() {
  const rows = [
    ["match", "no-match"],
    ["match", "match"],
  ] as const;
  return (
    <div className="flex w-full flex-col gap-1.5">
      {rows.map((row, i) => (
        <div key={i} className="flex w-full gap-1.5">
          {row.map((state, j) => (
            <div
              key={j}
              className={`h-4 min-w-0 flex-1 rounded ${
                state === "match" ? "bg-[var(--success)]" : "bg-[var(--surface-muted)]"
              }`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

function OddOneOutPreview() {
  const items = ["match", "match", "match", "odd"] as const;
  return (
    <div className="grid w-full grid-cols-4 gap-1.5">
      {items.map((s, i) => (
        <div
          key={i}
          className={`flex h-10 items-center justify-center rounded text-[10px] font-bold ${
            s === "odd"
              ? "border-2 border-[var(--warning)] text-[var(--warning)]"
              : "bg-[var(--surface-muted)] text-[var(--text-secondary)]"
          }`}
        >
          {s === "odd" ? "?" : ""}
        </div>
      ))}
    </div>
  );
}

function SprintPreview() {
  return (
    <div className="flex w-full items-center justify-center gap-3">
      <span className="text-2xl font-black text-[var(--accent)]">42s</span>
      <span className="text-sm font-bold text-[var(--text-tertiary)]">&middot;</span>
      <span className="text-sm font-bold text-[var(--text-secondary)]">7 found</span>
    </div>
  );
}

function EmojiCluePreview() {
  return (
    <div className="flex w-full items-center justify-center gap-3 text-2xl">
      <span>{"\u{1F1EB}\u{1F1F7}"}</span>
      <span>{"\u{1F52D}"}</span>
      <span className="text-sm font-black text-[var(--accent)]">VIT</span>
    </div>
  );
}

function RosterRecallPreview() {
  const cells = ["ZywOo", "?", "?", "?"];
  return (
    <div className="grid w-full grid-cols-2 gap-1.5">
      {cells.map((c, i) => (
        <div
          key={i}
          className={`flex h-8 items-center justify-center rounded text-[10px] font-bold ${
            c === "?"
              ? "bg-[var(--surface-muted)] text-[var(--text-tertiary)]"
              : "bg-[var(--success)] text-white"
          }`}
        >
          {c}
        </div>
      ))}
    </div>
  );
}

const games = [
  {
    href: "/strikle",
    Icon: TargetIcon,
    title: "CS2 Strikle",
    caption: "Daily pro-player guesser · 8 tries",
    preview: <StriklePreview />,
  },
  {
    href: "/chain",
    Icon: LinkIcon,
    title: "Frag Chain",
    caption: "Pass-and-play name chain",
    preview: <ChainPreview />,
  },
  {
    href: "/wordle",
    Icon: GridIcon,
    title: "CS Wordle",
    caption: "6 tries · CS terminology",
    preview: <WordlePreview />,
  },
  {
    href: "/duel",
    Icon: DuelIcon,
    title: "Stat Duel",
    caption: "Higher or lower · endless streak",
    preview: <DuelPreview />,
  },
  {
    href: "/grid",
    Icon: NineGridIcon,
    title: "Immaculate Grid",
    caption: "Fill all 9 cells · no repeats",
    preview: <ImmaculateGridPreview />,
  },
  {
    href: "/connections",
    Icon: GroupIcon,
    title: "Connections",
    caption: "Find the 4 groups of 4 · 4 mistakes allowed",
    preview: <ConnectionsPreview />,
  },
  {
    href: "/memory",
    Icon: CardsIcon,
    title: "Memory Match",
    caption: "Flip cards, find the teammates",
    preview: <MemoryPreview />,
  },
  {
    href: "/trivia",
    Icon: QuestionIcon,
    title: "Pro Trivia",
    caption: "10 multiple-choice questions",
    preview: <TriviaPreview />,
  },
  {
    href: "/whoami",
    Icon: SearchIcon,
    title: "Who Am I?",
    caption: "Reveal hints, guess the pro",
    preview: <WhoAmIPreview />,
  },
  {
    href: "/team-strikle",
    Icon: ShieldIcon,
    title: "Team Strikle",
    caption: "Daily team guesser · 8 tries",
    preview: <TeamStriklePreview />,
  },
  {
    href: "/oddoneout",
    Icon: OddOneOutIcon,
    title: "Odd One Out",
    caption: "Spot the player who doesn't belong",
    preview: <OddOneOutPreview />,
  },
  {
    href: "/sprint",
    Icon: StopwatchIcon,
    title: "Name Sprint",
    caption: "Name as many pros as you can in 60s",
    preview: <SprintPreview />,
  },
  {
    href: "/emoji",
    Icon: SmileyIcon,
    title: "Emoji Clue",
    caption: "Flag + role + team, guess the pro",
    preview: <EmojiCluePreview />,
  },
  {
    href: "/roster",
    Icon: ClipboardIcon,
    title: "Roster Recall",
    caption: "Name a whole team's roster",
    preview: <RosterRecallPreview />,
  },
];

export default function HubPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center gap-10 px-4 py-16">
      <div className="flex flex-col items-center gap-3 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">
          CS2 Arcade
        </h1>
        <p className="max-w-md text-base text-[var(--text-secondary)]">
          Guess, chain, sprint, and recall your way through 304 real CS2 pros.
        </p>
      </div>

      <Link
        href="/major"
        className="card-surface flex w-full flex-col gap-4 rounded-2xl p-6 transition-transform hover:-translate-y-1 sm:flex-row sm:items-center"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--warning)]/15 text-[var(--warning)]">
          <TrophyIcon className="h-6 w-6" />
        </span>
        <div className="flex-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--warning)]">New · PGL Major Singapore 2026</p>
          <h2 className="text-lg font-semibold text-[var(--foreground)]">Major Pick&apos;em Simulator</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Click through the Swiss stages and playoffs, with Elo odds and recommended 3-0 / 0-3 / advance picks.
          </p>
        </div>
        <span className="text-sm font-semibold text-[var(--accent)]">Open &rarr;</span>
      </Link>

      <div className="grid w-full gap-5 sm:grid-cols-2">
        {games.map((game) => (
          <Link
            key={game.href}
            href={game.href}
            className="card-surface flex flex-col gap-4 rounded-2xl p-6 transition-transform hover:-translate-y-1"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)]/10 text-[var(--accent)]">
                <game.Icon className="h-5 w-5" />
              </span>
              <h2 className="text-lg font-semibold text-[var(--foreground)]">{game.title}</h2>
            </div>

            <div className="flex min-h-[3rem] items-center rounded-xl bg-[var(--background)] p-4">
              {game.preview}
            </div>

            <p className="text-sm text-[var(--text-secondary)]">{game.caption}</p>
          </Link>
        ))}
      </div>

      <footer className="flex max-w-md flex-col items-center gap-1 text-center text-xs text-[var(--text-tertiary)]">
        <p>
          Player, team and match data from{" "}
          <a
            href="https://liquipedia.net/counterstrike/"
            target="_blank"
            rel="noreferrer"
            className="underline hover:text-[var(--accent)]"
          >
            Liquipedia
          </a>
          , licensed under{" "}
          <a
            href="https://creativecommons.org/licenses/by-sa/3.0/"
            target="_blank"
            rel="noreferrer"
            className="underline hover:text-[var(--accent)]"
          >
            CC BY-SA 3.0
          </a>
          .
        </p>
        <p>A free, non-commercial fan project. Not affiliated with Valve or Liquipedia.</p>
      </footer>
    </main>
  );
}
