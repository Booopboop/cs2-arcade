import { Player } from "@/data/players";
import { GameMode } from "./ModeToggle";

interface GameStatusBannerProps {
  status: "won" | "lost";
  target: Player;
  mode: GameMode;
  onNewGame: () => void;
}

export default function GameStatusBanner({
  status,
  target,
  mode,
  onNewGame,
}: GameStatusBannerProps) {
  return (
    <div className="card-surface flex flex-col items-center gap-3 rounded-2xl px-6 py-5 text-center">
      <p className="text-lg font-bold text-[var(--foreground)]">
        {status === "won" ? "You got it! 🎉" : "Out of guesses"} The player was{" "}
        <span className="text-[var(--accent)]">{target.name}</span> ({target.team})
      </p>
      {mode === "practice" ? (
        <button
          type="button"
          onClick={onNewGame}
          className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold uppercase text-white hover:bg-[var(--accent-hover)]"
        >
          New Game
        </button>
      ) : (
        <p className="text-sm text-[var(--text-secondary)]">Come back tomorrow for a new daily player.</p>
      )}
    </div>
  );
}
