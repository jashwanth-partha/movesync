import { useMemo, useState } from "react";
import {
  ARCADE_CATEGORIES,
  ARCADE_GAMES,
  getArcadeGame,
} from "../features/games/arcade/arcadeCatalog";
import ArcadeArtwork from "../features/games/arcade/ArcadeArtwork";
import ArcadeGameFrame from "../features/games/arcade/ArcadeGameFrame";
import SkyrailRushGame from "../features/games/arcade/games/SkyrailRushGame";
import LudoKingdomGame from "../features/games/arcade/games/LudoKingdomGame";
import GravityFlipGame from "../features/games/arcade/games/GravityFlipGame";
import CrystalDashGame from "../features/games/arcade/games/CrystalDashGame";
import PortalPuzzlerGame from "../features/games/arcade/games/PortalPuzzlerGame";
import ConnectFourGame from "../features/games/arcade/games/ConnectFourGame";
import SnakeRushGame from "../features/games/arcade/games/SnakeRushGame";
import WhackAMoleGame from "../features/games/arcade/games/WhackAMoleGame";
import BrickBreakerGame from "../features/games/arcade/games/BrickBreakerGame";
import MemoryQuestGame from "../features/games/arcade/games/MemoryQuestGame";
import Challenge2048Game from "../features/games/arcade/games/Challenge2048Game";
import SimonSaysGame from "../features/games/arcade/games/SimonSaysGame";
import { playSelect } from "../shared/audio/soundEngine";

const EMPTY_PROGRESS = {
  plays: 0,
  bestScore: 0,
  completed: false,
  checkpoints: [],
};

const GAME_COMPONENTS = {
  "skyrail-rush": SkyrailRushGame,
  "ludo-kingdom": LudoKingdomGame,
  "gravity-flip": GravityFlipGame,
  "crystal-dash": CrystalDashGame,
  "portal-puzzler": PortalPuzzlerGame,
  "connect-four": ConnectFourGame,
  "snake-rush": SnakeRushGame,
  "whack-a-mole": WhackAMoleGame,
  "brick-breaker": BrickBreakerGame,
  "memory-quest": MemoryQuestGame,
  "challenge-2048": Challenge2048Game,
  "simon-says": SimonSaysGame,
};

function getStatusLabel(runtimeStatus, progress, launchType) {
  if (runtimeStatus === "paused") return "Paused · Resume";
  if (runtimeStatus === "playing") return "In progress";
  if (progress.completed) return "Cleared";
  return launchType === "world-3d" ? "Live 3D" : "Ready";
}

function getActionLabel(game, runtimeStatus, progress) {
  if (runtimeStatus === "paused") return `Resume`;
  if (runtimeStatus === "playing") return `Return`;
  if (game.launchType === "world-3d") {
    return progress.completed ? "Play 3D again" : "Enter 3D game";
  }
  return progress.plays > 0 ? "Play again" : "Play now";
}

