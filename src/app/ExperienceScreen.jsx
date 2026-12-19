import { CREATURES } from "../features/playground/data";

const EXPERIENCE_COPY = {
  home: {
    eyebrow: "A LITTLE WORLD OF PLAY",
    title: "Make a little room for wonder.",
    description:
      "MoveSync is a little world of entertainment for the in-between moments. Meet Piku, Tiku, and Miku in a living world made for curious detours, playful discoveries, and the occasional bright little chase.",
  },
  games: {
    eyebrow: "PLAY / THE CLOCKWORK GROVE",
    title: "The Sleeping Grove",
    description:
      "Help Piku bounce the brass gear, send Tiku to a raised bell-switch, and let Miku reveal and redirect the hidden energy path.",
  },
  gestures: {
    eyebrow: "MOVE / YOUR WAY",
    title: "Let a pinch lead the play.",
    description:
      "Use one hand to grab and guide friends in the Living World. Camera access is optional; mouse and touch still work without it.",
  },
  studio: {
    eyebrow: "CREATE / IN THE FIELD",
    title: "Make the field a little more yours.",
    description:
      "The current Studio lets you recolor a companion and adjust playthings. Changes are session-only; saving creations is not available yet.",
  },
  companion: {
    eyebrow: "A NEW FRIEND IS TAKING SHAPE",
    title: "A playful voice for your world.",
    description:
      "The AI Companion is being prepared. A secure chat service is not connected in this build, so conversation is not available and no replies are simulated.",
  },
};

function ExperienceActions({
  experience,
  gameStatus,
  onLaunchGame,
  onStartGestures,
  onOpenStudio,
}) {
  if (experience === "home") {
    return (
      <div className="experience-actions">
        <a className="experience-primary" href="#world">
          Enter the Living World <span aria-hidden="true">↗</span>
        </a>
        <a className="experience-secondary" href="#games">
          Find a game
        </a>
      </div>
    );
  }

  if (experience === "games") {
    const gameActionLabel =
      gameStatus === "paused"
        ? "Resume The Clockwork Grove"
        : gameStatus === "playing"
          ? "Return to The Clockwork Grove"
          : "Play The Clockwork Grove";

    return (
      <div className="experience-actions">
        <button
          className="experience-primary"
          type="button"
          onClick={onLaunchGame}
        >
          {gameActionLabel} <span aria-hidden="true">↗</span>
        </button>
        <a className="experience-secondary" href="#world">
          Open the Living World
        </a>
      </div>
    );
  }

  if (experience === "gestures") {
    return (
      <div className="experience-actions">
        <button
          className="experience-primary"
          type="button"
          onClick={onStartGestures}
        >
          Start hand tracking <span aria-hidden="true">↗</span>
        </button>
        <a className="experience-secondary" href="#world">
          Enter without a camera
        </a>
      </div>
    );
  }

  if (experience === "studio") {
    return (
      <div className="experience-actions">
        <button
          className="experience-primary"
          type="button"
          onClick={onOpenStudio}
        >
          Open Studio controls <span aria-hidden="true">↗</span>
        </button>
        <a className="experience-secondary" href="#world">
          Explore the Living World
        </a>
      </div>
    );
  }

  return (
    <div className="experience-actions">
      <a className="experience-primary" href="#world">
        Explore the Living World <span aria-hidden="true">↗</span>
      </a>
      <a className="experience-secondary" href="#home">
        Back to Home
      </a>
    </div>
  );
}

export default function ExperienceScreen({
  experience,
  gameStatus,
  gameScore,
  onLaunchGame,
  onStartGestures,
  onOpenStudio,
}) {
  if (experience === "world") return null;

  const copy = EXPERIENCE_COPY[experience] || EXPERIENCE_COPY.home;

  return (
    <main
      className={`experience-screen experience-screen--${experience}`}
      aria-labelledby="experience-title"
    >
      <section className="experience-panel">
        <span className="experience-eyebrow">
          <i aria-hidden="true" />
          {copy.eyebrow}
        </span>
        <h1 id="experience-title">{copy.title}</h1>
        <p className="experience-description">{copy.description}</p>

        {experience === "home" && (
          <div className="hub-residents" aria-label="Meet the MoveSync friends">
            {CREATURES.map((creature, index) => (
              <div className="hub-resident" key={creature.id}>
                <span
                  className={`resident-portrait portrait-${creature.id}`}
                  aria-hidden="true"
                >
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <i />
                </span>
                <span className="hub-resident-copy">
                  <strong>{creature.name}</strong>
                  <small>{creature.description}</small>
                </span>
              </div>
            ))}
          </div>
        )}

        {experience === "games" && (
          <div className="experience-detail">
            <span>Three linked character puzzles</span>
            <i aria-hidden="true" />
            <span>Pointer and touch controls</span>
          </div>
        )}

        {experience === "gestures" && (
          <p className="experience-note">
            Camera permission is requested only when you start. The hand
            tracking model needs an internet connection to load.
          </p>
        )}

        {experience === "studio" && (
          <p className="experience-note">
            The current Living World stays loaded while you explore other
            sections.
          </p>
        )}

        {experience === "companion" && (
          <p className="experience-note">
            In the meantime, Piku, Tiku, and Miku are waiting in the Living
            World.
          </p>
        )}

        {experience === "games" && gameStatus === "finished" && (
          <p className="experience-note">
            Last round: {gameScore} {gameScore === 1 ? "point" : "points"}.
          </p>
        )}

        <ExperienceActions
          experience={experience}
          gameStatus={gameStatus}
          onLaunchGame={onLaunchGame}
          onStartGestures={onStartGestures}
          onOpenStudio={onOpenStudio}
        />
      </section>

      <div className="world-caption" aria-hidden="true">
        <span>THE LIVING WORLD</span>
        <strong>Piku · Tiku · Miku</strong>
      </div>
    </main>
  );
}
