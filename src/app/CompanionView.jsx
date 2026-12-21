import { useEffect, useRef, useState } from "react";
import CompanionMarkdown from "./CompanionMarkdown";
import {
  checkAnswer,
  COMPANION_ORDER,
  generatePatternSequence,
  getCompanionProfile,
} from "../features/companion/companionData.mjs";
import { defaultCompanionAdapter } from "../features/companion/companionAdapter.mjs";
import {
  playCelebration,
  playCharacterGreeting,
  playLantern,
  playSelect,
} from "../shared/audio/soundEngine";

function PikuActivities({ profile, onReact }) {
  const [mode, setMode] = useState("mystery");
  const [mysteryIdx, setMysteryIdx] = useState(0);
  const [clueCount, setClueCount] = useState(1);
  const [guessResult, setGuessResult] = useState(null);
  const [jokeIdx, setJokeIdx] = useState(0);
  const [showPunchline, setShowPunchline] = useState(false);
  const [challengeIdx, setChallengeIdx] = useState(0);

  const mystery = profile.mysteries[mysteryIdx % profile.mysteries.length];
  const joke = profile.jokes[jokeIdx % profile.jokes.length];

  return (
    <div className="companion-play-deck">
      <div className="companion-subtabs" role="tablist" aria-label="Piku activities">
        {profile.activities.map((item) => (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={mode === item.id}
            className={mode === item.id ? "is-active" : ""}
            onClick={() => {
              playSelect();
              setMode(item.id);
              onReact();
            }}
          >
            {item.title}
          </button>
        ))}
      </div>

      {mode === "mystery" && (
        <div className="companion-play-row">
          <div className="companion-play-copy">
            <p className="companion-mini-kicker">
              Mystery {(mysteryIdx % profile.mysteries.length) + 1}/{profile.mysteries.length}
            </p>
            <h3>Guess what Piku is hiding</h3>
            <ul className="companion-clues">
              {mystery.clues.slice(0, clueCount).map((clue) => (
                <li key={clue}>{clue}</li>
              ))}
            </ul>
            {guessResult && (
              <p className={`companion-feedback is-${guessResult}`} role="status">
                {guessResult === "correct"
                  ? `Got it! It was ${mystery.answer}.`
                  : "Not quite—try another guess or reveal a clue."}
              </p>
            )}
          </div>
          <div className="companion-play-controls">
            <div className="companion-choice-row">
              {mystery.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className="companion-choice-btn"
                  onClick={() => {
                    const correct = checkAnswer(opt, mystery.answer);
                    setGuessResult(correct ? "correct" : "wrong");
                    if (correct) {
                      playCelebration();
                      onReact();
                    } else {
                      playSelect();
                    }
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
            <div className="companion-inline-actions">
              {clueCount < mystery.clues.length && guessResult !== "correct" && (
                <button
                  type="button"
                  className="companion-link-btn"
                  onClick={() => {
                    playSelect();
                    setClueCount((c) => Math.min(mystery.clues.length, c + 1));
                  }}
                >
                  Next clue ({mystery.clues.length - clueCount})
                </button>
              )}
              <button
                type="button"
                className="companion-link-btn"
                onClick={() => {
                  playSelect();
                  setMysteryIdx((i) => i + 1);
                  setClueCount(1);
                  setGuessResult(null);
                }}
              >
                Next mystery →
              </button>
            </div>
          </div>
        </div>
      )}

      {mode === "jokes" && (
        <div className="companion-play-row">
          <div className="companion-play-copy">
            <p className="companion-mini-kicker">Joke Jar</p>
            <h3>{joke.setup}</h3>
            {showPunchline && (
              <p className="companion-punchline" role="status">{joke.punchline}</p>
            )}
          </div>
          <div className="companion-play-controls companion-inline-actions">
            {!showPunchline && (
              <button
                type="button"
                className="universe-btn universe-btn--primary"
                onClick={() => {
                  setShowPunchline(true);
                  playLantern(3);
                  onReact();
                }}
              >
                Show punchline
              </button>
            )}
            <button
              type="button"
              className="companion-choice-btn"
              onClick={() => {
                playSelect();
                setJokeIdx((i) => i + 1);
                setShowPunchline(false);
                onReact();
              }}
            >
              Another joke →
            </button>
          </div>
        </div>
      )}

      {mode === "challenge" && (
        <div className="companion-play-row">
          <div className="companion-play-copy">
            <p className="companion-mini-kicker">Silly Challenge · 30s</p>
            <h3>{profile.challenges[challengeIdx % profile.challenges.length]}</h3>
          </div>
          <div className="companion-play-controls">
            <button
              type="button"
              className="universe-btn universe-btn--primary"
              onClick={() => {
                setChallengeIdx((i) => i + 1);
                playCharacterGreeting("blob");
                onReact();
              }}
            >
              Shuffle challenge
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function TikuActivities({ profile, onReact }) {
  const [mode, setMode] = useState("story");
  const [storyChoice, setStoryChoice] = useState(null);
  const [endingIdx, setEndingIdx] = useState(null);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizFeedback, setQuizFeedback] = useState(null);
  const [promptIdx, setPromptIdx] = useState(0);

  const story = profile.stories[0];
  const quiz = profile.quizzes[quizIdx % profile.quizzes.length];

  return (
    <div className="companion-play-deck">
      <div className="companion-subtabs" role="tablist" aria-label="Tiku activities">
        {profile.activities.map((item) => (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={mode === item.id}
            className={mode === item.id ? "is-active" : ""}
            onClick={() => {
              playSelect();
              setMode(item.id);
              onReact();
            }}
          >
            {item.title}
          </button>
        ))}
      </div>

      {mode === "story" && (
        <div className="companion-play-row">
          <div className="companion-play-copy">
            <p className="companion-mini-kicker">Story Builder</p>
            <p className="companion-story-text">
              {storyChoice === null
                ? story.prompt
                : endingIdx === null
                  ? story.choices[storyChoice].next
                  : story.endings[endingIdx]}
            </p>
          </div>
          <div className="companion-play-controls companion-choice-row">
            {storyChoice === null ? (
              story.choices.map((choice, idx) => (
                <button
                  key={choice.label}
                  type="button"
                  className="companion-choice-btn"
                  onClick={() => {
                    playLantern(2);
                    setStoryChoice(idx);
                    onReact();
                  }}
                >
                  {choice.label}
                </button>
              ))
            ) : endingIdx === null ? (
              <>
                <button
                  type="button"
                  className="companion-choice-btn"
                  onClick={() => {
                    playCelebration();
                    setEndingIdx(0);
                    onReact();
                  }}
                >
                  A cheerful brass band
                </button>
                <button
                  type="button"
                  className="companion-choice-btn"
                  onClick={() => {
                    playCelebration();
                    setEndingIdx(1);
                    onReact();
                  }}
                >
                  A pocket telescope
                </button>
              </>
            ) : (
              <button
                type="button"
                className="companion-choice-btn"
                onClick={() => {
                  playSelect();
                  setStoryChoice(null);
                  setEndingIdx(null);
                }}
              >
                Restart story
              </button>
            )}
          </div>
        </div>
      )}

      {mode === "quiz" && (
        <div className="companion-play-row">
          <div className="companion-play-copy">
            <p className="companion-mini-kicker">
              Cheer Quiz · {(quizIdx % profile.quizzes.length) + 1}/{profile.quizzes.length}
            </p>
            <h3>{quiz.question}</h3>
            {quizFeedback && (
              <p className={`companion-feedback is-${quizFeedback}`} role="status">
                {quizFeedback === "correct"
                  ? `Hooray! ${quiz.answer} is right.`
                  : `Close! It's ${quiz.answer}.`}
              </p>
            )}
          </div>
          <div className="companion-play-controls">
            <div className="companion-choice-row">
              {quiz.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className="companion-choice-btn"
                  onClick={() => {
                    const ok = checkAnswer(opt, quiz.answer);
                    setQuizFeedback(ok ? "correct" : "wrong");
                    if (ok) {
                      playCelebration();
                      onReact();
                    } else {
                      playSelect();
                    }
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="companion-link-btn"
              onClick={() => {
                playSelect();
                setQuizIdx((i) => i + 1);
                setQuizFeedback(null);
              }}
            >
              Next question →
            </button>
          </div>
        </div>
      )}

      {mode === "imagine" && (
        <div className="companion-play-row">
          <div className="companion-play-copy">
            <p className="companion-mini-kicker">Imagination Spark</p>
            <h3>{profile.prompts[promptIdx % profile.prompts.length]}</h3>
          </div>
          <div className="companion-play-controls">
            <button
              type="button"
              className="universe-btn universe-btn--primary"
              onClick={() => {
                playCharacterGreeting("bunny");
                setPromptIdx((i) => i + 1);
                onReact();
              }}
            >
              New prompt
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MikuActivities({ profile, onReact }) {
  const [mode, setMode] = useState("riddles");
  const [riddleIdx, setRiddleIdx] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [riddleFeedback, setRiddleFeedback] = useState(null);
  const [factIdx, setFactIdx] = useState(0);

  const [patternRound, setPatternRound] = useState(1);
  const [sequence, setSequence] = useState(() => generatePatternSequence(3, 17));
  const [playerInput, setPlayerInput] = useState([]);
  const [activePad, setActivePad] = useState(null);
  const [patternState, setPatternState] = useState("ready");

  const riddle = profile.riddles[riddleIdx % profile.riddles.length];
  const fact = profile.facts[factIdx % profile.facts.length];

  useEffect(() => {
    if (patternState !== "showing") return undefined;
    let cancelled = false;
    const timers = [];

    sequence.forEach((padId, stepIdx) => {
      timers.push(
        setTimeout(() => {
          if (cancelled) return;
          setActivePad(padId);
          playLantern(padId + 1);
        }, 380 + stepIdx * 540),
      );
      timers.push(
        setTimeout(() => {
          if (cancelled) return;
          setActivePad(null);
        }, 700 + stepIdx * 540),
      );
    });

    timers.push(
      setTimeout(() => {
        if (cancelled) return;
        setPatternState("input");
      }, 520 + sequence.length * 540),
    );

    return () => {
      cancelled = true;
      timers.forEach((t) => clearTimeout(t));
    };
  }, [patternState, sequence]);

  const startPattern = (round = 1) => {
    const length = Math.min(6, 2 + round);
    setPatternRound(round);
    setSequence(generatePatternSequence(length, round * 37 + (Date.now() % 100)));
    setPlayerInput([]);
    setActivePad(null);
    setPatternState("showing");
    onReact();
  };

  const tapPad = (padId) => {
    if (patternState !== "input") return;
    setActivePad(padId);
    playLantern(padId + 1);
    setTimeout(() => setActivePad((current) => (current === padId ? null : current)), 180);

    const nextInput = [...playerInput, padId];
    setPlayerInput(nextInput);

    const expected = sequence[nextInput.length - 1];
    if (padId !== expected) {
      setPatternState("failed");
      return;
    }

    if (nextInput.length === sequence.length) {
      setPatternState("won");
      playCelebration();
      onReact();
    }
  };

  return (
    <div className="companion-play-deck">
      <div className="companion-subtabs" role="tablist" aria-label="Miku activities">
        {profile.activities.map((item) => (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={mode === item.id}
            className={mode === item.id ? "is-active" : ""}
            onClick={() => {
              playSelect();
              setMode(item.id);
              onReact();
            }}
          >
            {item.title}
          </button>
        ))}
      </div>

      {mode === "riddles" && (
        <div className="companion-play-row">
          <div className="companion-play-copy">
            <p className="companion-mini-kicker">
              Riddle Room · {(riddleIdx % profile.riddles.length) + 1}/{profile.riddles.length}
            </p>
            <h3>{riddle.question}</h3>
            {showHint && <p className="companion-feedback">Hint: {riddle.hint}</p>}
            {riddleFeedback && (
              <p className={`companion-feedback is-${riddleFeedback}`} role="status">
                {riddleFeedback === "correct"
                  ? `Precisely. ${riddle.answer}.`
                  : "Try another angle—or check the hint."}
              </p>
            )}
          </div>
          <div className="companion-play-controls">
            <div className="companion-choice-row">
              {riddle.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className="companion-choice-btn"
                  onClick={() => {
                    const ok = checkAnswer(opt, riddle.answer);
                    setRiddleFeedback(ok ? "correct" : "wrong");
                    if (ok) {
                      playCelebration();
                      onReact();
                    } else {
                      playSelect();
                    }
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
            <div className="companion-inline-actions">
              {!showHint && (
                <button
                  type="button"
                  className="companion-link-btn"
                  onClick={() => {
                    playSelect();
                    setShowHint(true);
                  }}
                >
                  Show hint
                </button>
              )}
              <button
                type="button"
                className="companion-link-btn"
                onClick={() => {
                  playSelect();
                  setRiddleIdx((i) => i + 1);
                  setShowHint(false);
                  setRiddleFeedback(null);
                }}
              >
                Next riddle →
              </button>
            </div>
          </div>
        </div>
      )}

      {mode === "pattern" && (
        <div className="companion-play-row">
          <div className="companion-play-copy">
            <p className="companion-mini-kicker">Pattern Pulse · Round {patternRound}</p>
            <h3>
              {patternState === "ready" && "Watch Miku's pulse, then repeat it"}
              {patternState === "showing" && "Watch closely..."}
              {patternState === "input" && `Your turn (${playerInput.length}/${sequence.length})`}
              {patternState === "won" && "Exact match! Ready for more?"}
              {patternState === "failed" && "Sequence drifted—retry?"}
            </h3>
          </div>
          <div className="companion-play-controls companion-pattern-inline">
            <div className="companion-pattern-pads">
              {profile.patternColors.map((pad) => (
                <button
                  key={pad.id}
                  type="button"
                  className={`companion-pad${activePad === pad.id ? " is-lit" : ""}`}
                  style={{ "--pad-color": pad.color }}
                  disabled={patternState !== "input"}
                  onClick={() => tapPad(pad.id)}
                >
                  {pad.label}
                </button>
              ))}
            </div>
            {(patternState === "ready" || patternState === "won" || patternState === "failed") && (
              <button
                type="button"
                className="universe-btn universe-btn--primary"
                onClick={() => startPattern(patternState === "won" ? patternRound + 1 : patternRound)}
              >
                {patternState === "won" ? "Next round" : patternState === "failed" ? "Retry" : "Start"}
              </button>
            )}
          </div>
        </div>
      )}

      {mode === "facts" && (
        <div className="companion-play-row">
          <div className="companion-play-copy">
            <p className="companion-mini-kicker">Fact Lab · {fact.topic}</p>
            <h3>{fact.text}</h3>
          </div>
          <div className="companion-play-controls">
            <button
              type="button"
              className="universe-btn universe-btn--primary"
              onClick={() => {
                playCharacterGreeting("bot");
                setFactIdx((i) => i + 1);
                onReact();
              }}
            >
              Next curiosity
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CompanionView({
  selected,
  setSelected,
  onReactCreature,
}) {
  const [mode, setMode] = useState("chat"); // chat | play
  const [draft, setDraft] = useState("");
  const [sendingCompanionId, setSendingCompanionId] = useState(null);
  const sending = sendingCompanionId !== null;
  const [histories, setHistories] = useState({
    blob: [],
    bunny: [],
    bot: [],
  });

  const profile = getCompanionProfile(selected);
  const adapterStatus = defaultCompanionAdapter.getStatus();
  const messages = histories[profile.id] ?? [];
  const messageStreamRef = useRef(null);
  const shouldAutoScrollRef = useRef(true);
  const activeCompanionIdRef = useRef(profile.id);
  const sendingRef = useRef(false);

  useEffect(() => {
    const switchedCompanion = activeCompanionIdRef.current !== profile.id;
    activeCompanionIdRef.current = profile.id;
    if (switchedCompanion) shouldAutoScrollRef.current = true;

    const stream = messageStreamRef.current;
    if (!stream || !shouldAutoScrollRef.current) return;

    stream.scrollTo({
      top: stream.scrollHeight,
      behavior: "auto",
    });
  }, [messages, sending, profile.id]);

  const handleChooseFriend = (creatureId) => {
    setSelected(creatureId);
    playCharacterGreeting(creatureId);
    onReactCreature?.(creatureId);
  };

  const handleSend = async (rawText) => {
    const trimmed = rawText.trim();
    if (!trimmed || sendingRef.current) return;
    sendingRef.current = true;
    setSendingCompanionId(profile.id);
    const userMsg = { id: `u-${Date.now()}`, role: "user", text: trimmed };
    const prior = histories[profile.id] ?? [];
    setHistories((prev) => ({
      ...prev,
      [profile.id]: [...(prev[profile.id] ?? []), userMsg],
    }));

    try {
      playSelect();
      onReactCreature?.(profile.id);
      setDraft("");
      const result = await defaultCompanionAdapter.sendMessage({
        profile,
        message: trimmed,
        history: prior,
      });

      if (result.ok && result.reply) {
        setHistories((prev) => ({
          ...prev,
          [profile.id]: [
            ...(prev[profile.id] ?? []),
            { id: `a-${Date.now()}`, role: "assistant", text: result.reply },
          ],
        }));
        onReactCreature?.(profile.id);
      } else if (result.notice) {
        setHistories((prev) => ({
          ...prev,
          [profile.id]: [
            ...(prev[profile.id] ?? []),
            { id: `s-${Date.now()}`, role: "system", text: result.notice },
          ],
        }));
      }
    } catch {
      setHistories((prev) => ({
        ...prev,
        [profile.id]: [
          ...(prev[profile.id] ?? []),
          {
            id: `s-${Date.now()}`,
            role: "system",
            text: `Could not complete the message to ${profile.name}. Please try again.`,
          },
        ],
      }));
    } finally {
      sendingRef.current = false;
      setSendingCompanionId(null);
    }
  };

  const handleResetChat = () => {
    playSelect();
    setHistories((prev) => ({ ...prev, [profile.id]: [] }));
  };

  return (
    <main
      className={`companion-stage companion-theme--${profile.atmosphere}`}
      aria-label={`${profile.name} companion stage`}
      style={{ "--friend-accent": profile.accentHex }}
    >
      {/* Top floating friend switcher & Chat / Play toggle */}
      <header className="companion-stage-top">
        <nav className="companion-hero-switch" aria-label="Choose companion">
          {COMPANION_ORDER.map((id) => {
            const item = getCompanionProfile(id);
            const isSelected = selected === id;
            return (
              <button
                key={id}
                type="button"
                className={`companion-hero-pill ${isSelected ? "is-active" : ""}`}
                aria-pressed={isSelected}
                style={{ "--pill-accent": item.accentHex }}
                onClick={() => handleChooseFriend(id)}
              >
                <span className={`resident-portrait portrait-${id}`} aria-hidden="true">
                  <i />
                </span>
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="companion-stage-modes" role="tablist" aria-label="Companion mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "chat"}
            className={mode === "chat" ? "is-active" : ""}
            onClick={() => {
              playSelect();
              setMode("chat");
            }}
          >
            Chat
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "play"}
            className={mode === "play" ? "is-active" : ""}
            onClick={() => {
              playSelect();
              setMode("play");
            }}
          >
            Play together
          </button>
          <a
            className="companion-world-exit"
            href="#world"
            onClick={() => playSelect()}
          >
            World ↗
          </a>
        </div>
      </header>

      {/* Light floating character identity beside the center 3D hero */}
      <aside className="companion-hero-caption" aria-live="polite">
        <span className="companion-caption-role">{profile.role}</span>
        <h1>{profile.name}</h1>
        <p>{profile.tagline}</p>
        <div className="companion-traits-line">{profile.traits.join(" · ")}</div>
        <button
          type="button"
          className="companion-wave-btn"
          onClick={() => {
            playCharacterGreeting(profile.id);
            onReactCreature?.(profile.id);
          }}
        >
          Say hello
        </button>
      </aside>

      {/* Bottom floating ribbon — center 3D character stays unobstructed */}
      <footer className="companion-ribbon-wrap">
        {mode === "chat" ? (
          <div className="companion-chat-ribbon">
            <div className="companion-status-line">
              <div
                className="companion-service-state"
                role="status"
                aria-live="polite"
              >
                <span className={`companion-conn-label is-${adapterStatus.state}`}>
                  {adapterStatus.label}
                </span>
                <span className="companion-service-detail">
                  {adapterStatus.detail}
                </span>
              </div>
              {messages.length > 0 && (
                <button
                  type="button"
                  className="companion-link-btn"
                  disabled={sendingCompanionId === profile.id}
                  onClick={handleResetChat}
                >
                  Clear history
                </button>
              )}
            </div>

            {messages.length > 0 ? (
              <div
                className="companion-message-stream"
                aria-live="polite"
                ref={messageStreamRef}
                onScroll={(event) => {
                  const stream = event.currentTarget;
                  shouldAutoScrollRef.current =
                    stream.scrollHeight - stream.scrollTop - stream.clientHeight < 80;
                }}
              >
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`companion-msg companion-msg--${msg.role}`}
                  >
                    <strong>
                      {msg.role === "user"
                        ? "You"
                        : msg.role === "assistant"
                          ? profile.name
                          : "Notice"}
                    </strong>
                    {msg.role === "assistant" ? (
                      <CompanionMarkdown text={msg.text} />
                    ) : (
                      <div className="companion-message-content">{msg.text}</div>
                    )}
                  </div>
                ))}
                {sendingCompanionId === profile.id && (
                  <div
                    className="companion-msg companion-msg--assistant companion-msg--thinking"
                    role="status"
                    aria-label={`${profile.name} is thinking`}
                  >
                    <strong>{profile.name}</strong>
                    <span className="companion-thinking-dots" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="companion-starter-ribbon" aria-label="Conversation starters">
                {profile.starters.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    className="companion-starter-pill"
                    onClick={() => handleSend(starter)}
                  >
                    {starter}
                  </button>
                ))}
              </div>
            )}

            <form
              className="companion-composer-bar"
              onSubmit={(event) => {
                event.preventDefault();
                handleSend(draft);
              }}
            >
              <input
                type="text"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={`Ask ${profile.name} anything...`}
                aria-label={`Message for ${profile.name}`}
              />
              <button
                type="submit"
                className="universe-btn universe-btn--primary"
                disabled={!draft.trim() || sending}
              >
                {sendingCompanionId === profile.id ? "Sending…" : "Send"}
              </button>
            </form>
          </div>
        ) : (
          <div className="companion-play-ribbon">
            {profile.id === "blob" && (
              <PikuActivities profile={profile} onReact={() => onReactCreature?.("blob")} />
            )}
            {profile.id === "bunny" && (
              <TikuActivities profile={profile} onReact={() => onReactCreature?.("bunny")} />
            )}
            {profile.id === "bot" && (
              <MikuActivities profile={profile} onReact={() => onReactCreature?.("bot")} />
            )}
          </div>
        )}
      </footer>
    </main>
  );
}
