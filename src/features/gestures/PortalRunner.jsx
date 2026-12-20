import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createPortalInputAdapter } from "./portalInputAdapter.mjs";
import { progressStore } from "../../shared/progress/progressStore.mjs";
import {
  playBounce,
  playCelebration,
  playChime,
  playSelect,
} from "../../shared/audio/soundEngine";

const GAME_ID = "portal-runner";
const COURSE_LENGTH = 520;
const TOTAL_PORTALS = 12;
const CORRIDOR_HALF_W = 5.4;
const CORRIDOR_MIN_Y = -2.2;
const CORRIDOR_MAX_Y = 3.2;

const SECTORS = [
  { name: "Emerald Isles", until: 135, bg: "#10323a", fog: 0x10323a, hemiSky: 0xdfffe8, key: 0xfff0d2, portal: 0x7df4d9, accent: "#7df4d9" },
  { name: "Twilight Rift", until: 270, bg: "#1c1f42", fog: 0x1c1f42, hemiSky: 0xd8e0ff, key: 0xffd1a8, portal: 0x8eb8ff, accent: "#8eb8ff" },
  { name: "Solar Canopy", until: 410, bg: "#3b2334", fog: 0x3b2334, hemiSky: 0xffe6d0, key: 0xffd699, portal: 0xf4c87a, accent: "#f4c87a" },
  { name: "Citadel Gate", until: 999, bg: "#10283d", fog: 0x10283d, hemiSky: 0xe6fbff, key: 0xfff6dd, portal: 0xd9f27a, accent: "#d9f27a" },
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

function getSectorAt(zDist) {
  return SECTORS.find((s) => zDist < s.until) ?? SECTORS[SECTORS.length - 1];
}

function buildRunnerCraft() {
  // Composite 7-part procedural glider/runner vessel (distinct silhouette)
  const group = new THREE.Group();

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0xf3f7f8,
    roughness: 0.24,
    metalness: 0.25,
    clearcoat: 0.85,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0x265463,
    roughness: 0.36,
    metalness: 0.55,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x7df4d9,
    emissive: 0x7df4d9,
    emissiveIntensity: 1.25,
    roughness: 0.18,
    metalness: 0.4,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4c87a,
    roughness: 0.26,
    metalness: 0.82,
  });

  // 1. Primary sculpted fuselage
  const hull = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 1), hullMat);
  hull.scale.set(0.85, 0.55, 1.85);
  group.add(hull);

  // 2. Cockpit canopy
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), coreMat);
  canopy.position.set(0, 0.16, -0.1);
  canopy.scale.set(0.88, 0.58, 1.35);
  group.add(canopy);

  // 3 & 4. Swept wings
  const wingGeo = new THREE.BoxGeometry(1.1, 0.08, 0.46);
  const leftWing = new THREE.Mesh(wingGeo, wingMat);
  leftWing.position.set(-0.62, -0.02, 0.14);
  leftWing.rotation.y = 0.28;
  leftWing.rotation.z = 0.12;
  group.add(leftWing);

  const rightWing = new THREE.Mesh(wingGeo, wingMat);
  rightWing.position.set(0.62, -0.02, 0.14);
  rightWing.rotation.y = -0.28;
  rightWing.rotation.z = -0.12;
  group.add(rightWing);

  // 5 & 6. Wingtip stabilizers
  const tipGeo = new THREE.ConeGeometry(0.11, 0.45, 5);
  const leftTip = new THREE.Mesh(tipGeo, goldMat);
  leftTip.rotation.x = Math.PI / 2;
  leftTip.position.set(-1.12, 0.04, 0.22);
  group.add(leftTip);

  const rightTip = new THREE.Mesh(tipGeo, goldMat);
  rightTip.rotation.x = Math.PI / 2;
  rightTip.position.set(1.12, 0.04, 0.22);
  group.add(rightTip);

  // 7. Rear halo thruster ring
  const thruster = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 10, 28), coreMat);
  thruster.position.set(0, 0, 0.78);
  group.add(thruster);

  return { group, coreMat, thruster };
}

