import { CREATURES, ENVIRONMENTS, MAX_FIELD_OBJECTS } from "./data.js";

/**
 * Record: { schemaVersion, savedAt, world }.
 * World: { environment, selected, studioColor, studioScale, objects }.
 * Creature objects store id, creatureId, name, modelType, color and position;
 * toys store id, shape, color, scale and position. Runtime camera, hand,
 * animation, pointer and game state are intentionally excluded.
 */
export const LIVING_WORLD_STORAGE_KEY = "movesync.livingWorld.v1";
export const LIVING_WORLD_SCHEMA_VERSION = 1;

const CREATURE_BY_ID = new Map(CREATURES.map((creature) => [creature.id, creature]));
const TOY_SHAPES = new Set(["sphere", "box", "ring"]);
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

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function isValidPosition(position) {
  return (
    isRecord(position) &&
    isFiniteNumber(position.x) &&
    position.x >= -5 &&
    position.x <= 5 &&
    isFiniteNumber(position.y) &&
    position.y >= 0 &&
    position.y <= 2 &&
    isFiniteNumber(position.z) &&
    position.z >= -3.5 &&
    position.z <= 3.5
  );
}

function isValidColor(color) {
  return typeof color === "string" && COLOR_PATTERN.test(color);
}

function validateWorld(world) {
  if (
    !isRecord(world) ||
    !Object.hasOwn(ENVIRONMENTS, world.environment) ||
    !CREATURE_BY_ID.has(world.selected) ||
    !isValidColor(world.studioColor) ||
    !isFiniteNumber(world.studioScale) ||
    world.studioScale < 0.65 ||
    world.studioScale > 1.6 ||
    !Array.isArray(world.objects) ||
    world.objects.length > MAX_FIELD_OBJECTS
  ) {
    return null;
  }

  const ids = new Set();
  const objects = [];

  for (const object of world.objects) {
    if (
      !isRecord(object) ||
      typeof object.id !== "string" ||
      !/^[\w-]{1,80}$/.test(object.id) ||
      ids.has(object.id) ||
      !isValidColor(object.color) ||
      !isValidPosition(object.position)
    ) {
      return null;
    }

    ids.add(object.id);
    const color = object.color.toLowerCase();
    const position = {
      x: object.position.x,
      y: object.position.y,
      z: object.position.z,
    };

    if (object.kind === "creature") {
      const creature = CREATURE_BY_ID.get(object.creatureId);

      if (
        !creature ||
        object.name !== creature.name ||
        object.modelType !== creature.type
      ) {
        return null;
      }

      objects.push({
        id: object.id,
        kind: "creature",
        creatureId: creature.id,
        name: creature.name,
        modelType: creature.type,
        color,
        position,
      });
      continue;
    }

    if (
      object.kind !== "toy" ||
      !TOY_SHAPES.has(object.shape) ||
      !isFiniteNumber(object.scale) ||
      object.scale < 0.65 ||
      object.scale > 1.6
    ) {
      return null;
    }

    objects.push({
      id: object.id,
      kind: "toy",
      shape: object.shape,
      color,
      scale: object.scale,
      position,
    });
  }

  const validResult = {
    environment: world.environment,
    selected: world.selected,
    studioColor: world.studioColor.toLowerCase(),
    studioScale: world.studioScale,
    objects,
  };

  if (world.characterAppearances !== undefined) {
    if (!isRecord(world.characterAppearances)) return null;
    const VALID_FINISHES = new Set(["satin", "gloss", "matte", "velvet"]);
    const VALID_ACCESSORIES = new Set(["none", "crown", "scarf", "star-halo", "glasses"]);
    const VALID_IDLE_STYLES = new Set(["gentle", "bouncy", "curious", "calm"]);
    const normalized = {};

    for (const [creatureId, style] of Object.entries(world.characterAppearances)) {
      if (!CREATURE_BY_ID.has(creatureId) || !isRecord(style)) return null;
      const entry = {};
      if (style.color !== undefined) {
        if (!isValidColor(style.color)) return null;
        entry.color = style.color.toLowerCase();
      }
      if (style.finish !== undefined) {
        if (!VALID_FINISHES.has(style.finish)) return null;
        entry.finish = style.finish;
      }
      if (style.accessory !== undefined) {
        if (!VALID_ACCESSORIES.has(style.accessory)) return null;
        entry.accessory = style.accessory;
      }
      if (style.idleStyle !== undefined) {
        if (!VALID_IDLE_STYLES.has(style.idleStyle)) return null;
        entry.idleStyle = style.idleStyle;
      }
      if (style.characterScale !== undefined) {
        if (
          !isFiniteNumber(style.characterScale) ||
          style.characterScale < 0.75 ||
          style.characterScale > 1.35
        ) {
          return null;
        }
        entry.characterScale = style.characterScale;
      }
      normalized[creatureId] = entry;
    }

    validResult.characterAppearances = normalized;
  }

  return validResult;
}