export default function GamesView({ progressSnapshot }) {
  const [activeCategory, setActiveCategory] = useState("all");
  const [activeArcadeId, setActiveArcadeId] = useState(null);
  const [restartSignal, setRestartSignal] = useState(0);

  const filteredGames = useMemo(() => {
    if (activeCategory === "all") return ARCADE_GAMES;
    return ARCADE_GAMES.filter((game) => game.category === activeCategory);
  }, [activeCategory]);

  const activeGame = activeArcadeId ? getArcadeGame(activeArcadeId) : null;
  const ActiveComponent = activeArcadeId ? GAME_COMPONENTS[activeArcadeId] : null;

  const totalCleared = ARCADE_GAMES.filter(
    (g) => (progressSnapshot?.[g.id] ?? EMPTY_PROGRESS).completed,
  ).length;
  const totalPlays = ARCADE_GAMES.reduce(
    (sum, g) => sum + ((progressSnapshot?.[g.id] ?? EMPTY_PROGRESS).plays || 0),
    0,
  );

  if (activeGame && ActiveComponent) {
    return (
      <main
        className="destination-view destination-view--games games-arcade-active"
        aria-label={`${activeGame.title} arcade stage`}
      >
        <div className="destination-inner games-arcade-inner">
          <ArcadeGameFrame
            game={activeGame}
            progress={progressSnapshot?.[activeGame.id] ?? EMPTY_PROGRESS}
            onBack={() => setActiveArcadeId(null)}
            onRestart={() => setRestartSignal((s) => s + 1)}
          >
            <ActiveComponent restartSignal={restartSignal} />
          </ArcadeGameFrame>
        </div>
      </main>
    );
  }

  return (
    <main
      className="destination-view destination-view--games"
      aria-labelledby="games-title"
    >
      <div className="destination-inner games-arcade-inner">
        <header className="destination-header games-arcade-header">
          <div>
            <p className="destination-kicker">Adventure District · 12 Games</p>
            <h1 id="games-title">Pick your next detour.</h1>
            <p className="destination-lead">
              Four playable 3D adventures — Skyrail Rush, Gravity Flip, Crystal
              Dash, and Portal Puzzler — plus Ludo Kingdom and seven instant
              board, arcade, and puzzle games saved right here in your browser.
            </p>
          </div>
          <div className="games-arcade-header-right">
            <div className="games-summary-strip" aria-label="Arcade progress summary">
              <div>
                <span>Games</span>
                <strong>{ARCADE_GAMES.length}</strong>
              </div>
              <div>
                <span>Cleared</span>
                <strong>{totalCleared}</strong>
              </div>
              <div>
                <span>Plays</span>
                <strong>{totalPlays}</strong>
              </div>
            </div>
            <a
              className="universe-btn universe-btn--ghost-light"
              href="#world"
              onClick={() => playSelect()}
            >
              Back to Living World
            </a>
          </div>
        </header>

        <nav className="games-filter-bar" aria-label="Filter games by category">
          {ARCADE_CATEGORIES.map((category) => {
            const count =
              category.id === "all"
                ? ARCADE_GAMES.length
                : ARCADE_GAMES.filter((g) => g.category === category.id).length;
            const selected = activeCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                className={`games-filter-btn ${selected ? "is-active" : ""}`}
                aria-pressed={selected}
                onClick={() => {
                  playSelect();
                  setActiveCategory(category.id);
                }}
              >
                <span>{category.label}</span>
                <small>{count}</small>
              </button>
            );
          })}
        </nav>

        <section className="games-arcade-grid" aria-label="Available MoveSync games">
          {filteredGames.map((game) => {
            const progress = progressSnapshot?.[game.id] ?? EMPTY_PROGRESS;
            const runtimeStatus = "idle";
            const statusText = getStatusLabel(runtimeStatus, progress, game.launchType);
            const isFeatured = Boolean(game.featured && activeCategory === "all");

            return (
              <article
                key={game.id}
                className={`games-tile ${isFeatured ? "games-tile--featured" : ""}`}
                style={{
                  "--tile-accent": game.accent,
                  "--tile-surface": game.surface,
                }}
              >
                <div className="games-tile-media">
                  <ArcadeArtwork theme={game.theme} />
                  <span className="games-tile-num">{game.number}</span>
                  <span className={`games-tile-badge ${game.launchType === "world-3d" ? "is-3d" : ""}`}>
                    {statusText}
                  </span>
                </div>

                <div className="games-tile-body">
                  <div className="games-tile-meta">
                    <span>{game.categoryLabel}</span>
                    <span>{game.players}</span>
                    <span>{game.duration}</span>
                  </div>

                  <h2>{game.title}</h2>
                  <p className="games-tile-tagline">{game.tagline}</p>
                  <p className="games-tile-desc">{game.description}</p>

                  <div className="games-tile-footer">
                    <dl className="games-tile-stats">
                      <div>
                        <dt>Plays</dt>
                        <dd>{progress.plays}</dd>
                      </div>
                      <div>
                        <dt>Best</dt>
                        <dd>{progress.bestScore}</dd>
                      </div>
                      <div>
                        <dt>Host</dt>
                        <dd>{game.hostName.split(",")[0]}</dd>
                      </div>
                    </dl>

                    <button
                      type="button"
                      className="universe-btn universe-btn--primary games-tile-cta"
                      onClick={() => {
                        playSelect();
                        setRestartSignal(0);
                        setActiveArcadeId(game.id);
                      }}
                    >
                      {getActionLabel(game, runtimeStatus, progress)}
                      <span aria-hidden="true">↗</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </div>
    </main>
  );
}
