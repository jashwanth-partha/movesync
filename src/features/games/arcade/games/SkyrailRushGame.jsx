import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { progressStore } from "../../../../shared/progress/progressStore.mjs";
import {
  playBounce,
  playCelebration,
  playChime,
  playSelect,
  playSuccess,
} from "../../../../shared/audio/soundEngine";

const GAME_ID = "skyrail-rush";
const LANE_WIDTH = 2.65;
const RAIL_LANES = [-1, 0, 1];
const TRACK_LENGTH = 156;
const GRAVITY = -32;
const JUMP_VELOCITY = 13.8;

const LEVELS = [
  {
    name: "Cloudbreak Express",
    sky: 0x102836,
    fog: 0x143342,
    railColor: 0x7ef2d6,
    islandColor: 0x264b56,
    islandTop: 0x3b6e68,
    accent: 0xf4c87a,
    speed: 17.5,
    curveAmp: 2.2,
    gaps: [
      { lane: 0, zStart: -40, zEnd: -46 },
      { lane: -1, zStart: -78, zEnd: -85 },
      { lane: 1, zStart: -116, zEnd: -123 },
    ],
    barriers: [
      { lane: 0, z: -26, moving: false },
      { lane: 1, z: -56, moving: true, amp: 1, speed: 1.4 },
      { lane: -1, z: -96, moving: true, amp: 1, speed: 1.65 },
      { lane: 0, z: -132, moving: false },
    ],
    shortcuts: [
      { lane: 1, zStart: -62, zEnd: -78, y: 1.45 },
    ],
    checkpoints: [-52, -104],
  },
  {
    name: "Sunward Viaduct",
    sky: 0x2a1f36,
    fog: 0x33243f,
    railColor: 0xf4c87a,
    islandColor: 0x45314f,
    islandTop: 0x6b4b6a,
    accent: 0x7ef2d6,
    speed: 20.5,
    curveAmp: 3.1,
    gaps: [
      { lane: 0, zStart: -34, zEnd: -41 },
      { lane: -1, zStart: -62, zEnd: -70 },
      { lane: 1, zStart: -62, zEnd: -70 },
      { lane: 0, zStart: -98, zEnd: -106 },
      { lane: -1, zStart: -126, zEnd: -134 },
    ],
    barriers: [
      { lane: -1, z: -24, moving: true, amp: 1, speed: 1.8 },
      { lane: 1, z: -48, moving: true, amp: 1, speed: 2.0 },
      { lane: 0, z: -82, moving: false },
      { lane: 1, z: -112, moving: true, amp: 1, speed: 2.1 },
      { lane: 0, z: -138, moving: true, amp: 1, speed: 2.3 },
    ],
    shortcuts: [
      { lane: -1, zStart: -44, zEnd: -60, y: 1.55 },
      { lane: 1, zStart: -100, zEnd: -116, y: 1.55 },
    ],
    checkpoints: [-54, -108],
  },
  {
    name: "Aether Spire",
    sky: 0x0e1a33,
    fog: 0x132445,
    railColor: 0x8ec5ff,
    islandColor: 0x20355a,
    islandTop: 0x355786,
    accent: 0xf0b5c4,
    speed: 23.0,
    curveAmp: 3.8,
    gaps: [
      { lane: 0, zStart: -28, zEnd: -36 },
      { lane: 1, zStart: -52, zEnd: -60 },
      { lane: -1, zStart: -76, zEnd: -84 },
      { lane: 0, zStart: -102, zEnd: -110 },
      { lane: 1, zStart: -124, zEnd: -132 },
      { lane: -1, zStart: -124, zEnd: -132 },
    ],
    barriers: [
      { lane: 1, z: -20, moving: true, amp: 1, speed: 2.1 },
      { lane: -1, z: -42, moving: true, amp: 1, speed: 2.3 },
      { lane: 0, z: -66, moving: true, amp: 1, speed: 2.4 },
      { lane: 1, z: -90, moving: false },
      { lane: -1, z: -112, moving: true, amp: 1, speed: 2.5 },
      { lane: 0, z: -139, moving: true, amp: 1, speed: 2.7 },
    ],
    shortcuts: [
      { lane: 1, zStart: -66, zEnd: -82, y: 1.6 },
      { lane: -1, zStart: -96, zEnd: -114, y: 1.6 },
    ],
    checkpoints: [-52, -104],
  },
];

