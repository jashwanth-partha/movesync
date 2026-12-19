import { CREATURES } from "../features/playground/data";

const EXPERIENCE_COPY = {
  home: {
    eyebrow: "A LITTLE WORLD OF PLAY",
    title: "Make a little room for wonder.",
    description:
      "MoveSync is a little world of entertainment for the in-between moments. Meet Piku, Tiku, and Miku in a living world made for curious detours, playful discoveries, and the occasional bright little chase.",
  },
  games: {
    eyebrow: "PLAY / GAMES",
    title: "Pick your next round.",
    description:
      "Choose a Living World game. Both rounds use mouse and touch; optional hand tracking is not required.",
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
  onStartGestures,
  onOpenStudio,
}) {
  if (experience === "home") return null;

  if (experience === "games") {
    return (
      <div className="experience-actions">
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

function HubExperienceCard({
  title,
  description,
  status,
  actionLabel,
  href,
  onClick,
  progress,
  unavailable = false,
}) {
  return (
    <article
      className={`hub-experience-card${unavailable ? " is-unavailable" : ""}`}
    >
      <div className="hub-experience-card-heading">
        <h3>{title}</h3>
        <span className="hub-experience-status">{status}</span>
      </div>
      <p>{description}</p>
      {progress && (
        <p className="hub-game-progress">
          Plays: {progress.plays} · Best: {progress.bestScore} · Completed:{" "}
          {progress.completed ? "Yes" : "No"}
        </p>
      )}
      {href ? (
        <a className="hub-experience-action" href={href}>
          {actionLabel} <span aria-hidden="true">↗</span>
        </a>
      ) : (
        <button
          className="hub-experience-action"
          type="button"
          onClick={onClick}
        >
          {actionLabel} <span aria-hidden="true">↗</span>
        </button>
      )}
    </article>
  );
}

export default function ExperienceScreen({
  experience,
  gameStatus,
  hoopDropStatus,
  progressSnapshot,
  onLaunchGame,
  onStartGestures,
  onOpenStudio,
}) {
  if (experience === "world") return null;

  const copy = EXPERIENCE_COPY[experience] || EXPERIENCE_COPY.home;
  const groveProgress = progressSnapshot["clockwork-grove"] ?? {
    plays: 0,
    bestScore: 0,
    completed: false,
  };
  const hoopDropProgress = progressSnapshot["hoop-drop"] ?? {
    plays: 0,
    bestScore: 0,
    completed: false,
  };
  const getGameCardStatus = (runtimeStatus, progress) =>
    runtimeStatus === "paused"
      ? "Resume"
      : runtimeStatus === "playing"
        ? "In progress"
        : progress.completed
          ? "Completed"
          : "Available";
  const getGameActionLabel = (name, runtimeStatus, progress) =>
    runtimeStatus === "paused"
      ? `Resume ${name}`
      : runtimeStatus === "playing"
        ? `Open ${name}`
        : progress.completed
          ? `Play ${name} again`
          : `Play ${name}`;
  const renderGameCards = () => (
    <>
      <HubExperienceCard
        title="The Clockwork Grove: The Sleeping Grove"
        description="Help Piku bounce the brass gear, send Tiku to a raised bell-switch, and let Miku reveal and redirect the hidden energy path."
        status={getGameCardStatus(gameStatus, groveProgress)}
        actionLabel={getGameActionLabel(
          "the Grove",
          gameStatus,
          groveProgress,
        )}
        onClick={() => onLaunchGame("clockwork-grove")}
        progress={groveProgress}
      />
      <HubExperienceCard
        title="Hoop Drop"
        description="Drag playthings into a glowing hoop before the 45-second round ends. Every point comes from a real player drop."
        status={getGameCardStatus(hoopDropStatus, hoopDropProgress)}
        actionLabel={getGameActionLabel(
          "Hoop Drop",
          hoopDropStatus,
          hoopDropProgress,
        )}
        onClick={() => onLaunchGame("hoop-drop")}
        progress={hoopDropProgress}
      />
    </>
  );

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
          <>
            <section className="hub-experiences" aria-labelledby="hub-experiences-title">
              <h2 id="hub-experiences-title">Choose your next little adventure</h2>
              <div className="hub-experience-grid">
                <HubExperienceCard
                  title="Living World"
                  description="Explore with Piku, Tiku, and Miku in their interactive world."
                  status="Available"
                  actionLabel="Explore the world"
                  href="#world"
                />
                {renderGameCards()}
                <HubExperienceCard
                  title="Gesture play"
                  description={EXPERIENCE_COPY.gestures.description}
                  status="Available"
                  actionLabel="Explore hand play"
                  href="#gestures"
                />
                <HubExperienceCard
                  title="Creative Studio"
                  description={EXPERIENCE_COPY.studio.description}
                  status="Available"
                  actionLabel="Open Studio"
                  href="#studio"
                />
                <HubExperienceCard
                  title="AI Companion"
                  description="Not available yet: no secure chat service is connected."
                  status="Not available yet"
                  actionLabel="View availability"
                  href="#companion"
                  unavailable
                />
              </div>
            </section>
            <p className="experience-note">
              Game plays, best scores, and completion are session-only and are
              not saved yet.
            </p>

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
          </>
        )}

        {experience === "games" && (
          <>
            <section
              className="hub-experiences game-library"
              aria-labelledby="game-library-title"
            >
              <h2 id="game-library-title">Choose a game</h2>
              <div className="hub-experience-grid">{renderGameCards()}</div>
            </section>
            <p className="experience-note">
              Plays, best scores, and completion are kept in memory for this
              session only; they are not persisted yet.
            </p>
          </>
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

        <ExperienceActions
          experience={experience}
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
