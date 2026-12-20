import { useEffect, useMemo, useState } from "react";
import { CREATURES, ENVIRONMENTS } from "../features/playground/data";
import { MAX_STUDIO_CREATIONS } from "../features/studio/studioPersistence.mjs";
import StudioWorkshopCanvas from "../features/studio/StudioWorkshopCanvas";
import {
  CHARACTER_ACCESSORIES,
  CHARACTER_FINISHES,
  COLOR_PALETTE,
  ENVIRONMENT_DESCRIPTIONS,
  IDLE_STYLES,
  MAX_CHARACTER_SCALE,
  MIN_CHARACTER_SCALE,
  STAGE_EFFECTS,
} from "../features/studio/characterStyle";
import {
  playCharacterGreeting,
  playSave,
  playSelect,
} from "../shared/audio/soundEngine";

const TABS = [
  { id: "character", label: "Character" },
  { id: "appearance", label: "Appearance" },
  { id: "motion", label: "Motion" },
  { id: "world", label: "World" },
  { id: "library", label: "Library" },
];

const FINISH_LIST = Object.values(CHARACTER_FINISHES);

function hexString(value) {
  if (typeof value === "string") return value;
  if (typeof value === "number") return `#${value.toString(16).padStart(6, "0")}`;
  return "#91d8bd";
}

function buildDraftFromWorld(
  creatureId,
  characterAppearances,
  studioColor,
  studioScale,
  environment,
) {
  const creature = CREATURES.find((c) => c.id === creatureId) ?? CREATURES[0];
  const saved = characterAppearances?.[creature.id] ?? {};
  return {
    creatureId: creature.id,
    color: saved.color || studioColor || hexString(creature.color),
    finish: saved.finish || "satin",
    characterScale: saved.characterScale ?? 1,
    accessory: saved.accessory || "none",
    idleStyle: saved.idleStyle || "gentle",
    effect: saved.effect || "halo",
    environment: environment || "meadow",
    scale: studioScale || 1, // Saved for future Living World plaything drops (never spawns a ball in Studio)
  };
}

