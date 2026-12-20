import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import * as THREE from "three";

import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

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
  applyFieldEnvironment,
  createFieldEnvironment,
} from "./features/playground/scene/createFieldEnvironment";
import "./features/games/index.js";
import { createGameController } from "./features/games/gameRegistry";
import { LivingWorldAdapter } from "./features/games/worldAdapter";
import { CLOCKWORK_GROVE_READY } from "./features/games/clockwork-grove/clockworkGrove";
import { progressStore } from "./shared/progress/progressStore.mjs";
import { HOOP_DROP_DURATION_SECONDS } from "./features/games/hoopDrop/hoopDropLogic.mjs";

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

function createSceneObject(worldObject, withMotion = false) {
  const color = Number.parseInt(worldObject.color.slice(1), 16);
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
    object.position.set(worldObject.position.x, 0, worldObject.position.z);
    object.userData.name = creature.name;
    object.userData.creatureId = creature.id;
    object.userData.personality = creature.personality;
    object.userData.homeX = worldObject.position.x;
    object.userData.homeZ = worldObject.position.z;
    object.userData.jumpVelocity = 0;
    object.userData.jumpHeight = 0;
    object.userData.reactionUntil = 0;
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

  const lastHandTime = useRef(0);

  const mountRef = useRef(null);

  const videoRef = useRef(null);

  const gameControllerRef = useRef(null);

  const hoopDropControllerRef = useRef(null);

  const worldAdapterRef = useRef(null);

  const [gameStatus, setGameStatus] = useState("idle");

  const [gameScore, setGameScore] = useState(0);

  const [gameSnapshot, setGameSnapshot] = useState({
    step: 0,
    objectives: [
      "Piku: bounce the brass gear into its socket",
      "Tiku: hop to the raised bell-switch",
      "Miku: scan the dormant conduit to reveal its mechanisms",
    ],
    scanned: false,
    mirrorsAligned: [false, false],
    message: "Start The Sleeping Grove to wake the grove.",
  });

  const [activeGameId, setActiveGameId] = useState("clockwork-grove");
  const activeGameIdRef = useRef(activeGameId);
  activeGameIdRef.current = activeGameId;
  const [hoopDropStatus, setHoopDropStatus] = useState("idle");
  const [hoopDropSnapshot, setHoopDropSnapshot] = useState({
    score: 0,
    remainingSeconds: HOOP_DROP_DURATION_SECONDS,
    spotIndex: 0,
    message: "Drag a plaything into the glowing hoop.",
    bestScore: 0,
  });
  const progressSnapshot = useSyncExternalStore(
    progressStore.subscribe,
    progressStore.getSnapshot,
  );

  const [cameraOn, setCameraOn] = useState(false);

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

  const [studioColor, setStudioColor] = useState(
    loadedWorld.world.studioColor,
  );

  const [studioScale, setStudioScale] = useState(loadedWorld.world.studioScale);

  const [environment, setEnvironment] = useState(loadedWorld.world.environment);

  const [activeStudioCreationId, setActiveStudioCreationId] = useState(null);

  const [experience, setExperience] = useState(getExperienceFromHash);

  const experienceRef = useRef(experience);
  experienceRef.current = experience;

  const [sceneReady, setSceneReady] = useState(false);

  const [persistenceNotice, setPersistenceNotice] = useState(
    loadedWorld.notice,
  );

  worldPreferences.current = {
    environment,
    selected,
    studioColor,
    studioScale,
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
    const worldObject = {
      id: createLivingWorldObjectId("resident"),
      kind: "creature",
      creatureId: creature.id,
      name: creature.name,
      modelType: creature.type,
      color: worldPreferences.current.studioColor,
      position: {
        x: ((index % 5) - 1) * 1.35,
        y: 0,
        z: Math.max(-3.5, -Math.floor(index / 5) * 1.1),
      },
    };
    const group = createSceneObject(worldObject);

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

  const saveStudioCreation = () => {
    if (studioState.creations.length >= MAX_STUDIO_CREATIONS) {
      setMessage(`The Studio is full. Remove a saved creation before adding another.`);
      return;
    }

    const creation = {
      id: createStudioCreationId(),
      creatureId: selected,
      color: studioColor,
      scale: studioScale,
      environment,
    };
    const saved = persistStudioCreations(
      [...studioState.creations, creation],
    );
    setActiveStudioCreationId(creation.id);
    setMessage(
      saved
        ? `${chosen.name}'s creation was saved.`
        : "The creation is available this visit, but could not be saved.",
    );
  };

  const updateStudioCreation = () => {
    if (!activeStudioCreationId) return;

    const creation = {
      id: activeStudioCreationId,
      creatureId: selected,
      color: studioColor,
      scale: studioScale,
      environment,
    };
    const saved = persistStudioCreations(
      upsertStudioCreation(studioState.creations, creation),
    );
    setMessage(
      saved
        ? `${chosen.name}'s creation was updated.`
        : "The changes are available this visit, but could not be saved.",
    );
  };

  const openStudioCreation = (creationId) => {
    const creation = restoreStudioCreation(
      studioState.creations,
      creationId,
    );
    if (!creation) {
      setMessage("That Studio creation is no longer available.");
      return;
    }

    setSelected(creation.creatureId);
    setStudioColor(creation.color);
    setStudioScale(creation.scale);
    setEnvironment(creation.environment);
    setActiveStudioCreationId(creation.id);
    const creature = CREATURES.find(
      (item) => item.id === creation.creatureId,
    );
    setMessage(`${creature.name}'s creation is open for editing.`);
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

    scene.background =
      mode === "world"
        ? new THREE.Color(initialPreset.background)
        : null;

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

    renderer.setClearColor(
      initialPreset.background,
      mode === "world" ? 1 : 0,
    );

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
      interactionTime: 0,
      lightPulse: null,
    };

    loadedWorld.world.objects.forEach((worldObject) => {
      const object = createSceneObject(worldObject);
      scene.add(object);
      objects.push(object);
    });

    api.selectedCreatureId = loadedWorld.world.selected;
    sceneApi.current = api;
    sceneReadyRef.current = true;
    setSceneReady(true);
    setObjectCount(objects.length);

    worldAdapterRef.current = new LivingWorldAdapter(api);

    gameControllerRef.current = createGameController("clockwork-grove", {
      worldInterface: worldAdapterRef.current,
    });

    const unsubscribe = gameControllerRef.current.subscribe((event) => {
      if (event.type === "game.score" && event.data) {
        setGameScore(event.data.score ?? 0);
        setGameSnapshot(gameControllerRef.current.getSnapshot());
        if (event.data.message) setMessage(event.data.message);
      }
      if (event.type === "game.start") {
        setGameStatus("playing");
        setGameSnapshot(gameControllerRef.current.getSnapshot());
      }
      if (event.type === "game.pause") {
        setGameStatus("paused");
      }
      if (event.type === "game.resume") {
        setGameStatus("playing");
      }
      if (event.type === "game.reset" || event.type === "game.replay") {
        setGameStatus("idle");
        setGameScore(0);
        setGameSnapshot(gameControllerRef.current.getSnapshot());
      }
      if (event.type === "game.finish") {
        setGameStatus("finished");
      }
    });

    hoopDropControllerRef.current = createGameController("hoop-drop", {
      worldInterface: new LivingWorldAdapter(api),
    });
    const hoopDrop = hoopDropControllerRef.current;
    hoopDrop.onTimerChange = setHoopDropSnapshot;
    const unsubscribeHoopDrop = hoopDrop.subscribe((event) => {
      if (event.type === "game.score" && event.data) {
        setHoopDropSnapshot(hoopDrop.getSnapshot());
        if (event.data.message) setMessage(event.data.message);
      }
      if (event.type === "game.start" || event.type === "game.resume") {
        setHoopDropStatus("playing");
        setHoopDropSnapshot(hoopDrop.getSnapshot());
      }
      if (event.type === "game.pause") {
        setHoopDropStatus("paused");
        setHoopDropSnapshot(hoopDrop.getSnapshot());
      }
      if (event.type === "game.reset" || event.type === "game.replay") {
        setHoopDropStatus("idle");
        setHoopDropSnapshot(hoopDrop.getSnapshot());
      }
      if (event.type === "game.finish") {
        setHoopDropStatus("finished");
        setHoopDropSnapshot(hoopDrop.getSnapshot());
      }
    });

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
      if (gameControllerRef.current?.handlePointer(raycaster)) {
        event.preventDefault();
        const snapshot = gameControllerRef.current.getSnapshot();
        setGameSnapshot(snapshot);
        setMessage(snapshot.message);
        return;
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
      } else {
        target.userData.vy = Math.max(target.userData.vy || 0, 2.8);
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
          target.userData.kind === "toy" &&
          moved &&
          activeGameIdRef.current === "hoop-drop" &&
          hoopDropControllerRef.current?.handleToyDrop(target)
        ) {
          setMessage(
            "Plaything dropped. Let it settle inside the hoop to score.",
          );
        }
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
          activeGameIdRef.current !== "hoop-drop" &&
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

            object.scale.y = reducedMotion.matches
              ? 1
              : 1 + Math.sin(elapsed * 2.4 + phase) * 0.035;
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

          if (!reducedMotion.matches && data.reactionUntil > now) {
            const pulse =
              1 +
              Math.sin(elapsed * 18) *
                0.07 *
                (personality.reaction || 1);

            object.scale.x = pulse;

            object.scale.z = pulse;
          } else {
            object.scale.x += (1 - object.scale.x) * delta * 5;

            object.scale.z += (1 - object.scale.z) * delta * 5;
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

      gameControllerRef.current?.update(delta, elapsed);
      hoopDropControllerRef.current?.update(delta, elapsed);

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

      pointerDrag.current = null;

      gameControllerRef.current?.dispose();

      gameControllerRef.current = null;

      hoopDropControllerRef.current?.dispose();

      hoopDropControllerRef.current = null;

      worldAdapterRef.current?.dispose();

      worldAdapterRef.current = null;

      disposeObjectResources(scene);

      renderer.dispose();

      if (renderer.domElement.parentNode === host)
        host.removeChild(renderer.domElement);

      unsubscribe();
      unsubscribeHoopDrop();
    };
  }, [loadedWorld, queueWorldSave, updateStatus]);

  useEffect(() => {
    const api = sceneApi.current;

    if (!api) return;

    const cameraMode = mode === "camera";

    const preset = ENVIRONMENTS[environment] || ENVIRONMENTS.meadow;

    api.scene.background = cameraMode ? null : new THREE.Color(preset.background);

    api.renderer.setClearColor(preset.background, cameraMode ? 0 : 1);

    applyFieldEnvironment(api.field, preset);

    api.floor.material.transparent = cameraMode;

    api.floor.material.opacity = cameraMode ? 0.14 : 1;

    api.floor.material.needsUpdate = true;

  }, [mode, environment]);

  useEffect(() => {
    if (!sceneReady) return;
    queueWorldSave();
  }, [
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

    const tintObject = (object) => {
      object.traverse((child) => {
        if (!child.isMesh) return;

        const materials = Array.isArray(child.material)
          ? child.material
          : [child.material];

        materials.forEach((material) => {
          if (material?.userData?.studioTint) {
            material.color.set(studioColor);
          }
        });
      });
    };

    api.objects.forEach((object) => {
      if (
        object.userData.kind === "creature" &&
        object.userData.creatureId === selected
      ) {
        tintObject(object);
      }
    });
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

    const latestToy = [...api.objects]

      .reverse()

      .find((object) => object.userData.kind === "toy");

    if (latestToy) {
      tintObject(latestToy);

      latestToy.scale.setScalar(studioScale);
    }
  }, [studioColor, studioScale, selected, objectCount]);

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

    if (sceneApi.current?.selectionHalo) {
      sceneApi.current.selectionHalo.visible = false;
    }

    setCameraOn(false);

    setTrackingOn(false);

    setHandSeen(false);

    setTrackingLoading(false);

    setMode("world");

    updateStatus("Camera off");
  }, [queueWorldSave, updateStatus]);

  const startCamera = useCallback(async () => {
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
            facingMode: { ideal: "user" },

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
  }, [updateStatus]);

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

        numHands: 1,
      });

      if (requestId !== trackingRequestId.current) {
        landmarker.close();
        return;
      }

      handTask.current = landmarker;

      setTrackingOn(true);

      updateStatus("Show one hand to the camera");

      const detect = () => {
        if (requestId !== trackingRequestId.current) {
          trackingFrame.current = null;
          return;
        }

        trackingFrame.current = requestAnimationFrame(detect);

        const video = videoRef.current;

        if (!video || video.readyState < 2 || !handTask.current) return;

        const now = performance.now();

        if (now - lastHandTime.current < 70) return;

        lastHandTime.current = now;

        try {
          const result = handTask.current.detectForVideo(video, now);

          const landmarks = result.landmarks?.[0];

          if (!landmarks) {
            setHandSeen(false);

            const releasedObject = handDrag.current?.target;
            if (releasedObject?.userData.kind === "creature") {
              releasedObject.userData.homeX = releasedObject.position.x;
              releasedObject.userData.homeZ = releasedObject.position.z;
            }
            if (releasedObject) queueWorldSave();
            handDrag.current = null;

            const lostApi = sceneApi.current;

            if (lostApi?.handCursor) lostApi.handCursor.visible = false;

            if (lostApi?.selectionHalo) lostApi.selectionHalo.visible = false;

            updateStatus("Show one hand to the camera");

            return;
          }

          setHandSeen(true);

          const thumb = landmarks[4];

          const index = landmarks[8];

          const pinchDistance = Math.hypot(
            thumb.x - index.x,

            thumb.y - index.y,
          );

          const api = sceneApi.current;

          if (!api) return;

          // Convert MediaPipe coordinates into the visible webcam viewport.

          // The webcam uses object-fit: cover and is mirrored with scaleX(-1).

          const videoWidth = video.videoWidth || 640;

          const videoHeight = video.videoHeight || 480;

          const stageWidth = api.host.clientWidth;

          const stageHeight = api.host.clientHeight;

          if (!stageWidth || !stageHeight) return;

          const scale = Math.max(
            stageWidth / videoWidth,

            stageHeight / videoHeight,
          );

          const renderedWidth = videoWidth * scale;

          const renderedHeight = videoHeight * scale;

          const cropX = (renderedWidth - stageWidth) / 2;

          const cropY = (renderedHeight - stageHeight) / 2;

          const midpointX = (thumb.x + index.x) / 2;

          const midpointY = (thumb.y + index.y) / 2;

          const visibleX = (midpointX * renderedWidth - cropX) / stageWidth;

          const visibleY = (midpointY * renderedHeight - cropY) / stageHeight;

          // Match the mirrored front-camera display.

          const screenX = 1 - visibleX;

          const screenY = visibleY;

          const pointer = new THREE.Vector2(
            screenX * 2 - 1,

            1 - screenY * 2,
          );

          const raycaster = new THREE.Raycaster();

          raycaster.setFromCamera(pointer, api.camera);

          // Intersect the actual 3D floor instead of using fixed multipliers.

          const floor = new THREE.Plane(
            new THREE.Vector3(0, 1, 0),

            0,
          );

          const floorPoint = new THREE.Vector3();

          const hasFloorPoint = raycaster.ray.intersectPlane(
            floor,

            floorPoint,
          );

          // Hysteresis: easier to maintain a pinch than to accidentally start one.

          const pinch = handDrag.current
            ? pinchDistance < 0.085
            : pinchDistance < 0.055;

          if (hasFloorPoint) {
            api.handCursor.visible = true;

            api.handCursor.position.set(floorPoint.x, 0, floorPoint.z);

            api.cursorRing.material.color.setHex(pinch ? 0xd9f27a : 0xe77c61);

            api.cursorRing.scale.setScalar(pinch ? 1.22 : 1);
          } else {
            api.handCursor.visible = false;
          }

          if (pinch && !handDrag.current && hasFloorPoint) {
            // Select the actual object underneath the pinch position.

            const hits = raycaster.intersectObjects(api.objects, true);

            let nearest = null;

            if (hits.length) {
              let candidate = hits[0].object;

              while (candidate.parent && !api.objects.includes(candidate)) {
                candidate = candidate.parent;
              }

              if (api.objects.includes(candidate)) {
                nearest = candidate;
              }
            }

            if (nearest) {
              handDrag.current = {
                target: nearest,

                offsetX: nearest.position.x - floorPoint.x,

                offsetZ: nearest.position.z - floorPoint.z,

                moved: false,
              };

              const bounds = new THREE.Box3().setFromObject(nearest);

              const objectSize = new THREE.Vector3();

              bounds.getSize(objectSize);

              const haloRadius =
                Math.max(objectSize.x, objectSize.z) * 0.58 + 0.18;

              api.selectionHalo.scale.set(haloRadius, 1, haloRadius);

              api.selectionHalo.visible = true;

              nearest.userData.reactionUntil = performance.now() + 900;

              if (nearest.userData.kind === "creature") {
                cancelCharacterInteraction(api, nearest);
                nearest.userData.jumpVelocity =
                  nearest.userData.creatureId === "bunny" ? 4.8 : 3.7;
              } else {
                nearest.userData.vy = Math.max(
                  nearest.userData.vy || 0,

                  2.8,
                );
              }

              updateStatus("Object grabbed · move your pinched fingers");
            }
          }

          if (pinch && handDrag.current && hasFloorPoint) {
            const drag = handDrag.current;

            const target = drag.target;

            // Preserve the initial grab offset to prevent snapping.

            const desiredX = THREE.MathUtils.clamp(
              floorPoint.x + drag.offsetX,

              -5,

              5,
            );

            const desiredZ = THREE.MathUtils.clamp(
              floorPoint.z + drag.offsetZ,

              -3.5,

              3.5,
            );

            if (
              Math.hypot(
                desiredX - target.position.x,
                desiredZ - target.position.z,
              ) > 0.02
            ) {
              drag.moved = true;
            }

            // Smooth tracking without excessive lag.

            target.position.x += (desiredX - target.position.x) * 0.42;

            target.position.z += (desiredZ - target.position.z) * 0.42;

            updateStatus("Pinch detected · moving object");
          } else if (!pinch && handDrag.current) {
            const drag = handDrag.current;
            const releasedObject = drag.target;
            if (releasedObject.userData.kind === "creature") {
              releasedObject.userData.homeX = releasedObject.position.x;
              releasedObject.userData.homeZ = releasedObject.position.z;
            }
            handDrag.current = null;
            queueWorldSave();

            api.selectionHalo.visible = false;

            updateStatus("Object released");
            if (
              releasedObject.userData.kind === "toy" &&
              drag.moved &&
              experienceRef.current === "world" &&
              activeGameIdRef.current === "hoop-drop" &&
              hoopDropControllerRef.current?.handleToyDrop(releasedObject)
            ) {
              setMessage(
                "Plaything dropped. Let it settle inside the hoop to score.",
              );
            }
            if (
              releasedObject.userData.kind === "toy" &&
              drag.moved &&
              experienceRef.current === "world" &&
              activeGameIdRef.current !== "hoop-drop" &&
              startTikuHop(api, api.reducedMotion.matches)
            ) {
              setMessage("Tiku hops over to nudge the nearest plaything.");
            }
          } else if (!handDrag.current) {
            updateStatus("Hand detected · pinch an object to grab");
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

  const cancelTikuToyHop = () => {
    const api = sceneApi.current;
    const tiku = api && findCreature(api, "bunny");
    if (tiku?.userData.characterInteraction?.type === "hop-to-toy") {
      cancelCharacterInteraction(api, tiku);
    }
  };

  const pauseOtherGame = (keepGameId) => {
    const grove = gameControllerRef.current;
    if (keepGameId !== "clockwork-grove" && grove?.status === "playing") {
      grove.pause();
    }

    const hoopDrop = hoopDropControllerRef.current;
    if (keepGameId !== "hoop-drop" && hoopDrop) {
      if (hoopDrop.status === "playing") hoopDrop.pause();
      hoopDrop.suspend();
    }
  };

  const selectGame = (gameId) => {
    if (gameId !== "clockwork-grove" && gameId !== "hoop-drop") return;
    if (gameId === "hoop-drop") cancelTikuToyHop();
    pauseOtherGame(gameId);
    setActiveGameId(gameId);
  };

  const launchGame = () => {
    if (!sceneApi.current || !gameControllerRef.current) {
      setMessage("Your playground is still loading. Try again in a moment.");
      return;
    }

    if (!CLOCKWORK_GROVE_READY) {
      setMessage("The Clockwork Grove is coming soon.");
      return;
    }

    pauseOtherGame("clockwork-grove");
    setActiveGameId("clockwork-grove");
    const game = gameControllerRef.current;

    if (game.status === "paused") {
      game.resume();
      setGameSnapshot(game.getSnapshot());
      setMessage("The Clockwork Grove resumed.");
      return;
    }

    if (game.status !== "playing") {
      game.start();
      setGameSnapshot(game.getSnapshot());
      setMessage(
        "The Sleeping Grove is ready. Complete the three linked character puzzles.",
      );
      return;
    }

    setMessage("The Clockwork Grove is already in progress.");
  };

  const pauseGame = () => {
    const game = gameControllerRef.current;

    if (!game) return;

    if (game.status === "playing") {
      game.pause();
      setMessage("The Clockwork Grove paused.");
    } else if (game.status === "paused") {
      game.resume();
      setMessage("Back in the grove.");
    }
  };

  const resetGame = () => {
    const game = gameControllerRef.current;

    if (!game) return;

    game.reset();
    setGameStatus("idle");
    setGameScore(0);
    setGameSnapshot(game.getSnapshot());
    setMessage("The Sleeping Grove is ready. Start when you are!");
  };

  const useGroveAbility = () => {
    const game = gameControllerRef.current;
    if (!game) return;
    const abilityMessage = game.activate(selected);
    const snapshot = game.getSnapshot();
    setGameSnapshot(snapshot);
    setMessage(abilityMessage);
  };

  const startHoopDrop = () => {
    const game = hoopDropControllerRef.current;
    if (!sceneApi.current || !game) {
      setMessage("The Living World is still loading. Try again in a moment.");
      return;
    }

    cancelTikuToyHop();
    pauseOtherGame("hoop-drop");
    setActiveGameId("hoop-drop");
    setActivePanel("game");
    if (game.status === "paused") {
      game.resume();
    } else if (game.status !== "playing") {
      game.start();
    }
  };

  const pauseHoopDrop = () => {
    const game = hoopDropControllerRef.current;
    if (!game) return;

    setActiveGameId("hoop-drop");
    if (game.status === "playing") game.pause();
    else if (game.status === "paused") game.resume();
  };

  const resetHoopDrop = () => {
    const game = hoopDropControllerRef.current;
    if (!game) return;

    setActiveGameId("hoop-drop");
    game.reset();
  };

  const replayHoopDrop = () => {
    const game = hoopDropControllerRef.current;
    if (!game) return;

    pauseOtherGame("hoop-drop");
    setActiveGameId("hoop-drop");
    game.replay();
  };

  useEffect(() => {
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
      cameraStream.current ||
      cameraRequest.current !== null ||
      handTask.current ||
      trackingFrame.current ||
      cameraOn ||
      trackingOn ||
      mode === "camera"
    ) {
      stopCamera();
    }

    const game = gameControllerRef.current;

    if (game && game.status === "playing") {
      game.pause();
      setGameStatus("paused");
      setMessage("The Clockwork Grove paused while you explore elsewhere.");
    }

    const hoopDrop = hoopDropControllerRef.current;
    if (hoopDrop) {
      if (hoopDrop.status === "playing") {
        hoopDrop.pause();
        setMessage("Hoop Drop paused while you explore elsewhere.");
      }
      hoopDrop.suspend();
    }
  }, [
    cameraOn,
    experience,
    mode,
    queueWorldSave,
    stopCamera,
    trackingOn,
  ]);

  const launchGameFromHub = (gameId = "clockwork-grove") => {
    if (gameId === "hoop-drop") {
      setActivePanel("game");
      navigateExperience("world");
      startHoopDrop();
      return;
    }

    if (!CLOCKWORK_GROVE_READY) {
      setMessage("The Clockwork Grove is coming soon.");
      return;
    }

    setActivePanel("game");
    navigateExperience("world");
    launchGame();
  };

  const startGesturesFromHub = () => {
    setActivePanel(null);
    navigateExperience("world");
    void startHandTracking();
  };

  const openStudioFromHub = () => {
    setActivePanel("studio");
    navigateExperience("world");
  };

  const hasToys =
    sceneApi.current?.objects.some(
      (object) => object.userData.kind === "toy",
    ) ?? false;
  const persistenceNotices = [
    persistenceNotice,
    progressStore.getPersistenceNotice(),
    studioState.notice,
  ].filter(Boolean);

  return (
    <AppShell
      experience={experience}
      persistenceNotice={[...new Set(persistenceNotices)].join(" ")}
      mode={mode}
      cameraOn={cameraOn}
      cameraPending={cameraRequest.current !== null}
      trackingOn={trackingOn}
      trackingLoading={trackingLoading}
      status={status}
      onCameraToggle={toggleCamera}
      onTrackingToggle={toggleHandTracking}
    >
      <FieldOverlay
        previewMode={experience !== "world"}
        mode={mode}
        cameraOn={cameraOn}
        trackingOn={trackingOn}
        status={status}
        handSeen={handSeen}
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
        gameStatus={gameStatus}
        gameScore={gameScore}
        gameSnapshot={gameSnapshot}
        activeGameId={activeGameId}
        onSelectGame={selectGame}
        hoopDropStatus={hoopDropStatus}
        hoopDropSnapshot={hoopDropSnapshot}
        progressSnapshot={progressSnapshot}
        hasToys={hasToys}
        startCamera={startCamera}
        startGame={launchGame}
        startHoopDrop={startHoopDrop}
        pauseHoopDrop={pauseHoopDrop}
        resetHoopDrop={resetHoopDrop}
        replayHoopDrop={replayHoopDrop}
        useGroveAbility={useGroveAbility}
        pauseGame={pauseGame}
        resetGame={resetGame}
        resetLivingWorld={resetLivingWorld}
        cameraVideoRef={videoRef}
        sceneMountRef={mountRef}
      />
      <ExperienceScreen
        experience={experience}
        gameStatus={gameStatus}
        hoopDropStatus={hoopDropStatus}
        progressSnapshot={progressSnapshot}
        onLaunchGame={launchGameFromHub}
        onStartGestures={startGesturesFromHub}
        onOpenStudio={openStudioFromHub}
      />
    </AppShell>
  );
}

export default App;
