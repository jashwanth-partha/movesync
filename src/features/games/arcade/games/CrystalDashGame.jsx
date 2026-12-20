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

const LANE_X = [-2.6, 0, 2.6];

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

export default function CrystalDashGame({ restartSignal }) {
  const mountRef = useRef(null);
  const actionsRef = useRef(null);
  const [hud, setHud] = useState({
    phase: "ready", // ready | playing | over
    score: 0,
    crystals: 0,
    shields: 3,
    zone: "Emerald Skyway",
    speedPct: 100,
  });

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return undefined;

    const isSoftwareGl = detectSoftwareGl();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x162f2c);
    scene.fog = new THREE.Fog(0x162f2c, 16, 68);

    const width = host.clientWidth || 720;
    const height = host.clientHeight || 420;
    const camera = new THREE.PerspectiveCamera(56, width / height, 0.1, 120);
    camera.position.set(0, 4.4, 8.6);
    camera.lookAt(0, 1.0, -10);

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

    const hemi = new THREE.HemisphereLight(0xbcefe2, 0x152725, 1.25);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffe7c4, 2.1);
    sun.position.set(6, 12, 8);
    scene.add(sun);

    // Floating skyway track segments
    const trackGroup = new THREE.Group();
    const deckGeo = new THREE.BoxGeometry(8.6, 0.45, 90);
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x203e3a,
      roughness: 0.55,
      metalness: 0.25,
    });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.set(0, -0.25, -34);
    trackGroup.add(deck);

    // Lane divider stripes
    const stripeGeo = new THREE.BoxGeometry(0.08, 0.05, 90);
    const stripeMat = new THREE.MeshBasicMaterial({
      color: 0x91d8bd,
      transparent: true,
      opacity: 0.5,
    });
    [-1.3, 1.3].forEach((x) => {
      const s = new THREE.Mesh(stripeGeo, stripeMat);
      s.position.set(x, 0.01, -34);
      trackGroup.add(s);
    });

    // Edge guard crystals
    const archGeo = new THREE.TorusGeometry(4.8, 0.14, 8, 28, Math.PI);
    const archMat = new THREE.MeshStandardMaterial({
      color: 0xd9f27a,
      emissive: 0x456e18,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.7,
    });
    const arches = [];
    for (let i = 0; i < 6; i += 1) {
      const arch = new THREE.Mesh(archGeo, archMat);
      arch.position.set(0, -0.1, -i * 15 - 8);
      trackGroup.add(arch);
      arches.push(arch);
    }
    scene.add(trackGroup);

    // Composite runner craft (3-part PBR)
    const runner = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 1.35, 6),
      new THREE.MeshStandardMaterial({
        color: 0xd9f27a,
        roughness: 0.25,
        metalness: 0.6,
      }),
    );
    hull.rotation.x = -Math.PI / 2;
    hull.position.y = 0.55;
    runner.add(hull);
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.14, 0.55),
      new THREE.MeshStandardMaterial({
        color: 0xf0b5c4,
        roughness: 0.3,
        metalness: 0.45,
      }),
    );
    wing.position.set(0, 0.45, 0.25);
    runner.add(wing);
    const thruster = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0x91f0d3 }),
    );
    thruster.position.set(0, 0.5, 0.68);
    runner.add(thruster);
    scene.add(runner);

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    const obstacleGeo = new THREE.BoxGeometry(1.85, 1.35, 0.9);
    const obstacleMat = new THREE.MeshStandardMaterial({
      color: 0xe86c7c,
      emissive: 0x8a1c30,
      emissiveIntensity: 0.7,
      roughness: 0.3,
      metalness: 0.4,
    });
    const crystalGeo = new THREE.OctahedronGeometry(0.46, 0);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x88f7e2,
      emissive: 0x20a896,
      emissiveIntensity: 0.85,
      roughness: 0.12,
      metalness: 0.8,
    });

    const st = {
      phase: "ready",
      lane: 1,
      x: 0,
      y: 0,
      vy: 0,
      speed: 17,
      distance: 0,
      score: 0,
      crystals: 0,
      shields: 3,
      spawnTimer: 0,
      hitFlash: 0,
      entities: [],
    };

    const clearEntities = () => {
      st.entities.forEach((e) => dynamicGroup.remove(e.mesh));
      st.entities = [];
    };

    const spawnWave = () => {
      const safeLane = Math.floor(Math.random() * 3);
      const countObs = st.distance > 180 ? (Math.random() < 0.55 ? 2 : 1) : 1;
      const lanes = [0, 1, 2];
      const used = new Set();

      for (let i = 0; i < countObs; i += 1) {
        const candidates = lanes.filter((l) => l !== safeLane && !used.has(l));
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        if (pick === undefined) break;
        used.add(pick);
        const mesh = new THREE.Mesh(obstacleGeo, obstacleMat);
        mesh.position.set(LANE_X[pick], 0.68, -62);
        dynamicGroup.add(mesh);
        st.entities.push({ kind: "obstacle", lane: pick, z: -62, mesh, hit: false });
      }

      // Place a crystal line in the safe lane
      const mesh = new THREE.Mesh(crystalGeo, crystalMat);
      mesh.position.set(LANE_X[safeLane], 0.9, -62);
      dynamicGroup.add(mesh);
      st.entities.push({ kind: "crystal", lane: safeLane, z: -62, mesh, hit: false });
    };

    const resetGame = (startNow = false) => {
      clearEntities();
      st.phase = startNow ? "playing" : "ready";
      st.lane = 1;
      st.x = 0;
      st.y = 0;
      st.vy = 0;
      st.speed = 17;
      st.distance = 0;
      st.score = 0;
      st.crystals = 0;
      st.shields = 3;
      st.spawnTimer = 0.25;
      st.hitFlash = 0;
      scene.background.setHex(0x162f2c);
      scene.fog.color.setHex(0x162f2c);
      if (startNow) {
        progressStore.dispatch({ type: "game:started", gameId: "crystal-dash" });
      }
      setHud({
        phase: st.phase,
        score: 0,
        crystals: 0,
        shields: 3,
        zone: "Emerald Skyway",
        speedPct: 100,
      });
    };

    const shiftLane = (dir) => {
      if (st.phase !== "playing") return;
      st.lane = THREE.MathUtils.clamp(st.lane + dir, 0, 2);
      playSelect();
    };

    const jump = () => {
      if (st.phase !== "playing") return;
      if (st.y <= 0.08) {
        st.vy = 10.6;
        playBounce();
      }
    };

    actionsRef.current = {
      start: () => resetGame(true),
      left: () => shiftLane(-1),
      right: () => shiftLane(1),
      jump,
    };

    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a") {
        e.preventDefault();
        shiftLane(-1);
      } else if (k === "arrowright" || k === "d") {
        e.preventDefault();
        shiftLane(1);
      } else if (k === "arrowup" || k === "w" || e.code === "Space") {
        e.preventDefault();
        if (st.phase !== "playing") resetGame(true);
        else jump();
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

      if (st.phase === "playing") {
        st.speed = Math.min(34, 17 + st.distance * 0.018);
        st.distance += st.speed * dt;
        st.score = Math.floor(st.distance * 0.5) + st.crystals * 25;

        // Zone color shifts as player unlocks new distances
        let zone = "Emerald Skyway";
        let bgHex = 0x162f2c;
        if (st.distance > 380) {
          zone = "Solar Horizon";
          bgHex = 0x3b2a22;
        } else if (st.distance > 180) {
          zone = "Twilight Vault";
          bgHex = 0x202242;
        }
        scene.background.lerp(new THREE.Color(bgHex), Math.min(1, dt * 1.4));
        scene.fog.color.copy(scene.background);

        st.spawnTimer -= dt;
        if (st.spawnTimer <= 0) {
          spawnWave();
          st.spawnTimer = Math.max(0.55, 1.15 - st.distance * 0.0012);
        }

        arches.forEach((arch) => {
          arch.position.z += st.speed * dt;
          if (arch.position.z > 10) arch.position.z -= 90;
        });

        st.entities = st.entities.filter((ent) => {
          ent.z += st.speed * dt;
          ent.mesh.position.z = ent.z;
          if (ent.kind === "crystal") {
            ent.mesh.rotation.y = elapsed * 3.1;
            ent.mesh.position.y = 0.95 + Math.sin(elapsed * 4 + ent.z) * 0.16;
          }

          if (!ent.hit && Math.abs(ent.z) < 0.95 && Math.abs(st.x - LANE_X[ent.lane]) < 1.15) {
            if (ent.kind === "crystal" && st.y < 2.2) {
              ent.hit = true;
              st.crystals += 1;
              playLantern(Math.min(7, 1 + (st.crystals % 6)));
              dynamicGroup.remove(ent.mesh);
              progressStore.dispatch({ type: "score:changed", gameId: "crystal-dash", score: st.score });
              return false;
            }
            if (ent.kind === "obstacle" && st.y < 1.08) {
              ent.hit = true;
              st.shields -= 1;
              st.hitFlash = 0.4;
              playBounce();
              dynamicGroup.remove(ent.mesh);
              if (st.shields <= 0) {
                st.phase = "over";
                playCelebration();
                progressStore.dispatch({ type: "game:completed", gameId: "crystal-dash", score: st.score });
              }
              return false;
            }
          }

          if (ent.z > 12) {
            dynamicGroup.remove(ent.mesh);
            return false;
          }
          return true;
        });

        setHud({
          phase: st.phase,
          score: st.score,
          crystals: st.crystals,
          shields: st.shields,
          zone,
          speedPct: Math.round((st.speed / 17) * 100),
        });
      }

      // Runner physics & banking
      st.x = THREE.MathUtils.damp(st.x, LANE_X[st.lane], 12, dt);
      st.vy -= 26 * dt;
      st.y += st.vy * dt;
      if (st.y < 0) {
        st.y = 0;
        st.vy = 0;
      }
      runner.position.set(st.x, st.y, 0);
      runner.rotation.z = THREE.MathUtils.damp(runner.rotation.z, (st.x - LANE_X[st.lane]) * 0.25, 10, dt);
      thruster.scale.setScalar(0.88 + Math.sin(elapsed * 26) * 0.22);

      if (st.hitFlash > 0) {
        st.hitFlash -= dt;
        camera.position.x = (Math.random() - 0.5) * 0.28;
      } else {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, st.x * 0.28, 6, dt);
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
      clearEntities();
      deckGeo.dispose();
      deckMat.dispose();
      stripeGeo.dispose();
      stripeMat.dispose();
      archGeo.dispose();
      archMat.dispose();
      obstacleGeo.dispose();
      obstacleMat.dispose();
      crystalGeo.dispose();
      crystalMat.dispose();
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
          <span>Zone</span>
          <strong>{hud.zone}</strong>
        </div>
        <div>
          <span>Score</span>
          <strong>{hud.score}</strong>
        </div>
        <div>
          <span>Crystals</span>
          <strong>{hud.crystals}</strong>
        </div>
        <div>
          <span>Shields</span>
          <strong>{hud.shields}</strong>
        </div>
      </div>

      <div className="g3d-viewport">
        <div ref={mountRef} className="g3d-canvas-host" aria-label="Crystal Dash 3D skyway" />
        {hud.phase !== "playing" ? (
          <div className="canvas-overlay">
            <h2>{hud.phase === "ready" ? "Crystal Dash" : "Run Complete"}</h2>
            <p>
              {hud.phase === "ready"
                ? "Weave across three floating lanes, jump crimson barriers, and chain aqua crystals to unlock Twilight & Solar zones."
                : `Final score: ${hud.score} · ${hud.crystals} crystals collected (${hud.speedPct}% top pace).`}
            </p>
            <button
              type="button"
              className="universe-btn universe-btn--primary"
              onClick={() => actionsRef.current?.start()}
            >
              {hud.phase === "ready" ? "Start dash" : "Dash again"}
            </button>
          </div>
        ) : null}
      </div>

      <div className="g3d-controls">
        <button type="button" className="arcade-ghost-btn" onClick={() => actionsRef.current?.left()}>
          ← Left Lane
        </button>
        <button type="button" className="universe-btn universe-btn--primary" onClick={() => actionsRef.current?.jump()}>
          Jump (Space)
        </button>
        <button type="button" className="arcade-ghost-btn" onClick={() => actionsRef.current?.right()}>
          Right Lane →
        </button>
      </div>
    </div>
  );
}
