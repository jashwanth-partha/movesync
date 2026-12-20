import assert from "node:assert/strict";
import test from "node:test";
import {
  loadStudioCreations,
  MAX_STUDIO_CREATIONS,
  removeStudioCreation,
  restoreStudioCreation,
  saveStudioCreations,
  STUDIO_SCHEMA_VERSION,
  STUDIO_STORAGE_KEY,
  upsertStudioCreation,
  validateStudioRecord,
} from "./studioPersistence.mjs";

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

const pikuCreation = {
  id: "creation-piku",
  creatureId: "blob",
  color: "#b6a0e0",
  scale: 1.25,
  environment: "dusk",
};

test("saves versioned creations and restores their appearance settings", () => {
  const storage = memoryStorage({ "movesync.livingWorld.v1": "untouched" });

  assert.deepEqual(saveStudioCreations([pikuCreation], storage), {
    saved: true,
    error: null,
  });

  const record = JSON.parse(storage.getItem(STUDIO_STORAGE_KEY));
  assert.equal(record.schemaVersion, STUDIO_SCHEMA_VERSION);
  assert.equal(storage.getItem("movesync.livingWorld.v1"), "untouched");

  const loaded = loadStudioCreations(storage);
  assert.deepEqual(loaded.creations, [pikuCreation]);
  assert.deepEqual(
    restoreStudioCreation(loaded.creations, pikuCreation.id),
    pikuCreation,
  );
  assert.equal(restoreStudioCreation(loaded.creations, "missing"), null);
});

test("updates an existing creation without adding a duplicate", () => {
  const changed = {
    ...pikuCreation,
    color: "#f3a88e",
    scale: 0.9,
    environment: "candy",
  };
  const updated = upsertStudioCreation([pikuCreation], changed);

  assert.deepEqual(updated, [changed]);
  assert.deepEqual(upsertStudioCreation(updated, changed), [changed]);

  const storage = memoryStorage();
  assert.deepEqual(saveStudioCreations(updated, storage), {
    saved: true,
    error: null,
  });
  assert.deepEqual(loadStudioCreations(storage).creations, [changed]);
});

test("removes one saved creation and persists the remaining list", () => {
  const storage = memoryStorage();
  const tikuCreation = {
    ...pikuCreation,
    id: "creation-tiku",
    creatureId: "bunny",
  };
  const remaining = removeStudioCreation(
    [pikuCreation, tikuCreation],
    pikuCreation.id,
  );

  assert.deepEqual(remaining, [tikuCreation]);
  assert.deepEqual(saveStudioCreations(remaining, storage), {
    saved: true,
    error: null,
  });
  assert.deepEqual(loadStudioCreations(storage).creations, [tikuCreation]);
});

test("rejects malformed or unsupported creation records without overwriting", () => {
  const invalidRecords = [
    "{not-json",
    JSON.stringify({ schemaVersion: 0 }),
    JSON.stringify({
      schemaVersion: STUDIO_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      creations: [{ ...pikuCreation, scale: 4 }],
    }),
  ];

  for (const serialized of invalidRecords) {
    const storage = memoryStorage({ [STUDIO_STORAGE_KEY]: serialized });
    const loaded = loadStudioCreations(storage);

    assert.deepEqual(loaded.creations, []);
    assert.equal(loaded.canSave, false);
    assert.match(loaded.notice, /preserved|untouched/);
    assert.equal(storage.getItem(STUDIO_STORAGE_KEY), serialized);
  }
});

test("validates identity, color, environment, scale and collection bounds", () => {
  const record = {
    schemaVersion: STUDIO_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    creations: [pikuCreation],
  };

  assert.equal(validateStudioRecord(record).valid, true);
  assert.equal(
    validateStudioRecord({
      ...record,
      creations: [{ ...pikuCreation, creatureId: "unknown" }],
    }).valid,
    false,
  );
  assert.equal(
    validateStudioRecord({
      ...record,
      creations: [{ ...pikuCreation, color: "forest" }],
    }).valid,
    false,
  );
  assert.equal(
    validateStudioRecord({
      ...record,
      creations: Array.from({ length: MAX_STUDIO_CREATIONS + 1 }, (_, index) => ({
        ...pikuCreation,
        id: `creation-${index}`,
      })),
    }).valid,
    false,
  );
});

test("reports inaccessible storage and quota failures", () => {
  const inaccessibleStorage = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
  };
  assert.equal(loadStudioCreations(inaccessibleStorage).canSave, false);
  assert.equal(saveStudioCreations([pikuCreation], inaccessibleStorage).saved, false);

  const fullStorage = {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error("quota");
    },
  };
  const result = saveStudioCreations([pikuCreation], fullStorage);
  assert.equal(result.saved, false);
  assert.match(result.error, /could not be saved/);
});
