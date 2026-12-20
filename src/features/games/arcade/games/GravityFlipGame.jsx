import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { progressStore } from "../../../../shared/progress/progressStore.mjs";
import {
  playBounce,
  playCelebration,
  playLantern,
  playSelect,
} from "../../../../shared/audio/soundEngine";

const LEVELS = [
  {
    name: "Skyline Drift",
    spawn: [-7.5, -1.6],
    portal: [7.6, 2.2],
    platforms: [
      { x: -7.5, y: -2.8, w: 4.4, h: 0.7 },
      { x: -2.8, y: 2.9, w: 4.2, h: 0.7 },
      { x: 2.4, y: -2.8, w: 4.0, h: 0.7 },
      { x: 7.4, y: 3.1, w: 4.0, h: 0.7 },
    ],
    shards: [
      [-2.8, 1.5],
      [2.4, -1.4],
      [5.0, 0.4],
    ],
    hazards: [
      { x: -0.2, y: 0.2, r: 0.55, amp: 1.5, speed: 1.6 },
    ],
  },
  {
    name: "Twin Pendulum",
    spawn: [-8.2, -1.6],
    portal: [8.0, -1.7],
    platforms: [
      { x: -8.0, y: -2.9, w: 3.6, h: 0.7 },
      { x: -4.2, y: 3.0, w: 3.4, h: 0.7 },
      { x: 0.0, y: -2.9, w: 3.2, h: 0.7 },
      { x: 4.1, y: 3.0, w: 3.2, h: 0.7 },
      { x: 8.0, y: -2.9, w: 3.6, h: 0.7 },
    ],
    shards: [
      [-4.2, 1.6],
      [0.0, -1.5],
      [4.1, 1.6],
      [6.2, 0.0],
    ],
    hazards: [
      { x: -2.2, y: 0.0, r: 0.55, amp: 2.1, speed: 2.0 },
      { x: 2.2, y: 0.0, r: 0.55, amp: -2.1, speed: 2.2 },
    ],
  },
  {
    name: "Inversion Spire",
    spawn: [-8.4, 1.7],
    portal: [8.2, 1.8],
    platforms: [
      { x: -8.4, y: 3.1, w: 3.3, h: 0.7 },
      { x: -4.6, y: -3.0, w: 3.0, h: 0.7 },
      { x: -0.8, y: 3.1, w: 2.9, h: 0.7 },
      { x: 3.1, y: -3.0, w: 2.9, h: 0.7 },
      { x: 8.0, y: 3.1, w: 3.6, h: 0.7 },
    ],
    shards: [
      [-4.6, -1.6],
      [-0.8, 1.7],
      [3.1, -1.6],
      [5.5, 0.2],
      [-6.5, 0.1],
    ],
    hazards: [
      { x: -2.7, y: 0.0, r: 0.58, amp: 2.4, speed: 2.3 },
      { x: 1.2, y: 0.0, r: 0.58, amp: -2.4, speed: 2.5 },
      { x: 5.2, y: 0.0, r: 0.55, amp: 1.9, speed: 2.1 },
    ],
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

export default function GravityFlipGame({ restartSignal }) {
  const mountRef = useRef(null);
  const actionsRef = useRef(null);
  const [hud, setHud] = useState({
    phase: "ready", // ready | playing | won | over
    level: 1,
    levelName: LEVELS[0].name,
    score: 0,
    shardsLeft: LEVELS[0].shards.length,
    gravityDir: -1,
    message: "Flip gravity to glide between floating decks and reach the emerald portal.",
  });

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return undefined;

    const isSoftwareGl = detectSoftwareGl();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f1f2a);
    scene.fog = new THREE.Fog(0x0f1f2a, 18, 52);

    const width = host.clientWidth || 720;
    const height = host.clientHeight || 420;
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100);
    camera.position.set(0, 1.4, 15.6);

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
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // 3-point warm/cool lighting
    const hemi = new THREE.HemisphereLight(0x9bd2e8, 0x1a2833, 1.2);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffead2, 2.2);
    key.position.set(8, 12, 10);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -14;
    key.shadow.camera.right = 14;
    key.shadow.camera.top = 10;
    key.shadow.camera.bottom = -10;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x7be0c3, 0.9);
    rim.position.set(-10, -6, -8);
    scene.add(rim);

    // Distant floating background monoliths
    const bgGroup = new THREE.Group();
    const bgGeo = new THREE.OctahedronGeometry(1, 0);
    const bgMat = new THREE.MeshStandardMaterial({
      color: 0x1e3848,
      roughness: 0.65,
      metalness: 0.25,
    });
    for (let i = 0; i < 14; i += 1) {
      const m = new THREE.Mesh(bgGeo, bgMat);
      m.position.set(
        ((i * 19) % 34) - 17,
        ((i * 11) % 14) - 7,
        -8 - (i % 5) * 3.8,
      );
      const s = 0.55 + (i % 4) * 0.42;
      m.scale.set(s * 0.8, s * 1.4, s * 0.8);
      m.rotation.set(i * 0.4, i * 0.7, i * 0.2);
      bgGroup.add(m);
    }
    scene.add(bgGroup);

    // Ambient star particles
    const starCount = 120;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i += 1) {
      starPos[i * 3] = (Math.random() - 0.5) * 36;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * 18;
      starPos[i * 3 + 2] = -4 - Math.random() * 18;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xd9f27a,
      size: 0.11,
      transparent: true,
      opacity: 0.7,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Composite player pod (3-part PBR group)
    const playerGroup = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.42, 1),
      new THREE.MeshStandardMaterial({
        color: 0xd9f27a,
        emissive: 0x6c9c24,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.35,
      }),
    );
    core.castShadow = !isSoftwareGl;
    playerGroup.add(core);
    const orbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.055, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0xf4fbf6,
        roughness: 0.2,
        metalness: 0.85,
      }),
    );
    orbitRing.rotation.x = Math.PI / 2;
    playerGroup.add(orbitRing);
    const fin = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.36, 6),
      new THREE.MeshStandardMaterial({
        color: 0x91d8bd,
        roughness: 0.3,
        metalness: 0.5,
      }),
    );
    fin.position.y = 0.52;
    playerGroup.add(fin);
    scene.add(playerGroup);

    const levelGroup = new THREE.Group();
    scene.add(levelGroup);

    const st = {
      phase: "ready",
      levelIdx: 0,
      score: 0,
      px: 0,
      py: 0,
      vx: 0,
      vy: 0,
      gravityDir: -1,
      grounded: false,
      flipCooldown: 0,
      camRoll: 0,
      keys: { left: false, right: false },
      platforms: [],
      shards: [],
      hazards: [],
      portalMesh: null,
      portalPos: [0, 0],
    };

    const disposeGroup = (group) => {
      while (group.children.length > 0) {
        const child = group.children[0];
        group.remove(child);
        child.traverse((node) => {
          if (node.isMesh) {
            node.geometry?.dispose();
            if (Array.isArray(node.material)) node.material.forEach((m) => m.dispose());
            else node.material?.dispose();
          }
        });
      }
    };

    const loadLevel = (idx) => {
      disposeGroup(levelGroup);
      const spec = LEVELS[idx] ?? LEVELS[0];
      st.levelIdx = idx;
      st.px = spec.spawn[0];
      st.py = spec.spawn[1];
      st.vx = 0;
      st.vy = 0;
      st.gravityDir = spec.spawn[1] > 0 ? 1 : -1;
      st.grounded = false;
      st.flipCooldown = 0;
      st.portalPos = [...spec.portal];
      playerGroup.position.set(st.px, st.py, 0);

      st.platforms = spec.platforms.map((p) => {
        const grp = new THREE.Group();
        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(p.w, p.h, 2.3),
          new THREE.MeshStandardMaterial({
            color: 0x264d5e,
            roughness: 0.45,
            metalness: 0.3,
          }),
        );
        deck.receiveShadow = !isSoftwareGl;
        deck.castShadow = !isSoftwareGl;
        grp.add(deck);
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(p.w + 0.08, 0.14, 2.42),
          new THREE.MeshStandardMaterial({
            color: p.y < 0 ? 0x91d8bd : 0xf2c879,
            emissive: p.y < 0 ? 0x3a8a6e : 0x9e711f,
            emissiveIntensity: 0.55,
            roughness: 0.2,
            metalness: 0.6,
          }),
        );
        strip.position.y = p.y < 0 ? p.h / 2 : -p.h / 2;
        grp.add(strip);
        grp.position.set(p.x, p.y, 0);
        levelGroup.add(grp);
        return p;
      });

      const shardGeo = new THREE.OctahedronGeometry(0.32, 0);
      st.shards = spec.shards.map(([sx, sy], sIdx) => {
        const mat = new THREE.MeshStandardMaterial({
          color: 0xf2c879,
          emissive: 0xc98c24,
          emissiveIntensity: 0.7,
          roughness: 0.18,
          metalness: 0.85,
        });
        const mesh = new THREE.Mesh(shardGeo, mat);
        mesh.position.set(sx, sy, 0);
        mesh.userData.baseY = sy;
        mesh.userData.phase = sIdx * 1.1;
        levelGroup.add(mesh);
        return { x: sx, y: sy, collected: false, mesh };
      });

      st.hazards = spec.hazards.map((h, hIdx) => {
        const grp = new THREE.Group();
        const body = new THREE.Mesh(
          new THREE.IcosahedronGeometry(h.r, 0),
          new THREE.MeshStandardMaterial({
            color: 0xe66575,
            emissive: 0x9c1e32,
            emissiveIntensity: 0.85,
            roughness: 0.3,
            metalness: 0.5,
          }),
        );
        grp.add(body);
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(h.r * 1.32, 0.05, 8, 24),
          new THREE.MeshBasicMaterial({ color: 0xff9fa8, transparent: true, opacity: 0.7 }),
        );
        grp.add(halo);
        grp.position.set(h.x, h.y, 0);
        levelGroup.add(grp);
        return { ...h, baseY: h.y, phase: hIdx * 1.6, group: grp };
      });

      const portalGrp = new THREE.Group();
      const outer = new THREE.Mesh(
        new THREE.TorusGeometry(0.78, 0.11, 14, 36),
        new THREE.MeshStandardMaterial({
          color: 0x5ee6b5,
          emissive: 0x1ea87c,
          emissiveIntensity: 0.9,
          roughness: 0.2,
          metalness: 0.7,
        }),
      );
      portalGrp.add(outer);
      const inner = new THREE.Mesh(
        new THREE.CircleGeometry(0.68, 28),
        new THREE.MeshBasicMaterial({
          color: 0xd9f27a,
          transparent: true,
          opacity: 0.38,
          side: THREE.DoubleSide,
        }),
      );
      portalGrp.add(inner);
      portalGrp.position.set(spec.portal[0], spec.portal[1], 0);
      levelGroup.add(portalGrp);
      st.portalMesh = portalGrp;

      setHud({
        phase: st.phase,
        level: idx + 1,
        levelName: spec.name,
        score: st.score,
        shardsLeft: spec.shards.length,
        gravityDir: st.gravityDir,
        message: `Stage ${idx + 1}: ${spec.name} — reach the emerald portal!`,
      });
    };

    const startGame = (fromLevel = 0) => {
      st.phase = "playing";
      if (fromLevel === 0) st.score = 0;
      loadLevel(fromLevel);
      if (fromLevel === 0) {
        progressStore.dispatch({ type: "game:started", gameId: "gravity-flip" });
      }
      playSelect();
    };

    const flipGravity = () => {
      if (st.phase !== "playing" || st.flipCooldown > 0) return;
      st.gravityDir *= -1;
      st.vy = st.gravityDir * 3.8;
      st.grounded = false;
      st.flipCooldown = 0.2;
      playBounce();
      setHud((h) => ({ ...h, gravityDir: st.gravityDir }));
    };

    actionsRef.current = {
      start: () => startGame(0),
      flip: flipGravity,
      setKey: (key, down) => {
        st.keys[key] = down;
      },
      reset: () => startGame(0),
    };

    loadLevel(0);

    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a") st.keys.left = true;
      if (k === "arrowright" || k === "d") st.keys.right = true;
      if (e.code === "Space" || k === "f" || k === "arrowup" || k === "arrowdown" || k === "w" || k === "s") {
        if (st.phase === "playing") {
          e.preventDefault();
          if (!e.repeat) flipGravity();
        } else if (e.code === "Space") {
          e.preventDefault();
          startGame(0);
        }
      }
    };
    const onKeyUp = (e) => {
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a") st.keys.left = false;
      if (k === "arrowright" || k === "d") st.keys.right = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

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

      if (!reducedMotion.matches) {
        orbitRing.rotation.z = elapsed * 2.1;
        orbitRing.rotation.y = elapsed * 0.9;
        bgGroup.rotation.y = Math.sin(elapsed * 0.08) * 0.14;
        stars.rotation.z = elapsed * 0.015;
      }

      if (st.portalMesh) {
        st.portalMesh.rotation.z = elapsed * 1.4;
        st.portalMesh.scale.setScalar(1 + Math.sin(elapsed * 3.5) * 0.05);
      }

      st.shards.forEach((s) => {
        if (s.collected) return;
        s.mesh.rotation.y = elapsed * 2.2 + s.mesh.userData.phase;
        s.mesh.position.y = s.mesh.userData.baseY + Math.sin(elapsed * 2.8 + s.mesh.userData.phase) * 0.18;
      });

      st.hazards.forEach((h) => {
        h.y = h.baseY + Math.sin(elapsed * h.speed + h.phase) * h.amp;
        h.group.position.y = h.y;
        h.group.rotation.x = elapsed * 1.8;
        h.group.rotation.y = elapsed * 1.4;
      });

      if (st.phase === "playing") {
        st.flipCooldown = Math.max(0, st.flipCooldown - dt);
        const moveInput = (st.keys.right ? 1 : 0) - (st.keys.left ? 1 : 0);
        const targetVx = moveInput * 5.6;
        st.vx = THREE.MathUtils.damp(st.vx, targetVx, 9.5, dt);
        st.vy += st.gravityDir * 15.5 * dt;
        st.vy = THREE.MathUtils.clamp(st.vy, -13, 13);

        const prevY = st.py;
        st.px += st.vx * dt;
        st.py += st.vy * dt;
        st.px = THREE.MathUtils.clamp(st.px, -10.5, 10.5);
        st.grounded = false;

        // Platform collisions
        const radius = 0.44;
        st.platforms.forEach((p) => {
          const halfW = p.w / 2 + 0.2;
          if (st.px >= p.x - halfW && st.px <= p.x + halfW) {
            const top = p.y + p.h / 2 + radius;
            const bottom = p.y - p.h / 2 - radius;
            if (st.gravityDir < 0 && st.vy <= 0 && prevY >= top - 0.35 && st.py <= top) {
              st.py = top;
              st.vy = 0;
              st.grounded = true;
            } else if (st.gravityDir > 0 && st.vy >= 0 && prevY <= bottom + 0.35 && st.py >= bottom) {
              st.py = bottom;
              st.vy = 0;
              st.grounded = true;
            }
          }
        });

        // Shard pickups
        let remaining = 0;
        st.shards.forEach((s) => {
          if (s.collected) return;
          if (Math.hypot(st.px - s.x, st.py - s.mesh.position.y) < 0.85) {
            s.collected = true;
            s.mesh.visible = false;
            st.score += 50;
            playLantern(3);
            progressStore.dispatch({ type: "score:changed", gameId: "gravity-flip", score: st.score });
          } else {
            remaining += 1;
          }
        });

        // Hazard hit or fell off void
        const hitHazard = st.hazards.some(
          (h) => Math.hypot(st.px - h.x, st.py - h.y) < h.r + 0.36,
        );
        if (hitHazard || Math.abs(st.py) > 6.8) {
          st.phase = "over";
          playBounce();
          progressStore.dispatch({ type: "game:completed", gameId: "gravity-flip", score: st.score });
          setHud((h) => ({
            ...h,
            phase: "over",
            score: st.score,
            message: hitHazard
              ? "Touched a plasma sentinel! Try another run."
              : "Drifted into open sky! Flip earlier to catch the next deck.",
          }));
        } else if (Math.hypot(st.px - st.portalPos[0], st.py - st.portalPos[1]) < 1.0) {
          st.score += 120;
          playCelebration();
          if (st.levelIdx + 1 < LEVELS.length) {
            loadLevel(st.levelIdx + 1);
          } else {
            st.phase = "won";
            progressStore.dispatch({ type: "game:completed", gameId: "gravity-flip", score: st.score });
            setHud((h) => ({
              ...h,
              phase: "won",
              score: st.score,
              shardsLeft: remaining,
              message: `All 3 sky stages cleared! Final score: ${st.score}.`,
            }));
          }
        } else {
          setHud((h) =>
            h.shardsLeft === remaining && h.score === st.score
              ? h
              : { ...h, score: st.score, shardsLeft: remaining },
          );
        }
      }

      playerGroup.position.set(st.px, st.py, 0);
      fin.rotation.z = st.gravityDir > 0 ? Math.PI : 0;
      fin.position.y = THREE.MathUtils.damp(fin.position.y, st.gravityDir > 0 ? -0.52 : 0.52, 10, dt);

      // Subtle dynamic camera tilt & follow
      const targetRoll = reducedMotion.matches ? 0 : st.gravityDir > 0 ? Math.PI * 0.04 : -Math.PI * 0.04;
      st.camRoll = THREE.MathUtils.damp(st.camRoll, targetRoll, 4.5, dt);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, st.px * 0.34, 4, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, st.py * 0.22 + 0.4, 4, dt);
      camera.lookAt(st.px * 0.16, st.py * 0.1, 0);
      camera.rotation.z = st.camRoll;

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      timer.dispose();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      if (ro) ro.disconnect();
      else window.removeEventListener("resize", resize);
      disposeGroup(levelGroup);
      disposeGroup(bgGroup);
      disposeGroup(playerGroup);
      starGeo.dispose();
      starMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, []);

  useEffect(() => {
    if (restartSignal > 0) actionsRef.current?.reset();
  }, [restartSignal]);

  return (
    <div className="g3d-shell">
      <div className="arcade-hud-strip">
        <div>
          <span>Stage</span>
          <strong>
            {hud.level}/{LEVELS.length}
          </strong>
        </div>
        <div>
          <span>Score</span>
          <strong>{hud.score}</strong>
        </div>
        <div>
          <span>Shards</span>
          <strong>{hud.shardsLeft}</strong>
        </div>
        <div>
          <span>Gravity</span>
          <strong>{hud.gravityDir > 0 ? "UP ↑" : "DOWN ↓"}</strong>
        </div>
      </div>

      <div className="g3d-viewport">
        <div ref={mountRef} className="g3d-canvas-host" aria-label="Gravity Flip 3D world" />

        {hud.phase !== "playing" ? (
          <div className="canvas-overlay">
            <h2>
              {hud.phase === "ready"
                ? "Gravity Flip"
                : hud.phase === "won"
                  ? "Skyline Mastered!"
                  : "Drifted Off"}
            </h2>
            <p>{hud.message}</p>
            <button
              type="button"
              className="universe-btn universe-btn--primary"
              onClick={() => actionsRef.current?.start()}
            >
              {hud.phase === "ready" ? "Launch 3D puzzle" : "Play again"}
            </button>
          </div>
        ) : null}
      </div>

      <div className="g3d-controls">
        <button
          type="button"
          className="arcade-ghost-btn"
          onPointerDown={() => actionsRef.current?.setKey("left", true)}
          onPointerUp={() => actionsRef.current?.setKey("left", false)}
          onPointerLeave={() => actionsRef.current?.setKey("left", false)}
        >
          ← Drift Left
        </button>
        <button
          type="button"
          className="universe-btn universe-btn--primary"
          onClick={() => actionsRef.current?.flip()}
        >
          Flip Gravity (Space)
        </button>
        <button
          type="button"
          className="arcade-ghost-btn"
          onPointerDown={() => actionsRef.current?.setKey("right", true)}
          onPointerUp={() => actionsRef.current?.setKey("right", false)}
          onPointerLeave={() => actionsRef.current?.setKey("right", false)}
        >
          Drift Right →
        </button>
      </div>
    </div>
  );
}
