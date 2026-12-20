import assert from "node:assert/strict";
import test from "node:test";

import {
  createDefaultLivingWorld,
  LIVING_WORLD_SCHEMA_VERSION,
  LIVING_WORLD_STORAGE_KEY,
  loadLivingWorld,
  saveLivingWorld,
  validateLivingWorldRecord,
} from "./persistence.mjs";

function memoryStorage(initialValues = {}) {
  const values = new Map(Object.entries(initialValues));

  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
    values,
  };
}

test("saves and restores versioned world state without transient sessions", () => {
  const storage = memoryStorage({ "other.preference": "keep" });
  const world = createDefaultLivingWorld();
  world.environment = "dusk";
  world.selected = "bot";
  world.studioColor = "#f3a88e";
  world.studioScale = 1.3;
  world.objects[0].position.x = 2.25;
  world.objects.push({
    id: "toy-1",
    kind: "toy",
    shape: "ring",
    color: "#b6a0e0",
    scale: 1.2,
    position: { x: -1, y: 0.4, z: 1.5 },
  });

  assert.deepEqual(saveLivingWorld(world, storage), { saved: true, error: null });
  const record = JSON.parse(storage.getItem(LIVING_WORLD_STORAGE_KEY));

  assert.equal(record.schemaVersion, LIVING_WORLD_SCHEMA_VERSION);
  assert.ok(Number.isFinite(Date.parse(record.savedAt)));
  assert.equal(storage.getItem("other.preference"), "keep");
  assert.equal("cameraOn" in record.world, false);
  assert.equal("gameStatus" in record.world, false);

  const restored = loadLivingWorld(storage);
  assert.equal(restored.canSave, true);
  assert.equal(restored.world.environment, "dusk");
  assert.equal(restored.world.selected, "bot");
  assert.equal(restored.world.studioColor, "#f3a88e");
  assert.equal(restored.world.studioScale, 1.3);
  assert.equal(restored.world.objects[0].position.x, 2.25);
  assert.equal(restored.world.objects.at(-1).shape, "ring");
});

test("preserves malformed and incompatible records for recovery", () => {
  for (const serialized of ["{not-json", JSON.stringify({ schemaVersion: 0 })]) {
    const storage = memoryStorage({
      [LIVING_WORLD_STORAGE_KEY]: serialized,
    });

    const restored = loadLivingWorld(storage);

    assert.equal(restored.canSave, false);
    assert.match(restored.notice, /preserved/);
    assert.deepEqual(restored.world, createDefaultLivingWorld());
    assert.equal(storage.getItem(LIVING_WORLD_STORAGE_KEY), serialized);
  }
});

test("rejects invalid object identities, positions, and duplicate IDs", () => {
  const world = createDefaultLivingWorld();
  const record = {
    schemaVersion: LIVING_WORLD_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    world,
  };

  world.objects[0].modelType = "Robot";
  assert.equal(validateLivingWorldRecord(record).valid, false);

  world.objects[0].modelType = "Blob";
  world.objects[1].position.x = 80;
  assert.equal(validateLivingWorldRecord(record).valid, false);

  world.objects[1].position.x = 0;
  world.objects[1].id = world.objects[0].id;
  assert.equal(validateLivingWorldRecord(record).valid, false);
});

test("reports storage access and quota errors without throwing", () => {
  const inaccessibleStorage = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
  };
  const loadResult = loadLivingWorld(inaccessibleStorage);

  assert.equal(loadResult.canSave, false);
  assert.match(loadResult.notice, /could not be read/);
  assert.equal(saveLivingWorld(createDefaultLivingWorld(), inaccessibleStorage).saved, false);

  const fullStorage = {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error("quota");
    },
  };
  const saveResult = saveLivingWorld(createDefaultLivingWorld(), fullStorage);

  assert.equal(saveResult.saved, false);
  assert.match(saveResult.error, /could not be saved/);
});