export function createDefaultLivingWorld() {
  return {
    environment: "meadow",
    selected: "blob",
    studioColor: "#91d8bd",
    studioScale: 1,
    objects: CREATURES.map((creature, index) => ({
      id: `resident-${creature.id}`,
      kind: "creature",
      creatureId: creature.id,
      name: creature.name,
      modelType: creature.type,
      color: `#${creature.color.toString(16).padStart(6, "0")}`,
      position: {
        x: (index - 1) * 1.35,
        y: 0,
        z: 0,
      },
    })),
  };
}

export function createLivingWorldObjectId(kind) {
  if (globalThis.crypto?.randomUUID) {
    return `${kind}-${globalThis.crypto.randomUUID()}`;
  }

  return `${kind}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

export function validateLivingWorldRecord(record) {
  if (
    !isRecord(record) ||
    record.schemaVersion !== LIVING_WORLD_SCHEMA_VERSION ||
    typeof record.savedAt !== "string" ||
    !Number.isFinite(Date.parse(record.savedAt))
  ) {
    return { valid: false, world: null };
  }

  const world = validateWorld(record.world);
  return { valid: world !== null, world };
}

export function loadLivingWorld(storage) {
  const worldStorage = getStorage(storage);

  if (!worldStorage) {
    return {
      world: createDefaultLivingWorld(),
      canSave: false,
      notice: "Browser storage is unavailable. Changes this visit cannot be saved.",
    };
  }

  let serialized;
  try {
    serialized = worldStorage.getItem(LIVING_WORLD_STORAGE_KEY);
  } catch {
    return {
      world: createDefaultLivingWorld(),
      canSave: false,
      notice: "Saved world data could not be read. It has been left untouched.",
    };
  }

  if (serialized === null) {
    return {
      world: createDefaultLivingWorld(),
      canSave: true,
      notice: null,
    };
  }

  let record;
  try {
    record = JSON.parse(serialized);
  } catch {
    return {
      world: createDefaultLivingWorld(),
      canSave: false,
      notice: "Saved world data is unreadable and has been preserved. Reset the Living World to replace it.",
    };
  }

  const result = validateLivingWorldRecord(record);

  if (!result.valid) {
    return {
      world: createDefaultLivingWorld(),
      canSave: false,
      notice: "Saved world data is incompatible and has been preserved. Reset the Living World to replace it.",
    };
  }

  return {
    world: result.world,
    canSave: true,
    notice: null,
  };
}

export function saveLivingWorld(world, storage) {
  const worldStorage = getStorage(storage);

  if (!worldStorage) {
    return { saved: false, error: "Browser storage is unavailable." };
  }

  const validatedWorld = validateWorld(world);
  if (!validatedWorld) {
    return { saved: false, error: "The Living World data could not be validated." };
  }

  const record = {
    schemaVersion: LIVING_WORLD_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    world: validatedWorld,
  };

  try {
    worldStorage.setItem(LIVING_WORLD_STORAGE_KEY, JSON.stringify(record));
    return { saved: true, error: null };
  } catch {
    return {
      saved: false,
      error: "The Living World could not be saved. Check browser storage space and permissions.",
    };
  }
}