export default function StudioView({
  selected,
  studioColor,
  studioScale,
  environment,
  characterAppearances,
  studioCreations,
  activeStudioCreationId,
  onSaveStudioCreation,
  onUpdateStudioCreation,
  onOpenStudioCreation,
  onRemoveStudioCreation,
  onClearActiveCreation,
  onApplyToLivingWorld,
}) {
  // Editable workshop draft initialized from the active Living World configuration.
  // Live changes preview immediately in Studio without side effects on unrelated world objects.
  const [draft, setDraft] = useState(() =>
    buildDraftFromWorld(
      selected || "blob",
      characterAppearances,
      studioColor,
      studioScale,
      environment,
    ),
  );
  const [turntable, setTurntable] = useState(true);
  const [activeTab, setActiveTab] = useState("character");
  const [dockOpen, setDockOpen] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);
  const [reactEvent, setReactEvent] = useState(null);
  const [feedback, setFeedback] = useState("");

  const activeCreation = useMemo(
    () =>
      activeStudioCreationId
        ? studioCreations.find((c) => c.id === activeStudioCreationId) ?? null
        : null,
    [activeStudioCreationId, studioCreations],
  );

  // Sync draft when user explicitly opens/edits a saved creation
  useEffect(() => {
    if (!activeCreation) return;
    setDraft({
      creatureId: activeCreation.creatureId,
      color: activeCreation.color,
      finish: activeCreation.finish || "satin",
      characterScale: activeCreation.characterScale ?? 1,
      accessory: activeCreation.accessory || "none",
      idleStyle: activeCreation.idleStyle || "gentle",
      effect: activeCreation.effect || "halo",
      environment: activeCreation.environment,
      scale: activeCreation.scale,
    });
  }, [activeCreation]);

  const draftCreature =
    CREATURES.find((c) => c.id === draft.creatureId) ?? CREATURES[0];

  const isDirtyVsSaved = activeCreation
    ? activeCreation.creatureId !== draft.creatureId ||
      activeCreation.color.toLowerCase() !== draft.color.toLowerCase() ||
      (activeCreation.finish || "satin") !== draft.finish ||
      Math.abs((activeCreation.characterScale ?? 1) - draft.characterScale) > 0.001 ||
      (activeCreation.accessory || "none") !== draft.accessory ||
      (activeCreation.idleStyle || "gentle") !== draft.idleStyle ||
      (activeCreation.effect || "halo") !== draft.effect ||
      activeCreation.environment !== draft.environment ||
      Math.abs(activeCreation.scale - draft.scale) > 0.001
    : false;

  const updateDraft = (patch) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const triggerReaction = (type = "bounce") => {
    setReactEvent({ type, id: Date.now() + Math.random() });
  };

  const handleSelectCharacter = (creature) => {
    playCharacterGreeting(creature.id);
    const saved = characterAppearances?.[creature.id];
    setDraft((prev) => ({
      ...prev,
      creatureId: creature.id,
      color: saved?.color || hexString(creature.color),
      finish: saved?.finish || prev.finish,
      characterScale: saved?.characterScale ?? prev.characterScale,
      accessory: saved?.accessory || "none",
      idleStyle: saved?.idleStyle || "gentle",
    }));
    triggerReaction("bounce");
  };

  const handleApplyToWorld = () => {
    const result = onApplyToLivingWorld?.(draft);
    playSave();
    triggerReaction("wave");
    setFeedback(
      result?.message ||
        `${draftCreature.name} and ${ENVIRONMENTS[draft.environment]?.name ?? "Meadow"} applied to Living World.`,
    );
  };

  const handleSaveNew = () => {
    const result = onSaveStudioCreation(draft);
    playSave();
    triggerReaction("bounce");
    setFeedback(
      result?.message || `${draftCreature.name}'s creation saved to your library.`,
    );
  };

  const handleUpdate = () => {
    if (!activeStudioCreationId) return;
    const result = onUpdateStudioCreation(draft);
    playSave();
    triggerReaction("bounce");
    setFeedback(result?.message || `${draftCreature.name}'s creation updated.`);
  };

  const handleOpenCreation = (creation) => {
    playSelect();
    onOpenStudioCreation(creation.id);
    setDraft({
      creatureId: creation.creatureId,
      color: creation.color,
      finish: creation.finish || "satin",
      characterScale: creation.characterScale ?? 1,
      accessory: creation.accessory || "none",
      idleStyle: creation.idleStyle || "gentle",
      effect: creation.effect || "halo",
      environment: creation.environment,
      scale: creation.scale,
    });
    triggerReaction("bounce");
    const name =
      CREATURES.find((c) => c.id === creation.creatureId)?.name ?? "Creation";
    setFeedback(`Loaded ${name}'s saved creation.`);
  };

  const handleApplySavedCreation = (creation) => {
    playSave();
    onApplyToLivingWorld?.({
      creatureId: creation.creatureId,
      color: creation.color,
      finish: creation.finish || "satin",
      characterScale: creation.characterScale ?? 1,
      accessory: creation.accessory || "none",
      idleStyle: creation.idleStyle || "gentle",
      effect: creation.effect || "halo",
      environment: creation.environment,
      scale: creation.scale,
    });
    const name =
      CREATURES.find((c) => c.id === creation.creatureId)?.name ?? "Character";
    const envName = ENVIRONMENTS[creation.environment]?.name ?? "Meadow";
    setFeedback(`Applied ${name} in ${envName} to Living World.`);
  };

  const handleDeleteCreation = (creation) => {
    playSelect();
    onRemoveStudioCreation(creation.id);
    setFeedback("Saved creation removed.");
  };

  const handleNewDraft = () => {
    playSelect();
    onClearActiveCreation?.();
    setDraft((prev) => ({
      ...prev,
      color: hexString(draftCreature.color),
      finish: "satin",
      characterScale: 1,
      accessory: "none",
      idleStyle: "gentle",
      effect: "halo",
      scale: 1,
    }));
    setFeedback("Started a fresh workshop draft.");
  };

  return (
    <main className="studio-lab" aria-labelledby="studio-lab-title">
      {/* Unobstructed full-viewport 3D character & world preview — zero unnecessary ball */}
      <StudioWorkshopCanvas
        creatureId={draft.creatureId}
        color={draft.color}
        finish={draft.finish}
        characterScale={draft.characterScale}
        accessory={draft.accessory}
        idleStyle={draft.idleStyle}
        environment={draft.environment}
        effect={draft.effect}
        turntable={turntable}
        resetSignal={resetSignal}
        reactEvent={reactEvent}
      />

      {/* Minimal top-left identity */}
      <header className="studio-lab-top">
        <div className="studio-lab-identity">
          <p className="studio-lab-kicker">
            Studio · {ENVIRONMENTS[draft.environment]?.name ?? "Meadow"}
            {activeCreation
              ? isDirtyVsSaved
                ? " · Unsaved changes"
                : " · Saved"
              : " · Workshop draft"}
          </p>
          <h1 id="studio-lab-title">
            {draftCreature.name}{" "}
            <span className="studio-title-sub">{draftCreature.type}</span>
          </h1>
          <p className="studio-lab-hint">
            {draftCreature.description} · Drag to orbit · Scroll to zoom
          </p>
        </div>

        <div className="studio-lab-actions">
          <button
            type="button"
            className={`studio-top-btn${turntable ? " is-active" : ""}`}
            aria-pressed={turntable}
            onClick={() => {
              playSelect();
              setTurntable((on) => !on);
            }}
          >
            {turntable ? "Turntable On" : "Turntable"}
          </button>
          <button
            type="button"
            className="studio-top-btn"
            onClick={() => {
              playSelect();
              setResetSignal((s) => s + 1);
            }}
          >
            Reset view
          </button>
          <button
            type="button"
            className="studio-top-btn studio-top-btn--primary"
            onClick={handleApplyToWorld}
          >
            Apply to World
          </button>
          {activeStudioCreationId ? (
            <>
              <button
                type="button"
                className="studio-top-btn"
                onClick={handleUpdate}
              >
                Save changes
              </button>
              <button
                type="button"
                className="studio-top-btn"
                disabled={studioCreations.length >= MAX_STUDIO_CREATIONS}
                onClick={handleSaveNew}
              >
                Save copy
              </button>
            </>
          ) : (
            <button
              type="button"
              className="studio-top-btn"
              disabled={studioCreations.length >= MAX_STUDIO_CREATIONS}
              onClick={handleSaveNew}
            >
              Save creation
            </button>
          )}
          <a
            href="#world"
            className="studio-top-btn studio-top-link"
            onClick={() => playSelect()}
          >
            Open World ↗
          </a>
        </div>
      </header>

      {feedback && (
        <div className="studio-lab-toast" role="status" aria-live="polite">
          <span>{feedback}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setFeedback("")}
          >
            ×
          </button>
        </div>
      )}

      {/* Sleek collapsible bottom workshop dock — keeps center viewport completely open */}
      <footer
        className="studio-dock-shell"
        aria-label="Character and world customization controls"
      >
        <button
          type="button"
          className="studio-dock-toggle"
          aria-expanded={dockOpen}
          onClick={() => {
            playSelect();
            setDockOpen((open) => !open);
          }}
        >
          <span>{dockOpen ? "Hide controls" : "Customize"}</span>
          <span aria-hidden="true">{dockOpen ? "▾" : "▴"}</span>
        </button>

        {dockOpen && (
          <div className="studio-dock">
            <nav
              className="studio-dock-tabs"
              role="tablist"
              aria-label="Workshop sections"
            >
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className={`studio-dock-tab${activeTab === tab.id ? " is-active" : ""}`}
                  onClick={() => {
                    playSelect();
                    setActiveTab(tab.id);
                  }}
                >
                  {tab.label}
                  {tab.id === "library" && studioCreations.length > 0 && (
                    <span className="studio-tab-count">
                      {studioCreations.length}
                    </span>
                  )}
                </button>
              ))}
            </nav>

            <div className="studio-dock-body">
              {activeTab === "character" && (
                <div className="studio-row studio-row--wrap">
                  <div className="studio-character-strip" role="group" aria-label="Select character">
                    {CREATURES.map((creature) => (
                      <button
                        key={creature.id}
                        type="button"
                        className={`studio-friend-btn${draft.creatureId === creature.id ? " is-active" : ""}`}
                        aria-pressed={draft.creatureId === creature.id}
                        onClick={() => handleSelectCharacter(creature)}
                      >
                        <span
                          className={`resident-portrait portrait-${creature.id}`}
                          aria-hidden="true"
                        >
                          <i />
                        </span>
                        <span className="studio-friend-copy">
                          <strong>{creature.name}</strong>
                          <small>{creature.type} · {creature.description}</small>
                        </span>
                      </button>
                    ))}
                  </div>

                  <label className="studio-range-control">
                    <span>Scale</span>
                    <input
                      type="range"
                      min={MIN_CHARACTER_SCALE}
                      max={MAX_CHARACTER_SCALE}
                      step="0.05"
                      value={draft.characterScale}
                      onChange={(e) =>
                        updateDraft({ characterScale: Number(e.target.value) })
                      }
                      aria-label="Character scale"
                    />
                    <strong>{draft.characterScale.toFixed(2)}×</strong>
                  </label>
                </div>
              )}

              {activeTab === "appearance" && (
                <div className="studio-col">
                  <div className="studio-row studio-row--wrap">
                    <div
                      className="studio-swatch-strip"
                      role="group"
                      aria-label="Color palette"
                    >
                      {COLOR_PALETTE.map((swatch) => (
                        <button
                          key={swatch.hex}
                          type="button"
                          className={`studio-swatch${draft.color.toLowerCase() === swatch.hex ? " is-active" : ""}`}
                          style={{ backgroundColor: swatch.hex }}
                          title={swatch.label}
                          aria-label={`Set color ${swatch.label}`}
                          aria-pressed={draft.color.toLowerCase() === swatch.hex}
                          onClick={() => {
                            updateDraft({ color: swatch.hex });
                            playSelect();
                            triggerReaction("bounce");
                          }}
                        />
                      ))}
                      <label
                        className="studio-swatch studio-swatch--custom"
                        title="Custom color"
                      >
                        <input
                          type="color"
                          value={draft.color}
                          onChange={(e) => updateDraft({ color: e.target.value })}
                          aria-label="Choose custom color"
                        />
                        <span aria-hidden="true">+</span>
                      </label>
                    </div>

                    <span className="studio-hex-readout">
                      {draft.color.toUpperCase()}
                    </span>

                    <div
                      className="studio-segmented"
                      role="group"
                      aria-label="Material finish"
                    >
                      {FINISH_LIST.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={draft.finish === item.id ? "is-active" : ""}
                          aria-pressed={draft.finish === item.id}
                          onClick={() => {
                            playSelect();
                            updateDraft({ finish: item.id });
                          }}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="studio-row studio-row--wrap">
                    <span className="studio-inline-label">Accessory</span>
                    <div
                      className="studio-segmented"
                      role="group"
                      aria-label="Additive character accessory"
                    >
                      {CHARACTER_ACCESSORIES.map((acc) => (
                        <button
                          key={acc.id}
                          type="button"
                          className={draft.accessory === acc.id ? "is-active" : ""}
                          aria-pressed={draft.accessory === acc.id}
                          onClick={() => {
                            playSelect();
                            updateDraft({ accessory: acc.id });
                            triggerReaction("wave");
                          }}
                        >
                          {acc.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "motion" && (
                <div className="studio-col">
                  <div className="studio-row studio-row--wrap">
                    <span className="studio-inline-label">Idle</span>
                    <div
                      className="studio-segmented"
                      role="group"
                      aria-label="Idle animation style"
                    >
                      {IDLE_STYLES.map((style) => (
                        <button
                          key={style.id}
                          type="button"
                          className={draft.idleStyle === style.id ? "is-active" : ""}
                          aria-pressed={draft.idleStyle === style.id}
                          title={style.note}
                          onClick={() => {
                            playSelect();
                            updateDraft({ idleStyle: style.id });
                          }}
                        >
                          {style.label}
                        </button>
                      ))}
                    </div>

                    <span className="studio-divider" aria-hidden="true" />

                    <span className="studio-inline-label">React</span>
                    <div
                      className="studio-segmented"
                      role="group"
                      aria-label="Preview character reactions"
                    >
                      {["bounce", "spin", "wave"].map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => {
                            playCharacterGreeting(draft.creatureId);
                            triggerReaction(type);
                          }}
                        >
                          {type[0].toUpperCase() + type.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="studio-row studio-row--wrap">
                    <span className="studio-inline-label">Stage</span>
                    <div
                      className="studio-segmented"
                      role="group"
                      aria-label="Workshop lighting effect"
                    >
                      {STAGE_EFFECTS.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={draft.effect === item.id ? "is-active" : ""}
                          aria-pressed={draft.effect === item.id}
                          onClick={() => {
                            playSelect();
                            updateDraft({ effect: item.id });
                          }}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "world" && (
                <div className="studio-col">
                  <div
                    className="studio-env-grid"
                    role="group"
                    aria-label="World environment theme"
                  >
                    {Object.entries(ENVIRONMENTS).map(([key, preset]) => (
                      <button
                        key={key}
                        type="button"
                        className={`studio-env-card${draft.environment === key ? " is-active" : ""}`}
                        aria-pressed={draft.environment === key}
                        onClick={() => {
                          playSelect();
                          updateDraft({ environment: key });
                        }}
                      >
                        <span
                          className={`environment-swatch swatch-${key}`}
                          aria-hidden="true"
                        />
                        <span className="studio-env-copy">
                          <strong>{preset.name}</strong>
                          <small>
                            {ENVIRONMENT_DESCRIPTIONS[key] || "Atmospheric world"}
                          </small>
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="studio-row studio-row--wrap">
                    <label className="studio-range-control studio-range-control--full">
                      <span>New plaything drop scale (Living World)</span>
                      <input
                        type="range"
                        min="0.65"
                        max="1.6"
                        step="0.05"
                        value={draft.scale}
                        onChange={(e) =>
                          updateDraft({ scale: Number(e.target.value) })
                        }
                        aria-label="New plaything drop scale for Living World"
                      />
                      <strong>{draft.scale.toFixed(2)}×</strong>
                    </label>
                  </div>
                </div>
              )}

              {activeTab === "library" && (
                <div className="studio-library-strip">
                  {activeStudioCreationId && (
                    <button
                      type="button"
                      className="studio-ghost-action"
                      onClick={handleNewDraft}
                    >
                      + New draft
                    </button>
                  )}
                  {studioCreations.length === 0 ? (
                    <p className="studio-library-empty">
                      No saved creations yet. Customize {draftCreature.name} and
                      click <strong>Save creation</strong> above.
                    </p>
                  ) : (
                    studioCreations.map((creation) => {
                      const creature =
                        CREATURES.find((c) => c.id === creation.creatureId) ??
                        CREATURES[0];
                      const isEditing = activeStudioCreationId === creation.id;
                      const accLabel =
                        creation.accessory && creation.accessory !== "none"
                          ? ` · ${CHARACTER_ACCESSORIES.find((a) => a.id === creation.accessory)?.label ?? creation.accessory}`
                          : "";
                      return (
                        <div
                          key={creation.id}
                          className={`studio-saved-item${isEditing ? " is-editing" : ""}`}
                        >
                          <span
                            className="studio-saved-dot"
                            style={{ backgroundColor: creation.color }}
                            aria-hidden="true"
                          />
                          <div className="studio-saved-meta">
                            <strong>{creature.name}</strong>
                            <span>
                              {ENVIRONMENTS[creation.environment]?.name ?? "Meadow"} ·{" "}
                              {(creation.characterScale ?? 1).toFixed(2)}×{accLabel}
                            </span>
                          </div>
                          <div className="studio-saved-btns">
                            <button
                              type="button"
                              onClick={() => handleOpenCreation(creation)}
                              aria-label={`Edit ${creature.name} creation`}
                            >
                              {isEditing ? "Active" : "Edit"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApplySavedCreation(creation)}
                              aria-label={`Apply ${creature.name} creation to Living World`}
                            >
                              Apply
                            </button>
                            <button
                              type="button"
                              className="is-danger"
                              onClick={() => handleDeleteCreation(creation)}
                              aria-label={`Delete ${creature.name} creation`}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </footer>
    </main>
  );
}
