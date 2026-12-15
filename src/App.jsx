import { useCallback, useEffect, useRef, useState } from "react";

import * as THREE from "three";

import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

import AppShell from "./app/AppShell";
import { CREATURES, ENVIRONMENTS, MAX_FIELD_OBJECTS } from "./features/playground/data";
import {
  disposeObjectResources,
  makeCreature,
  makeToy,
} from "./features/playground/scene/actors";
import {
  applyFieldEnvironment,
  createFieldEnvironment,
} from "./features/playground/scene/createFieldEnvironment";

function App() {
  // STAR_CATCHER_GAME_LAYER

  const [gameStatus, setGameStatus] = useState("idle");

  const [gameScore, setGameScore] = useState(0);

  const [gameTime, setGameTime] = useState(60);

  const gameRef = useRef({
    active: false,

    paused: false,

    seconds: 60,

    score: 0,

    target: null,
  });

  const mountRef = useRef(null);

  const videoRef = useRef(null);

  const sceneApi = useRef(null);

  const handTask = useRef(null);

  const cameraStream = useRef(null);

  const cameraRequestId = useRef(0);

  const cameraRequest = useRef(null);

  const trackingFrame = useRef(null);

  const pointerDrag = useRef(null);

  const handDrag = useRef(null);

  const lastHandTime = useRef(0);

  const [mode, setMode] = useState("world");

  const [cameraOn, setCameraOn] = useState(false);

  const [trackingOn, setTrackingOn] = useState(false);

  const [trackingLoading, setTrackingLoading] = useState(false);

  const [status, setStatus] = useState("Ready to play");

  const [selected, setSelected] = useState("blob");

  const [activeTool, setActiveTool] = useState("creatures");

  const [message, setMessage] = useState("Your little world is waiting.");

  const [objectCount, setObjectCount] = useState(3);

  const [handSeen, setHandSeen] = useState(false);

  const [studioColor, setStudioColor] = useState("#91d8bd");

  const [studioScale, setStudioScale] = useState(1);

  const [environment, setEnvironment] = useState("meadow");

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

    const group = makeCreature(creature.type, creature.color);

    const index = api.objects.length;

    group.position.set(
      ((index % 5) - 1) * 1.35,
      0,
      -Math.floor(index / 5) * 1.1,
    );

    group.userData.phase = Math.random() * Math.PI * 2;

    group.userData.name = creature.name;

    group.userData.creatureId = id;

    group.userData.personality = creature.personality;

    group.userData.homeX = group.position.x;

    group.userData.homeZ = group.position.z;

    group.userData.jumpVelocity = 0;

    group.userData.jumpHeight = 0;

    group.userData.reactionUntil = 0;

    api.scene.add(group);

    api.objects.push(group);

    setObjectCount(api.objects.length);

    setSelected(id);

    setMessage(`${creature.name} joined your world!`);
  }, []);

  const addToy = useCallback((shape) => {
    const api = sceneApi.current;

    if (!api) return;

    if (api.objects.length >= MAX_FIELD_OBJECTS) {
      setMessage("The field is full. Clear a little space to add more.");
      return;
    }

    const colors = [0xf3a88e, 0x91b9e7, 0xe7c67e, 0xb6a0e0];

    const toy = makeToy(colors[api.objects.length % colors.length], shape);

    toy.position.set(
      (Math.random() - 0.5) * 4.8,
      0.45,
      (Math.random() - 0.5) * 2.8,
    );

    toy.userData.phase = Math.random() * 5;

    toy.userData.vx = (Math.random() - 0.5) * 1.8;

    toy.userData.vy = 1.4 + Math.random() * 1.2;

    toy.userData.vz = (Math.random() - 0.5) * 1.8;

    toy.userData.bounce = 0.58;

    toy.userData.radius = shape === "ring" ? 0.42 : 0.38;

    toy.userData.reactionUntil = 0;

    api.scene.add(toy);

    api.objects.push(toy);

    setObjectCount(api.objects.length);

    setMessage("A new plaything appeared.");
  }, []);

  const clearPlayground = useCallback(() => {
    const api = sceneApi.current;

    if (!api) return;

    pointerDrag.current = null;

    handDrag.current = null;

    if (api.selectionHalo) api.selectionHalo.visible = false;

    api.objects.forEach((object) => {
      api.scene.remove(object);
      disposeObjectResources(object);
    });

    api.objects.length = 0;

    setObjectCount(0);

    setMessage("A fresh canvas. Make something wonderful.");
  }, []);

  useEffect(() => {
    const host = mountRef.current;

    if (!host) return;

    const scene = new THREE.Scene();

    scene.background =
      mode === "world"
        ? new THREE.Color(ENVIRONMENTS.meadow.background)
        : null;

    const camera = new THREE.PerspectiveCamera(
      42,
      host.clientWidth / host.clientHeight,
      0.1,
      100,
    );

    camera.position.set(0, 5.5, 10.5);

    camera.lookAt(0, 0.8, 0);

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
      ENVIRONMENTS.meadow.background,
      mode === "world" ? 1 : 0,
    );

    renderer.domElement.setAttribute(
      "aria-label",
      "Interactive 3D playground. Drag creatures and toys to move them.",
    );

    host.appendChild(renderer.domElement);

    const field = createFieldEnvironment(scene, ENVIRONMENTS.meadow);
    const { floor, grid } = field;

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

    const objects = [];

    const api = {
      scene,
      camera,
      renderer,
      objects,
      host,
      floor,
      grid,
      field,

      handCursor,
      cursorRing,
      selectionHalo,
    };

    sceneApi.current = api;

    const raycaster = new THREE.Raycaster();

    const pointer = new THREE.Vector2();

    const hitObject = (event) => {
      const rect = renderer.domElement.getBoundingClientRect();

      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;

      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(objects, true);

      if (!hits.length) return null;

      let target = hits[0].object;

      while (target.parent && !objects.includes(target)) target = target.parent;

      return objects.includes(target) ? target : null;
    };

    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    const intersection = new THREE.Vector3();

    const onPointerDown = (event) => {
      const target = hitObject(event);

      if (!target) return;

      event.preventDefault();

      renderer.domElement.setPointerCapture?.(event.pointerId);

      pointerDrag.current = { target, pointerId: event.pointerId };

      target.userData.reactionUntil = performance.now() + 900;

      if (target.userData.kind === "creature") {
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
      if (!pointerDrag.current) return;

      const rect = renderer.domElement.getBoundingClientRect();

      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;

      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);

      if (raycaster.ray.intersectPlane(plane, intersection)) {
        pointerDrag.current.target.position.x = THREE.MathUtils.clamp(
          intersection.x,
          -5,
          5,
        );

        pointerDrag.current.target.position.z = THREE.MathUtils.clamp(
          intersection.z,
          -3.5,
          3.5,
        );
      }
    };

    const onPointerUp = () => {
      if (pointerDrag.current) {
        pointerDrag.current = null;

        setMessage("Perfect. Keep creating!");
      }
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

    const animate = (timestamp) => {
      animationId = requestAnimationFrame(animate);

      timer.update(timestamp);

      const delta = Math.min(timer.getDelta(), 0.035);

      const elapsed = timer.getElapsed();

      const now = performance.now();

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

          const wanderX = reducedMotion.matches
            ? data.homeX || 0
            : (data.homeX || 0) + Math.sin(elapsed * speed + phase) * range;

          const wanderZ = reducedMotion.matches
            ? data.homeZ || 0
            : (data.homeZ || 0) +
              Math.cos(elapsed * speed * 0.7 + phase) * 0.35;

          object.position.x +=
            (wanderX - object.position.x) * Math.min(delta * 0.8, 1);

          object.position.z +=
            (wanderZ - object.position.z) * Math.min(delta * 0.8, 1);

          // Jump physics

          if (data.jumpVelocity > 0 || data.jumpHeight > 0) {
            data.jumpVelocity -= 9.8 * delta;

            data.jumpHeight += data.jumpVelocity * delta;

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
              : Math.sin(elapsed * 3 + phase) * 0.045;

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

            object.scale.y = reducedMotion.matches
              ? 1
              : 1 + Math.sin(elapsed * 2.4 + phase) * 0.035;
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
          if (data.ears && !reducedMotion.matches) {
            data.ears.forEach((ear, index) => {
              const direction = index === 0 ? -1 : 1;
              ear.rotation.z =
                ear.userData.baseRotationZ +
                Math.sin(elapsed * speed * 2 + phase) * 0.045 * direction;
            });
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

      // STAR_CATCHER_GAME_LAYER: update timer and collect targets

      const game = gameRef.current;

      if (game.target && !reducedMotion.matches) {
        game.target.rotation.y += delta * 1.8;

        game.target.position.y = Math.sin(elapsed * 2.8) * 0.08;
      }

      if (game.active) {
        const previousSecond = Math.ceil(game.seconds);

        game.seconds = Math.max(0, game.seconds - delta);

        const currentSecond = Math.ceil(game.seconds);

        if (currentSecond !== previousSecond) {
          setGameTime(currentSecond);
        }

        if (game.target) {
          // Only deliberate player-controlled movement can collect a star.
          const dragged =
            pointerDrag.current?.target || handDrag.current?.target;

          const now = performance.now();

          if (dragged && now >= game.nextCollectAt) {
            const dx = dragged.position.x - game.target.position.x;
            const dz = dragged.position.z - game.target.position.z;

            if (Math.hypot(dx, dz) < 0.82) {
              game.score += 1;
              game.nextCollectAt = now + 550;

              setGameScore(game.score);
              setMessage("Star collected! " + game.score + " stars so far.");

              spawnStarTarget();
            }
          }
        }

        if (game.seconds <= 0) {
          game.active = false;

          game.paused = false;

          removeStarTarget();

          setGameTime(0);

          setGameStatus("finished");

          setMessage("Time is up! You collected " + game.score + " stars.");
        }
      }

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

    addCreature("blob");

    addCreature("bunny");

    addCreature("bot");

    setSelected("blob");

    setMessage("Your little world is waiting.");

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

      disposeObjectResources(scene);

      renderer.dispose();

      if (renderer.domElement.parentNode === host)
        host.removeChild(renderer.domElement);

      sceneApi.current = null;

      pointerDrag.current = null;
      gameRef.current.active = false;
      gameRef.current.target = null;
    };
  }, [addCreature, updateStatus]);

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

    for (const material of Array.isArray(api.grid.material)
      ? api.grid.material
      : [api.grid.material]) {
      material.transparent = true;
      material.opacity = cameraMode ? 0.1 : 0.045;
      material.needsUpdate = true;
    }
  }, [mode, environment]);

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

    handDrag.current = null;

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

    updateStatus("Camera off");
  }, [updateStatus]);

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
    if (!cameraStream.current || !videoRef.current) {
      await startCamera();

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

      const landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",

          delegate: "CPU",
        },

        runningMode: "VIDEO",

        numHands: 1,
      });

      handTask.current = landmarker;

      setTrackingOn(true);

      updateStatus("Show one hand to the camera");

      const detect = () => {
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

            api.cursorRing.material.color.setHex(pinch ? 0xffb45e : 0x65e6bd);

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

            // Smooth tracking without excessive lag.

            target.position.x += (desiredX - target.position.x) * 0.42;

            target.position.z += (desiredZ - target.position.z) * 0.42;

            updateStatus("Pinch detected · moving object");
          } else if (!pinch && handDrag.current) {
            handDrag.current = null;

            api.selectionHalo.visible = false;

            updateStatus("Object released");
          } else if (!handDrag.current) {
            updateStatus("Hand detected · pinch an object to grab");
          }
        } catch {
          updateStatus("Hand tracking paused");
        }
      };

      detect();
    } catch (error) {
      console.error("Hand tracking setup:", error);

      updateStatus("Hand tracking could not load");

      setMessage(
        "Check your internet connection and try again. Touch and mouse still work.",
      );
    } finally {
      setTrackingLoading(false);
    }
  }, [startCamera, updateStatus]);

  useEffect(() => {
    return () => {
      cameraRequestId.current += 1;

      if (trackingFrame.current) cancelAnimationFrame(trackingFrame.current);

      if (handTask.current) handTask.current.close();

      if (cameraStream.current)
        cameraStream.current.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const chosen = CREATURES.find((item) => item.id === selected) || CREATURES[0];

  // Star Catcher target lifecycle

  const removeStarTarget = () => {
    const game = gameRef.current;

    const api = sceneApi.current;

    if (game.target && api) {
      api.scene.remove(game.target);
      disposeObjectResources(game.target);
    }

    game.target = null;
  };

  const spawnStarTarget = () => {
    const api = sceneApi.current;

    if (!api) return;

    removeStarTarget();

    const target = new THREE.Group();

    const starMaterial = new THREE.MeshStandardMaterial({
      color: 0xffc857,

      emissive: 0xe99a25,

      emissiveIntensity: 0.45,

      metalness: 0.12,

      roughness: 0.35,
    });

    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0xffe4a0,

      transparent: true,

      opacity: 0.8,
    });

    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 1),

      starMaterial,
    );

    star.position.y = 0.82;

    star.scale.set(1, 1.25, 0.55);

    target.add(star);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.43, 0.035, 8, 36),

      ringMaterial,
    );

    ring.rotation.x = Math.PI / 2;

    ring.position.y = 0.42;

    target.add(ring);

    target.position.set(
      (Math.random() - 0.5) * 8,

      0,

      (Math.random() - 0.5) * 5,
    );

    api.scene.add(target);

    gameRef.current.target = target;
  };

  const startStarCatcher = () => {
    if (!sceneApi.current) {
      setMessage("Your playground is still loading. Try again in a moment.");

      return;
    }

    const game = gameRef.current;

    game.active = true;

    game.paused = false;

    game.seconds = 60;

    game.score = 0;
    game.nextCollectAt = 0;

    setGameScore(0);

    setGameTime(60);

    setGameStatus("playing");

    spawnStarTarget();

    setMessage(
      "Star Catcher started! Move your creatures and toys to collect stars.",
    );
  };

  const pauseStarCatcher = () => {
    const game = gameRef.current;

    if (game.active) {
      game.active = false;

      game.paused = true;

      setGameStatus("paused");

      setMessage("Star Catcher paused.");
    } else if (game.paused) {
      game.active = true;

      game.paused = false;

      setGameStatus("playing");

      setMessage("Back in the game. Catch those stars!");
    }
  };

  const resetStarCatcher = () => {
    const game = gameRef.current;

    game.active = false;

    game.paused = false;

    game.seconds = 60;

    game.score = 0;

    removeStarTarget();

    setGameScore(0);

    setGameTime(60);

    setGameStatus("idle");

    setMessage("Star Catcher is ready. Start when you are!");
  };

  return (
    <AppShell mode={mode} cameraOn={cameraOn} trackingOn={trackingOn}>
      <main className="field-layout" id="playground">
        <aside className="collection-rail" aria-label="World and companion collection">
          <div className="rail-edition">
            <span>FIELD JOURNAL</span>
            <span>NO. 01</span>
          </div>

          <div className="rail-intro">
            <p className="rail-overline">YOUR PRIVATE CONSERVATORY</p>
            <h1>
              A place to
              <br />
              <em>come alive.</em>
            </h1>
            <p>
              A small world with room for wonder. Choose a friend and see where
              the day goes.
            </p>
          </div>

          <section className="mode-section" aria-labelledby="world-mode-title">
            <div className="rail-section-heading">
              <h2 id="world-mode-title">Choose a world</h2>
              <span>01</span>
            </div>

            <div className="world-switch" role="group" aria-label="Playground mode">
              <button
                type="button"
                className={mode === "world" ? "world-option active" : "world-option"}
                aria-pressed={mode === "world"}
                onClick={() => {
                  if (cameraOn || cameraRequest.current !== null) stopCamera();
                  setMode("world");
                }}
              >
                <span className="world-mark" aria-hidden="true">
                  <i />
                </span>
                <span className="world-copy">
                  <strong>Field</strong>
                  <small>A world of your own</small>
                </span>
                <span className="world-indicator" aria-hidden="true" />
              </button>

              <button
                type="button"
                className={mode === "camera" ? "world-option active" : "world-option"}
                aria-pressed={mode === "camera"}
                onClick={() => {
                  if (cameraOn) setMode("camera");
                  else startCamera();
                }}
              >
                <span className="camera-mark" aria-hidden="true">
                  <i />
                </span>
                <span className="world-copy">
                  <strong>In your space</strong>
                  <small>Camera overlay</small>
                </span>
                <span className="world-indicator" aria-hidden="true" />
              </button>
            </div>
          </section>

          <section className="resident-section" aria-labelledby="residents-title">
            <div className="rail-section-heading">
              <h2 id="residents-title">The residents</h2>
              <span>{String(CREATURES.length).padStart(2, "0")}</span>
            </div>
            <p className="resident-intro">Choose who to bring into focus.</p>

            <div className="resident-list">
              {CREATURES.map((creature, index) => (
                <button
                  key={creature.id}
                  type="button"
                  className={
                    selected === creature.id
                      ? "resident-option selected"
                      : "resident-option"
                  }
                  aria-pressed={selected === creature.id}
                  onClick={() => {
                    setSelected(creature.id);
                    setMessage(`${creature.name} says hello!`);
                  }}
                >
                  <span
                    className={`resident-portrait portrait-${creature.id}`}
                    aria-hidden="true"
                  >
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <i />
                  </span>
                  <span className="resident-copy">
                    <strong>{creature.name}</strong>
                    <small>{creature.description}</small>
                  </span>
                  <span className="resident-state" aria-hidden="true">
                    {selected === creature.id ? "In focus" : "Meet"}
                  </span>
                </button>
              ))}
            </div>
          </section>

          <p className="rail-note">
            <span className="note-stem" aria-hidden="true" />
            Pinch to pick up a friend. Let go to set them down.
          </p>
        </aside>

        <section className="stage-column" aria-label="Interactive playground">
          <div className="stage-heading">
            <div>
              <p className="stage-kicker">THE LIVING FIELD <span>/</span> 01</p>
              <h2>
                {mode === "world"
                  ? `${ENVIRONMENTS[environment].name} field`
                  : "A world around you"}
              </h2>
            </div>

            <div className="stage-tools">
              <span className="object-count">
                <i aria-hidden="true" />
                {String(objectCount).padStart(2, "0")} in the field
              </span>
              <button
                className="reset-action"
                type="button"
                onClick={clearPlayground}
              >
                <span aria-hidden="true">↺</span>
                Reset field
              </button>
            </div>
          </div>

          <div className={`stage ${mode === "camera" ? "camera-stage" : ""}`}>
            <video
              ref={videoRef}
              className="camera-video"
              aria-hidden="true"
              autoPlay
              muted
              playsInline
            />
            <div className="scene-mount" ref={mountRef} />

            <div className="stage-topline">
              <span className="stage-chip">
                <i aria-hidden="true" />
                {mode === "camera" ? "IN YOUR SPACE" : "OPEN WORLD"}
              </span>
              <span className="stage-coordinates">01 <i /> THE FIELD</span>
            </div>

            <div className="stage-bottomline">
              <span className="status-pill" role="status" aria-live="polite">
                <i className={handSeen ? "status-live" : ""} aria-hidden="true" />
                {status}
              </span>
              <span className="drag-hint">Drag to guide a friend</span>
            </div>

            {mode === "camera" && !cameraOn && (
              <div className="camera-placeholder">
                <span className="camera-mark camera-mark-large" aria-hidden="true">
                  <i />
                </span>
                <p className="camera-eyebrow">YOUR SPACE, REIMAGINED</p>
                <h3>Bring the field to you.</h3>
                <p>
                  Allow camera access to let your companions wander into the
                  room around you.
                </p>
                <button
                  className="camera-enable"
                  type="button"
                  onClick={startCamera}
                >
                  Enable camera
                  <span aria-hidden="true">↗</span>
                </button>
              </div>
            )}
          </div>

          <div className="scene-caption">
            <p role="status" aria-live="polite">{message}</p>
            <span>Move a little. Imagine a lot.</span>
          </div>

          <div className="playbar" aria-label="Playground controls">
            <div className="place-tools" role="group" aria-label="Choose what to create">
              <span className="playbar-label">Bring into the field</span>
              <button
                type="button"
                className={activeTool === "creatures" ? "place-tool active" : "place-tool"}
                aria-pressed={activeTool === "creatures"}
                onClick={() => setActiveTool("creatures")}
              >
                <span className="place-tool-mark creature-tool-mark" aria-hidden="true" />
                Companions
              </button>
              <button
                type="button"
                className={activeTool === "objects" ? "place-tool active" : "place-tool"}
                aria-pressed={activeTool === "objects"}
                onClick={() => setActiveTool("objects")}
              >
                <span className="place-tool-mark object-tool-mark" aria-hidden="true" />
                Playthings
              </button>
            </div>

            <span className="playbar-rule" aria-hidden="true" />

            <button
              className="gesture-action"
              type="button"
              onClick={trackingOn ? stopCamera : startHandTracking}
              disabled={trackingLoading}
              aria-pressed={trackingOn}
            >
              <span className="gesture-action-mark" aria-hidden="true">✳</span>
              <span>
                <strong>
                  {trackingLoading
                    ? "Preparing hands…"
                    : trackingOn
                      ? "Hand control on"
                      : "Use your hands"}
                </strong>
                <small>{trackingOn ? "Pinch to move" : "Camera gesture control"}</small>
              </span>
              <i className={trackingOn ? "gesture-toggle on" : "gesture-toggle"} aria-hidden="true" />
            </button>

            <button
              className={cameraOn ? "camera-action on" : "camera-action"}
              type="button"
              onClick={cameraOn ? stopCamera : startCamera}
            >
              <span className="camera-mark" aria-hidden="true"><i /></span>
              {cameraOn ? "Leave camera" : "Camera view"}
            </button>
          </div>
        </section>

        <aside className="studio-rail" aria-label="Field studio">
          <div className="studio-heading">
            <div className="studio-index">
              <span>FIELD STUDIO</span>
              <span>02 / 02</span>
            </div>
            <h2>Shape your world.</h2>
            <p>Choose a companion, then make it feel like yours.</p>
          </div>

          <section className="maker-section" aria-labelledby="maker-title">
            <div className="maker-heading">
              <h3 id="maker-title">
                {activeTool === "creatures" ? "Invite a resident" : "Choose a form"}
              </h3>
              <span>03</span>
            </div>

            {activeTool === "creatures" ? (
              <div className="maker-list">
                {CREATURES.map((creature) => (
                  <button
                    key={creature.id}
                    className="maker-option"
                    type="button"
                    onClick={() => addCreature(creature.id)}
                    aria-label={`Add ${creature.name} to the field`}
                  >
                    <span className={`maker-symbol maker-${creature.id}`} aria-hidden="true">
                      <i />
                    </span>
                    <span className="maker-copy">
                      <strong>{creature.name}</strong>
                      <small>{creature.type}</small>
                    </span>
                    <span className="maker-add" aria-hidden="true">+</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="maker-list">
                <button className="maker-option" type="button" onClick={() => addToy("sphere")}>
                  <span className="maker-symbol toy-sphere" aria-hidden="true" />
                  <span className="maker-copy"><strong>Soft sphere</strong><small>Sphere</small></span>
                  <span className="maker-add" aria-hidden="true">+</span>
                </button>
                <button className="maker-option" type="button" onClick={() => addToy("box")}>
                  <span className="maker-symbol toy-cube" aria-hidden="true" />
                  <span className="maker-copy"><strong>Wooden block</strong><small>Cube</small></span>
                  <span className="maker-add" aria-hidden="true">+</span>
                </button>
                <button className="maker-option" type="button" onClick={() => addToy("ring")}>
                  <span className="maker-symbol toy-ring" aria-hidden="true" />
                  <span className="maker-copy"><strong>Orbit ring</strong><small>Ring</small></span>
                  <span className="maker-add" aria-hidden="true">+</span>
                </button>
              </div>
            )}
          </section>

          <div className="focus-note" aria-live="polite">
            <span className={`focus-portrait portrait-${chosen.id}`} aria-hidden="true" />
            <span><small>IN FOCUS</small><strong>{chosen.name}</strong></span>
            <span className="focus-type">{chosen.type}</span>
          </div>

          <section className="finish-section" aria-labelledby="finish-title">
            <div className="section-heading">
              <div>
                <span className="studio-kicker">FINISHING TOUCHES</span>
                <h3 id="finish-title">Make it yours</h3>
              </div>
              <span className="section-number">02</span>
            </div>

            <div className="palette-heading">
              <span>Colour palette</span>
              <span>{studioColor.toUpperCase()}</span>
            </div>
            <div className="palette-row">
              {[
                "#91d8bd",
                "#f0b5c4",
                "#f2c879",
                "#91b9e7",
                "#b6a0e0",
                "#f3a88e",
              ].map((color) => (
                <button
                  key={color}
                  type="button"
                  className={studioColor === color ? "palette-swatch active" : "palette-swatch"}
                  style={{ backgroundColor: color }}
                  onClick={() => setStudioColor(color)}
                  aria-label={`Set colour ${color}`}
                  aria-pressed={studioColor === color}
                  title={color}
                />
              ))}
              <label className="custom-swatch" title="Choose a custom colour">
                <input
                  type="color"
                  value={studioColor}
                  onChange={(event) => setStudioColor(event.target.value)}
                  aria-label="Choose a custom creature and toy colour"
                />
                <span aria-hidden="true">+</span>
              </label>
            </div>

            <label className="scale-control">
              <span className="scale-heading">
                <span>Next plaything scale</span>
                <strong>{studioScale.toFixed(2)}×</strong>
              </span>
              <input
                type="range"
                min="0.65"
                max="1.6"
                step="0.05"
                value={studioScale}
                onChange={(event) => setStudioScale(Number(event.target.value))}
                aria-label="Next plaything scale"
              />
            </label>

            <div className="environment-control">
              <div className="palette-heading">
                <span>Field atmosphere</span>
                <span>LIGHT / 03</span>
              </div>
              <div className="environment-list" role="group" aria-label="Choose field atmosphere">
                {Object.entries(ENVIRONMENTS).map(([key, preset]) => (
                  <button
                    key={key}
                    type="button"
                    className={environment === key ? "environment-choice active" : "environment-choice"}
                    onClick={() => setEnvironment(key)}
                    aria-pressed={environment === key}
                  >
                    <span className={`environment-tone tone-${key}`} aria-hidden="true" />
                    <span>{preset.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="gesture-guide" aria-labelledby="gesture-title">
            <div className="guide-heading">
              <span className="studio-kicker">NATURAL CONTROL</span>
              <span className={trackingOn ? "tracking-indicator active" : "tracking-indicator"}>
                <i aria-hidden="true" />
                {trackingLoading
                  ? "LOADING"
                  : trackingOn
                    ? "LIVE"
                    : cameraOn
                      ? "READY"
                      : "CAMERA OFF"}
              </span>
            </div>
            <h3 id="gesture-title">Reach in, pick up.</h3>
            <p>Pinch thumb and finger to lift a friend. Move your hand, then release.</p>
            <button
              className="tracking-action"
              type="button"
              onClick={trackingOn ? stopCamera : startHandTracking}
              disabled={trackingLoading}
              aria-pressed={trackingOn}
            >
              {trackingLoading
                ? "Preparing hand control…"
                : trackingOn
                  ? "Turn hand control off"
                  : "Try hand control"}
              <span aria-hidden="true">↗</span>
            </button>
          </section>

          <section className="star-field" aria-labelledby="star-title">
            <div className="star-heading">
              <span className="star-emblem" aria-hidden="true">✦</span>
              <span className="studio-kicker">A SMALL GAME IN THE FIELD</span>
            </div>
            <h3 id="star-title">Star Catcher</h3>
            <p>Guide a friend into the light. How many stars can you find?</p>

            <div className="star-stats">
              <div><span>Stars</span><strong>{gameScore}</strong></div>
              <div>
                <span>Time</span>
                <strong className={gameTime <= 10 ? "star-time-warning" : ""}>{gameTime}<small>s</small></strong>
              </div>
              <div
                className="star-progress"
                role="progressbar"
                aria-label="Star Catcher time remaining"
                aria-valuemin="0"
                aria-valuemax="60"
                aria-valuenow={gameTime}
              >
                <span style={{ width: `${(gameTime / 60) * 100}%` }} />
              </div>
            </div>

            {gameStatus === "playing" ? (
              <button className="star-action" type="button" onClick={pauseStarCatcher}>
                Pause the game <span aria-hidden="true">Ⅱ</span>
              </button>
            ) : gameStatus === "paused" ? (
              <button className="star-action" type="button" onClick={pauseStarCatcher}>
                Resume the game <span aria-hidden="true">↗</span>
              </button>
            ) : (
              <button className="star-action" type="button" onClick={startStarCatcher}>
                {gameStatus === "finished" ? "Play another round" : "Begin Star Catcher"}
                <span aria-hidden="true">↗</span>
              </button>
            )}

            {gameStatus !== "idle" && (
              <button className="star-reset" type="button" onClick={resetStarCatcher}>
                Reset round
              </button>
            )}
            <p className="star-hint">
              {gameStatus === "playing"
                ? "Move anything in the field into the glowing star."
                : gameStatus === "paused"
                  ? "Your game is paused."
                  : gameStatus === "finished"
                    ? `You found ${gameScore} ${gameScore === 1 ? "star" : "stars"}.`
                    : "A gentle challenge. Every companion and plaything can help."}
            </p>
          </section>
        </aside>
      </main>

      <footer className="field-footer">
        <span>MoveSync <i>—</i> The Living Field</span>
        <span>Made for curious minds</span>
      </footer>
    </AppShell>
  );
}

export default App;
