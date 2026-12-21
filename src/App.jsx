import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import {
  classifyHandPose,
  detectHorizontalSwipe,
  GESTURE_LABELS,
} from "./shared/hands/handGestures.mjs";

import AppShell from "./app/AppShell";
import ExperienceScreen from "./app/ExperienceScreen";
import FieldOverlay from "./app/FieldOverlay";
import {
  CREATURES,
  ENVIRONMENTS,
  MAX_FIELD_OBJECTS,
} from "./features/playground/data";
import {
  disposeObjectResources,
  makeCreature,
  makeToy,
} from "./features/playground/scene/actors";
import {
  findNearestToy,
  getMotionScale,
  isCooldownReady,
} from "./features/playground/scene/characterBehavior.mjs";
import { createGestureInteractionController } from "./features/playground/scene/gestureInteractions.mjs";
import {
  createDefaultLivingWorld,
  createLivingWorldObjectId,
  loadLivingWorld,
  saveLivingWorld,
} from "./features/playground/persistence.mjs";
import {
  createStudioCreationId,
  loadStudioCreations,
  MAX_STUDIO_CREATIONS,
  removeStudioCreation,
  restoreStudioCreation,
  saveStudioCreations,
  upsertStudioCreation,
} from "./features/studio/studioPersistence.mjs";
import {
  applyCharacterAppearanceToMesh,
  clampCharacterScale,
  mountCharacterAccessory,
} from "./features/studio/characterStyle";
import {
  applyFieldEnvironment,
  createFieldEnvironment,
} from "./features/playground/scene/createFieldEnvironment";
import { progressStore } from "./shared/progress/progressStore.mjs";
import {
  playBounce,
  playCelebration,
  playChime,
} from "./shared/audio/soundEngine";

const EXPERIENCE_IDS = [
  "home",
  "world",
  "games",
  "gestures",
  "studio",
  "companion",
];

const TOY_PULSE_RADIUS = 2.8;
const TOY_PULSE_DURATION = 1.5;
const MIKU_PULSE_COOLDOWN = 4;
const TIKU_HOP_COOLDOWN = 2.6;

function getExperienceFromHash() {
  const route = window.location.hash.slice(1);

  if (route === "playground") return "world";
  return EXPERIENCE_IDS.includes(route) ? route : "home";
}

function createSceneObject(worldObject, withMotion = false, appearances = null) {
  const savedAppearance =
    worldObject.kind === "creature"
      ? appearances?.[worldObject.creatureId] ?? null
      : null;
  const effectiveHex = savedAppearance?.color || worldObject.color;
  const color = Number.parseInt(effectiveHex.slice(1), 16);
  const object =
    worldObject.kind === "creature"
      ? makeCreature(
          CREATURES.find((creature) => creature.id === worldObject.creatureId).type,
          color,
        )
      : makeToy(color, worldObject.shape);

  object.userData.worldId = worldObject.id;
  object.userData.phase = Math.random() * Math.PI * 2;

  if (worldObject.kind === "creature") {
    const creature = CREATURES.find(
      (item) => item.id === worldObject.creatureId,
    );
    const safeScale = clampCharacterScale(savedAppearance?.characterScale ?? 1);
    object.position.set(worldObject.position.x, 0, worldObject.position.z);
    object.userData.name = creature.name;
    object.userData.creatureId = creature.id;
    object.userData.personality = creature.personality;
    object.userData.homeX = worldObject.position.x;
    object.userData.homeZ = worldObject.position.z;
    object.userData.jumpVelocity = 0;
    object.userData.jumpHeight = 0;
    object.userData.reactionUntil = 0;
    object.userData.baseScale = safeScale;
    object.userData.idleStyle = savedAppearance?.idleStyle || "gentle";

    if (savedAppearance) {
      applyCharacterAppearanceToMesh(object, {
        color: effectiveHex,
        finish: savedAppearance.finish || "satin",
        characterScale: safeScale,
      });
      if (savedAppearance.accessory && savedAppearance.accessory !== "none") {
        mountCharacterAccessory(object, creature.id, savedAppearance.accessory);
      }
    }
    return object;
  }

  object.position.set(worldObject.position.x, 0.4, worldObject.position.z);
  object.scale.setScalar(worldObject.scale);
  object.userData.shape = worldObject.shape;
  object.userData.vx = withMotion ? (Math.random() - 0.5) * 1.8 : 0;
  object.userData.vy = withMotion ? 1.4 + Math.random() * 1.2 : 0;
  object.userData.vz = withMotion ? (Math.random() - 0.5) * 1.8 : 0;
  object.userData.bounce = 0.58;
  object.userData.radius = worldObject.shape === "ring" ? 0.42 : 0.38;
  object.userData.reactionUntil = 0;
  return object;
}

function findCreature(api, creatureId) {
  return api.objects.find(
    (object) =>
      object.userData.kind === "creature" &&
      object.userData.creatureId === creatureId,
  );
}

function finishCharacterMovement(object, queueWorldSave) {
  object.userData.homeX = object.position.x;
  object.userData.homeZ = object.position.z;
  object.userData.characterInteraction = null;
  queueWorldSave();
}

function nudgeToy(tiku, toy) {
  const dx = toy.position.x - tiku.position.x;
  const dz = toy.position.z - tiku.position.z;
  const distance = Math.hypot(dx, dz);
  const directionX = distance > 0.001 ? dx / distance : 1;
  const directionZ = distance > 0.001 ? dz / distance : 0;

  toy.userData.vx = (toy.userData.vx || 0) + directionX * 1.6;
  toy.userData.vz = (toy.userData.vz || 0) + directionZ * 1.6;
  toy.userData.vy = Math.max(toy.userData.vy || 0, 1.5);
}

function startCuriousDrift(api, x, z) {
  const piku = findCreature(api, "blob");
  if (!piku) return false;

  piku.userData.characterInteraction = {
    type: "curious-drift",
    targetX: THREE.MathUtils.clamp(x, -5, 5),
    targetZ: THREE.MathUtils.clamp(z, -3.5, 3.5),
    endsAt: api.interactionTime + 3,
  };
  return true;
}

function startTikuHop(api, reducedMotion) {
  const tiku = findCreature(api, "bunny");
  if (!tiku) return false;

  const now = api.interactionTime;
  if (
    !isCooldownReady(
      tiku.userData.lastToyHopAt,
      now,
      TIKU_HOP_COOLDOWN,
    )
  ) {
    return false;
  }

  const toy = findNearestToy(tiku.position, api.objects);
  if (!toy) return false;

  tiku.userData.lastToyHopAt = now;
  tiku.userData.characterInteraction = {
    type: "hop-to-toy",
    toy,
    endsAt: now + TIKU_HOP_COOLDOWN,
    nudged: false,
  };
  tiku.userData.jumpVelocity = Math.max(
    tiku.userData.jumpVelocity || 0,
    reducedMotion ? 2.8 : 4.8,
  );
  return true;
}

function restoreToyPulse(toy) {
  if (!toy.userData.lightPulseActive) return;

  const material = toy.children[0]?.material;
  if (material) {
    material.emissive.setHex(toy.userData.pulseOriginalEmissive);
    material.emissiveIntensity = toy.userData.pulseOriginalIntensity;
  }

  delete toy.userData.lightPulseActive;
  delete toy.userData.pulseOriginalEmissive;
  delete toy.userData.pulseOriginalIntensity;
}

function endMikuPulse(api) {
  if (!api.lightPulse) return;

  api.objects.forEach((object) => {
    if (object.userData.kind === "toy") restoreToyPulse(object);
  });
  api.lightPulse.owner.userData.characterInteraction = null;
  api.lightPulse = null;
  api.pulseRing.visible = false;
  api.pulseRing.material.opacity = 0;
  api.pulseRing.scale.setScalar(1);
}

function startMikuPulse(api, miku, reducedMotion) {
  const now = api.interactionTime;
  if (
    !isCooldownReady(
      miku.userData.lastLightPulseAt,
      now,
      MIKU_PULSE_COOLDOWN,
    )
  ) {
    return false;
  }

  const radiusSquared = TOY_PULSE_RADIUS * TOY_PULSE_RADIUS;
  api.objects.forEach((object) => {
    if (object.userData.kind !== "toy") return;

    const dx = object.position.x - miku.position.x;
    const dz = object.position.z - miku.position.z;
    if (dx * dx + dz * dz > radiusSquared) return;

    const material = object.children[0]?.material;
    if (!material) return;

    object.userData.pulseOriginalEmissive = material.emissive.getHex();
    object.userData.pulseOriginalIntensity = material.emissiveIntensity;
    object.userData.lightPulseActive = true;
    material.emissive.setHex(0xd9f27a);
    material.emissiveIntensity = 0.35;
  });

  const endsAt = now + TOY_PULSE_DURATION;
  miku.userData.lastLightPulseAt = now;
  miku.userData.characterInteraction = { type: "light-pulse" };
  api.lightPulse = { owner: miku, startedAt: now, endsAt };
  api.pulseRing.position.set(miku.position.x, 0.04, miku.position.z);
  api.pulseRing.visible = true;
  api.pulseRing.scale.setScalar(reducedMotion ? 1 : 0.72);
  api.pulseRing.material.opacity = reducedMotion ? 0.28 : 0.42;
  return true;
}

function cancelCharacterInteraction(api, character) {
  character.userData.characterInteraction = null;
  if (
    character.userData.creatureId === "bot" &&
    api.lightPulse?.owner === character
  ) {
    endMikuPulse(api);
  }
}

function getObjectColor(object) {
  let color = null;
  object.traverse((child) => {
    if (color || !child.isMesh) return;

    const materials = Array.isArray(child.material)
      ? child.material
      : [child.material];
    const tintMaterial = materials.find(
      (material) => material?.userData?.studioTint,
    );
    if (tintMaterial) color = `#${tintMaterial.color.getHexString()}`;
  });
  return color;
}