function disposeObj(obj) {
  const geos = new Set();
  const mats = new Set();
  obj.traverse((c) => {
    if (c.geometry) geos.add(c.geometry);
    if (!c.material) return;
    for (const m of Array.isArray(c.material) ? c.material : [c.material]) mats.add(m);
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
}

function readBestScore() {
  return progressStore.getGameProgress(GAME_ID)?.bestScore ?? 0;
}

export default function PortalRunner({ externalInputRef = null }) {
  const hostRef = useRef(null);
  const inputRef = useRef(null);
  const apiRef = useRef(null);

  const [phase, setPhase] = useState("idle"); // idle | playing | paused | gameover | victory
  const [hud, setHud] = useState({
    score: 0,
    portals: 0,
    orbs: 0,
    combo: 0,
    shields: 3,
    progress: 0,
    sector: SECTORS[0].name,
    best: readBestScore(),
  });
  const [bannerMsg, setBannerMsg] = useState("");

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const adapter = createPortalInputAdapter(externalInputRef);
    inputRef.current = adapter;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x10323a);
    scene.fog = new THREE.FogExp2(0x10323a, 0.0155);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 180);
    camera.position.set(0, 2.2, 7.6);

    const hemiLight = new THREE.HemisphereLight(0xdfffe8, 0x162d38, 1.0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff0d2, 2.0);
    keyLight.position.set(8, 16, 12);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7df4d9, 1.15);
    rimLight.position.set(-10, 6, -16);
    scene.add(rimLight);

    // Runner vessel
    const runner = buildRunnerCraft();
    runner.group.position.set(0, 0.5, 0);
    scene.add(runner.group);

    // Energy trail behind vessel
    const TRAIL_COUNT = 16;
    const trailGeo = new THREE.OctahedronGeometry(0.14, 0);
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0x7df4d9,
      transparent: true,
      opacity: 0.55,
    });
    const trailMesh = new THREE.InstancedMesh(trailGeo, trailMat, TRAIL_COUNT);
    trailMesh.frustumCulled = false;
    scene.add(trailMesh);
    const trailHistory = Array.from({ length: TRAIL_COUNT }, () => ({ x: 0, y: 0.5, z: 0 }));

    // Dynamic course container
    const courseGroup = new THREE.Group();
    scene.add(courseGroup);

    // Floating sky islands flanking the flight path (Instanced / composite)
    const islandsGroup = new THREE.Group();
    scene.add(islandsGroup);

    const islandTopMat = new THREE.MeshStandardMaterial({
      color: 0x2d6b5e,
      roughness: 0.82,
      metalness: 0.05,
    });
    const islandRockMat = new THREE.MeshStandardMaterial({
      color: 0x3b4958,
      roughness: 0.88,
      metalness: 0.12,
    });
    for (let i = 0; i < 42; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const island = new THREE.Group();
      const s = 1.6 + ((i * 37) % 10) * 0.34;
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(s, s * 0.86, 0.55, 7),
        islandTopMat,
      );
      const belly = new THREE.Mesh(
        new THREE.ConeGeometry(s * 0.86, s * 1.45, 7),
        islandRockMat,
      );
      belly.rotation.x = Math.PI;
      belly.position.y = -0.25 - s * 0.72;
      island.add(cap, belly);
      island.position.set(
        side * (10.5 + ((i * 19) % 13)),
        -4 + ((i * 23) % 9) - 2,
        -12 - i * 13,
      );
      island.userData.baseY = island.position.y;
      island.userData.phase = i * 0.9;
      islandsGroup.add(island);
    }

    // Burst particle pool (zero GC during play)
    const BURST_MAX = 40;
    const burstGeo = new THREE.OctahedronGeometry(0.18, 0);
    const burstMat = new THREE.MeshBasicMaterial({
      color: 0xf4c87a,
      transparent: true,
      opacity: 0.9,
    });
    const burstMesh = new THREE.InstancedMesh(burstGeo, burstMat, BURST_MAX);
    burstMesh.frustumCulled = false;
    scene.add(burstMesh);
    const particles = Array.from({ length: BURST_MAX }, () => ({
      active: false,
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.5,
    }));

    const _dummy = new THREE.Object3D();
    const _bgColor = new THREE.Color();

    let portals = [];
    let orbs = [];
    let obstacles = [];
    let finishGate = null;

    let runtimePhase = "idle";
    let progressZ = 0;
    let playerX = 0;
    let playerY = 0.5;
    let velX = 0;
    let velY = 0;
    let speedBoostTimer = 0;
    let invulnTimer = 0;
    let shakePower = 0;
    let score = 0;
    let portalsHit = 0;
    let orbsCollected = 0;
    let combo = 0;
    let shields = 3;
    let lastHudPush = 0;

    const spawnBurst = (x, y, z, colorHex = 0x7df4d9, count = 14) => {
      burstMat.color.setHex(colorHex);
      let spawned = 0;
      for (let i = 0; i < BURST_MAX && spawned < count; i += 1) {
        if (particles[i].active) continue;
        const a = (spawned / count) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 3.2 + Math.random() * 4.5;
        particles[i] = {
          active: true,
          x,
          y,
          z,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          vz: (Math.random() - 0.5) * 4,
          life: 0.52,
          maxLife: 0.52,
        };
        spawned += 1;
      }
    };

    const buildCourse = () => {
      while (courseGroup.children.length) {
        const child = courseGroup.children.pop();
        disposeObj(child);
      }
      portals = [];
      orbs = [];
      obstacles = [];

      // Subtle guide runway markers along floor for depth clarity
      const markerGeo = new THREE.BoxGeometry(0.18, 0.06, 2.2);
      const markerMat = new THREE.MeshBasicMaterial({
        color: 0x7df4d9,
        transparent: true,
        opacity: 0.25,
      });
      for (let z = 0; z < COURSE_LENGTH; z += 12) {
        const leftM = new THREE.Mesh(markerGeo, markerMat);
        leftM.position.set(-CORRIDOR_HALF_W, -2.5, -z);
        const rightM = new THREE.Mesh(markerGeo, markerMat);
        rightM.position.set(CORRIDOR_HALF_W, -2.5, -z);
        courseGroup.add(leftM, rightM);
      }

      // 12 glowing portals with progressive offset patterns
      for (let i = 0; i < TOTAL_PORTALS; i += 1) {
        const zDist = 36 + i * 38;
        const sector = getSectorAt(zDist);
        const px = Math.sin(i * 1.35) * 2.8;
        const py = Math.cos(i * 0.9) * 1.15 + 0.55;

        const gate = new THREE.Group();
        const outerRing = new THREE.Mesh(
          new THREE.TorusGeometry(2.15, 0.16, 12, 40),
          new THREE.MeshStandardMaterial({
            color: sector.portal,
            emissive: sector.portal,
            emissiveIntensity: 0.95,
            roughness: 0.2,
            metalness: 0.65,
          }),
        );
        const innerRing = new THREE.Mesh(
          new THREE.TorusGeometry(1.75, 0.05, 8, 36),
          new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.55,
          }),
        );
        gate.add(outerRing, innerRing);
        gate.position.set(px, py, -zDist);
        courseGroup.add(gate);
        portals.push({
          mesh: gate,
          outerRing,
          x: px,
          y: py,
          z: zDist,
          radius: 2.25,
          passed: false,
        });

        // Cluster of energy orbs guiding into each portal
        for (let k = -1; k <= 1; k += 1) {
          const orbZ = zDist - 12 - k * 5;
          const orbX = px * (0.6 + k * 0.2);
          const orbY = py + Math.sin(k + i) * 0.45;
          const orb = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.42, 0),
            new THREE.MeshPhysicalMaterial({
              color: 0xf4c87a,
              emissive: 0xf4c87a,
              emissiveIntensity: 0.85,
              roughness: 0.18,
              metalness: 0.45,
              clearcoat: 0.8,
            }),
          );
          orb.position.set(orbX, orbY, -orbZ);
          courseGroup.add(orb);
          orbs.push({ mesh: orb, x: orbX, y: orbY, z: orbZ, collected: false });
        }

        // Moving obstacle gate placed between portals (starts gentle, ramps up!)
        if (i >= 1) {
          const obZ = zDist + 19;
          const isVertical = i % 3 === 0;
          const obW = isVertical ? 5.2 : 1.75;
          const obH = isVertical ? 1.05 : 4.2;
          const obMesh = new THREE.Group();
          const bar = new THREE.Mesh(
            new THREE.BoxGeometry(obW, obH, 0.72),
            new THREE.MeshStandardMaterial({
              color: 0xe86b7d,
              emissive: 0xe86b7d,
              emissiveIntensity: 0.45,
              roughness: 0.34,
              metalness: 0.45,
            }),
          );
          const trim = new THREE.Mesh(
            new THREE.BoxGeometry(obW + 0.12, obH + 0.12, 0.18),
            new THREE.MeshStandardMaterial({
              color: 0xffe4e8,
              roughness: 0.28,
              metalness: 0.72,
            }),
          );
          obMesh.add(bar, trim);
          const baseX = isVertical ? 0 : Math.cos(i * 1.9) * 2.5;
          const baseY = isVertical ? 0.5 : 0.4;
          obMesh.position.set(baseX, baseY, -obZ);
          courseGroup.add(obMesh);
          obstacles.push({
            mesh: obMesh,
            baseX,
            baseY,
            x: baseX,
            y: baseY,
            z: obZ,
            halfW: obW / 2 + 0.45,
            halfH: obH / 2 + 0.35,
            isVertical,
            amp: isVertical ? 1.9 : 2.3 + Math.min(1.5, i * 0.15),
            speed: 1.0 + i * 0.11,
            phase: i * 1.4,
            hit: false,
          });
        }
      }

      // Grand Finish Citadel Gate
      finishGate = new THREE.Group();
      const finOuter = new THREE.Mesh(
        new THREE.TorusGeometry(3.8, 0.32, 16, 48),
        new THREE.MeshStandardMaterial({
          color: 0xd9f27a,
          emissive: 0xd9f27a,
          emissiveIntensity: 1.15,
          roughness: 0.18,
          metalness: 0.75,
        }),
      );
      const finInner = new THREE.Mesh(
        new THREE.TorusGeometry(3.0, 0.12, 12, 48),
        new THREE.MeshStandardMaterial({
          color: 0x7df4d9,
          emissive: 0x7df4d9,
          emissiveIntensity: 0.9,
          roughness: 0.2,
          metalness: 0.7,
        }),
      );
      finishGate.add(finOuter, finInner);
      finishGate.position.set(0, 0.6, -COURSE_LENGTH);
      courseGroup.add(finishGate);
    };

    const pushHud = (force = false) => {
      const now = performance.now();
      if (!force && now - lastHudPush < 90) return;
      lastHudPush = now;
      const sector = getSectorAt(progressZ);
      setHud({
        score,
        portals: portalsHit,
        orbs: orbsCollected,
        combo,
        shields,
        progress: Math.min(100, Math.round((progressZ / COURSE_LENGTH) * 100)),
        sector: sector.name,
        best: Math.max(score, readBestScore()),
      });
    };

    const startGame = () => {
      buildCourse();
      progressZ = 0;
      playerX = 0;
      playerY = 0.5;
      velX = 0;
      velY = 0;
      speedBoostTimer = 0;
      invulnTimer = 0;
      shakePower = 0;
      score = 0;
      portalsHit = 0;
      orbsCollected = 0;
      combo = 0;
      shields = 3;
      trailHistory.forEach((p) => {
        p.x = 0;
        p.y = 0.5;
        p.z = 0;
      });
      runtimePhase = "playing";
      setPhase("playing");
      setBannerMsg("");
      adapter.clear();
      progressStore.dispatch({ type: "game:started", gameId: GAME_ID });
      pushHud(true);
    };

    const togglePause = () => {
      if (runtimePhase === "playing") {
        runtimePhase = "paused";
        setPhase("paused");
      } else if (runtimePhase === "paused") {
        runtimePhase = "playing";
        setPhase("playing");
        lastTime = performance.now();
      }
    };

    const finishRun = (won) => {
      runtimePhase = won ? "victory" : "gameover";
      setPhase(runtimePhase);
      if (won) {
        score += shields * 200;
        playCelebration();
        progressStore.dispatch({
          type: "game:finished",
          gameId: GAME_ID,
          score,
          completed: true,
        });
      } else {
        progressStore.dispatch({
          type: "game:finished",
          gameId: GAME_ID,
          score,
          completed: false,
        });
      }
      pushHud(true);
    };

    apiRef.current = { startGame, togglePause };
    buildCourse();

    // Pointer / touch steering inside the runner viewport
    const onPointerMove = (e) => {
      if (runtimePhase !== "playing") return;
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = (1 - (e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
      adapter.updatePointer(nx, ny);
    };
    const onPointerLeave = () => adapter.releasePointer();

    const onKeyDown = (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        if (runtimePhase === "playing" || runtimePhase === "paused") {
          e.preventDefault();
        }
      }
      if (e.code === "Space" && (runtimePhase === "playing" || runtimePhase === "paused")) {
        togglePause();
        return;
      }
      if (e.code === "KeyP" && (runtimePhase === "playing" || runtimePhase === "paused")) {
        togglePause();
        return;
      }
      adapter.setKey(e.code, true);
    };
    const onKeyUp = (e) => adapter.setKey(e.code, false);

    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerdown", onPointerMove);
    renderer.domElement.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const resize = () => {
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb) {
      const gl = renderer.getContext();
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush?.();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync?.(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : 1;
        if (sync && status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync?.(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const delta = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (runtimePhase === "playing") {
        elapsed += delta;
        const difficulty = Math.min(1, progressZ / COURSE_LENGTH);
        const baseSpeed = 20 + difficulty * 11;
        const boost = speedBoostTimer > 0 ? 10 : 0;
        if (speedBoostTimer > 0) speedBoostTimer = Math.max(0, speedBoostTimer - delta);
        if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - delta);
        if (shakePower > 0) shakePower = Math.max(0, shakePower - delta * 2.6);

        progressZ += (baseSpeed + boost) * delta;

        // Read steering input from modular adapter
        const input = adapter.readInput();
        if (input.mode === "absolute") {
          const tx = input.targetX * CORRIDOR_HALF_W;
          const ty =
            CORRIDOR_MIN_Y +
            ((input.targetY + 1) / 2) * (CORRIDOR_MAX_Y - CORRIDOR_MIN_Y);
          const prevX = playerX;
          const prevY = playerY;
          playerX = THREE.MathUtils.damp(playerX, tx, 9.5, delta);
          playerY = THREE.MathUtils.damp(playerY, ty, 9.5, delta);
          velX = (playerX - prevX) / delta;
          velY = (playerY - prevY) / delta;
        } else if (input.mode === "delta") {
          const moveSpeed = 10.5;
          velX = THREE.MathUtils.damp(velX, input.dx * moveSpeed, 12, delta);
          velY = THREE.MathUtils.damp(velY, input.dy * moveSpeed * 0.85, 12, delta);
          playerX = THREE.MathUtils.clamp(playerX + velX * delta, -CORRIDOR_HALF_W, CORRIDOR_HALF_W);
          playerY = THREE.MathUtils.clamp(playerY + velY * delta, CORRIDOR_MIN_Y, CORRIDOR_MAX_Y);
        } else {
          velX = THREE.MathUtils.damp(velX, 0, 8, delta);
          velY = THREE.MathUtils.damp(velY, 0, 8, delta);
        }

        // Update craft transform & banking
        runner.group.position.set(playerX, playerY, -progressZ);
        runner.group.rotation.z = THREE.MathUtils.damp(
          runner.group.rotation.z,
          THREE.MathUtils.clamp(-velX * 0.055, -0.58, 0.58),
          10,
          delta,
        );
        runner.group.rotation.x = THREE.MathUtils.damp(
          runner.group.rotation.x,
          THREE.MathUtils.clamp(velY * 0.032, -0.32, 0.32),
          10,
          delta,
        );
        runner.thruster.rotation.z += delta * (speedBoostTimer > 0 ? 12 : 4);
        runner.group.visible = invulnTimer <= 0 || Math.floor(elapsed * 16) % 2 === 0;

        // Smooth camera follow + dynamic FOV surge on portal boost
        const targetFov = speedBoostTimer > 0 ? 74 : 62 + difficulty * 4;
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6, delta);
        camera.updateProjectionMatrix();
        const sx = (Math.random() - 0.5) * shakePower * 0.45;
        const sy = (Math.random() - 0.5) * shakePower * 0.45;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, playerX * 0.48, 7, delta) + sx;
        camera.position.y = THREE.MathUtils.damp(camera.position.y, playerY * 0.45 + 2.0, 7, delta) + sy;
        camera.position.z = -progressZ + 7.6;
        camera.lookAt(playerX * 0.3, playerY * 0.35 + 0.35, -progressZ - 14);

        // Sector atmosphere color damping
        const sector = getSectorAt(progressZ);
        _bgColor.setHex(sector.fog);
        scene.background.lerp(_bgColor, 1 - Math.exp(-delta * 1.8));
        scene.fog.color.copy(scene.background);
        hemiLight.color.lerp(_bgColor.setHex(sector.hemiSky), 1 - Math.exp(-delta * 1.8));
        keyLight.color.lerp(_bgColor.setHex(sector.key), 1 - Math.exp(-delta * 1.8));

        // Update trail history
        for (let i = TRAIL_COUNT - 1; i > 0; i -= 1) {
          trailHistory[i].x = trailHistory[i - 1].x;
          trailHistory[i].y = trailHistory[i - 1].y;
          trailHistory[i].z = trailHistory[i - 1].z;
        }
        trailHistory[0].x = playerX;
        trailHistory[0].y = playerY;
        trailHistory[0].z = -progressZ + 0.85;

        // Check portals
        for (const p of portals) {
          p.outerRing.rotation.z += delta * 1.2;
          if (!p.passed && progressZ >= p.z - 0.9 && progressZ <= p.z + 1.8) {
            const dist = Math.hypot(playerX - p.x, playerY - p.y);
            if (dist <= p.radius) {
              p.passed = true;
              portalsHit += 1;
              combo += 1;
              speedBoostTimer = 1.6;
              score += 150 + combo * 25;
              playChime(combo);
              spawnBurst(p.x, p.y, -p.z, 0x7df4d9, 18);
              setBannerMsg(`Portal Surge! +${150 + combo * 25}`);
              pushHud(true);
            }
          }
        }

        // Check orbs
        for (const orb of orbs) {
          if (orb.collected) continue;
          orb.mesh.rotation.y += delta * 2.5;
          orb.mesh.position.y = orb.y + Math.sin(elapsed * 3.2 + orb.z * 0.2) * 0.16;
          if (Math.abs(progressZ - orb.z) < 1.35) {
            const d = Math.hypot(playerX - orb.x, playerY - orb.mesh.position.y);
            if (d < 1.25) {
              orb.collected = true;
              orb.mesh.visible = false;
              orbsCollected += 1;
              score += 50;
              playSelect();
              spawnBurst(orb.x, orb.mesh.position.y, -orb.z, 0xf4c87a, 8);
              pushHud();
            }
          }
        }

        // Animate & check moving obstacles
        for (const ob of obstacles) {
          const offset = Math.sin(elapsed * ob.speed + ob.phase) * ob.amp;
          if (ob.isVertical) {
            ob.y = THREE.MathUtils.clamp(ob.baseY + offset, CORRIDOR_MIN_Y + 0.5, CORRIDOR_MAX_Y - 0.4);
            ob.mesh.position.y = ob.y;
          } else {
            ob.x = THREE.MathUtils.clamp(ob.baseX + offset, -CORRIDOR_HALF_W + 0.6, CORRIDOR_HALF_W - 0.6);
            ob.mesh.position.x = ob.x;
          }

          if (!ob.hit && invulnTimer <= 0 && Math.abs(progressZ - ob.z) < 1.05) {
            if (
              Math.abs(playerX - ob.x) < ob.halfW &&
              Math.abs(playerY - ob.y) < ob.halfH
            ) {
              ob.hit = true;
              shields -= 1;
              combo = 0;
              invulnTimer = 1.4;
              shakePower = 1.0;
              playBounce();
              spawnBurst(playerX, playerY, -progressZ, 0xe86b7d, 20);
              setBannerMsg(shields > 0 ? "Shield hit — dodge the next gate!" : "Shields depleted!");
              pushHud(true);
              if (shields <= 0) {
                finishRun(false);
              }
            }
          }
        }

        if (finishGate) {
          finishGate.rotation.z += delta * 0.9;
        }
        if (progressZ >= COURSE_LENGTH) {
          finishRun(true);
        }

        pushHud();
      } else if (runtimePhase === "idle") {
        // Gentle preview orbit while on Start overlay
        elapsed += delta;
        runner.group.position.set(Math.sin(elapsed * 0.9) * 1.4, 0.55 + Math.cos(elapsed * 1.2) * 0.35, 0);
        runner.group.rotation.z = -Math.cos(elapsed * 0.9) * 0.22;
        camera.position.set(Math.sin(elapsed * 0.28) * 1.6, 2.35, 7.6);
        camera.lookAt(0, 0.5, -16);
      }

      // Gently bob floating sky islands
      for (const isl of islandsGroup.children) {
        isl.position.y = isl.userData.baseY + Math.sin(elapsed * 0.8 + isl.userData.phase) * 0.35;
      }

      // Update trail instances
      for (let i = 0; i < TRAIL_COUNT; i += 1) {
        const pt = trailHistory[i];
        const fade = 1 - i / TRAIL_COUNT;
        _dummy.position.set(pt.x, pt.y, pt.z);
        _dummy.scale.setScalar(fade * (speedBoostTimer > 0 ? 1.55 : 0.95));
        _dummy.rotation.set(elapsed * 2, i * 0.5, 0);
        _dummy.updateMatrix();
        trailMesh.setMatrixAt(i, _dummy.matrix);
      }
      trailMesh.instanceMatrix.needsUpdate = true;

      // Update burst particles
      for (let i = 0; i < BURST_MAX; i += 1) {
        const pt = particles[i];
        if (!pt.active) {
          _dummy.position.set(0, -999, 0);
          _dummy.scale.setScalar(0.001);
        } else {
          pt.life -= delta;
          if (pt.life <= 0) {
            pt.active = false;
            _dummy.position.set(0, -999, 0);
            _dummy.scale.setScalar(0.001);
          } else {
            pt.x += pt.vx * delta;
            pt.y += pt.vy * delta;
            pt.z += pt.vz * delta;
            _dummy.position.set(pt.x, pt.y, pt.z);
            _dummy.scale.setScalar((pt.life / pt.maxLife) * 1.2);
          }
        }
        _dummy.updateMatrix();
        burstMesh.setMatrixAt(i, _dummy.matrix);
      }
      burstMesh.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (!isSoftwareGl) renderer.compile(scene, camera);
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerdown", onPointerMove);
      renderer.domElement.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      apiRef.current = null;
      disposeObj(scene);
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [externalInputRef]);

  return (
    <div className="portal-runner-stage" aria-label="Portal Runner 3D obstacle course">
      <div className="portal-runner-mount" ref={hostRef} />

      {/* Live top-center compact telemetry during gameplay */}
      {(phase === "playing" || phase === "paused") && (
        <div className="pr-hud" aria-live="polite">
          <div>
            <span>Score</span>
            <strong>{hud.score}</strong>
          </div>
          <div>
            <span>Portals</span>
            <strong>{hud.portals}/{TOTAL_PORTALS}</strong>
          </div>
          <div>
            <span>Orbs</span>
            <strong>{hud.orbs}</strong>
          </div>
          <div>
            <span>Shields</span>
            <strong>{hud.shields}/3</strong>
          </div>
          <div>
            <span>Sector</span>
            <strong>{hud.sector}</strong>
          </div>
          <button
            type="button"
            className="pr-hud-btn"
            onClick={() => apiRef.current?.togglePause()}
          >
            {phase === "paused" ? "Resume" : "Pause"}
          </button>
        </div>
      )}

      {(phase === "playing" || phase === "paused") && (
        <div className="pr-progress-track" aria-hidden="true">
          <div className="pr-progress-fill" style={{ width: `${hud.progress}%` }} />
        </div>
      )}

      {phase === "playing" && bannerMsg && (
        <div className="pr-callout" role="status">{bannerMsg}</div>
      )}

      {phase === "idle" && (
        <div className="pr-overlay">
          <p className="pr-kicker">3D Gesture Playground · 12 Portals · 4 Sectors</p>
          <h2>Portal Runner</h2>
          <p className="pr-desc">
            Fly your glider through glowing sky portals, collect golden energy
            orbs, dodge sweeping barriers, and race from Emerald Isles to the
            Citadel Gate.
          </p>
          <p className="pr-controls">
            Mouse / Touch glide · WASD / Arrow Keys · Space to pause
          </p>
          <div className="pr-overlay-actions">
            <button
              type="button"
              className="universe-btn universe-btn--primary"
              onClick={() => {
                playSelect();
                apiRef.current?.startGame();
              }}
            >
              Launch run
            </button>
            <span className="pr-best">Best: {hud.best}</span>
          </div>
        </div>
      )}

      {phase === "paused" && (
        <div className="pr-overlay">
          <p className="pr-kicker">Run paused</p>
          <h2>Catch your breath</h2>
          <p className="pr-desc">
            {hud.progress}% through {hud.sector} · Score {hud.score}
          </p>
          <div className="pr-overlay-actions">
            <button
              type="button"
              className="universe-btn universe-btn--primary"
              onClick={() => apiRef.current?.togglePause()}
            >
              Resume
            </button>
            <button
              type="button"
              className="universe-btn universe-btn--ghost-light"
              onClick={() => apiRef.current?.startGame()}
            >
              Restart
            </button>
          </div>
        </div>
      )}

      {(phase === "gameover" || phase === "victory") && (
        <div className="pr-overlay">
          <p className="pr-kicker">
            {phase === "victory" ? "Course Complete" : "Run Ended"}
          </p>
          <h2>{phase === "victory" ? "Citadel Gate cleared!" : "Shields down"}</h2>
          <p className="pr-desc">
            Score <strong>{hud.score}</strong> · Best <strong>{hud.best}</strong> ·{" "}
            {hud.portals}/{TOTAL_PORTALS} portals · {hud.orbs} orbs
          </p>
          <div className="pr-overlay-actions">
            <button
              type="button"
              className="universe-btn universe-btn--primary"
              onClick={() => apiRef.current?.startGame()}
            >
              Play again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
