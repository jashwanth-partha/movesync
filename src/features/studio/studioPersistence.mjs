import { CREATURES, ENVIRONMENTS } from "../playground/data.js";

export const STUDIO_STORAGE_KEY = "movesync.studio.v1";
export const STUDIO_SCHEMA_VERSION = 1;
export const MAX_STUDIO_CREATIONS = 100;

const CREATURE_IDS = new Set(CREATURES.map((creature) => creature.id));
const ENVIRONMENT_IDS = new Set(Object.keys(ENVIRONMENTS));
const COLOR_PATTERN = /^#[\da-f]{6}$/i;

function getStorage(storage) {
  if (storage !== undefined) return storage;

  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

const VALID_FINISHES = new Set(["satin", "gloss", "matte", "velvet"]);
const VALID_ACCESSORIES = new Set(["none", "crown", "scarf", "star-halo", "glasses"]);
const VALID_EFFECTS = new Set(["halo", "sparkles", "prism", "clean"]);
const VALID_IDLE_STYLES = new Set(["gentle", "bouncy", "curious", "calm"]);

function validateCreations(creations) {
  if (
    !Array.isArray(creations) ||
    creations.length > MAX_STUDIO_CREATIONS
  ) {
    return null;
  }

  const ids = new Set();
  const validated = [];
  for (const creation of creations) {
    if (
      !isRecord(creation) ||
      typeof creation.id !== "string" ||
      !/^[\w-]{1,80}$/.test(creation.id) ||
      ids.has(creation.id) ||
      !CREATURE_IDS.has(creation.creatureId) ||
      typeof creation.color !== "string" ||
      !COLOR_PATTERN.test(creation.color) ||
      typeof creation.scale !== "number" ||
      !Number.isFinite(creation.scale) ||
      creation.scale < 0.65 ||
      creation.scale > 1.6 ||
      !ENVIRONMENT_IDS.has(creation.environment)
    ) {
      return null;
    }

    const entry = {
      id: creation.id,
      creatureId: creation.creatureId,
      color: creation.color.toLowerCase(),
      scale: creation.scale,
      environment: creation.environment,
    };

    if (creation.finish !== undefined) {
      if (!VALID_FINISHES.has(creation.finish)) return null;
      entry.finish = creation.finish;
    }
    if (creation.accessory !== undefined) {
      if (!VALID_ACCESSORIES.has(creation.accessory)) return null;
      entry.accessory = creation.accessory;
    }
    if (creation.effect !== undefined) {
      if (!VALID_EFFECTS.has(creation.effect)) return null;
      entry.effect = creation.effect;
    }
    if (creation.idleStyle !== undefined) {
      if (!VALID_IDLE_STYLES.has(creation.idleStyle)) return null;
      entry.idleStyle = creation.idleStyle;
    }
    if (creation.characterScale !== undefined) {
      if (
        typeof creation.characterScale !== "number" ||
        !Number.isFinite(creation.characterScale) ||
        creation.characterScale < 0.75 ||
        creation.characterScale > 1.35
      ) {
        return null;
      }
      entry.characterScale = creation.characterScale;
    }

    ids.add(creation.id);
    validated.push(entry);
  }

  return validated;
}

export function validateStudioRecord(record) {
  if (
    !isRecord(record) ||
    record.schemaVersion !== STUDIO_SCHEMA_VERSION ||
    typeof record.savedAt !== "string" ||
    !Number.isFinite(Date.parse(record.savedAt))
  ) {
    return { valid: false, creations: null };
  }

  const creations = validateCreations(record.creations);
  return { valid: creations !== null, creations };
}

export function loadStudioCreations(storage) {
  const studioStorage = getStorage(storage);

  if (!studioStorage) {
    return {
      creations: [],
      canSave: false,
      notice: "Browser storage is unavailable. Studio creations cannot be saved.",
    };
  }

  let serialized;
  try {
    serialized = studioStorage.getItem(STUDIO_STORAGE_KEY);
  } catch {
    return {
      creations: [],
      canSave: false,
      notice: "Saved Studio creations could not be read and have been left untouched.",
    };
  }

  if (serialized === null) {
    return { creations: [], canSave: true, notice: null };
  }

  let record;
  try {
    record = JSON.parse(serialized);
  } catch {
    return {
      creations: [],
      canSave: false,
      notice: "Saved Studio creations are unreadable and have been preserved.",
    };
  }

  const result = validateStudioRecord(record);
  if (!result.valid) {
    return {
      creations: [],
      canSave: false,
      notice: "Saved Studio creations are incompatible and have been preserved.",
    };
  }

  return { creations: result.creations, canSave: true, notice: null };
}

export function saveStudioCreations(creations, storage) {
  const studioStorage = getStorage(storage);
  if (!studioStorage) {
    return { saved: false, error: "Browser storage is unavailable." };
  }

  const validatedCreations = validateCreations(creations);
  if (!validatedCreations) {
    return { saved: false, error: "Studio creations could not be validated." };
  }

  const record = {
    schemaVersion: STUDIO_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    creations: validatedCreations,
  };

  try {
    studioStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(record));
    return { saved: true, error: null };
  } catch {
    return {
      saved: false,
      error: "Studio creations could not be saved. Check browser storage permissions and available space.",
    };
  }
}

export function createStudioCreationId() {
  if (globalThis.crypto?.randomUUID) {
    return `creation-${globalThis.crypto.randomUUID()}`;
  }

  return `creation-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

export function restoreStudioCreation(creations, id) {
  const creation = creations.find((item) => item.id === id);
  return creation ? { ...creation } : null;
}

export function upsertStudioCreation(creations, creation) {
  const existingIndex = creations.findIndex((item) => item.id === creation.id);
  if (existingIndex < 0) return [...creations, { ...creation }];

  return creations.map((item, index) =>
    index === existingIndex ? { ...creation } : item,
  );
}

export function removeStudioCreation(creations, id) {
  return creations.filter((creation) => creation.id !== id);
}