function detectSoftwareGl() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function trackCurveX(z, curveAmp) {
  return Math.sin(z * 0.042) * curveAmp;
}

function buildSkyGlider(accentColor) {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7f4,
    roughness: 0.28,
    metalness: 0.35,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.65,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x183446,
    roughness: 0.12,
    metalness: 0.9,
  });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0x9be8d8 });

  // Fuselage
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.45, 6), hullMat);
  body.rotation.x = -Math.PI / 2;
  body.position.y = 0.5;
  body.castShadow = true;
  group.add(body);

  // Swept wings
  const wingGeo = new THREE.BoxGeometry(1.58, 0.08, 0.52);
  const wings = new THREE.Mesh(wingGeo, trimMat);
  wings.position.set(0, 0.44, 0.24);
  wings.castShadow = true;
  group.add(wings);

  // Twin side winglets
  [-0.78, 0.78].forEach((x) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.38), hullMat);
    fin.position.set(x, 0.56, 0.26);
    fin.rotation.z = x < 0 ? 0.28 : -0.28;
    group.add(fin);
  });

  // Cockpit visor
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), visorMat);
  visor.scale.set(0.95, 0.65, 1.4);
  visor.position.set(0, 0.66, -0.05);
  group.add(visor);

  // Thruster ring + glow core
  const thruster = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 8, 18), trimMat);
  thruster.position.set(0, 0.48, 0.68);
  group.add(thruster);

  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), coreMat);
  flame.scale.set(1, 1, 2.2);
  flame.position.set(0, 0.48, 0.84);
  flame.name = "glider-flame";
  group.add(flame);

  // Ground contact shadow glow disk
  const shadowDisk = new THREE.Mesh(
    new THREE.RingGeometry(0.15, 0.52, 20),
    new THREE.MeshBasicMaterial({
      color: 0x09151d,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  shadowDisk.rotation.x = -Math.PI / 2;
  shadowDisk.position.y = 0.04;
  group.add(shadowDisk);

  return group;
}

function disposeGroup(obj) {
  obj.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => m?.dispose?.());
    }
  });
}

