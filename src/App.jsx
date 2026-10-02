import { useMemo, useState } from "react";
import TrainingSession from "./features/training/TrainingSession";

function saveSession(session) {
  const previous = (() => {
    try {
      return JSON.parse(
        localStorage.getItem(
          "movesync-history"
        ) || "[]"
      );
    } catch {
      return [];
    }
  })();

  const next = [
    session,
    ...previous,
  ].slice(0, 20);

  localStorage.setItem(
    "movesync-history",
    JSON.stringify(next)
  );

  return next;
}

function App() {
  const [screen, setScreen] =
    useState("home");

  const [lastSession, setLastSession] =
    useState(null);

  const [history, setHistory] =
    useState(() => {
      try {
        return JSON.parse(
          localStorage.getItem(
            "movesync-history"
          ) || "[]"
        );
      } catch {
        return [];
      }
    });

  const bestScore = useMemo(() => {
    if (!history.length) {
      return null;
    }

    return Math.max(
      ...history.map(
        (session) =>
          session.overallScore
      )
    );
  }, [history]);

  const handleComplete = (session) => {
    const nextHistory =
      saveSession(session);

    setHistory(nextHistory);
    setLastSession(session);
    setScreen("results");
  };

  if (screen === "training") {
    return (
      <TrainingSession
        onComplete={
          handleComplete
        }
        onExit={() =>
          setScreen("home")
        }
      />
    );
  }

  if (
    screen === "results" &&
    lastSession
  ) {
    return (
      <main className="results-page">
        <div className="results-card">
          <div className="results-header">
            <div>
              <p className="eyebrow">
                Session complete
              </p>

              <h1>
                Nice work.
              </h1>

              <p className="results-subtitle">
                Your latest movement
                session has been
                saved on this device.
              </p>
            </div>

            <button
              className="back-button"
              onClick={() =>
                setScreen("home")
              }
            >
              Home
            </button>
          </div>

          <div className="score-hero">
            <div>
              <span>
                SESSION SCORE
              </span>

              <strong>
                {
                  lastSession.overallScore
                }
              </strong>

              <small>
                / 100
              </small>
            </div>

            <div className="score-ring">
              <b>
                {
                  lastSession.tasks
                    .length
                }
              </b>

              <span>
                completed
              </span>
            </div>
          </div>

          <div className="result-grid">
            <div className="metric-card">
              <span>
                Accuracy
              </span>

              <strong>
                {
                  lastSession.averageAccuracy
                }%
              </strong>
            </div>

            <div className="metric-card">
              <span>
                Completion time
              </span>

              <strong>
                {
                  lastSession.averageTime.toFixed(
                    1
                  )
                }s
              </strong>
            </div>

            <div className="metric-card">
              <span>
                Errors
              </span>

              <strong>
                {
                  lastSession.totalErrors
                }
              </strong>
            </div>
          </div>

          <section className="challenge-results">
            <div className="section-heading">
              <span>
                Challenge breakdown
              </span>

              <small>
                Latest session
              </small>
            </div>

            {lastSession.tasks.map(
              (task) => (
                <div
                  className="challenge-result-row"
                  key={task.taskId}
                >
                  <div>
                    <span>
                      01
                    </span>

                    <strong>
                      {task.taskName}
                    </strong>
                  </div>

                  <div>
                    <small>
                      {task.duration}s
                    </small>

                    <b>
                      {task.score}
                    </b>
                  </div>
                </div>
              )
            )}
          </section>

          <button
            className="start-button large"
            onClick={() =>
              setScreen(
                "training"
              )
            }
          >
            Train Again{" "}
            <span>→</span>
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="app">
      <nav className="navbar">
        <div className="logo">
          Move<span>Sync</span>
        </div>

        <div className="nav-status">
          Hand Coordination
        </div>
      </nav>

      <section className="hero">
        <div className="hero-content">
          <p className="eyebrow">
            Movement training,
            measured.
          </p>

          <h1>
            Move.
            <br />
            Play.
            <br />
            Improve.
          </h1>

          <p className="description">
            MoveSync turns hand
            coordination challenges
            into an interactive
            camera-based training
            experience.
          </p>

          <button
            className="start-button large"
            onClick={() =>
              setScreen(
                "training"
              )
            }
          >
            Start Training{" "}
            <span>→</span>
          </button>

          <div className="stats">
            <div>
              <strong>
                05
              </strong>

              <span>
                Hand Challenges
              </span>
            </div>

            <div>
              <strong>
                Live
              </strong>

              <span>
                Movement Tracking
              </span>
            </div>

            <div>
              <strong>
                {bestScore || "—"}
              </strong>

              <span>
                Best Session Score
              </span>
            </div>
          </div>
        </div>

        <div className="visual">
          <div className="movement-orb orb-one"></div>
          <div className="movement-orb orb-two"></div>

          <div className="movement-card">
            <span>
              HAND COORDINATION
            </span>

            <strong>
              MOVE
            </strong>

            <small>
              Camera-based training
            </small>
          </div>
        </div>
      </section>
    </main>
  );
}

export default App;
