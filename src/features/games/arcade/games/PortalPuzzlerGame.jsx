import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { progressStore } from "../../../../shared/progress/progressStore.mjs";
import {
  playBounce,
  playCelebration,
  playLantern,
  playSelect,
} from "../../../../shared/audio/soundEngine";

const CHAMBERS = [
  {
    name: "Linked Gate",
    size: 7,
    spawn: [1, 5],
    goal: [5, 1],
    walls: [[3, 0], [3, 1], [3, 2], [3, 3], [3, 4], [3, 5], [3, 6]],
    portals: [
      { a: [1, 2], b: [5, 5], colorA: 0x4ea8ff, colorB: 0xf2b552 },
    ],
    cubes: [[5, 3]],
    switches: [[5, 2]],
  },
  {
    name: "Twin Conduit",
    size: 7,
    spawn: [0, 3],
    goal: [6, 3],
    walls: [[2, 0], [2, 1], [2, 5], [2, 6], [4, 2], [4, 3], [4, 4]],
    portals: [
      { a: [1, 1], b: [5, 5], colorA: 0x4ea8ff, colorB: 0xf2b552 },
    ],
    cubes: [[1, 4], [5, 1]],
    switches: [[2, 3], [5, 2]],
  },
  {
    name: "Prism Vault",
    size: 7,
    spawn: [0, 6],
    goal: [6, 0],
    walls: [[2, 2], [2, 3], [2, 4], [4, 2], [4, 3], [4, 4]],
    portals: [
      { a: [0, 1], b: [6, 5], colorA: 0x4ea8ff, colorB: 0xf2b552 },
    ],
    cubes: [[3, 5], [3, 1]],
    switches: [[1, 3], [5, 3]],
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

export default function PortalPuzzlerGame({ restartSignal }) {
  const mountRef = useRef(null);
  const actionsRef = useRef(null);
  const [hud, setHud] = useState({
    phase: "ready", // ready | playing | won
    chamber: 1,
    chamberName: CHAMBERS[0].name,
    moves: 0,
    powered: 0,
    totalSwitches: CHAMBERS[0].switches.length,
    exitOpen: false,
    message: "Push glowing cubes onto floor switches and step through blue/amber portals to unlock the shrine.",
  });

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return undefined;

    const isSoftwareGl = detectSoftwareGl();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1b1a30);
    scene.fog = new THREE.Fog(0x1b1a30, 14, 42);

    const width = host.clientWidth || 720;
    const height = host.clientHeight || 420;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    camera.position.set(0, 9.6, 8.8);
    camera.lookAt(0, 0.2, 0.3);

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
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    host.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xc2b8f5, 0x1d1a33, 1.3));
    const key = new THREE.DirectionalLight(0xffead2, 2.0);
    key.position.set(6, 12, 8);
    scene.add(key);

    const roomGroup = new THREE.Group();
    scene.add(roomGroup);

    const toWorld = (gx, gz, size = 7) => ({
      x: (gx - (size - 1) / 2) * 1.25,
      z: (gz - (size - 1) / 2) * 1.25,
    });

    const st = {
      phase: "ready",
      idx: 0,
      moves: 0,
      player: [0, 0],
      cubes: [],
      walls: new Set(),
      switches: [],
      portals: [],
      goal: [0, 0],
      playerMesh: null,
      cubeMeshes: [],
      switchMeshes: [],
      portalMeshes: [],
      beamLines: [],
      goalMesh: null,
      exitOpen: false,
    };

    const disposeGroup = (group) => {
      while (group.children.length > 0) {
        const c = group.children[0];
        group.remove(c);
        c.traverse((n) => {
          if (n.isMesh || n.isLine) {
            n.geometry?.dispose();
            if (Array.isArray(n.material)) n.material.forEach((m) => m.dispose());
            else n.material?.dispose();
          }
        });
      }
    };

    const refreshPowerState = () => {
      let powered = 0;
      st.switches.forEach(([sx, sz], i) => {
        const active = st.cubes.some(([cx, cz]) => cx === sx && cz === sz);
        if (active) powered += 1;
        const sm = st.switchMeshes[i];
        if (sm) {
          sm.material.color.setHex(active ? 0xd9f27a : 0x5c537e);
          sm.material.emissive.setHex(active ? 0x6ea620 : 0x221c38);
        }
        const beam = st.beamLines[i];
        if (beam) beam.material.color.setHex(active ? 0xd9f27a : 0x453b6b);
      });
      st.exitOpen = powered === st.switches.length;
      if (st.goalMesh) {
        st.goalMesh.userData.ring.material.color.setHex(st.exitOpen ? 0x5ee6b5 : 0x7c7596);
        st.goalMesh.userData.ring.material.emissive.setHex(st.exitOpen ? 0x1e9c74 : 0x241e36);
        st.goalMesh.userData.core.visible = st.exitOpen;
      }
      setHud((h) => ({
        ...h,
        chamber: st.idx + 1,
        chamberName: CHAMBERS[st.idx].name,
        moves: st.moves,
        powered,
        totalSwitches: st.switches.length,
        exitOpen: st.exitOpen,
        phase: st.phase,
        message: st.exitOpen
          ? "Energy beam locked! Step into the emerald exit shrine."
          : `Activate ${st.switches.length - powered} more switch${st.switches.length - powered === 1 ? "" : "es"} using the cubes & portals.`,
      }));
    };

    const loadChamber = (idx) => {
      disposeGroup(roomGroup);
      const spec = CHAMBERS[idx] ?? CHAMBERS[0];
      st.idx = idx;
      st.player = [...spec.spawn];
      st.cubes = spec.cubes.map((c) => [...c]);
      st.walls = new Set(spec.walls.map(([x, z]) => `${x},${z}`));
      st.switches = spec.switches.map((s) => [...s]);
      st.portals = spec.portals;
      st.goal = [...spec.goal];
      st.switchMeshes = [];
      st.cubeMeshes = [];
      st.portalMeshes = [];
      st.beamLines = [];

      // Tiled floor
      const tileGeo = new THREE.BoxGeometry(1.18, 0.2, 1.18);
      for (let gx = 0; gx < spec.size; gx += 1) {
        for (let gz = 0; gz < spec.size; gz += 1) {
          const p = toWorld(gx, gz, spec.size);
          const tile = new THREE.Mesh(
            tileGeo,
            new THREE.MeshStandardMaterial({
              color: (gx + gz) % 2 === 0 ? 0x2d2b49 : 0x25233d,
              roughness: 0.72,
              metalness: 0.15,
            }),
          );
          tile.position.set(p.x, -0.1, p.z);
          roomGroup.add(tile);
        }
      }

      // Walls
      const wallGeo = new THREE.BoxGeometry(1.16, 1.05, 1.16);
      const wallMat = new THREE.MeshStandardMaterial({
        color: 0x45406b,
        roughness: 0.45,
        metalness: 0.3,
      });
      spec.walls.forEach(([wx, wz]) => {
        const p = toWorld(wx, wz, spec.size);
        const w = new THREE.Mesh(wallGeo, wallMat);
        w.position.set(p.x, 0.52, p.z);
        roomGroup.add(w);
      });

      // Goal shrine
      const gp = toWorld(spec.goal[0], spec.goal[1], spec.size);
      const goalGrp = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.08, 12, 28),
        new THREE.MeshStandardMaterial({
          color: 0x7c7596,
          emissive: 0x241e36,
          emissiveIntensity: 0.8,
          roughness: 0.25,
          metalness: 0.7,
        }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.08;
      goalGrp.add(ring);
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        new THREE.MeshBasicMaterial({ color: 0xd9f27a }),
      );
      core.position.y = 0.72;
      core.visible = false;
      goalGrp.add(core);
      goalGrp.position.set(gp.x, 0, gp.z);
      goalGrp.userData = { ring, core };
      roomGroup.add(goalGrp);
      st.goalMesh = goalGrp;

      // Pressure switches + laser beams to exit
      spec.switches.forEach(([sx, sz]) => {
        const sp = toWorld(sx, sz, spec.size);
        const sw = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.46, 0.1, 20),
          new THREE.MeshStandardMaterial({
            color: 0x5c537e,
            emissive: 0x221c38,
            emissiveIntensity: 0.85,
            roughness: 0.3,
            metalness: 0.5,
          }),
        );
        sw.position.set(sp.x, 0.05, sp.z);
        roomGroup.add(sw);
        st.switchMeshes.push(sw);

        const beamGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(sp.x, 0.18, sp.z),
          new THREE.Vector3(gp.x, 0.55, gp.z),
        ]);
        const beam = new THREE.Line(
          beamGeo,
          new THREE.LineBasicMaterial({ color: 0x453b6b, transparent: true, opacity: 0.8 }),
        );
        roomGroup.add(beam);
        st.beamLines.push(beam);
      });

      // Linked portals
      spec.portals.forEach((pair) => {
        [
          { cell: pair.a, color: pair.colorA },
          { cell: pair.b, color: pair.colorB },
        ].forEach(({ cell, color }) => {
          const pp = toWorld(cell[0], cell[1], spec.size);
          const pMesh = new THREE.Mesh(
            new THREE.TorusGeometry(0.46, 0.09, 10, 28),
            new THREE.MeshStandardMaterial({
              color,
              emissive: color,
              emissiveIntensity: 0.85,
              roughness: 0.2,
              metalness: 0.6,
            }),
          );
          pMesh.position.set(pp.x, 0.52, pp.z);
          roomGroup.add(pMesh);
          st.portalMeshes.push(pMesh);
        });
      });

      // Movable energy cubes
      st.cubes.forEach(([cx, cz]) => {
        const cp = toWorld(cx, cz, spec.size);
        const cube = new THREE.Mesh(
          new THREE.BoxGeometry(0.84, 0.84, 0.84),
          new THREE.MeshStandardMaterial({
            color: 0xf2c879,
            emissive: 0x996518,
            emissiveIntensity: 0.35,
            roughness: 0.22,
            metalness: 0.72,
          }),
        );
        cube.position.set(cp.x, 0.44, cp.z);
        roomGroup.add(cube);
        st.cubeMeshes.push(cube);
      });

      // Player sphere-bot
      const pl = toWorld(st.player[0], st.player[1], spec.size);
      const pm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.28, 0.42, 8, 16),
        new THREE.MeshStandardMaterial({
          color: 0x91d8bd,
          emissive: 0x2a7a60,
          emissiveIntensity: 0.45,
          roughness: 0.25,
          metalness: 0.4,
        }),
      );
      pm.position.set(pl.x, 0.52, pl.z);
      roomGroup.add(pm);
      st.playerMesh = pm;

      refreshPowerState();
    };

    const warpIfPortal = (coord) => {
      for (const pair of st.portals) {
        if (coord[0] === pair.a[0] && coord[1] === pair.a[1]) return [...pair.b];
        if (coord[0] === pair.b[0] && coord[1] === pair.b[1]) return [...pair.a];
      }
      return coord;
    };

    const tryStep = (dx, dz) => {
      if (st.phase !== "playing") return;
      const spec = CHAMBERS[st.idx];
      const nx = st.player[0] + dx;
      const nz = st.player[1] + dz;
      if (nx < 0 || nx >= spec.size || nz < 0 || nz >= spec.size) return;
      if (st.walls.has(`${nx},${nz}`)) {
        playBounce();
        return;
      }

      const cubeIdx = st.cubes.findIndex(([cx, cz]) => cx === nx && cz === nz);
      if (cubeIdx !== -1) {
        const bx = nx + dx;
        const bz = nz + dz;
        if (
          bx < 0 ||
          bx >= spec.size ||
          bz < 0 ||
          bz >= spec.size ||
          st.walls.has(`${bx},${bz}`) ||
          st.cubes.some(([cx, cz]) => cx === bx && cz === bz)
        ) {
          playBounce();
          return;
        }
        const warpedCube = warpIfPortal([bx, bz]);
        st.cubes[cubeIdx] = warpedCube;
        playLantern(2);
      }

      const warpedPlayer = warpIfPortal([nx, nz]);
      st.player = warpedPlayer;
      st.moves += 1;
      playSelect();
      refreshPowerState();

      if (
        st.exitOpen &&
        st.player[0] === st.goal[0] &&
        st.player[1] === st.goal[1]
      ) {
        playCelebration();
        if (st.idx + 1 < CHAMBERS.length) {
          loadChamber(st.idx + 1);
        } else {
          st.phase = "won";
          const score = Math.max(200, 1200 - st.moves * 12);
          progressStore.dispatch({ type: "game:completed", gameId: "portal-puzzler", score });
          setHud((h) => ({
            ...h,
            phase: "won",
            message: `All 3 spatial chambers solved in ${st.moves} moves! Score: ${score}.`,
          }));
        }
      }
    };

    const startNew = () => {
      st.phase = "playing";
      st.moves = 0;
      progressStore.dispatch({ type: "game:started", gameId: "portal-puzzler" });
      loadChamber(0);
    };

    actionsRef.current = {
      start: startNew,
      move: tryStep,
      resetChamber: () => loadChamber(st.idx),
    };

    loadChamber(0);

    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a") {
        e.preventDefault();
        tryStep(-1, 0);
      } else if (k === "arrowright" || k === "d") {
        e.preventDefault();
        tryStep(1, 0);
      } else if (k === "arrowup" || k === "w") {
        e.preventDefault();
        tryStep(0, -1);
      } else if (k === "arrowdown" || k === "s") {
        e.preventDefault();
        tryStep(0, 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    const resize = () => {
      const w = host.clientWidth || 720;
      const h = host.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(host);
    else window.addEventListener("resize", resize);

    const timer = new THREE.Timer();
    timer.connect(document);
    let rafId = 0;

    const tick = (ts) => {
      rafId = requestAnimationFrame(tick);
      timer.update(ts);
      const dt = Math.min(timer.getDelta(), 0.04);
      const elapsed = timer.getElapsed();
      const spec = CHAMBERS[st.idx];

      if (st.playerMesh) {
        const target = toWorld(st.player[0], st.player[1], spec.size);
        st.playerMesh.position.x = THREE.MathUtils.damp(st.playerMesh.position.x, target.x, 14, dt);
        st.playerMesh.position.z = THREE.MathUtils.damp(st.playerMesh.position.z, target.z, 14, dt);
        st.playerMesh.position.y = 0.52 + Math.sin(elapsed * 4.2) * 0.04;
      }

      st.cubeMeshes.forEach((cm, i) => {
        const target = toWorld(st.cubes[i][0], st.cubes[i][1], spec.size);
        cm.position.x = THREE.MathUtils.damp(cm.position.x, target.x, 14, dt);
        cm.position.z = THREE.MathUtils.damp(cm.position.z, target.z, 14, dt);
      });

      st.portalMeshes.forEach((pm, idx) => {
        pm.rotation.y = elapsed * (idx % 2 === 0 ? 1.5 : -1.5);
      });

      if (st.goalMesh?.userData.core) {
        st.goalMesh.userData.core.rotation.y = elapsed * 2.4;
      }

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      timer.dispose();
      window.removeEventListener("keydown", onKeyDown);
      if (ro) ro.disconnect();
      else window.removeEventListener("resize", resize);
      disposeGroup(roomGroup);
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, []);

  useEffect(() => {
    if (restartSignal > 0) actionsRef.current?.start();
  }, [restartSignal]);

  return (
    <div className="g3d-shell">
      <div className="arcade-hud-strip">
        <div>
          <span>Chamber</span>
          <strong>
            {hud.chamber}/{CHAMBERS.length}
          </strong>
        </div>
        <div>
          <span>Moves</span>
          <strong>{hud.moves}</strong>
        </div>
        <div>
          <span>Switches</span>
          <strong>
            {hud.powered}/{hud.totalSwitches}
          </strong>
        </div>
        <button
          type="button"
          className="arcade-ghost-btn"
          onClick={() => actionsRef.current?.resetChamber()}
        >
          Reset room
        </button>
      </div>

      <p className="arcade-status-line" role="status" aria-live="polite">
        {hud.message}
      </p>

      <div className="g3d-viewport">
        <div ref={mountRef} className="g3d-canvas-host" aria-label="Portal Puzzler 3D chamber" />
        {hud.phase !== "playing" ? (
          <div className="canvas-overlay">
            <h2>{hud.phase === "ready" ? "Portal Puzzler" : "All Chambers Solved!"}</h2>
            <p>{hud.message}</p>
            <button
              type="button"
              className="universe-btn universe-btn--primary"
              onClick={() => actionsRef.current?.start()}
            >
              {hud.phase === "ready" ? "Enter chamber" : "Replay chambers"}
            </button>
          </div>
        ) : null}
      </div>

      <div className="arcade-dpad" aria-label="Portal Puzzler movement">
        <button type="button" className="dpad-up" aria-label="Up" onClick={() => actionsRef.current?.move(0, -1)}>
          ↑
        </button>
        <button type="button" className="dpad-left" aria-label="Left" onClick={() => actionsRef.current?.move(-1, 0)}>
          ←
        </button>
        <button type="button" className="dpad-down" aria-label="Down" onClick={() => actionsRef.current?.move(0, 1)}>
          ↓
        </button>
        <button type="button" className="dpad-right" aria-label="Right" onClick={() => actionsRef.current?.move(1, 0)}>
          →
        </button>
      </div>
    </div>
  );
}