export default function SkyrailRushGame({ restartSignal }) {
  const mountRef = useRef(null);
  const actionsRef = useRef(null);
  const [hud, setHud] = useState({
    phase: "ready", // ready | playing | cleared | won | over
    level: 1,
    levelName: LEVELS[0].name,
    crystals: 0,
    score: 0,
    progressPct: 0,
    checkpoint: 0,
    bestScore: progressStore.getGameProgress(GAME_ID).bestScore,
    note: "Glide the floating rails, jump gaps, and snag golden shortcut crystals.",
  });

  const startGame = useCallback((levelIdx = 0) => {
    playSelect();
    actionsRef.current?.startLevel(levelIdx);
  }, []);

  useEffect(() => {
    if (restartSignal > 0) actionsRef.current?.startLevel(0);
  }, [restartSignal]);

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return undefined;

    const isSoftwareGl = detectSoftwareGl();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(LEVELS[0].sky);
    scene.fog = new THREE.Fog(LEVELS[0].fog, 26, 98);

    const camera = new THREE.PerspectiveCamera(
      52,
      Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight),
      0.1,
      160,
    );
    camera.position.set(0, 5.2, 9.8);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: "high-performance",
      });
    } catch {
      return undefined;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(host.clientWidth || 640, host.clientHeight || 360);
    host.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.42;
    roomEnv.dispose();
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xd9f0ff, 0x1a2835, 0.95);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1d6, 1.55);
    key.position.set(12, 22, 16);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -18;
    key.shadow.camera.right = 18;
    key.shadow.camera.top = 18;
    key.shadow.camera.bottom = -18;
    key.shadow.bias = -0.0005;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x88d8ff, 0.65);
    rim.position.set(-10, 8, -14);
    scene.add(rim);

    // Dynamic world root swapped cleanly per level
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const player = buildSkyGlider(LEVELS[0].accent);
    scene.add(player);

    // Energy trail behind glider
    const trailMax = 28;
    const trailPositions = new Float32Array(trailMax * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPositions, 3));
    const trailLine = new THREE.Line(
      trailGeo,
      new THREE.LineBasicMaterial({ color: 0x9be8d8, transparent: true, opacity: 0.72 }),
    );
    trailLine.frustumCulled = false;
    scene.add(trailLine);

    const _camTarget = new THREE.Vector3();
    const _lookTarget = new THREE.Vector3();

    const state = {
      phase: "ready",
      levelIdx: 0,
      lane: 0,
      x: 0,
      y: 0,
      z: 0,
      vy: 0,
      grounded: true,
      crystals: 0,
      score: 0,
      checkpointZ: 0,
      checkpointIdx: 0,
      invuln: 0,
      time: 0,
      crystalsList: [],
      barriersList: [],
      checkpointsList: [],
      shortcutsList: [],
      gapsList: [],
      islandsList: [],
      trail: [],
      hudTimer: 0,
    };

    function syncHud(extraNote) {
      const cfg = LEVELS[state.levelIdx];
      setHud({
        phase: state.phase,
        level: state.levelIdx + 1,
        levelName: cfg.name,
        crystals: state.crystals,
        score: state.score,
        progressPct: Math.min(100, Math.max(0, Math.round((Math.abs(state.z) / TRACK_LENGTH) * 100))),
        checkpoint: state.checkpointIdx,
        bestScore: Math.max(state.score, progressStore.getGameProgress(GAME_ID).bestScore),
        note: extraNote ?? hud.note,
      });
    }

    function clearWorld() {
      while (worldGroup.children.length) {
        const child = worldGroup.children[0];
        disposeGroup(child);
        worldGroup.remove(child);
      }
      state.crystalsList = [];
      state.barriersList = [];
      state.checkpointsList = [];
      state.shortcutsList = [];
      state.gapsList = [];
      state.islandsList = [];
    }

    function buildLevel(levelIdx) {
      clearWorld();
      const cfg = LEVELS[levelIdx];
      scene.background = new THREE.Color(cfg.sky);
      scene.fog = new THREE.Fog(cfg.fog, 26, 98);
      state.gapsList = cfg.gaps;
      state.shortcutsList = cfg.shortcuts;

      // Suspended glowing rails with clean curve & gaps rendered as skipped segments
      const railMat = new THREE.MeshStandardMaterial({
        color: cfg.railColor,
        emissive: cfg.railColor,
        emissiveIntensity: 0.42,
        roughness: 0.25,
        metalness: 0.72,
      });
      const deckMat = new THREE.MeshStandardMaterial({
        color: 0x162936,
        roughness: 0.62,
        metalness: 0.28,
      });

      const segLen = 2.0;
      const deckGeo = new THREE.BoxGeometry(2.05, 0.22, segLen + 0.08);
      const sideRailGeo = new THREE.BoxGeometry(0.11, 0.14, segLen + 0.1);

      RAIL_LANES.forEach((lane) => {
        for (let z = 4; z > -TRACK_LENGTH - 8; z -= segLen) {
          const inGap = cfg.gaps.some(
            (g) => g.lane === lane && z < g.zStart && z > g.zEnd,
          );
          if (inGap) continue;
          const cx = trackCurveX(z, cfg.curveAmp) + lane * LANE_WIDTH;
          const tile = new THREE.Mesh(deckGeo, deckMat);
          tile.position.set(cx, -0.14, z);
          tile.receiveShadow = true;
          worldGroup.add(tile);

          [-0.95, 0.95].forEach((offset) => {
            const rail = new THREE.Mesh(sideRailGeo, railMat);
            rail.position.set(cx + offset, 0.02, z);
            worldGroup.add(rail);
          });
        }
      });

      // Elevated alternate shortcut rails
      const shortcutMat = new THREE.MeshStandardMaterial({
        color: 0xffd97d,
        emissive: 0xf4b942,
        emissiveIntensity: 0.52,
        roughness: 0.24,
        metalness: 0.7,
      });
      cfg.shortcuts.forEach((sc) => {
        const len = Math.abs(sc.zEnd - sc.zStart);
        const midZ = (sc.zStart + sc.zEnd) * 0.5;
        const midX = trackCurveX(midZ, cfg.curveAmp) + sc.lane * LANE_WIDTH;
        const bridge = new THREE.Mesh(
          new THREE.BoxGeometry(1.75, 0.18, len),
          shortcutMat,
        );
        bridge.position.set(midX, sc.y - 0.1, midZ);
        worldGroup.add(bridge);

        // Bonus golden crystals along shortcut
        for (let z = sc.zStart - 2; z > sc.zEnd + 2; z -= 3.6) {
          const bx = trackCurveX(z, cfg.curveAmp) + sc.lane * LANE_WIDTH;
          const cMesh = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.42, 0),
            new THREE.MeshStandardMaterial({
              color: 0xffe484,
              emissive: 0xf4c87a,
              emissiveIntensity: 0.65,
              roughness: 0.15,
              metalness: 0.5,
            }),
          );
          cMesh.position.set(bx, sc.y + 0.95, z);
          worldGroup.add(cMesh);
          state.crystalsList.push({ mesh: cMesh, lane: sc.lane, z, y: sc.y + 0.95, value: 3, collected: false });
        }
      });

      // Main rail crystals
      const cryGeo = new THREE.OctahedronGeometry(0.36, 0);
      const cryMat = new THREE.MeshStandardMaterial({
        color: cfg.accent,
        emissive: cfg.accent,
        emissiveIntensity: 0.55,
        roughness: 0.18,
        metalness: 0.42,
      });
      for (let z = -14; z > -TRACK_LENGTH + 8; z -= 8.5) {
        const lane = RAIL_LANES[Math.abs(Math.floor(z * 0.37 + levelIdx)) % 3];
        const cx = trackCurveX(z, cfg.curveAmp) + lane * LANE_WIDTH;
        const inGap = cfg.gaps.some((g) => g.lane === lane && z < g.zStart + 1 && z > g.zEnd - 1);
        const y = inGap ? 2.1 : 0.95;
        const mesh = new THREE.Mesh(cryGeo, cryMat.clone());
        mesh.position.set(cx, y, z);
        worldGroup.add(mesh);
        state.crystalsList.push({ mesh, lane, z, y, value: 1, collected: false });
      }

      // Moving & static energy barriers
      const barGeo = new THREE.BoxGeometry(2.1, 1.35, 0.55);
      cfg.barriers.forEach((b, idx) => {
        const grp = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({
          color: 0xf07184,
          emissive: 0xd94b63,
          emissiveIntensity: 0.45,
          roughness: 0.32,
          metalness: 0.45,
        });
        const core = new THREE.Mesh(barGeo, mat);
        core.position.y = 0.72;
        core.castShadow = !isSoftwareGl;
        grp.add(core);
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(2.26, 0.16, 0.68),
          new THREE.MeshBasicMaterial({ color: 0xffd1d8 }),
        );
        cap.position.y = 1.42;
        grp.add(cap);
        const cx = trackCurveX(b.z, cfg.curveAmp) + b.lane * LANE_WIDTH;
        grp.position.set(cx, 0, b.z);
        worldGroup.add(grp);
        state.barriersList.push({
          mesh: grp,
          baseLane: b.lane,
          currentLane: b.lane,
          z: b.z,
          moving: b.moving,
          amp: b.amp || 1,
          speed: b.speed || 1.5,
          phase: idx * 1.4,
        });
      });

      // Checkpoints arches
      cfg.checkpoints.forEach((cz, idx) => {
        const arch = new THREE.Group();
        const cx = trackCurveX(cz, cfg.curveAmp);
        arch.position.set(cx, 0, cz);
        const ringMat = new THREE.MeshStandardMaterial({
          color: 0x7ef2d6,
          emissive: 0x3ec5a7,
          emissiveIntensity: 0.35,
          roughness: 0.28,
          metalness: 0.65,
        });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.18, 10, 36, Math.PI), ringMat);
        ring.position.y = 0.1;
        arch.add(ring);
        worldGroup.add(arch);
        state.checkpointsList.push({ mesh: arch, ringMat, z: cz, index: idx + 1, active: false });
      });

      // Finish Sky Portal
      const finishZ = -TRACK_LENGTH;
      const fx = trackCurveX(finishZ, cfg.curveAmp);
      const portal = new THREE.Group();
      portal.position.set(fx, 2.2, finishZ);
      const outer = new THREE.Mesh(
        new THREE.TorusGeometry(3.8, 0.32, 12, 42),
        new THREE.MeshStandardMaterial({
          color: cfg.railColor,
          emissive: cfg.railColor,
          emissiveIntensity: 0.85,
          roughness: 0.18,
          metalness: 0.72,
        }),
      );
      portal.add(outer);
      const swirl = new THREE.Mesh(
        new THREE.CircleGeometry(3.35, 32),
        new THREE.MeshBasicMaterial({
          color: cfg.accent,
          transparent: true,
          opacity: 0.32,
          side: THREE.DoubleSide,
        }),
      );
      portal.add(swirl);
      worldGroup.add(portal);

      // Dramatic floating sky islands flanking the rails
      const islandBodyGeo = new THREE.ConeGeometry(1, 2.1, 7);
      const islandTopGeo = new THREE.CylinderGeometry(1.06, 0.96, 0.28, 7);
      const islandBodyMat = new THREE.MeshStandardMaterial({ color: cfg.islandColor, roughness: 0.88 });
      const islandTopMat = new THREE.MeshStandardMaterial({ color: cfg.islandTop, roughness: 0.72 });
      for (let i = 0; i < 20; i += 1) {
        const side = i % 2 === 0 ? -1 : 1;
        const z = -i * 8.4 + 2;
        const dist = 10 + (i % 3) * 4.2;
        const s = 1.6 + (i % 4) * 0.75;
        const island = new THREE.Group();
        const body = new THREE.Mesh(islandBodyGeo, islandBodyMat);
        body.rotation.x = Math.PI;
        body.position.y = -1.1;
        island.add(body);
        const cap = new THREE.Mesh(islandTopGeo, islandTopMat);
        island.add(cap);
        island.position.set(
          trackCurveX(z, cfg.curveAmp) + side * dist,
          -2.8 + Math.sin(i * 1.9) * 3.8,
          z,
        );
        island.scale.setScalar(s);
        island.rotation.y = i * 0.7;
        worldGroup.add(island);
        state.islandsList.push({ mesh: island, baseY: island.position.y, phase: i * 0.9 });
      }
    }

    function resetToCheckpoint(z = 0) {
      state.z = z;
      state.lane = 0;
      const cx = trackCurveX(z, LEVELS[state.levelIdx].curveAmp);
      state.x = cx;
      state.y = 0.2;
      state.vy = 0;
      state.grounded = true;
      state.invuln = 1.1;
      state.trail = [];
    }

    function startLevel(levelIdx = 0) {
      state.levelIdx = THREE.MathUtils.clamp(levelIdx, 0, LEVELS.length - 1);
      if (levelIdx === 0) {
        state.score = 0;
        state.crystals = 0;
      }
      state.checkpointZ = 0;
      state.checkpointIdx = 0;
      buildLevel(state.levelIdx);
      resetToCheckpoint(0);
      state.invuln = 0;
      state.phase = "playing";
      progressStore.dispatch({ type: "game:started", gameId: GAME_ID });
      syncHud(`Stage ${state.levelIdx + 1}: ${LEVELS[state.levelIdx].name}`);
    }

    function jump() {
      if (state.phase !== "playing") return;
      if (state.grounded) {
        state.vy = JUMP_VELOCITY;
        state.grounded = false;
        playBounce();
      }
    }

    function shiftLane(dir) {
      if (state.phase !== "playing") return;
      const next = THREE.MathUtils.clamp(state.lane + dir, -1, 1);
      if (next !== state.lane) {
        state.lane = next;
        playSelect();
      }
    }

    actionsRef.current = {
      startLevel,
      left: () => shiftLane(-1),
      right: () => shiftLane(1),
      jump,
    };

    const onKeyDown = (event) => {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space", " "].includes(event.key)) {
        event.preventDefault();
      }
      if (state.phase !== "playing") {
        if (event.key === " " || event.key === "Enter") {
          startLevel(state.phase === "cleared" ? state.levelIdx + 1 : 0);
        }
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "a" || event.key === "A") shiftLane(-1);
      else if (event.key === "ArrowRight" || event.key === "d" || event.key === "D") shiftLane(1);
      else if (event.key === " " || event.key === "ArrowUp" || event.key === "w" || event.key === "W") jump();
    };
    window.addEventListener("keydown", onKeyDown);

    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(host);
    else window.addEventListener("resize", resize);

    buildLevel(0);
    resetToCheckpoint(0);
    state.invuln = 0;

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    function afterDraw(cb) {
      const gl = renderer.getContext();
      if (!gl?.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick(now = performance.now()) {
      if (disposed) return;
      const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      state.time += dt;
      const cfg = LEVELS[state.levelIdx];

      // Ambient floating islands & crystals
      state.islandsList.forEach((isl) => {
        isl.mesh.position.y = isl.baseY + Math.sin(state.time * 0.75 + isl.phase) * 0.42;
      });
      state.crystalsList.forEach((c) => {
        if (!c.collected) {
          c.mesh.rotation.y += dt * 2.2;
          c.mesh.position.y = c.y + Math.sin(state.time * 3.1 + c.z) * 0.16;
        }
      });

      // Moving energy barriers
      state.barriersList.forEach((b) => {
        if (b.moving) {
          const offset = Math.sin(state.time * b.speed + b.phase) * b.amp;
          b.currentLane = b.baseLane + offset;
          b.currentLane = THREE.MathUtils.clamp(b.currentLane, -1, 1);
          const bx = trackCurveX(b.z, cfg.curveAmp) + b.currentLane * LANE_WIDTH;
          b.mesh.position.x = bx;
        }
      });

      if (state.phase === "playing") {
        state.z -= cfg.speed * dt;
        state.invuln = Math.max(0, state.invuln - dt);

        const targetX = trackCurveX(state.z, cfg.curveAmp) + state.lane * LANE_WIDTH;
        const prevX = state.x;
        state.x = THREE.MathUtils.damp(state.x, targetX, 14, dt);
        player.rotation.z = THREE.MathUtils.damp(
          player.rotation.z,
          -(state.x - prevX) * 2.2,
          12,
          dt,
        );

        // Determine support height (shortcut rail vs main rail vs gap)
        const onShortcut = state.shortcutsList.some(
          (sc) => sc.lane === state.lane && state.z <= sc.zStart + 0.5 && sc.zEnd - 0.5 <= state.z,
        );
        const inGap = state.gapsList.some(
          (g) => g.lane === state.lane && state.z < g.zStart && state.z > g.zEnd,
        );
        let supportY = inGap ? -9 : 0;
        if (onShortcut && state.y >= 0.85) {
          supportY = state.shortcutsList.find(
            (sc) => sc.lane === state.lane && state.z <= sc.zStart + 0.5 && sc.zEnd - 0.5 <= state.z,
          ).y;
        }

        state.vy += GRAVITY * dt;
        state.y += state.vy * dt;
        if (state.y <= supportY && supportY > -5) {
          state.y = supportY;
          state.vy = 0;
          state.grounded = true;
        } else if (state.y > supportY) {
          state.grounded = false;
        }

        // Fell into sky gap -> respawn at checkpoint
        if (state.y < -3.6) {
          resetToCheckpoint(state.checkpointZ);
          syncHud("Returned to checkpoint — jump across the rail gap!");
        }

        // Collect crystals
        state.crystalsList.forEach((c) => {
          if (c.collected) return;
          const dx = state.x - c.mesh.position.x;
          const dy = state.y + 0.5 - c.y;
          const dz = state.z - c.z;
          if (dx * dx + dy * dy + dz * dz < 1.55) {
            c.collected = true;
            c.mesh.visible = false;
            state.crystals += c.value;
            state.score += c.value * 50;
            playChime(c.value > 1 ? 698.46 : 523.25);
          }
        });

        // Cross checkpoints
        state.checkpointsList.forEach((cp) => {
          if (!cp.active && state.z <= cp.z) {
            cp.active = true;
            state.checkpointZ = cp.z;
            state.checkpointIdx = cp.index;
            cp.ringMat.emissive.setHex(0xffe484);
            cp.ringMat.emissiveIntensity = 0.95;
            state.score += 100;
            playSuccess();
            syncHud(`Checkpoint ${cp.index} reached!`);
          }
        });

        // Barrier collision
        if (state.invuln <= 0) {
          for (const b of state.barriersList) {
            if (Math.abs(state.z - b.z) < 0.95 && state.y < 1.25) {
              if (Math.abs(state.x - b.mesh.position.x) < 1.25) {
                resetToCheckpoint(state.checkpointZ);
                playBounce();
                syncHud("Barrier clipped — back to checkpoint.");
                break;
              }
            }
          }
        }

        // Finish line
        if (state.z <= -TRACK_LENGTH) {
          state.score += 300 + state.levelIdx * 150;
          progressStore.dispatch({ type: "score:changed", gameId: GAME_ID, score: state.score });
          if (state.levelIdx < LEVELS.length - 1) {
            state.phase = "cleared";
            playCelebration();
            syncHud(`Stage ${state.levelIdx + 1} cleared! Ready for ${LEVELS[state.levelIdx + 1].name}.`);
          } else {
            state.phase = "won";
            progressStore.dispatch({ type: "game:completed", gameId: GAME_ID, score: state.score });
            playCelebration();
            syncHud("All 3 skyrails conquered!");
          }
        }

        state.hudTimer += dt;
        if (state.hudTimer >= 0.14) {
          state.hudTimer = 0;
          syncHud();
        }
      }

      player.position.set(state.x, state.y, state.z);
      player.visible = state.invuln <= 0 || Math.floor(state.time * 16) % 2 === 0;

      // Update glowing ribbon trail
      state.trail.unshift([state.x, state.y + 0.48, state.z + 0.85]);
      if (state.trail.length > trailMax) state.trail.pop();
      for (let i = 0; i < trailMax; i += 1) {
        const pt = state.trail[Math.min(i, state.trail.length - 1)] || [state.x, state.y + 0.48, state.z];
        trailPositions[i * 3] = pt[0];
        trailPositions[i * 3 + 1] = pt[1];
        trailPositions[i * 3 + 2] = pt[2];
      }
      trailGeo.attributes.position.needsUpdate = true;

      // Dynamic camera follow
      _camTarget.set(state.x * 0.52, Math.max(4.6, state.y + 4.9), state.z + 9.8);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTarget.x, 7.2, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTarget.y, 6.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTarget.z, 9.5, dt);
      _lookTarget.set(state.x * 0.68, state.y + 0.65, state.z - 12);
      camera.lookAt(_lookTarget);

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(() => tick());
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener("keydown", onKeyDown);
      if (ro) ro.disconnect();
      else window.removeEventListener("resize", resize);
      clearWorld();
      disposeGroup(player);
      trailGeo.dispose();
      trailLine.material.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div className="g3d-shell">
      <div className="arcade-hud-strip">
        <div>
          <span>Stage</span>
          <strong>{hud.level} / {LEVELS.length} · {hud.levelName}</strong>
        </div>
        <div>
          <span>Crystals</span>
          <strong>{hud.crystals}</strong>
        </div>
        <div>
          <span>Progress</span>
          <strong>{hud.progressPct}%</strong>
        </div>
        <div>
          <span>Score</span>
          <strong>{hud.score}</strong>
        </div>
      </div>

      <p className="arcade-status-line" role="status" aria-live="polite">
        {hud.note}
      </p>

      <div className="g3d-viewport">
        <div ref={mountRef} className="g3d-canvas-host" aria-label="Skyrail Rush 3D adventure" />
        {hud.phase !== "playing" && (
          <div className="canvas-overlay">
            <h3>
              {hud.phase === "won"
                ? "Skyrail Master!"
                : hud.phase === "cleared"
                  ? `${hud.levelName} Cleared`
                  : "Skyrail Rush"}
            </h3>
            <p>
              {hud.phase === "won"
                ? `Final score: ${hud.score} · Crystals: ${hud.crystals}`
                : hud.phase === "cleared"
                  ? `Jump onto Stage ${hud.level + 1} for faster curved rails and new shortcuts.`
                  : "Switch lanes (A/D or Left/Right), jump gaps & barriers (Space/Up), and take elevated golden rails for 3× crystals."}
            </p>
            <button
              type="button"
              className="universe-btn universe-btn--primary"
              onClick={() => startGame(hud.phase === "cleared" ? hud.level : 0)}
            >
              {hud.phase === "cleared"
                ? `Launch Stage ${hud.level + 1}`
                : hud.phase === "won"
                  ? "Play again"
                  : "Launch Skyrail"}
            </button>
          </div>
        )}
      </div>

      <div className="g3d-controls">
        <button type="button" className="arcade-ghost-btn" onClick={() => actionsRef.current?.left()}>
          ← Left
        </button>
        <button type="button" className="universe-btn universe-btn--primary" onClick={() => actionsRef.current?.jump()}>
          Jump
        </button>
        <button type="button" className="arcade-ghost-btn" onClick={() => actionsRef.current?.right()}>
          Right →
        </button>
      </div>
    </div>
  );
}