function captureLivingWorld(api, preferences) {
  const objects = api.objects.map((object) => {
    const color = getObjectColor(object);
    const position =
      object.userData.kind === "creature"
        ? {
            x: object.userData.homeX,
            y: 0,
            z: object.userData.homeZ,
          }
        : {
            x: object.position.x,
            y: 0.4,
            z: object.position.z,
          };

    if (object.userData.kind === "creature") {
      const creature = CREATURES.find(
        (item) => item.id === object.userData.creatureId,
      );
      return {
        id: object.userData.worldId,
        kind: "creature",
        creatureId: creature.id,
        name: creature.name,
        modelType: creature.type,
        color,
        position,
      };
    }

    return {
      id: object.userData.worldId,
      kind: "toy",
      shape: object.userData.shape,
      color,
      scale: object.scale.x,
      position,
    };
  });

  return { ...preferences, objects };
}

function App() {
  const [mode, setMode] = useState("world");

  const [loadedWorld] = useState(loadLivingWorld);

  const [studioState, setStudioState] = useState(loadStudioCreations);

  const sceneApi = useRef(null);

  const sceneReadyRef = useRef(false);

  const saveTimer = useRef(null);

  const worldPreferences = useRef(null);

  const persistenceWritable = useRef(loadedWorld.canSave);

  const handTask = useRef(null);

  const cameraStream = useRef(null);

  const cameraRequestId = useRef(0);

  const cameraRequest = useRef(null);

  const trackingRequestId = useRef(0);

  const trackingFrame = useRef(null);

  const pointerDrag = useRef(null);

  const groundTap = useRef(null);

  const handDrag = useRef(null);

  const gestureInteractionControllerRef = useRef(null);

  const lastHandTime = useRef(0);

  const handStreamRef = useRef({
    primary: { visible: false, x: 0.5, y: 0.5, gesture: "none" },
    secondary: { visible: false, x: 0.5, y: 0.5, gesture: "none" },
    gestureSeq: 0,
  });

  const swipeHistoryRef = useRef([]);

  const lastGroupCheerRef = useRef(0);

  const mountRef = useRef(null);

  const videoRef = useRef(null);

  const progressSnapshot = useSyncExternalStore(
    progressStore.subscribe,
    progressStore.getSnapshot,
  );

  const [cameraOn, setCameraOn] = useState(false);

  const [cameraFacingMode, setCameraFacingMode] = useState("user");

  const [trackingOn, setTrackingOn] = useState(false);

  const [trackingLoading, setTrackingLoading] = useState(false);

  const [status, setStatus] = useState("Ready to play");

  const [selected, setSelected] = useState(loadedWorld.world.selected);

  const [activePanel, setActivePanel] = useState(null);

  const [message, setMessage] = useState("Your little world is waiting.");

  const [objectCount, setObjectCount] = useState(
    loadedWorld.world.objects.length,
  );

  const [handSeen, setHandSeen] = useState(false);

  const [activeGesture, setActiveGesture] = useState({
    gesture: "none",
    hands: 0,
  });

  const [studioColor, setStudioColor] = useState(
    loadedWorld.world.studioColor,
  );

  const [studioScale, setStudioScale] = useState(loadedWorld.world.studioScale);

  const [environment, setEnvironment] = useState(loadedWorld.world.environment);

  const [characterAppearances, setCharacterAppearances] = useState(
    () => loadedWorld.world.characterAppearances ?? {},
  );

  const [activeStudioCreationId, setActiveStudioCreationId] = useState(null);

  const [experience, setExperience] = useState(getExperienceFromHash);

  const experienceRef = useRef(experience);
  experienceRef.current = experience;

  // Reset gesture interaction state when leaving the world experience so
  // cooldowns and drag state don't leak into the next world visit.
  useEffect(() => {
    return () => {
      if (gestureInteractionControllerRef.current) {
        gestureInteractionControllerRef.current.reset();
      }
    };
  }, [experience]);

  const [sceneReady, setSceneReady] = useState(false);

  const [persistenceNotice, setPersistenceNotice] = useState(
    loadedWorld.notice,
  );

  worldPreferences.current = {
    environment,
    selected,
    studioColor,
    studioScale,
    characterAppearances,
  };

  const flushWorldSave = useCallback(() => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }

    if (!persistenceWritable.current || !sceneReadyRef.current) return;

    const api = sceneApi.current;
    if (!api) return;

    [pointerDrag.current?.target, handDrag.current?.target].forEach((object) => {
      if (object?.userData.kind === "creature") {
        object.userData.homeX = object.position.x;
        object.userData.homeZ = object.position.z;
      }
    });

    const result = saveLivingWorld(
      captureLivingWorld(api, worldPreferences.current),
    );
    setPersistenceNotice(result.saved ? null : result.error);
  }, []);

  const queueWorldSave = useCallback(() => {
    if (!persistenceWritable.current || !sceneReadyRef.current) return;

    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveTimer.current = null;
      flushWorldSave();
    }, 250);
  }, [flushWorldSave]);

  useEffect(() => {
    window.addEventListener("pagehide", flushWorldSave);
    return () => {
      window.removeEventListener("pagehide", flushWorldSave);
      flushWorldSave();
    };
  }, [flushWorldSave]);

  useEffect(() => {
    const syncExperience = () => setExperience(getExperienceFromHash());
    const initialRoute = window.location.hash.slice(1);

    if (
      !EXPERIENCE_IDS.includes(initialRoute) &&
      initialRoute !== "playground"
    ) {
      window.history.replaceState(null, "", "#home");
    }

    window.addEventListener("hashchange", syncExperience);
    return () => window.removeEventListener("hashchange", syncExperience);
  }, []);

  const navigateExperience = useCallback((nextExperience) => {
    if (!EXPERIENCE_IDS.includes(nextExperience)) return;

    if (window.location.hash === `#${nextExperience}`) {
      setExperience(nextExperience);
    } else {
      window.location.hash = nextExperience;
    }
  }, []);

  const updateStatus = useCallback((value) => {
    setStatus((old) => (old === value ? old : value));
  }, []);

  const addCreature = useCallback((id) => {
    const api = sceneApi.current;

    if (!api) return;

    if (api.objects.length >= MAX_FIELD_OBJECTS) {
      setMessage("The field is full. Clear a little space to add more.");
      return;
    }

    const creature = CREATURES.find((item) => item.id === id) || CREATURES[0];
    const index = api.objects.length;
    const savedAppearance =
      worldPreferences.current.characterAppearances?.[creature.id];
    const worldObject = {
      id: createLivingWorldObjectId("resident"),
      kind: "creature",
      creatureId: creature.id,
      name: creature.name,
      modelType: creature.type,
      color:
        savedAppearance?.color ||
        `#${creature.color.toString(16).padStart(6, "0")}`,
      position: {
        x: ((index % 5) - 1) * 1.35,
        y: 0,
        z: Math.max(-3.5, -Math.floor(index / 5) * 1.1),
      },
    };
    const group = createSceneObject(
      worldObject,
      false,
      worldPreferences.current.characterAppearances,
    );

    api.scene.add(group);

    api.objects.push(group);

    setObjectCount(api.objects.length);

    setSelected(id);

    setMessage(`${creature.name} joined your world!`);
    queueWorldSave();
  }, [queueWorldSave]);

  const addToy = useCallback((shape) => {
    const api = sceneApi.current;

    if (!api) return;

    if (api.objects.length >= MAX_FIELD_OBJECTS) {
      setMessage("The field is full. Clear a little space to add more.");
      return;
    }

    const toy = createSceneObject(
      {
        id: createLivingWorldObjectId("toy"),
        kind: "toy",
        shape,
        color: worldPreferences.current.studioColor,
        scale: worldPreferences.current.studioScale,
        position: {
          x: (Math.random() - 0.5) * 4.8,
          y: 0.4,
          z: (Math.random() - 0.5) * 2.8,
        },
      },
      true,
    );

    api.scene.add(toy);

    api.objects.push(toy);

    setObjectCount(api.objects.length);

    setMessage("A new plaything appeared.");
    queueWorldSave();
  }, [queueWorldSave]);

  const resetLivingWorld = useCallback(() => {
    const api = sceneApi.current;

    if (!api) return;

    if (
      !window.confirm(
        "Reset the Living World? This removes its characters and toys and restores the default environment. This cannot be undone.",
      )
    ) {
      return;
    }

    pointerDrag.current = null;

    groundTap.current = null;

    handDrag.current = null;

    endMikuPulse(api);

    if (api.selectionHalo) api.selectionHalo.visible = false;

    api.objects.forEach((object) => {
      api.scene.remove(object);
      disposeObjectResources(object);
    });

    api.objects.length = 0;

    const defaults = createDefaultLivingWorld();
    defaults.objects.forEach((worldObject) => {
      const object = createSceneObject(worldObject);
      api.scene.add(object);
      api.objects.push(object);
    });

    setEnvironment(defaults.environment);
    setSelected(defaults.selected);
    setStudioColor(defaults.studioColor);
    setStudioScale(defaults.studioScale);
    setCharacterAppearances({});
    setObjectCount(api.objects.length);
    setMessage("The Living World has been reset to its defaults.");
    setPersistenceNotice(null);
    persistenceWritable.current = true;
    queueWorldSave();
  }, [queueWorldSave]);

  const persistStudioCreations = useCallback((creations) => {
    let notice = studioState.notice;
    if (studioState.canSave) {
      const result = saveStudioCreations(creations);
      notice = result.saved ? null : result.error;
    }

    setStudioState({
      creations,
      canSave: studioState.canSave,
      notice,
    });
    return notice === null;
  }, [studioState.canSave, studioState.notice]);

  const saveStudioCreation = (draft) => {
    if (studioState.creations.length >= MAX_STUDIO_CREATIONS) {
      const msg =
        "The Studio is full. Remove a saved creation before adding another.";
      setMessage(msg);
      return { saved: false, message: msg };
    }

    const creation = {
      id: createStudioCreationId(),
      creatureId: draft?.creatureId ?? selected,
      color: (draft?.color ?? studioColor).toLowerCase(),
      scale: draft?.scale ?? studioScale,
      environment: draft?.environment ?? environment,
      finish: draft?.finish ?? "satin",
      accessory: draft?.accessory ?? "none",
      effect: draft?.effect ?? "halo",
      idleStyle: draft?.idleStyle ?? "gentle",
      characterScale: clampCharacterScale(draft?.characterScale ?? 1),
    };
    const saved = persistStudioCreations([
      ...studioState.creations,
      creation,
    ]);
    setActiveStudioCreationId(creation.id);
    const name =
      CREATURES.find((item) => item.id === creation.creatureId)?.name ??
      chosen.name;
    const msg = saved
      ? `${name}'s creation was saved.`
      : "The creation is available this visit, but could not be saved.";
    setMessage(msg);
    return { saved, message: msg };
  };

  const updateStudioCreation = (draft) => {
    if (!activeStudioCreationId) return { saved: false, message: "" };

    const creation = {
      id: activeStudioCreationId,
      creatureId: draft?.creatureId ?? selected,
      color: (draft?.color ?? studioColor).toLowerCase(),
      scale: draft?.scale ?? studioScale,
      environment: draft?.environment ?? environment,
      finish: draft?.finish ?? "satin",
      accessory: draft?.accessory ?? "none",
      effect: draft?.effect ?? "halo",
      idleStyle: draft?.idleStyle ?? "gentle",
      characterScale: clampCharacterScale(draft?.characterScale ?? 1),
    };
    const saved = persistStudioCreations(
      upsertStudioCreation(studioState.creations, creation),
    );
    const name =
      CREATURES.find((item) => item.id === creation.creatureId)?.name ??
      chosen.name;
    const msg = saved
      ? `${name}'s creation was updated.`
      : "The changes are available this visit, but could not be saved.";
    setMessage(msg);
    return { saved, message: msg };
  };

  const applyStudioToWorld = useCallback(
    (draft) => {
      const targetCreatureId = draft?.creatureId ?? selected;
      const targetEnv = ENVIRONMENTS[draft?.environment]
        ? draft.environment
        : environment;
      const targetColor = (draft?.color ?? studioColor).toLowerCase();
      const targetFinish = draft?.finish || "satin";
      const targetAccessory = draft?.accessory || "none";
      const targetIdle = draft?.idleStyle || "gentle";
      const targetCharScale = clampCharacterScale(draft?.characterScale ?? 1);
      const targetToyScale =
        typeof draft?.scale === "number" ? draft.scale : studioScale;

      const appearance = {
        color: targetColor,
        finish: targetFinish,
        accessory: targetAccessory,
        idleStyle: targetIdle,
        characterScale: targetCharScale,
      };

      setEnvironment(targetEnv);
      setSelected(targetCreatureId);
      setStudioColor(targetColor);
      setStudioScale(targetToyScale);
      setCharacterAppearances((prev) => ({
        ...prev,
        [targetCreatureId]: appearance,
      }));

      const api = sceneApi.current;
      if (api) {
        api.objects.forEach((object) => {
          if (
            object.userData.kind === "creature" &&
            object.userData.creatureId === targetCreatureId
          ) {
            applyCharacterAppearanceToMesh(object, {
              color: targetColor,
              finish: targetFinish,
              characterScale: targetCharScale,
            });
            mountCharacterAccessory(object, targetCreatureId, targetAccessory);
            object.userData.baseScale = targetCharScale;
            object.userData.idleStyle = targetIdle;
          }
        });
      }

      const name =
        CREATURES.find((item) => item.id === targetCreatureId)?.name ??
        CREATURES[0].name;
      const envName = ENVIRONMENTS[targetEnv]?.name ?? "Meadow";
      const msg = `${name} and ${envName} applied to Living World.`;
      setMessage(msg);
      queueWorldSave();
      return { saved: true, message: msg };
    },
    [environment, queueWorldSave, selected, studioColor, studioScale],
  );

  const openStudioCreation = (creationId) => {
    const creation = restoreStudioCreation(
      studioState.creations,
      creationId,
    );
    if (!creation) {
      setMessage("That Studio creation is no longer available.");
      return;
    }

    // Keep Studio isolated: do NOT mutate Living World selected/color/scale/environment.
    setActiveStudioCreationId(creation.id);
    const creature = CREATURES.find(
      (item) => item.id === creation.creatureId,
    );
    if (creature) {
      setMessage(`${creature.name}'s creation is open for editing.`);
    }
  };

  const clearActiveStudioCreation = () => {
    setActiveStudioCreationId(null);
  };

  const deleteStudioCreation = (creationId) => {
    const creations = removeStudioCreation(
      studioState.creations,
      creationId,
    );
    const saved = persistStudioCreations(creations);
    if (activeStudioCreationId === creationId) {
      setActiveStudioCreationId(null);
    }
    setMessage(
      saved
        ? "Studio creation removed."
        : "Creation removed for this visit, but the change could not be saved.",
    );
  };

  useEffect(() => {
    const host = mountRef.current;

    if (!host) return;

    const initialPreset =
      ENVIRONMENTS[loadedWorld.world.environment] || ENVIRONMENTS.meadow;
    const scene = new THREE.Scene();

    scene.background = new THREE.Color(initialPreset.background);

    const camera = new THREE.PerspectiveCamera(
      40,
      host.clientWidth / host.clientHeight,
      0.1,
      100,
    );

    camera.position.set(0, 4.8, 8.4);

    camera.lookAt(0, 0.82, 0);

    let renderer;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: window.devicePixelRatio < 2,

        alpha: true,

        powerPreference: "low-power",
      });
    } catch (error) {
      updateStatus("WebGL is unavailable in this browser");

      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

    renderer.setSize(host.clientWidth, host.clientHeight);

    renderer.shadowMap.enabled = true;

    renderer.shadowMap.type = THREE.PCFShadowMap;

    renderer.setClearColor(initialPreset.background, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.34;
    roomEnv.dispose();
    pmremGenerator.dispose();

    renderer.domElement.setAttribute(
      "aria-label",
      "Interactive 3D playground. Drag creatures and toys to move them.",
    );

    host.appendChild(renderer.domElement);

    const field = createFieldEnvironment(scene, initialPreset);
    const { floor } = field;

    const handCursor = new THREE.Group();

    const cursorRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.025, 8, 40),

      new THREE.MeshBasicMaterial({
        color: 0xd9f27a,

        transparent: true,

        opacity: 0.95,

        depthWrite: false,
      }),
    );

    cursorRing.rotation.x = -Math.PI / 2;

    cursorRing.position.y = 0.035;

    handCursor.add(cursorRing);

    const cursorDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 8),

      new THREE.MeshBasicMaterial({
        color: 0xffffff,

        transparent: true,

        opacity: 0.95,
      }),
    );

    cursorDot.position.y = 0.055;

    handCursor.add(cursorDot);

    handCursor.visible = false;

    scene.add(handCursor);

    const selectionHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.025, 8, 48),

      new THREE.MeshBasicMaterial({
        color: 0xd9f27a,

        transparent: true,

        opacity: 0.72,

        depthWrite: false,
      }),
    );

    selectionHalo.rotation.x = -Math.PI / 2;

    selectionHalo.position.y = 0.025;

    selectionHalo.visible = false;

    scene.add(selectionHalo);

    const pulseRing = new THREE.Mesh(
      new THREE.TorusGeometry(TOY_PULSE_RADIUS, 0.025, 8, 64),
      new THREE.MeshBasicMaterial({
        color: 0xd9f27a,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    pulseRing.rotation.x = -Math.PI / 2;
    pulseRing.position.y = 0.04;
    pulseRing.visible = false;
    scene.add(pulseRing);

    const objects = [];

    const api = {
      scene,
      camera,
      renderer,
      objects,
      host,
      floor,
      field,

      handCursor,
      cursorRing,
      selectionHalo,
      pulseRing,
      handWorldPosition: null,
      interactionTime: 0,
      lightPulse: null,
    };

    loadedWorld.world.objects.forEach((worldObject) => {
      const object = createSceneObject(
        worldObject,
        false,
        loadedWorld.world.characterAppearances,
      );
      scene.add(object);
      objects.push(object);
    });

    api.selectedCreatureId = loadedWorld.world.selected;
    sceneApi.current = api;
    try {
      gestureInteractionControllerRef.current =
        createGestureInteractionController(api);
    } catch (error) {
      console.error("Gesture interaction controller setup failed:", error);
      gestureInteractionControllerRef.current = null;
    }
    sceneReadyRef.current = true;
    setSceneReady(true);
    setObjectCount(objects.length);

    const raycaster = new THREE.Raycaster();

    const pointer = new THREE.Vector2();

    const updatePointerRay = (event) => {
      const rect = renderer.domElement.getBoundingClientRect();

      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;

      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
    };

    const hitObject = (event) => {
      updatePointerRay(event);
      const hits = raycaster.intersectObjects(objects, true);

      if (!hits.length) return null;

      let target = hits[0].object;

      while (target.parent && !objects.includes(target)) target = target.parent;

      return objects.includes(target) ? target : null;
    };

    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    const intersection = new THREE.Vector3();

    const onPointerDown = (event) => {
      if (experienceRef.current !== "world") return;

      updatePointerRay(event);

      if (field.discoveryOrbs?.length) {
        const orbHits = raycaster.intersectObjects(
          field.discoveryOrbs.map((o) => o.crystal),
          false,
        );
        if (orbHits.length) {
          const hitId = orbHits[0].object.userData?.discoveryOrbId;
          const orb = field.discoveryOrbs.find((o) => o.id === hitId);
          if (orb) {
            event.preventDefault();
            orb.pulse = 1;
            playChime(523.25 + field.discoveryOrbs.indexOf(orb) * 65);
            const focus = findCreature(api, api.selectedCreatureId);
            if (focus) {
              focus.userData.reactionUntil = performance.now() + 900;
              focus.userData.jumpVelocity = Math.max(focus.userData.jumpVelocity || 0, 3.6);
            }
            setMessage("Discovery crystal chimed!");
            return;
          }
        }
      }

      if (field.chimePad) {
        const padHits = raycaster.intersectObject(field.chimePad.base, false);
        if (padHits.length) {
          event.preventDefault();
          field.chimePad.pulse = 1;
          playCelebration();
          objects.forEach((obj) => {
            if (obj.userData.kind === "creature") {
              obj.userData.reactionUntil = performance.now() + 950;
              obj.userData.jumpVelocity = Math.max(obj.userData.jumpVelocity || 0, 3.9);
            }
          });
          setMessage("The meadow chime pad sang — everyone cheered!");
          return;
        }
      }

      const target = hitObject(event);

      if (!target) {
        if (
          worldPreferences.current?.selected === "blob" &&
          raycaster.ray.intersectPlane(plane, intersection)
        ) {
          event.preventDefault();
          renderer.domElement.setPointerCapture?.(event.pointerId);
          groundTap.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            x: intersection.x,
            z: intersection.z,
            moved: false,
          };
        }
        return;
      }

      groundTap.current = null;
      event.preventDefault();

      renderer.domElement.setPointerCapture?.(event.pointerId);

      pointerDrag.current = {
        target,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        moved: false,
      };
      renderer.domElement.style.cursor = "grabbing";

      target.userData.reactionUntil = performance.now() + 900;

      if (target.userData.kind === "creature") {
        if (target.userData.creatureId !== "bot") {
          cancelCharacterInteraction(api, target);
        }
        setSelected(target.userData.creatureId);
        target.userData.jumpVelocity =
          target.userData.creatureId === "bunny" ? 4.8 : 3.7;
        playBounce();
      } else {
        target.userData.vy = Math.max(target.userData.vy || 0, 2.8);
        playBounce();
      }

      setMessage(
        target.userData.kind === "creature"
          ? `${target.userData.name} is excited!`
          : "Toy grabbed! Move it around.",
      );
    };

    const onPointerMove = (event) => {
      if (!pointerDrag.current) {
        const tap = groundTap.current;
        if (tap?.pointerId === event.pointerId && !tap.moved) {
          tap.moved =
            Math.hypot(event.clientX - tap.startX, event.clientY - tap.startY) >
            8;
        }
        renderer.domElement.style.cursor = hitObject(event) ? "grab" : "default";
        return;
      }

      const drag = pointerDrag.current;
      if (drag.pointerId !== event.pointerId) return;
      if (!drag.moved) {
        drag.moved =
          Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >
          8;
        if (
          drag.moved &&
          drag.target.userData.kind === "creature" &&
          drag.target.userData.creatureId === "bot"
        ) {
          cancelCharacterInteraction(api, drag.target);
        }
      }

      const rect = renderer.domElement.getBoundingClientRect();

      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;

      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);

      if (raycaster.ray.intersectPlane(plane, intersection)) {
        drag.target.position.x = THREE.MathUtils.clamp(
          intersection.x,
          -5,
          5,
        );

        drag.target.position.z = THREE.MathUtils.clamp(
          intersection.z,
          -3.5,
          3.5,
        );
      }
    };

    const onPointerUp = (event) => {
      const tap = groundTap.current;
      if (tap?.pointerId === event.pointerId) {
        groundTap.current = null;
        if (
          experienceRef.current === "world" &&
          event.type === "pointerup" &&
          !tap.moved &&
          worldPreferences.current?.selected === "blob" &&
          startCuriousDrift(api, tap.x, tap.z)
        ) {
          setMessage("Piku follows your curiosity.");
        }
      }

      const drag = pointerDrag.current;
      if (!drag || drag.pointerId !== event.pointerId) return;

      const { target, moved } = drag;
      if (target.userData.kind === "creature") {
        target.userData.homeX = target.position.x;
        target.userData.homeZ = target.position.z;
      }
      pointerDrag.current = null;
      renderer.domElement.style.cursor = "grab";

      setMessage("Perfect. Keep creating!");
      if (event.type === "pointerup" && experienceRef.current === "world") {
        if (
          target.userData.kind === "creature" &&
          target.userData.creatureId === "bot" &&
          !moved &&
          startMikuPulse(api, target, reducedMotion.matches)
        ) {
          setMessage("Miku sends a soft light pulse.");
        } else if (
          target.userData.kind === "toy" &&
          moved &&
          startTikuHop(api, reducedMotion.matches)
        ) {
          setMessage("Tiku hops over to nudge the nearest plaything.");
        }
      }
      queueWorldSave();
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);

    renderer.domElement.addEventListener("pointermove", onPointerMove);

    renderer.domElement.addEventListener("pointerup", onPointerUp);

    renderer.domElement.addEventListener("pointercancel", onPointerUp);

    const resize = () => {
      const width = host.clientWidth;

      const height = host.clientHeight;

      if (!width || !height) return;

      camera.aspect = width / height;

      camera.updateProjectionMatrix();

      renderer.setSize(width, height);
    };

    let resizeObserver;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(host);
    } else {
      window.addEventListener("resize", resize);
    }

    let animationId;

    const timer = new THREE.Timer();

    timer.connect(document);

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    api.reducedMotion = reducedMotion;

    const currentLookTarget = new THREE.Vector3(0, 0.82, 0);
    const desiredCamPos = new THREE.Vector3(0, 4.8, 8.4);
    const desiredLookAt = new THREE.Vector3(0, 0.82, 0);

    const animate = (timestamp) => {
      animationId = requestAnimationFrame(animate);

      timer.update(timestamp);

      const delta = Math.min(timer.getDelta(), 0.035);

      const elapsed = timer.getElapsed();

      const now = performance.now();
      const motionScale = getMotionScale(reducedMotion.matches);
      const worldActive = experienceRef.current === "world";
      if (worldActive) api.interactionTime += delta;

      if (worldActive && api.lightPulse) {
        api.pulseRing.position.x = api.lightPulse.owner.position.x;
        api.pulseRing.position.z = api.lightPulse.owner.position.z;
        if (api.interactionTime >= api.lightPulse.endsAt) {
          endMikuPulse(api);
        } else if (!reducedMotion.matches) {
          const progress =
            (api.interactionTime - api.lightPulse.startedAt) /
            TOY_PULSE_DURATION;
          api.pulseRing.scale.setScalar(0.72 + progress * 0.28);
          api.pulseRing.material.opacity = 0.42 * (1 - progress);
        }
      }

      const focusedObject =
        handDrag.current?.target ||
        objects.find(
          (object) =>
            object.userData.kind === "creature" &&
            object.userData.creatureId === api.selectedCreatureId,
        );
      if (focusedObject) {
        selectionHalo.visible = true;

        selectionHalo.position.x = focusedObject.position.x;

        selectionHalo.position.z = focusedObject.position.z;

        selectionHalo.position.y = 0.025;
      } else {
        selectionHalo.visible = false;
      }

      if (!reducedMotion.matches) {
        field.plants.forEach(({ object, phase, amplitude }) => {
          object.rotation.z = Math.sin(elapsed * 0.55 + phase) * amplitude;
        });

        const positions = field.pollen.geometry.getAttribute("position");
        const basePositions = field.pollen.userData.basePositions;
        const phases = field.pollen.userData.phases;
        for (let index = 0; index < phases.length; index += 1) {
          const offset = index * 3;
          positions.array[offset] =
            basePositions[offset] + Math.sin(elapsed * 0.22 + phases[index]) * 0.12;
          positions.array[offset + 1] =
            basePositions[offset + 1] +
            Math.sin(elapsed * 0.68 + phases[index]) * 0.18;
        }
        positions.needsUpdate = true;

        if (field.fireflies) {
          const ffPos = field.fireflies.geometry.getAttribute("position");
          const ffBase = field.fireflies.userData.basePositions;
          const ffPhases = field.fireflies.userData.phases;
          for (let i = 0; i < ffPhases.length; i += 1) {
            const off = i * 3;
            ffPos.array[off] = ffBase[off] + Math.sin(elapsed * 0.42 + ffPhases[i]) * 0.32;
            ffPos.array[off + 1] = ffBase[off + 1] + Math.cos(elapsed * 0.72 + ffPhases[i]) * 0.24;
            ffPos.array[off + 2] = ffBase[off + 2] + Math.sin(elapsed * 0.36 + ffPhases[i] * 1.3) * 0.28;
          }
          ffPos.needsUpdate = true;
        }
      }

      if (field.discoveryOrbs) {
        field.discoveryOrbs.forEach((orb) => {
          orb.pulse = Math.max(0, orb.pulse - delta * 1.6);
          orb.cooldown = Math.max(0, orb.cooldown - delta);
          if (!reducedMotion.matches) {
            orb.group.position.y = orb.baseY + Math.sin(elapsed * 1.5 + orb.phase) * 0.14;
            orb.crystal.rotation.y += delta * (0.9 + orb.pulse * 4.2);
            orb.halo.rotation.z -= delta * (0.5 + orb.pulse * 2.4);
          }
          const scale = 1 + orb.pulse * 0.42;
          orb.group.scale.setScalar(
            THREE.MathUtils.damp(orb.group.scale.x, scale, 8, delta),
          );
          orb.halo.material.opacity = 0.28 + orb.pulse * 0.55;
        });
      }

      if (field.chimePad) {
        field.chimePad.pulse = Math.max(0, field.chimePad.pulse - delta * 1.4);
        field.chimePad.innerRing.material.opacity = 0.36 + field.chimePad.pulse * 0.62;
        const padScale = 1 + field.chimePad.pulse * 0.28;
        field.chimePad.innerRing.scale.setScalar(padScale);
      }

      objects.forEach((object) => {
        if (
          object === pointerDrag.current?.target ||
          object === handDrag.current?.target
        )
          return;

        const data = object.userData;

        const phase = data.phase || 0;

        if (data.kind === "creature") {
          // Individual movement personalities

          const id = data.creatureId;
          const personality = data.personality;
          const speed = personality.pace;
          const range = personality.wander;
          const movementDelta =
            !worldActive && data.characterInteraction ? 0 : delta;
          let interaction = worldActive ? data.characterInteraction : null;

          if (
            interaction?.type === "curious-drift" &&
            api.interactionTime >= interaction.endsAt
          ) {
            finishCharacterMovement(object, queueWorldSave);
            interaction = null;
          } else if (
            interaction?.type === "hop-to-toy" &&
            (api.interactionTime >= interaction.endsAt ||
              !interaction.toy.parent)
          ) {
            if (!interaction.nudged && interaction.toy.parent) {
              nudgeToy(object, interaction.toy);
              interaction.nudged = true;
            }
            finishCharacterMovement(object, queueWorldSave);
            interaction = null;
          }

          const curiousDrift =
            interaction?.type === "curious-drift" ? interaction : null;
          const toyHop =
            interaction?.type === "hop-to-toy" ? interaction : null;

          const wanderX = data.groveHopTarget
            ? data.groveHopTarget.x
            : curiousDrift
              ? curiousDrift.targetX
              : toyHop
                ? toyHop.toy.position.x
                : reducedMotion.matches
              ? data.homeX || 0
              : (data.homeX || 0) + Math.sin(elapsed * speed + phase) * range;

          const wanderZ = data.groveHopTarget
            ? data.groveHopTarget.z
            : curiousDrift
              ? curiousDrift.targetZ
              : toyHop
                ? toyHop.toy.position.z
                : reducedMotion.matches
              ? data.homeZ || 0
              : (data.homeZ || 0) +
                Math.cos(elapsed * speed * 0.7 + phase) * 0.35;

          if (curiousDrift) {
            const dx = wanderX - object.position.x;
            const dz = wanderZ - object.position.z;
            const distance = Math.hypot(dx, dz);
            const step =
              Math.min(
                distance,
                (reducedMotion.matches ? 0.35 : 1.25) * delta,
              );
            if (distance > 0.001) {
              object.position.x += (dx / distance) * step;
              object.position.z += (dz / distance) * step;
            }
            if (distance <= step + 0.08) {
              object.position.x = curiousDrift.targetX;
              object.position.z = curiousDrift.targetZ;
              finishCharacterMovement(object, queueWorldSave);
              interaction = null;
            }
          } else {
            const followRate = toyHop
              ? reducedMotion.matches
                ? 1.5
                : 4.2
              : 0.8;
            object.position.x +=
              (wanderX - object.position.x) * Math.min(delta * followRate, 1);
            object.position.z +=
              (wanderZ - object.position.z) * Math.min(delta * followRate, 1);
          }

          if (toyHop && toyHop.toy.parent) {
            const distance = Math.hypot(
              toyHop.toy.position.x - object.position.x,
              toyHop.toy.position.z - object.position.z,
            );
            if (distance <= 0.6) {
              if (!toyHop.nudged) {
                nudgeToy(object, toyHop.toy);
                toyHop.nudged = true;
              }
              finishCharacterMovement(object, queueWorldSave);
            }
          }

          // Jump physics

          if (data.jumpVelocity > 0 || data.jumpHeight > 0) {
            data.jumpVelocity -= 9.8 * movementDelta;

            data.jumpHeight += data.jumpVelocity * movementDelta;

            if (data.jumpHeight <= 0) {
              data.jumpHeight = 0;

              data.jumpVelocity = 0;
            }
          }

          const bob = reducedMotion.matches
            ? 0
            : Math.sin(elapsed * 2 + phase) * personality.bob;

          object.position.y = bob + data.jumpHeight;

          // Different movement styles

          if (id === "bunny") {
            object.rotation.z = reducedMotion.matches
              ? 0
              : Math.sin(elapsed * 3 + phase) * 0.045 +
                Math.sin(elapsed * 0.55 + phase) * 0.018 * motionScale;

            object.scale.y = reducedMotion.matches
              ? 1
              : 1 + Math.sin(elapsed * 3 + phase) * personality.bob * 0.5;
          } else if (id === "bot") {
            object.rotation.y = reducedMotion.matches
              ? 0
              : Math.sin(elapsed * 0.8 + phase) * personality.turn;

            object.rotation.x = reducedMotion.matches
              ? 0
              : Math.sin(elapsed * 1.5 + phase) * 0.025;
          } else {
            object.rotation.y = reducedMotion.matches
              ? 0
              : Math.sin(elapsed * 0.7 + phase) * personality.turn;

            object.rotation.z =
              Math.sin(elapsed * 0.42 + phase) * 0.035 * motionScale;

            const baseScale = data.baseScale || 1;
            const styleBob =
              data.idleStyle === "bouncy"
                ? Math.abs(Math.sin(elapsed * 3.4 + phase)) * 0.055
                : data.idleStyle === "calm"
                  ? Math.sin(elapsed * 1.4 + phase) * 0.02
                  : Math.sin(elapsed * 2.4 + phase) * 0.035;
            object.scale.y = reducedMotion.matches
              ? baseScale
              : baseScale * (1 + styleBob);
          }

          if (data.accessoryGroup?.userData.floatingHalo) {
            const baseY = data.accessoryGroup.userData.baseY ?? 1.66;
            data.accessoryGroup.position.y = reducedMotion.matches
              ? baseY
              : baseY + Math.sin(elapsed * 1.8 + phase) * 0.05;
            if (!reducedMotion.matches) {
              data.accessoryGroup.rotation.y += delta * 0.55;
            }
          }

          if (data.body) {
            const breathing =
              Math.sin(elapsed * 1.35 + phase) * 0.018 * motionScale;
            const idleSquash = reducedMotion.matches
              ? 0
              : Math.sin(elapsed * 2.4 + phase) * 0.012;
            const reactionSquash =
              !reducedMotion.matches && data.reactionUntil > now
                ? (0.5 + Math.sin(elapsed * 15) * 0.5) * 0.035
                : 0;
            data.body.scale.x =
              data.body.userData.baseScaleX * (1 - breathing * 0.45);
            data.body.scale.y =
              data.body.userData.baseScaleY *
              (1 + breathing + idleSquash - reactionSquash);
            data.body.scale.z =
              data.body.userData.baseScaleZ * (1 - breathing * 0.45);
          }

          if (data.eyes) {
            const blinkPeriod = id === "bot" ? 4.8 : 5.2;
            const blinkWindow = id === "bot" ? 0.14 : 0.16;
            const blinkCycle = (elapsed * 0.65 + phase) % blinkPeriod;
            const blink =
              !reducedMotion.matches && blinkCycle < blinkWindow
                ? Math.sin((blinkCycle / blinkWindow) * Math.PI) *
                  (id === "bot" ? 1 : motionScale)
                : 0;
            data.eyes.forEach((eye) => {
              eye.scale.y = eye.userData.baseScaleY * (1 - blink * 0.88);
            });
          }

          // Temporary excitement reaction

          const baseScaleXZ = data.baseScale || 1;
          if (!reducedMotion.matches && data.reactionUntil > now) {
            const pulse =
              baseScaleXZ *
              (1 +
                Math.sin(elapsed * 18) *
                  0.07 *
                  (personality.reaction || 1));

            object.scale.x = pulse;

            object.scale.z = pulse;
          } else {
            object.scale.x += (baseScaleXZ - object.scale.x) * delta * 5;

            object.scale.z += (baseScaleXZ - object.scale.z) * delta * 5;
          }
          if (data.ears) {
            const twitchCycle = (elapsed + phase) % 4.8;
            const earTwitch =
              twitchCycle < 0.2
                ? Math.sin((twitchCycle / 0.2) * Math.PI) *
                  0.08 *
                  motionScale
                : 0;
            const reactionFlick =
              !reducedMotion.matches && data.reactionUntil > now
                ? Math.sin(elapsed * 12) * 0.025
                : 0;
            data.ears.forEach((ear, index) => {
              const direction = index === 0 ? -1 : 1;
              ear.rotation.z =
                ear.userData.baseRotationZ +
                (reducedMotion.matches
                  ? earTwitch * direction
                  : Math.sin(elapsed * speed * 2 + phase) *
                      0.045 *
                      direction *
                      motionScale +
                    earTwitch * direction +
                    reactionFlick);
            });
          }

          if (data.antenna && data.antennaLight) {
            const reactionPulse =
              !reducedMotion.matches && data.reactionUntil > now ? 0.035 : 0;
            data.antenna.rotation.z = reducedMotion.matches
              ? data.antenna.userData.baseRotationZ
              : data.antenna.userData.baseRotationZ +
                Math.sin(elapsed * 1.1 + phase) * 0.025;
            const lightPulse = reducedMotion.matches
              ? 0
              : Math.sin(elapsed * 1.8 + phase) * 0.035 + reactionPulse;
            data.antennaLight.scale.setScalar(
              data.antennaLight.userData.baseScale * (1 + lightPulse),
            );
          }
        } else if (data.kind === "toy") {
          // Gravity and floor bounce

          data.vy -= 9.8 * delta;

          object.position.y += data.vy * delta;

          if (object.position.y < 0.4) {
            object.position.y = 0.4;

            data.vy = Math.abs(data.vy) * data.bounce;

            if (data.vy < 0.45) data.vy = 0;
          }

          // Horizontal momentum and friction

          object.position.x += data.vx * delta;

          object.position.z += data.vz * delta;

          const friction = Math.pow(0.975, delta * 60);

          data.vx *= friction;

          data.vz *= friction;

          // Playground boundaries

          if (object.position.x < -5 || object.position.x > 5) {
            object.position.x = THREE.MathUtils.clamp(object.position.x, -5, 5);

            data.vx *= -0.65;
          }

          if (object.position.z < -3.5 || object.position.z > 3.5) {
            object.position.z = THREE.MathUtils.clamp(
              object.position.z,
              -3.5,
              3.5,
            );

            data.vz *= -0.65;
          }

          // Rotation responds to movement

          if (!reducedMotion.matches) {
            object.rotation.x += (data.vz * 0.7 + 0.003) * delta;

            object.rotation.z -= data.vx * 0.7 * delta;

            object.rotation.y += 0.35 * delta;
          }
        }
      });

      // Lightweight toy-to-toy collisions

      const toys = objects.filter((object) => object.userData.kind === "toy");

      for (let i = 0; i < toys.length; i++) {
        for (let j = i + 1; j < toys.length; j++) {
          const a = toys[i];

          const b = toys[j];

          if (
            a === pointerDrag.current?.target ||
            b === pointerDrag.current?.target ||
            a === handDrag.current?.target ||
            b === handDrag.current?.target
          )
            continue;

          const dx = b.position.x - a.position.x;

          const dz = b.position.z - a.position.z;

          const distance = Math.hypot(dx, dz);

          const minimum = a.userData.radius + b.userData.radius;

          if (distance > 0.001 && distance < minimum) {
            const nx = dx / distance;

            const nz = dz / distance;

            const overlap = (minimum - distance) * 0.5;

            a.position.x -= nx * overlap;

            a.position.z -= nz * overlap;

            b.position.x += nx * overlap;

            b.position.z += nz * overlap;

            const relative =
              (b.userData.vx - a.userData.vx) * nx +
              (b.userData.vz - a.userData.vz) * nz;

            if (relative < 0) {
              const impulse = relative * 0.65;

              a.userData.vx += impulse * nx;

              a.userData.vz += impulse * nz;

              b.userData.vx -= impulse * nx;

              b.userData.vz -= impulse * nz;
            }
          }
        }
      }

      // Frame-rate-independent damped camera staging per destination
      const activeExp = experienceRef.current;
      const swayX = reducedMotion.matches ? 0 : Math.sin(elapsed * 0.24) * 0.22;
      const swayY = reducedMotion.matches ? 0 : Math.cos(elapsed * 0.18) * 0.08;
      if (activeExp === "home") {
        desiredCamPos.set(0.35 + swayX, 3.85 + swayY, 7.6);
        desiredLookAt.set(-0.25, 0.72, -0.15);
      } else if (activeExp === "games") {
        desiredCamPos.set(-1.35 + swayX * 0.6, 5.15, 9.0);
        desiredLookAt.set(0.1, 0.78, -0.35);
      } else if (activeExp === "gestures") {
        desiredCamPos.set(0.9 + swayX * 0.6, 3.45 + swayY, 7.9);
        desiredLookAt.set(-0.2, 1.25, -0.1);
      } else if (activeExp === "companion") {
        const spot = objects.find(
          (object) =>
            object.userData.kind === "creature" &&
            object.userData.creatureId === api.selectedCreatureId,
        );
        if (spot) {
          const isNarrow = host.clientWidth <= 760;
          desiredCamPos.set(
            spot.position.x + swayX * 0.32,
            1.78 + swayY * 0.35,
            spot.position.z + (isNarrow ? 4.4 : 3.9),
          );
          desiredLookAt.set(spot.position.x, 0.55, spot.position.z);
        } else {
          desiredCamPos.set(0, 2.5, 5.2);
          desiredLookAt.set(0, 0.65, 0);
        }
      } else if (activeExp === "studio") {
        const spot = objects.find(
          (object) =>
            object.userData.kind === "creature" &&
            object.userData.creatureId === api.selectedCreatureId,
        );
        if (spot) {
          const isNarrow = host.clientWidth <= 760;
          const xOffset = isNarrow ? 0 : -1.15;
          desiredCamPos.set(
            spot.position.x + xOffset * 0.55 + swayX * 0.35,
            2.35 + swayY * 0.4,
            spot.position.z + (isNarrow ? 4.9 : 4.35),
          );
          desiredLookAt.set(spot.position.x + xOffset, 0.72, spot.position.z);
        } else {
          desiredCamPos.set(0, 3.5, 6.8);
          desiredLookAt.set(-0.85, 0.75, 0);
        }
      } else {
        desiredCamPos.set(0, 4.8, 8.4);
        desiredLookAt.set(0, 0.82, 0);
      }

      if (reducedMotion.matches) {
        camera.position.copy(desiredCamPos);
        currentLookTarget.copy(desiredLookAt);
      } else {
        const dampLambda = activeExp === "world" ? 5.2 : 3.4;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          desiredCamPos.x,
          dampLambda,
          delta,
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          desiredCamPos.y,
          dampLambda,
          delta,
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          desiredCamPos.z,
          dampLambda,
          delta,
        );
        currentLookTarget.x = THREE.MathUtils.damp(
          currentLookTarget.x,
          desiredLookAt.x,
          dampLambda,
          delta,
        );
        currentLookTarget.y = THREE.MathUtils.damp(
          currentLookTarget.y,
          desiredLookAt.y,
          dampLambda,
          delta,
        );
        currentLookTarget.z = THREE.MathUtils.damp(
          currentLookTarget.z,
          desiredLookAt.z,
          dampLambda,
          delta,
        );
      }
      camera.lookAt(currentLookTarget);

      renderer.render(scene, camera);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (animationId) cancelAnimationFrame(animationId);
        animationId = null;
        return;
      }

      if (animationId === null || animationId === undefined) {
        animationId = requestAnimationFrame(animate);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    animationId = requestAnimationFrame(animate);

    updateStatus("Playground ready");

    return () => {
      cancelAnimationFrame(animationId);

      timer.dispose();

      if (resizeObserver) resizeObserver.disconnect();
      else window.removeEventListener("resize", resize);

      document.removeEventListener("visibilitychange", handleVisibilityChange);

      renderer.domElement.removeEventListener("pointerdown", onPointerDown);

      renderer.domElement.removeEventListener("pointermove", onPointerMove);

      renderer.domElement.removeEventListener("pointerup", onPointerUp);

      renderer.domElement.removeEventListener("pointercancel", onPointerUp);

      sceneReadyRef.current = false;
      sceneApi.current = null;
      gestureInteractionControllerRef.current = null;

      pointerDrag.current = null;

      disposeObjectResources(scene);

      envTarget.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === host)
        host.removeChild(renderer.domElement);
    };
  }, [loadedWorld, queueWorldSave, updateStatus]);

  useEffect(() => {
    const api = sceneApi.current;

    if (!api) return;

    const preset = ENVIRONMENTS[environment] || ENVIRONMENTS.meadow;

    api.scene.background = new THREE.Color(preset.background);
    api.renderer.setClearColor(preset.background, 1);
    applyFieldEnvironment(api.field, preset);
    api.floor.material.transparent = false;
    api.floor.material.opacity = 1;
    api.floor.material.needsUpdate = true;
  }, [mode, environment]);

  useEffect(() => {
    if (!sceneReady) return;
    queueWorldSave();
  }, [
    characterAppearances,
    environment,
    queueWorldSave,
    sceneReady,
    selected,
    studioColor,
    studioScale,
  ]);

  useEffect(() => {
    const api = sceneApi.current;

    if (!api) return;

    // Update focus halo without clobbering individual Studio-customized colors.
    api.selectedCreatureId = selected;
    const focusedCreature = api.objects.find(
      (object) =>
        object.userData.kind === "creature" &&
        object.userData.creatureId === selected,
    );
    if (focusedCreature) {
      const bounds = new THREE.Box3().setFromObject(focusedCreature);
      const size = new THREE.Vector3();
      bounds.getSize(size);
      const radius = Math.max(size.x, size.z) * 0.62 + 0.2;
      api.selectionHalo.scale.set(radius, 1, radius);
    }

    // Do NOT retroactively mutate previously placed Living World toys or other
    // characters when changing focus.
  }, [characterAppearances, selected, objectCount]);

  const stopCamera = useCallback(() => {
    cameraRequestId.current += 1;
    cameraRequest.current = null;
    trackingRequestId.current += 1;

    if (trackingFrame.current) cancelAnimationFrame(trackingFrame.current);

    trackingFrame.current = null;

    if (handTask.current) {
      handTask.current.close();

      handTask.current = null;
    }

    if (cameraStream.current) {
      cameraStream.current.getTracks().forEach((track) => track.stop());

      cameraStream.current = null;
    }

    if (videoRef.current) videoRef.current.srcObject = null;

    const activeHandObject = handDrag.current?.target;
    if (activeHandObject?.userData.kind === "creature") {
      activeHandObject.userData.homeX = activeHandObject.position.x;
      activeHandObject.userData.homeZ = activeHandObject.position.z;
    }
    handDrag.current = null;
    queueWorldSave();

    if (sceneApi.current?.handCursor) {
      sceneApi.current.handCursor.visible = false;
    }

    if (sceneApi.current) {
      sceneApi.current.handWorldPosition = null;
    }

    if (sceneApi.current?.selectionHalo) {
      sceneApi.current.selectionHalo.visible = false;
    }

    setCameraOn(false);

    setTrackingOn(false);

    setHandSeen(false);

    setActiveGesture({ gesture: "none", hands: 0 });
    handStreamRef.current.primary.visible = false;
    handStreamRef.current.secondary.visible = false;
    swipeHistoryRef.current = [];

    setTrackingLoading(false);

    setMode("world");

    updateStatus("Camera off");
  }, [queueWorldSave, updateStatus]);

  const startCamera = useCallback(async (facingMode = cameraFacingMode) => {
    if (cameraStream.current) {
      setMode("camera");
      updateStatus("Camera connected");
      return;
    }

    if (cameraRequest.current !== null) return;

    const requestId = cameraRequestId.current + 1;
    cameraRequestId.current = requestId;
    cameraRequest.current = requestId;

    try {
      updateStatus("Requesting camera permission...");

      let stream;

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },

            width: { ideal: 640 },

            height: { ideal: 480 },
          },

          audio: false,
        });
      } catch (error) {
        if (
          error.name !== "OverconstrainedError" &&
          error.name !== "ConstraintNotSatisfiedError"
        ) {
          throw error;
        }

        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      if (requestId !== cameraRequestId.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((track) => track.stop());
        throw new Error("Camera preview is unavailable");
      }

      cameraStream.current = stream;
      video.srcObject = stream;

      try {
        await video.play();
      } catch (error) {
        if (cameraStream.current === stream) cameraStream.current = null;
        if (video.srcObject === stream) video.srcObject = null;
        stream.getTracks().forEach((track) => track.stop());
        throw error;
      }

      if (requestId !== cameraRequestId.current) {
        if (cameraStream.current === stream) cameraStream.current = null;
        if (video.srcObject === stream) video.srcObject = null;
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      setCameraOn(true);

      setMode("camera");

      updateStatus("Camera connected");

      setMessage("Your world is now around you.");
    } catch (error) {
      if (requestId !== cameraRequestId.current) return;

      updateStatus(
        error?.name === "NotAllowedError"
          ? "Camera permission was denied"
          : "Could not open camera",
      );

      setMessage(
        "Allow camera access in your browser settings, then try again.",
      );
    } finally {
      if (cameraRequest.current === requestId) cameraRequest.current = null;
    }
  }, [cameraFacingMode, updateStatus]);

  const switchCamera = useCallback(async () => {
    if (!cameraStream.current) return;

    const nextFacing = cameraFacingMode === "user" ? "environment" : "user";

    try {
      updateStatus("Switching camera...");

      stopCamera();

      setCameraFacingMode(nextFacing);

      await startCamera(nextFacing);
    } catch {
      updateStatus("Could not switch camera");
    }
  }, [cameraFacingMode, startCamera, stopCamera, updateStatus]);

  const startHandTracking = useCallback(async () => {
    const requestId = trackingRequestId.current + 1;
    trackingRequestId.current = requestId;

    if (!cameraStream.current || !videoRef.current) {
      await startCamera();

      if (requestId !== trackingRequestId.current) return;
      if (!cameraStream.current || !videoRef.current) return;
    }

    if (!window.isSecureContext && location.hostname !== "localhost") {
      updateStatus("Camera tracking needs HTTPS or localhost");

      return;
    }

    try {
      setTrackingLoading(true);

      updateStatus("Loading hand tracking model...");

      const vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
      if (requestId !== trackingRequestId.current) return;

      const landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",

          delegate: "CPU",
        },

        runningMode: "VIDEO",

        numHands: 2,
      });

      if (requestId !== trackingRequestId.current) {
        landmarker.close();
        return;
      }

      handTask.current = landmarker;

      setTrackingOn(true);

      updateStatus("Show one or two hands to the camera");

      const reportGesture = (gesture, hands) => {
        setActiveGesture((prev) =>
          prev.gesture === gesture && prev.hands === hands
            ? prev
            : { gesture, hands },
        );
      };

      const detect = () => {
        if (requestId !== trackingRequestId.current) {
          trackingFrame.current = null;
          return;
        }

        trackingFrame.current = requestAnimationFrame(detect);

        const video = videoRef.current;

        if (!video || video.readyState < 2 || !handTask.current) return;

        const now = performance.now();

        if (now - lastHandTime.current < 50) return;

        lastHandTime.current = now;

        try {
          const result = handTask.current.detectForVideo(video, now);
          const allHands = result.landmarks || [];
          const landmarks = allHands[0];

          if (!landmarks) {
            setHandSeen(false);
            reportGesture("none", 0);
            handStreamRef.current.primary.visible = false;
            handStreamRef.current.secondary.visible = false;
            swipeHistoryRef.current = [];

            const releasedObject = handDrag.current?.target;
            if (releasedObject?.userData.kind === "creature") {
              releasedObject.userData.homeX = releasedObject.position.x;
              releasedObject.userData.homeZ = releasedObject.position.z;
            }
            if (releasedObject) queueWorldSave();
            handDrag.current = null;

            const lostApi = sceneApi.current;
            if (lostApi) lostApi.handWorldPosition = null;
            if (lostApi?.handCursor) lostApi.handCursor.visible = false;
            if (lostApi?.selectionHalo) lostApi.selectionHalo.visible = false;

            updateStatus("Show one or two hands to the camera");
            return;
          }

          setHandSeen(true);

          const api = sceneApi.current;
          if (!api) return;

          const toScreenPoint = (normPt) => ({
            x: THREE.MathUtils.clamp(1 - normPt.x, 0, 1),
            y: THREE.MathUtils.clamp(normPt.y, 0, 1),
          });

          const primaryPose = classifyHandPose(landmarks, Boolean(handDrag.current));
          const primaryScreen = toScreenPoint(primaryPose.palmCenter);

          // Update swipe history for primary palm (unmirrored webcam x)
          const history = swipeHistoryRef.current;
          history.push({ x: primaryPose.palmCenter.x, y: primaryPose.palmCenter.y, t: now });
          while (history.length > 10) history.shift();
          const swipe = !handDrag.current
            ? detectHorizontalSwipe(history, now, 900, lastGroupCheerRef.current)
            : null;

          let currentGesture = swipe || primaryPose.pose;
          if (allHands.length >= 2) {
            currentGesture = "two-hand";
            const secondPose = classifyHandPose(allHands[1], false);
            const secondScreen = toScreenPoint(secondPose.palmCenter);
            handStreamRef.current.secondary = {
              visible: true,
              x: secondScreen.x,
              y: secondScreen.y,
              gesture: secondPose.pose,
            };
          } else {
            handStreamRef.current.secondary.visible = false;
          }

          // Smooth primary hand stream for Gesture Play overlays
          const prevPrimary = handStreamRef.current.primary;
          const smoothX = prevPrimary.visible
            ? prevPrimary.x + (primaryScreen.x - prevPrimary.x) * 0.42
            : primaryScreen.x;
          const smoothY = prevPrimary.visible
            ? prevPrimary.y + (primaryScreen.y - prevPrimary.y) * 0.42
            : primaryScreen.y;
          if (currentGesture !== prevPrimary.gesture && currentGesture !== "none") {
            handStreamRef.current.gestureSeq += 1;
          }
          handStreamRef.current.primary = {
            visible: true,
            x: smoothX,
            y: smoothY,
            gesture: currentGesture,
          };
          reportGesture(currentGesture, allHands.length);

          // Trigger playful character reactions to expressive gestures
          if (currentGesture === "two-hand" && now - lastGroupCheerRef.current > 2400) {
            lastGroupCheerRef.current = now;
            playCelebration();
            api.objects.forEach((obj) => {
              if (obj.userData.kind === "creature") {
                obj.userData.reactionUntil = now + 950;
                obj.userData.jumpVelocity = Math.max(obj.userData.jumpVelocity || 0, 4.1);
              }
            });
            setMessage("Two hands! Everyone jumps together!");
          } else if (
            (currentGesture === "swipe-left" || currentGesture === "swipe-right") &&
            now - lastGroupCheerRef.current > 900
          ) {
            lastGroupCheerRef.current = now;
            playChime(currentGesture === "swipe-right" ? 587.33 : 440);
            const focus = findCreature(api, api.selectedCreatureId);
            if (focus) {
              focus.userData.reactionUntil = now + 800;
              focus.userData.jumpVelocity = Math.max(focus.userData.jumpVelocity || 0, 3.8);
            }
          } else if (
            currentGesture === "open-palm" &&
            !handDrag.current &&
            now - lastGroupCheerRef.current > 2200
          ) {
            lastGroupCheerRef.current = now;
            const focus = findCreature(api, api.selectedCreatureId);
            if (focus) {
              focus.userData.reactionUntil = now + 700;
              focus.userData.jumpVelocity = Math.max(focus.userData.jumpVelocity || 0, 2.9);
            }
          }

          // Project pinch/palm midpoint onto the 3D floor plane
          const pointer = new THREE.Vector2(smoothX * 2 - 1, 1 - smoothY * 2);
          const raycaster = new THREE.Raycaster();
          raycaster.setFromCamera(pointer, api.camera);

          const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
          const floorPoint = new THREE.Vector3();
          const hasFloorPoint = raycaster.ray.intersectPlane(floorPlane, floorPoint);

          const pinch = primaryPose.pinch;

          if (hasFloorPoint) {
            api.handWorldPosition = {
              x: floorPoint.x,
              y: 0,
              z: floorPoint.z,
            };
            api.handCursor.visible = experienceRef.current === "world";
            api.handCursor.position.set(floorPoint.x, 0, floorPoint.z);
            api.cursorRing.material.color.setHex(
              pinch ? 0xd9f27a : allHands.length >= 2 ? 0x8ec5ff : 0xe77c61,
            );
            api.cursorRing.scale.setScalar(pinch ? 1.24 : 1);
          } else {
            api.handWorldPosition = null;
            api.handCursor.visible = false;
          }

          // Only run grab/drag/throw inside the Living World view
          if (experienceRef.current === "world" && pinch && !handDrag.current && hasFloorPoint) {
            const hits = raycaster.intersectObjects(api.objects, true);
            let nearest = null;
            if (hits.length) {
              let candidate = hits[0].object;
              while (candidate.parent && !api.objects.includes(candidate)) {
                candidate = candidate.parent;
              }
              if (api.objects.includes(candidate)) nearest = candidate;
            }

            if (nearest) {
              handDrag.current = {
                target: nearest,
                offsetX: nearest.position.x - floorPoint.x,
                offsetZ: nearest.position.z - floorPoint.z,
                lastX: nearest.position.x,
                lastZ: nearest.position.z,
                lastT: now,
                vx: 0,
                vz: 0,
                moved: false,
              };

              const bounds = new THREE.Box3().setFromObject(nearest);
              const objectSize = new THREE.Vector3();
              bounds.getSize(objectSize);
              const haloRadius = Math.max(objectSize.x, objectSize.z) * 0.58 + 0.18;
              api.selectionHalo.scale.set(haloRadius, 1, haloRadius);
              api.selectionHalo.visible = true;

              nearest.userData.reactionUntil = now + 900;
              if (nearest.userData.kind === "creature") {
                cancelCharacterInteraction(api, nearest);
                nearest.userData.jumpVelocity =
                  nearest.userData.creatureId === "bunny" ? 4.8 : 3.7;
              } else {
                nearest.userData.vy = Math.max(nearest.userData.vy || 0, 2.8);
              }
              updateStatus("Pinch · Moving object");
            }
          }

          if (experienceRef.current === "world" && pinch && handDrag.current && hasFloorPoint) {
            const drag = handDrag.current;
            const target = drag.target;
            const desiredX = THREE.MathUtils.clamp(floorPoint.x + drag.offsetX, -5, 5);
            const desiredZ = THREE.MathUtils.clamp(floorPoint.z + drag.offsetZ, -3.5, 3.5);

            if (Math.hypot(desiredX - target.position.x, desiredZ - target.position.z) > 0.02) {
              drag.moved = true;
            }

            const prevX = target.position.x;
            const prevZ = target.position.z;
            target.position.x += (desiredX - target.position.x) * 0.42;
            target.position.z += (desiredZ - target.position.z) * 0.42;

            const dtSec = Math.max(0.016, (now - drag.lastT) / 1000);
            drag.vx = THREE.MathUtils.clamp((target.position.x - prevX) / dtSec, -8, 8);
            drag.vz = THREE.MathUtils.clamp((target.position.z - prevZ) / dtSec, -8, 8);
            drag.lastX = target.position.x;
            drag.lastZ = target.position.z;
            drag.lastT = now;

            updateStatus(GESTURE_LABELS.pinch);
          } else if (!pinch && handDrag.current) {
            const drag = handDrag.current;
            const releasedObject = drag.target;
            if (releasedObject.userData.kind === "creature") {
              releasedObject.userData.homeX = releasedObject.position.x;
              releasedObject.userData.homeZ = releasedObject.position.z;
            } else {
              // Apply throw momentum on release
              releasedObject.userData.vx = (drag.vx || 0) * 0.55;
              releasedObject.userData.vz = (drag.vz || 0) * 0.55;
              if (Math.hypot(drag.vx || 0, drag.vz || 0) > 1.2) {
                releasedObject.userData.vy = Math.max(releasedObject.userData.vy || 0, 2.4);
              }
            }
            handDrag.current = null;
            queueWorldSave();
            api.selectionHalo.visible = false;
            updateStatus("Object released");
            if (
              releasedObject.userData.kind === "toy" &&
              drag.moved &&
              experienceRef.current === "world" &&
              startTikuHop(api, api.reducedMotion.matches)
            ) {
              setMessage("Tiku hops over to nudge the nearest plaything.");
            }
          } else if (!handDrag.current) {
            updateStatus(GESTURE_LABELS[currentGesture] || "Hand detected");
          }

          // Complementary gesture-powered interaction layer (separate from
          // existing hand-movement). Runs only when no drag is active.
          if (gestureInteractionControllerRef.current) {
            gestureInteractionControllerRef.current.update({
              pose: currentGesture,
              handWorldPosition: api.handWorldPosition,
              handDragActive: !!handDrag.current,
              setSelected,
              setMessage,
              playBounce,
              playChime,
              playCelebration,
              experience: experienceRef.current,
            }, now);
          }
        } catch {
          updateStatus("Hand tracking paused");
        }
      };

      detect();
    } catch (error) {
      if (requestId !== trackingRequestId.current) return;

      console.error("Hand tracking setup:", error);

      updateStatus("Hand tracking could not load");

      setMessage(
        "Check your internet connection and try again. Touch and mouse still work.",
      );
    } finally {
      if (requestId === trackingRequestId.current) setTrackingLoading(false);
    }
  }, [queueWorldSave, startCamera, updateStatus]);

  useEffect(() => {
    return () => {
      cameraRequestId.current += 1;
      trackingRequestId.current += 1;

      if (trackingFrame.current) cancelAnimationFrame(trackingFrame.current);

      if (handTask.current) handTask.current.close();

      if (cameraStream.current)
        cameraStream.current.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const toggleCamera = useCallback(() => {
    if (cameraOn || mode === "camera" || cameraRequest.current !== null) {
      stopCamera();
      setActivePanel(null);
      return;
    }

    startCamera();
  }, [cameraOn, mode, startCamera, stopCamera]);

  const toggleHandTracking = useCallback(() => {
    if (trackingOn) stopCamera();
    else startHandTracking();
  }, [startHandTracking, stopCamera, trackingOn]);

  const chosen = CREATURES.find((item) => item.id === selected) || CREATURES[0];

  const triggerCreatureReaction = useCallback((creatureId) => {
    const api = sceneApi.current;
    if (!api) return;
    const creature = findCreature(api, creatureId);
    if (!creature) return;
    creature.userData.reactionUntil = performance.now() + 950;
    creature.userData.jumpVelocity = Math.max(
      creature.userData.jumpVelocity || 0,
      creatureId === "bunny" ? 4.6 : 3.2,
    );
  }, []);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (typeof window !== "undefined") {
      window.scrollTo({
        top: 0,
        behavior: prefersReduced ? "auto" : "smooth",
      });
    }
  }, [experience]);

  useEffect(() => {
    const keepsCamera = experience === "world" || experience === "gestures";
    if (experience === "world") return;

    const activePointerObject = pointerDrag.current?.target;
    if (activePointerObject?.userData.kind === "creature") {
      activePointerObject.userData.homeX = activePointerObject.position.x;
      activePointerObject.userData.homeZ = activePointerObject.position.z;
    }
    if (pointerDrag.current) queueWorldSave();
    pointerDrag.current = null;
    groundTap.current = null;
    if (sceneApi.current?.renderer) {
      sceneApi.current.renderer.domElement.style.cursor = "default";
    }

    if (
      !keepsCamera &&
      (cameraStream.current ||
        cameraRequest.current !== null ||
        handTask.current ||
        trackingFrame.current ||
        cameraOn ||
        trackingOn ||
        mode === "camera")
    ) {
      stopCamera();
    }
  }, [
    cameraOn,
    experience,
    mode,
    queueWorldSave,
    stopCamera,
    trackingOn,
  ]);

  const greetCreature = (creatureId) => {
    setSelected(creatureId);
    triggerCreatureReaction(creatureId);
    const friend = CREATURES.find((item) => item.id === creatureId);
    if (friend) setMessage(`${friend.name} waves hello!`);
  };

  const openCompanionForCreature = (creatureId) => {
    setSelected(creatureId);
    triggerCreatureReaction(creatureId);
    navigateExperience("companion");
  };

  const persistenceNotices = [
    persistenceNotice,
    progressStore.getPersistenceNotice(),
    studioState.notice,
  ].filter(Boolean);

  return (
    <AppShell
      experience={experience}
      persistenceNotice={[...new Set(persistenceNotices)].join(" ")}
    >
      <FieldOverlay
        previewMode={experience !== "world"}
        sharedCameraVisible={experience === "world" || experience === "gestures"}
        mode={mode}
        cameraOn={cameraOn}
        cameraPending={cameraRequest.current !== null}
        trackingOn={trackingOn}
        trackingLoading={trackingLoading}
        onCameraToggle={toggleCamera}
        onTrackingToggle={toggleHandTracking}
        status={status}
        handSeen={handSeen}
        activeGesture={activeGesture}
        environment={environment}
        setEnvironment={setEnvironment}
        selected={selected}
        setSelected={setSelected}
        chosen={chosen}
        objectCount={objectCount}
        activePanel={activePanel}
        setActivePanel={setActivePanel}
        message={message}
        setMessage={setMessage}
        addCreature={addCreature}
        addToy={addToy}
        studioColor={studioColor}
        setStudioColor={setStudioColor}
        studioScale={studioScale}
        setStudioScale={setStudioScale}
        studioCreations={studioState.creations}
        activeStudioCreationId={activeStudioCreationId}
        onSaveStudioCreation={saveStudioCreation}
        onUpdateStudioCreation={updateStudioCreation}
        onOpenStudioCreation={openStudioCreation}
        onRemoveStudioCreation={deleteStudioCreation}
        startCamera={startCamera}
        switchCamera={switchCamera}
        cameraFacingMode={cameraFacingMode}
        resetLivingWorld={resetLivingWorld}
        cameraVideoRef={videoRef}
        sceneMountRef={mountRef}
      />
      <ExperienceScreen
        experience={experience}
        environmentName={(ENVIRONMENTS[environment] || ENVIRONMENTS.meadow).name}
        environment={environment}
        setEnvironment={setEnvironment}
        selected={selected}
        setSelected={setSelected}
        chosen={chosen}
        cameraOn={cameraOn}
        trackingOn={trackingOn}
        trackingLoading={trackingLoading}
        activeGesture={activeGesture}
        handStreamRef={handStreamRef}
        onToggleCamera={toggleCamera}
        onToggleTracking={toggleHandTracking}
        message={message}
        studioColor={studioColor}
        setStudioColor={setStudioColor}
        studioScale={studioScale}
        setStudioScale={setStudioScale}
        characterAppearances={characterAppearances}
        studioCreations={studioState.creations}
        activeStudioCreationId={activeStudioCreationId}
        onSaveStudioCreation={saveStudioCreation}
        onUpdateStudioCreation={updateStudioCreation}
        onOpenStudioCreation={openStudioCreation}
        onRemoveStudioCreation={deleteStudioCreation}
        onClearActiveCreation={clearActiveStudioCreation}
        onApplyToLivingWorld={applyStudioToWorld}
        progressSnapshot={progressSnapshot}
        onGreetCreature={greetCreature}
        onReactCreature={triggerCreatureReaction}
        onOpenCompanion={openCompanionForCreature}
      />
    </AppShell>
  );
}

export default App;
