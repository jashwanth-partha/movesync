import { useMemo, useState } from "react";
import TrainingSession from "./features/training/TrainingSession";
import { CHALLENGES } from "./data/challenges";

function Icon({ name, size = 18 }) {
  const paths = {
    overview: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
    performance: (
      <>
        <path d="M4 19V10" />
        <path d="M10 19V5" />
        <path d="M16 19v-7" />
        <path d="M22 19V3" />
      </>
    ),
    sessions: (
      <>
        <rect x="3" y="4" width="18" height="17" rx="2" />
        <path d="M7 2v4M17 2v4M3 9h18" />
        <path d="M8 13h3M13 13h3M8 17h3" />
      </>
    ),
    challenges: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <circle cx="12" cy="12" r="3" />
        <path d="M12 3.5V1.5M12 22.5v-2M3.5 12h-2M22.5 12h-2" />
      </>
    ),
    progress: (
      <>
        <path d="M4 19V5" />
        <path d="M4 19h16" />
        <path d="M7 15l4-4 3 2 5-7" />
      </>
    ),
    recommendations: (
      <>
        <path d="M9 18h6" />
        <path d="M10 21h4" />
        <path d="M8.5 15.5C7 14.3 6 12.4 6 10a6 6 0 1 1 12 0c0 2.4-1 4.3-2.5 5.5-.8.6-1.5 1.5-1.5 2.5h-4c0-1-.7-1.9-1.5-2.5Z" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.8 1.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V20h-2.6v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-1.8-1.8.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H6v-2.6h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1L9 6.6l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5V5h2.6v.5a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1 1.8 1.8-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1h.1V14h-.1a1.7 1.7 0 0 0-1.1 1Z" />
      </>
    ),
    play: (
      <path d="M8 5.5v13l10-6.5L8 5.5Z" />
    ),
    arrow: (
      <>
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </>
    ),
    chevron: (
      <path d="m9 18 6-6-6-6" />
    ),
    close: (
      <>
        <path d="m7 7 10 10" />
        <path d="m17 7-10 10" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

function getSessionScore(session) {
  return Number(
    session?.overallScore ??
      session?.score ??
      0
  );
}

function getTaskList(session) {
  return Array.isArray(session?.tasks)
    ? session.tasks
    : [];
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString(
    undefined,
    {
      month: "short",
      day: "numeric",
      year: "numeric",
    }
  );
}

function formatTime(value) {
  const seconds = Number(value || 0);

  if (seconds < 60) {
    return `${seconds.toFixed(1)}s`;
  }

  const minutes = Math.floor(seconds / 60);
  const remainder = Math.round(seconds % 60);

  return `${minutes}m ${String(
    remainder
  ).padStart(2, "0")}s`;
}

function average(values) {
  const valid = values
    .map(Number)
    .filter(Number.isFinite);

  if (!valid.length) return null;

  return valid.reduce(
    (sum, value) => sum + value,
    0
  ) / valid.length;
}

function MetricCard({
  label,
  value,
  meta,
  large = false,
}) {
  return (
    <div className="metric-card-dashboard">
      <span>{label}</span>
      <strong className={large ? "large" : ""}>
        {value}
      </strong>
      {meta && <small>{meta}</small>}
    </div>
  );
}

function MiniTrend({ values }) {
  const valid = values
    .map(Number)
    .filter(Number.isFinite);

  if (valid.length < 2) {
    return (
      <div className="mini-trend-empty">
        Complete more sessions to see your trend.
      </div>
    );
  }

  const width = 420;
  const height = 150;
  const padding = 16;

  const min = Math.min(...valid, 0);
  const max = Math.max(...valid, 100);
  const range = Math.max(max - min, 1);

  const points = valid
    .map((value, index) => {
      const x =
        padding +
        (index *
          (width - padding * 2)) /
          (valid.length - 1);

      const y =
        height -
        padding -
        ((value - min) / range) *
          (height - padding * 2);

      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg
      className="trend-svg"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
    >
      <line
        x1="16"
        y1="134"
        x2="404"
        y2="134"
        stroke="currentColor"
        opacity="0.08"
      />

      <line
        x1="16"
        y1="77"
        x2="404"
        y2="77"
        stroke="currentColor"
        opacity="0.05"
      />

      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {valid.map((value, index) => {
        const x =
          padding +
          (index *
            (width - padding * 2)) /
            (valid.length - 1);

        const y =
          height -
          padding -
          ((value - min) / range) *
            (height - padding * 2);

        return (
          <circle
            key={`${value}-${index}`}
            cx={x}
            cy={y}
            r="4"
            fill="currentColor"
          />
        );
      })}
    </svg>
  );
}

function Overview({
  history,
  onStart,
  onOpenSession,
}) {
  const sessions = history;

  const scores = sessions
    .map(getSessionScore)
    .filter(
      (value) => value > 0
    );

  const accuracyValues = sessions
    .map(
      (session) =>
        session.averageAccuracy ??
        session.accuracy
    )
    .filter((value) =>
      Number.isFinite(
        Number(value)
      )
    );

  const times = sessions
    .map(
      (session) =>
        session.averageTime ??
        session.duration
    )
    .filter((value) =>
      Number.isFinite(
        Number(value)
      )
    );

  const errors = sessions
    .map(
      (session) =>
        session.totalErrors ??
        session.errors
    )
    .filter((value) =>
      Number.isFinite(
        Number(value)
      )
    );

  const averageScore =
    average(scores);

  const averageAccuracy =
    average(accuracyValues);

  const averageTime =
    average(times);

  const totalErrors =
    errors.length
      ? errors.reduce(
          (sum, value) =>
            sum + Number(value),
          0
        )
      : null;

  const latest =
    sessions[0];

  return (
    <>
      <div className="dashboard-intro">
        <div>
          <p className="page-kicker">
            Overview
          </p>

          <h1>
            Movement training,
            measured.
          </h1>

          <p>
            Review hand coordination
            performance and progress
            across your MoveSync
            sessions.
          </p>
        </div>

        <button
          className="primary-action"
          onClick={onStart}
        >
          <Icon name="play" size={16} />
          Start Training
        </button>
      </div>

      <div className="dashboard-metrics">
        <MetricCard
          label="Average session score"
          value={
            averageScore == null
              ? "—"
              : Math.round(
                  averageScore
                )
          }
          meta={
            sessions.length
              ? `Across ${sessions.length} session${
                  sessions.length === 1
                    ? ""
                    : "s"
                }`
              : "No sessions yet"
          }
          large
        />

        <MetricCard
          label="Average accuracy"
          value={
            averageAccuracy == null
              ? "—"
              : `${Math.round(
                  averageAccuracy
                )}%`
          }
          meta="Movement precision"
        />

        <MetricCard
          label="Average completion time"
          value={
            averageTime == null
              ? "—"
              : formatTime(
                  averageTime
                )
          }
          meta="Per recorded session"
        />

        <MetricCard
          label="Total errors"
          value={
            totalErrors == null
              ? "—"
              : totalErrors
          }
          meta="Recorded attempts"
        />
      </div>

      <div className="dashboard-grid">
        <section className="panel performance-panel">
          <div className="panel-heading">
            <div>
              <h2>
                Performance Overview
              </h2>
              <p>
                Session score over time
              </p>
            </div>

            <span className="panel-tag">
              {sessions.length
                ? `${sessions.length} sessions`
                : "No data"}
            </span>
          </div>

          {sessions.length >= 2 ? (
            <>
              <div className="trend-chart">
                <MiniTrend
                  values={sessions
                    .slice()
                    .reverse()
                    .map(
                      getSessionScore
                    )}
                />
              </div>

              <div className="trend-labels">
                {sessions
                  .slice()
                  .reverse()
                  .map(
                    (session, index) => (
                      <span
                        key={
                          session.sessionId ??
                          session.id ??
                          index
                        }
                      >
                        S{index + 1}
                      </span>
                    )
                  )}
              </div>
            </>
          ) : (
            <div className="panel-empty">
              <strong>
                Your performance trend
                will appear here.
              </strong>

              <p>
                Complete at least two
                training sessions to
                start comparing
                performance over time.
              </p>

              <button
                className="text-action"
                onClick={onStart}
              >
                Start your first session
                <Icon
                  name="arrow"
                  size={15}
                />
              </button>
            </div>
          )}
        </section>

        <section className="panel latest-panel">
          <div className="panel-heading">
            <div>
              <h2>
                Latest Session
              </h2>
              <p>
                Most recent movement
                session
              </p>
            </div>
          </div>

          {latest ? (
            <button
              className="latest-session"
              onClick={() =>
                onOpenSession(
                  latest
                )
              }
            >
              <div className="latest-score">
                <span>
                  SCORE
                </span>

                <strong>
                  {getSessionScore(
                    latest
                  )}
                </strong>
              </div>

              <div className="latest-details">
                <span>
                  {formatDate(
                    latest.date ??
                      latest.timestamp
                  )}
                </span>

                <strong>
                  {latest.averageAccuracy != null
                    ? `${Math.round(
                        latest.averageAccuracy
                      )}% accuracy`
                    : "Accuracy pending"}
                </strong>

                <small>
                  {getTaskList(
                    latest
                  ).length
                    ? `${
                        getTaskList(
                          latest
                        ).length
                      } challenge recorded`
                    : "Session recorded"}
                </small>
              </div>

              <Icon
                name="chevron"
                size={18}
              />
            </button>
          ) : (
            <div className="panel-empty compact">
              <strong>
                No sessions yet
              </strong>

              <p>
                Your first completed
                session will appear
                here.
              </p>
            </div>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>
              Hand Coordination
            </h2>

            <p>
              Performance by challenge
            </p>
          </div>

          <button
            className="text-action"
            onClick={() => {}}
          >
            View challenges
            <Icon
              name="arrow"
              size={15}
            />
          </button>
        </div>

        <ChallengeBreakdown
          history={history}
        />
      </section>

      <div className="dashboard-grid bottom-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>
                Recent Sessions
              </h2>

              <p>
                Latest recorded training
              </p>
            </div>

            <span className="panel-tag">
              {sessions.length}
            </span>
          </div>

          {sessions.length ? (
            <div className="session-list">
              {sessions
                .slice(0, 5)
                .map(
                  (session, index) => (
                    <button
                      className="session-row"
                      key={
                        session.sessionId ??
                        session.id ??
                        index
                      }
                      onClick={() =>
                        onOpenSession(
                          session
                        )
                      }
                    >
                      <div className="session-date">
                        <strong>
                          {formatDate(
                            session.date ??
                              session.timestamp
                          )}
                        </strong>

                        <span>
                          {getTaskList(
                            session
                          ).length
                            ? `${
                                getTaskList(
                                  session
                                ).length
                              } challenge${
                                getTaskList(
                                  session
                                ).length ===
                                1
                                  ? ""
                                  : "s"
                              }`
                            : "Session"}
                        </span>
                      </div>

                      <div className="session-stat">
                        <span>
                          Score
                        </span>

                        <strong>
                          {getSessionScore(
                            session
                          )}
                        </strong>
                      </div>

                      <div className="session-stat">
                        <span>
                          Accuracy
                        </span>

                        <strong>
                          {session.averageAccuracy != null
                            ? `${Math.round(
                                session.averageAccuracy
                              )}%`
                            : "—"}
                        </strong>
                      </div>

                      <Icon
                        name="chevron"
                        size={17}
                      />
                    </button>
                  )
                )}
            </div>
          ) : (
            <div className="panel-empty compact">
              <strong>
                No recent sessions
              </strong>

              <p>
                Start a training session
                to populate your history.
              </p>
            </div>
          )}
        </section>

        <section className="panel recommendation-panel">
          <div className="panel-heading">
            <div>
              <h2>
                Next Focus
              </h2>

              <p>
                Performance-based feedback
              </p>
            </div>
          </div>

          <Recommendations
            history={history}
          />
        </section>
      </div>
    </>
  );
}

function ChallengeBreakdown({
  history,
}) {
  const taskStats = useMemo(() => {
    const map = {};

    CHALLENGES.forEach(
      (challenge) => {
        map[challenge.id] = {
          challenge,
          scores: [],
          accuracy: [],
          times: [],
          errors: [],
          attempts: [],
        };
      }
    );

    history.forEach((session) => {
      getTaskList(session).forEach(
        (task) => {
          if (!map[task.taskId]) {
            return;
          }

          const bucket =
            map[task.taskId];

          if (
            Number.isFinite(
              Number(task.score)
            )
          ) {
            bucket.scores.push(
              Number(task.score)
            );
          }

          if (
            Number.isFinite(
              Number(task.accuracy)
            )
          ) {
            bucket.accuracy.push(
              Number(task.accuracy)
            );
          }

          if (
            Number.isFinite(
              Number(task.duration)
            )
          ) {
            bucket.times.push(
              Number(task.duration)
            );
          }

          if (
            Number.isFinite(
              Number(task.errors)
            )
          ) {
            bucket.errors.push(
              Number(task.errors)
            );
          }

          if (
            Number.isFinite(
              Number(task.attempts)
            )
          ) {
            bucket.attempts.push(
              Number(task.attempts)
            );
          }
        }
      );
    });

    return Object.values(map);
  }, [history]);

  return (
    <div className="challenge-table">
      {taskStats.map(
        ({
          challenge,
          scores,
          accuracy,
          times,
          errors,
        }) => {
          const score =
            average(scores);

          const accuracyValue =
            average(accuracy);

          const time =
            average(times);

          const error =
            average(errors);

          const hasData =
            scores.length ||
            accuracy.length ||
            times.length;

          return (
            <div
              className="challenge-line"
              key={challenge.id}
            >
              <div className="challenge-name">
                <span>
                  {String(
                    challenge.number
                  ).padStart(2, "0")}
                </span>

                <strong>
                  {challenge.name}
                </strong>
              </div>

              <div className="challenge-bar-wrap">
                <div className="challenge-bar">
                  <div
                    style={{
                      width: `${
                        accuracyValue ??
                        0
                      }%`,
                    }}
                  />
                </div>

                <span>
                  {accuracyValue == null
                    ? "Not attempted"
                    : `${Math.round(
                        accuracyValue
                      )}%`}
                </span>
              </div>

              <div className="challenge-value">
                <span>
                  Avg time
                </span>

                <strong>
                  {time == null
                    ? "—"
                    : formatTime(
                        time
                      )}
                </strong>
              </div>

              <div className="challenge-value">
                <span>
                  Score
                </span>

                <strong>
                  {score == null
                    ? "—"
                    : Math.round(
                        score
                      )}
                </strong>
              </div>

              <div className="challenge-value errors">
                <span>
                  Errors
                </span>

                <strong>
                  {error == null
                    ? "—"
                    : Math.round(
                        error
                      )}
                </strong>
              </div>
            </div>
          );
        }
      )}
    </div>
  );
}

function Recommendations({
  history,
}) {
  if (!history.length) {
    return (
      <div className="recommendation-empty">
        <div className="recommendation-icon">
          <Icon
            name="recommendations"
            size={18}
          />
        </div>

        <strong>
          Your recommendations
          will appear here.
        </strong>

        <p>
          Complete a few hand
          coordination sessions
          so MoveSync can identify
          useful performance
          patterns.
        </p>
      </div>
    );
  }

  const tasks = history.flatMap(
    (session) =>
      getTaskList(session)
  );

  const taskGroups = {};

  tasks.forEach((task) => {
    if (!taskGroups[task.taskId]) {
      taskGroups[task.taskId] = [];
    }

    taskGroups[task.taskId].push(
      task
    );
  });

  const ranked =
    Object.entries(taskGroups)
      .map(
        ([
          taskId,
          values,
        ]) => ({
          taskId,
          taskName:
            values[0]?.taskName ??
            taskId,
          accuracy:
            average(
              values.map(
                (item) =>
                  item.accuracy
              )
            ),
          time:
            average(
              values.map(
                (item) =>
                  item.duration
              )
            ),
        })
      )
      .sort(
        (a, b) =>
          (a.accuracy ?? 100) -
          (b.accuracy ?? 100)
      );

  if (!ranked.length) {
    return (
      <div className="recommendation-empty">
        <strong>
          Not enough task data yet.
        </strong>

        <p>
          Complete more challenges
          to generate performance
          feedback.
        </p>
      </div>
    );
  }

  const focus =
    ranked[0];

  return (
    <div className="recommendation-content">
      <div className="recommendation-icon">
        <Icon
          name="recommendations"
          size={18}
        />
      </div>

      <span className="recommendation-label">
        NEXT FOCUS
      </span>

      <h3>
        {focus.taskName}
      </h3>

      <p>
        Recent accuracy for this
        challenge is{" "}
        <strong>
          {focus.accuracy == null
            ? "not available"
            : `${Math.round(
                focus.accuracy
              )}%`}
        </strong>
        {focus.time != null
          ? ` with an average completion time of ${focus.time.toFixed(
              1
            )}s.`
          : "."}
      </p>

      <span className="neutral-note">
        Based on recorded session
        performance.
      </span>
    </div>
  );
}

function PerformancePage({
  history,
  onStart,
}) {
  const scores = history
    .map(getSessionScore)
    .filter(
      (value) => value > 0
    );

  const accuracy = average(
    history.map(
      (session) =>
        session.averageAccuracy
    )
  );

  const time = average(
    history.map(
      (session) =>
        session.averageTime ??
        session.duration
    )
  );

  return (
    <>
      <div className="dashboard-intro">
        <div>
          <p className="page-kicker">
            Performance
          </p>

          <h1>
            Understand the movement.
          </h1>

          <p>
            Review the metrics generated
            from completed hand
            coordination sessions.
          </p>
        </div>

        <button
          className="primary-action"
          onClick={onStart}
        >
          <Icon name="play" size={16} />
          Start Training
        </button>
      </div>

      <div className="dashboard-metrics">
        <MetricCard
          label="Sessions recorded"
          value={history.length || "—"}
          meta="Saved on this device"
        />

        <MetricCard
          label="Average score"
          value={
            scores.length
              ? Math.round(
                  average(scores)
                )
              : "—"
          }
          meta="Out of 100"
        />

        <MetricCard
          label="Average accuracy"
          value={
            accuracy == null
              ? "—"
              : `${Math.round(
                  accuracy
                )}%`
          }
          meta="Recorded movement quality"
        />

        <MetricCard
          label="Average time"
          value={
            time == null
              ? "—"
              : formatTime(time)
          }
          meta="Per session"
        />
      </div>

      <section className="panel large-performance">
        <div className="panel-heading">
          <div>
            <h2>
              Session performance
            </h2>

            <p>
              Overall score across
              recorded sessions
            </p>
          </div>
        </div>

        {history.length >= 2 ? (
          <div className="big-chart">
            <MiniTrend
              values={history
                .slice()
                .reverse()
                .map(
                  getSessionScore
                )}
            />
          </div>
        ) : (
          <div className="panel-empty">
            <strong>
              Not enough sessions for
              a performance trend.
            </strong>

            <p>
              Complete another session
              to compare performance.
            </p>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>
              Hand coordination
            </h2>

            <p>
              Task-level metrics
            </p>
          </div>
        </div>

        <ChallengeBreakdown
          history={history}
        />
      </section>
    </>
  );
}

function SessionsPage({
  history,
  onStart,
  onOpenSession,
}) {
  return (
    <>
      <div className="dashboard-intro">
        <div>
          <p className="page-kicker">
            Sessions
          </p>

          <h1>
            Training history.
          </h1>

          <p>
            Every completed session
            is stored locally on this
            device.
          </p>
        </div>

        <button
          className="primary-action"
          onClick={onStart}
        >
          <Icon name="play" size={16} />
          Start Training
        </button>
      </div>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>
              All sessions
            </h2>

            <p>
              {history.length} recorded
            </p>
          </div>
        </div>

        {history.length ? (
          <div className="session-list full">
            {history.map(
              (
                session,
                index
              ) => (
                <button
                  className="session-row"
                  key={
                    session.sessionId ??
                    session.id ??
                    index
                  }
                  onClick={() =>
                    onOpenSession(
                      session
                    )
                  }
                >
                  <div className="session-date">
                    <strong>
                      {formatDate(
                        session.date ??
                          session.timestamp
                      )}
                    </strong>

                    <span>
                      {
                        getTaskList(
                          session
                        ).length
                      } challenge
                      {getTaskList(
                        session
                      ).length === 1
                        ? ""
                        : "s"}
                    </span>
                  </div>

                  <div className="session-stat">
                    <span>
                      Score
                    </span>

                    <strong>
                      {getSessionScore(
                        session
                      )}
                    </strong>
                  </div>

                  <div className="session-stat">
                    <span>
                      Accuracy
                    </span>

                    <strong>
                      {session.averageAccuracy != null
                        ? `${Math.round(
                            session.averageAccuracy
                          )}%`
                        : "—"}
                    </strong>
                  </div>

                  <div className="session-stat">
                    <span>
                      Time
                    </span>

                    <strong>
                      {session.averageTime != null
                        ? formatTime(
                            session.averageTime
                          )
                        : "—"}
                    </strong>
                  </div>

                  <Icon
                    name="chevron"
                    size={17}
                  />
                </button>
              )
            )}
          </div>
        ) : (
          <div className="empty-large">
            <div className="empty-mark">
              01
            </div>

            <h3>
              No sessions recorded
            </h3>

            <p>
              Complete your first
              hand-coordination
              challenge to start
              building your history.
            </p>

            <button
              className="primary-action"
              onClick={onStart}
            >
              <Icon
                name="play"
                size={16}
              />
              Start Training
            </button>
          </div>
        )}
      </section>
    </>
  );
}

function ChallengesPage({
  history,
  onStart,
}) {
  return (
    <>
      <div className="dashboard-intro">
        <div>
          <p className="page-kicker">
            Challenges
          </p>

          <h1>
            Hand coordination tasks.
          </h1>

          <p>
            MoveSync currently defines
            five hand-focused challenge
            types for the training
            system.
          </p>
        </div>

        <button
          className="primary-action"
          onClick={onStart}
        >
          <Icon name="play" size={16} />
          Start Training
        </button>
      </div>

      <section className="challenge-cards">
        {CHALLENGES.map(
          (challenge) => {
            const matchingTasks =
              history.flatMap(
                (session) =>
                  getTaskList(
                    session
                  )
              ).filter(
                (task) =>
                  task.taskId ===
                  challenge.id
              );

            const score =
              average(
                matchingTasks.map(
                  (task) =>
                    task.score
                )
              );

            const accuracy =
              average(
                matchingTasks.map(
                  (task) =>
                    task.accuracy
                )
              );

            return (
              <article
                className="challenge-card"
                key={challenge.id}
              >
                <div className="challenge-card-top">
                  <span>
                    {String(
                      challenge.number
                    ).padStart(
                      2,
                      "0"
                    )}
                  </span>

                  <span className="status-chip">
                    {matchingTasks.length
                      ? "Recorded"
                      : "Not attempted"}
                  </span>
                </div>

                <h2>
                  {challenge.name}
                </h2>

                <p>
                  {challenge.instruction}
                </p>

                <div className="challenge-card-stats">
                  <div>
                    <span>
                      Accuracy
                    </span>

                    <strong>
                      {accuracy == null
                        ? "—"
                        : `${Math.round(
                            accuracy
                          )}%`}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Score
                    </span>

                    <strong>
                      {score == null
                        ? "—"
                        : Math.round(
                            score
                          )}
                    </strong>
                  </div>
                </div>
              </article>
            );
          }
        )}
      </section>
    </>
  );
}

function ProgressPage({
  history,
  onStart,
}) {
  const scores = history
    .map(getSessionScore)
    .filter(
      (value) => value > 0
    );

  const accuracyValues =
    history
      .map(
        (session) =>
          session.averageAccuracy
      )
      .filter((value) =>
        Number.isFinite(
          Number(value)
        )
      );

  const totalChallenges =
    history.reduce(
      (sum, session) =>
        sum +
        getTaskList(
          session
        ).length,
      0
    );

  const currentScore =
    scores[0] ?? null;

  const previousScore =
    scores[1] ?? null;

  const change =
    currentScore != null &&
    previousScore != null
      ? currentScore -
        previousScore
      : null;

  return (
    <>
      <div className="dashboard-intro">
        <div>
          <p className="page-kicker">
            Progress
          </p>

          <h1>
            See how your sessions
            change over time.
          </h1>

          <p>
            Progress is generated from
            your recorded MoveSync
            sessions.
          </p>
        </div>

        <button
          className="primary-action"
          onClick={onStart}
        >
          <Icon name="play" size={16} />
          Start Training
        </button>
      </div>

      <div className="dashboard-metrics">
        <MetricCard
          label="Sessions"
          value={
            history.length || "—"
          }
          meta="Completed"
        />

        <MetricCard
          label="Challenges completed"
          value={
            totalChallenges || "—"
          }
          meta="Across recorded sessions"
        />

        <MetricCard
          label="Current score"
          value={
            currentScore == null
              ? "—"
              : currentScore
          }
          meta={
            change == null
              ? "Need another session"
              : `${
                  change >= 0
                    ? "+"
                    : ""
                }${change} vs previous`
          }
        />

        <MetricCard
          label="Average accuracy"
          value={
            average(
              accuracyValues
            ) == null
              ? "—"
              : `${Math.round(
                  average(
                    accuracyValues
                  )
                )}%`
          }
          meta="Recorded performance"
        />
      </div>

      <section className="panel large-performance">
        <div className="panel-heading">
          <div>
            <h2>
              Progress trend
            </h2>

            <p>
              Session score over time
            </p>
          </div>
        </div>

        {history.length >= 2 ? (
          <div className="big-chart">
            <MiniTrend
              values={history
                .slice()
                .reverse()
                .map(
                  getSessionScore
                )}
            />
          </div>
        ) : (
          <div className="panel-empty">
            <strong>
              Your progress starts with
              your next session.
            </strong>

            <p>
              Complete at least two
              sessions to create a
              meaningful trend.
            </p>

            <button
              className="text-action"
              onClick={onStart}
            >
              Start Training
              <Icon
                name="arrow"
                size={15}
              />
            </button>
          </div>
        )}
      </section>
    </>
  );
}

function RecommendationsPage({
  history,
  onStart,
}) {
  return (
    <>
      <div className="dashboard-intro">
        <div>
          <p className="page-kicker">
            Recommendations
          </p>

          <h1>
            Your next focus.
          </h1>

          <p>
            Neutral feedback generated
            from recorded hand-movement
            performance.
          </p>
        </div>

        <button
          className="primary-action"
          onClick={onStart}
        >
          <Icon name="play" size={16} />
          Start Training
        </button>
      </div>

      <section className="panel">
        <Recommendations
          history={history}
        />
      </section>

      {history.length ? (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>
                How recommendations work
              </h2>

              <p>
                MoveSync uses recorded
                performance data.
              </p>
            </div>
          </div>

          <div className="recommendation-rules">
            <div>
              <strong>
                Accuracy
              </strong>

              <p>
                Looks at how consistently
                the detected hand reaches
                the intended target.
              </p>
            </div>

            <div>
              <strong>
                Time
              </strong>

              <p>
                Tracks how long a challenge
                takes to complete.
              </p>
            </div>

            <div>
              <strong>
                Errors
              </strong>

              <p>
                Records unsuccessful
                attempts during a task.
              </p>
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}

function SessionModal({
  session,
  onClose,
}) {
  if (!session) {
    return null;
  }

  const tasks =
    getTaskList(session);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={onClose}
    >
      <div
        className="session-modal"
        onMouseDown={(event) =>
          event.stopPropagation()
        }
      >
        <div className="modal-header">
          <div>
            <span>
              SESSION DETAIL
            </span>

            <h2>
              {formatDate(
                session.date ??
                  session.timestamp
              )}
            </h2>
          </div>

          <button
            className="icon-button"
            onClick={onClose}
          >
            <Icon
              name="close"
              size={19}
            />
          </button>
        </div>

        <div className="modal-score">
          <div>
            <span>
              SESSION SCORE
            </span>

            <strong>
              {getSessionScore(
                session
              )}
            </strong>
          </div>

          <div>
            <span>
              ACCURACY
            </span>

            <strong>
              {session.averageAccuracy != null
                ? `${Math.round(
                    session.averageAccuracy
                  )}%`
                : "—"}
            </strong>
          </div>

          <div>
            <span>
              TIME
            </span>

            <strong>
              {session.averageTime != null
                ? formatTime(
                    session.averageTime
                  )
                : "—"}
            </strong>
          </div>

          <div>
            <span>
              ERRORS
            </span>

            <strong>
              {session.totalErrors ??
                "—"}
            </strong>
          </div>
        </div>

        <div className="modal-section">
          <div className="modal-section-heading">
            <strong>
              Challenge results
            </strong>

            <span>
              {tasks.length} recorded
            </span>
          </div>

          {tasks.length ? (
            tasks.map(
              (task, index) => (
                <div
                  className="modal-task"
                  key={
                    task.taskId ??
                    index
                  }
                >
                  <div>
                    <span>
                      {String(
                        index + 1
                      ).padStart(
                        2,
                        "0"
                      )}
                    </span>

                    <strong>
                      {task.taskName}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Accuracy
                    </span>

                    <strong>
                      {task.accuracy != null
                        ? `${Math.round(
                            task.accuracy
                          )}%`
                        : "—"}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Time
                    </span>

                    <strong>
                      {task.duration != null
                        ? formatTime(
                            task.duration
                          )
                        : "—"}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Score
                    </span>

                    <strong>
                      {task.score ??
                        "—"}
                    </strong>
                  </div>
                </div>
              )
            )
          ) : (
            <div className="modal-empty">
              No individual challenge
              records are available for
              this session yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function App() {
  const [page, setPage] =
    useState("overview");

  const [training, setTraining] =
    useState(false);

  const [selectedSession, setSelectedSession] =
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

  const navItems = [
    {
      id: "overview",
      label: "Overview",
      icon: "overview",
    },
    {
      id: "performance",
      label: "Performance",
      icon: "performance",
    },
    {
      id: "sessions",
      label: "Sessions",
      icon: "sessions",
    },
    {
      id: "challenges",
      label: "Challenges",
      icon: "challenges",
    },
    {
      id: "progress",
      label: "Progress",
      icon: "progress",
    },
    {
      id: "recommendations",
      label: "Recommendations",
      icon: "recommendations",
    },
  ];

  const handleComplete = (
    session
  ) => {
    try {
      const previous =
        JSON.parse(
          localStorage.getItem(
            "movesync-history"
          ) || "[]"
        );

      const next = [
        session,
        ...previous,
      ].slice(0, 20);

      localStorage.setItem(
        "movesync-history",
        JSON.stringify(next)
      );

      setHistory(next);
    } catch {
      setHistory([
        session,
      ]);
    }

    setTraining(false);
    setPage("overview");
  };

  if (training) {
    return (
      <>
        <TrainingSession
          onComplete={
            handleComplete
          }
          onExit={() =>
            setTraining(false)
          }
        />
      </>
    );
  }

  let content;

  if (page === "overview") {
    content = (
      <Overview
        history={history}
        onStart={() =>
          setTraining(true)
        }
        onOpenSession={
          setSelectedSession
        }
      />
    );
  }

  if (page === "performance") {
    content = (
      <PerformancePage
        history={history}
        onStart={() =>
          setTraining(true)
        }
      />
    );
  }

  if (page === "sessions") {
    content = (
      <SessionsPage
        history={history}
        onStart={() =>
          setTraining(true)
        }
        onOpenSession={
          setSelectedSession
        }
      />
    );
  }

  if (page === "challenges") {
    content = (
      <ChallengesPage
        history={history}
        onStart={() =>
          setTraining(true)
        }
      />
    );
  }

  if (page === "progress") {
    content = (
      <ProgressPage
        history={history}
        onStart={() =>
          setTraining(true)
        }
      />
    );
  }

  if (
    page ===
    "recommendations"
  ) {
    content = (
      <RecommendationsPage
        history={history}
        onStart={() =>
          setTraining(true)
        }
      />
    );
  }

  return (
    <main className="dashboard-app">
      <aside className="sidebar">
        <div className="brand-block">
          <div className="brand-mark">
            M
          </div>

          <div>
            <strong>
              MoveSync
            </strong>

            <span>
              Movement intelligence
            </span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <span className="nav-label">
            WORKSPACE
          </span>

          {navItems.map(
            (item) => (
              <button
                key={item.id}
                className={`nav-item ${
                  page === item.id
                    ? "active"
                    : ""
                }`}
                onClick={() =>
                  setPage(item.id)
                }
              >
                <Icon
                  name={item.icon}
                  size={17}
                />

                <span>
                  {item.label}
                </span>
              </button>
            )
          )}
        </nav>

        <div className="sidebar-bottom">
          <button
            className="nav-item"
            onClick={() =>
              setPage(
                "recommendations"
              )
            }
          >
            <Icon
              name="settings"
              size={17}
            />

            <span>
              Settings
            </span>
          </button>

          <div className="account-block">
            <div className="avatar">
              M
            </div>

            <div>
              <strong>
                MoveSync User
              </strong>

              <span>
                Local profile
              </span>
            </div>
          </div>
        </div>
      </aside>

      <section className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <span>
              HAND COORDINATION
            </span>
          </div>

          <div className="header-actions">
            <button
              className="header-start"
              onClick={() =>
                setTraining(true)
              }
            >
              Start Session
            </button>

            <div className="header-avatar">
              M
            </div>
          </div>
        </header>

        <div className="dashboard-content">
          {content}
        </div>
      </section>

      <SessionModal
        session={
          selectedSession
        }
        onClose={() =>
          setSelectedSession(null)
        }
      />
    </main>
  );
}

export default App;
