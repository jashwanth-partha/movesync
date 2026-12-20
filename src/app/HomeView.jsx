import { CREATURES } from "../features/playground/data";
import { playCharacterGreeting, playSelect } from "../shared/audio/soundEngine";

const PORTALS = [
  {
    id: "world",
    title: "Living World",
    detail: "Explore with friends & toys",
    href: "#world",
    accent: "var(--char-piku)",
  },
  {
    id: "games",
    title: "Games",
    detail: "Skyrail Rush & Ludo Kingdom",
    href: "#games",
    accent: "var(--color-gesture)",
  },
  {
    id: "gestures",
    title: "Gesture Play",
    detail: "Portal Runner & Magic Hands",
    href: "#gestures",
    accent: "var(--color-camera)",
  },
  {
    id: "studio",
    title: "Studio",
    detail: "Recolor, scale & save",
    href: "#studio",
    accent: "var(--char-miku)",
  },
  {
    id: "companion",
    title: "Companion",
    detail: "Hang out with Piku, Tiku & Miku",
    href: "#companion",
    accent: "var(--char-tiku)",
  },
];

export default function HomeView({
  environmentName,
  selected,
  onGreetCreature,
  onOpenCompanion,
}) {
  return (
    <main className="universe-home" aria-labelledby="home-title">
      <section className="home-hero">
        <p className="home-kicker">
          MoveSync Universe · {environmentName}
        </p>
        <h1 id="home-title">
          Enter a world where everything is an invitation to play.
        </h1>
        <p className="home-lead">
          Drop into the Living Field with Piku, Tiku, and Miku—race suspended
          skyrails, roll into Ludo Kingdom, soar through Portal Runner,
          customize companions, and steal a few bright minutes back.
        </p>
        <div className="home-cta-row">
          <a
            className="universe-btn universe-btn--primary"
            href="#world"
            onClick={() => playSelect()}
          >
            Enter the Living World
            <span aria-hidden="true">↗</span>
          </a>
          <a
            className="universe-btn universe-btn--ghost"
            href="#games"
            onClick={() => playSelect()}
          >
            Explore Games
          </a>
        </div>
      </section>

      <aside className="home-residents" aria-label="Meet the residents">
        {CREATURES.map((creature) => {
          const isFocused = selected === creature.id;
          return (
            <button
              key={creature.id}
              type="button"
              className={`resident-spot${isFocused ? " is-focused" : ""}`}
              data-creature={creature.id}
              aria-pressed={isFocused}
              onClick={() => {
                playCharacterGreeting(creature.id);
                onGreetCreature(creature.id);
              }}
            >
              <span
                className={`resident-portrait portrait-${creature.id}`}
                aria-hidden="true"
              >
                <i />
              </span>
              <span className="resident-spot-copy">
                <strong>{creature.name}</strong>
                <span>{creature.description}</span>
              </span>
              <span
                className="resident-spot-link"
                onClick={(event) => {
                  event.stopPropagation();
                  playSelect();
                  onOpenCompanion(creature.id);
                }}
                role="button"
                tabIndex={0}
                aria-label={`Visit ${creature.name} in Companion`}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    event.stopPropagation();
                    playSelect();
                    onOpenCompanion(creature.id);
                  }
                }}
              >
                Visit →
              </span>
            </button>
          );
        })}
      </aside>

      <nav className="portal-dock" aria-label="Universe destinations">
        {PORTALS.map((portal) => (
          <a
            key={portal.id}
            className="portal-link"
            href={portal.href}
            style={{ "--portal-accent": portal.accent }}
            onClick={() => playSelect()}
          >
            <span className="portal-bar" aria-hidden="true" />
            <strong>{portal.title}</strong>
            <span>{portal.detail}</span>
          </a>
        ))}
      </nav>
    </main>
  );
}
