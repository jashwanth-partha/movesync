import { useCallback, useEffect, useRef, useState } from "react";







import * as THREE from "three";







import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";















const ENVIRONMENTS = {







  meadow: { name: "Meadow", background: 0xe8f1e9, floor: 0xdce9df },







  dusk: { name: "Dusk", background: 0x282b46, floor: 0x414568 },







  candy: { name: "Candy", background: 0xffedf4, floor: 0xf7dbe8 },







};















const CREATURES = [







  { id: "blob", name: "BLOBBY", type: "Blob", color: 0x91d8bd, description: "A curious little explorer" },







  { id: "bunny", name: "HOP", type: "Bunny", color: 0xf0b5c4, description: "Always ready to bounce" },







  { id: "bot", name: "PIXEL", type: "Robot", color: 0xf2c879, description: "Your tiny digital friend" },







];















function makeCreature(type, color) {







  const root = new THREE.Group();







  const material = new THREE.MeshStandardMaterial({







    color,







    roughness: 0.65,







    metalness: 0.02,







  });







  material.userData.studioTint = true;







  const dark = new THREE.MeshStandardMaterial({ color: 0x253b35, roughness: 0.55 });







  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });







  const pink = new THREE.MeshStandardMaterial({ color: 0xf08ca4, roughness: 0.6 });















  const sphere = (x, y, z, sx, sy, sz, mat, parent = root) => {







    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), mat);







    mesh.position.set(x, y, z);







    mesh.scale.set(sx, sy, sz);







    mesh.castShadow = true;







    mesh.receiveShadow = true;







    parent.add(mesh);







    return mesh;







  };















  if (type === "Blob") {







    sphere(0, 0.78, 0, 0.68, 0.7, 0.57, material);







    sphere(-0.22, 0.92, 0.51, 0.09, 0.12, 0.07, white);







    sphere(0.22, 0.92, 0.51, 0.09, 0.12, 0.07, white);







    sphere(-0.22, 0.92, 0.575, 0.045, 0.065, 0.035, dark);







    sphere(0.22, 0.92, 0.575, 0.045, 0.065, 0.035, dark);







    sphere(0, 0.69, 0.57, 0.11, 0.045, 0.035, pink);







    sphere(-0.48, 0.25, 0, 0.18, 0.22, 0.2, material);







    sphere(0.48, 0.25, 0, 0.18, 0.22, 0.2, material);







  } else if (type === "Bunny") {







    sphere(0, 0.63, 0, 0.57, 0.55, 0.5, material);







    sphere(-0.28, 1.38, 0, 0.16, 0.52, 0.15, material).rotation.z = -0.16;







    sphere(0.28, 1.38, 0, 0.16, 0.52, 0.15, material).rotation.z = 0.16;







    sphere(-0.28, 1.38, 0.12, 0.075, 0.34, 0.055, pink);







    sphere(0.28, 1.38, 0.12, 0.075, 0.34, 0.055, pink);







    sphere(-0.19, 0.77, 0.43, 0.075, 0.095, 0.06, white);







    sphere(0.19, 0.77, 0.43, 0.075, 0.095, 0.06, white);







    sphere(-0.19, 0.77, 0.49, 0.038, 0.055, 0.025, dark);







    sphere(0.19, 0.77, 0.49, 0.038, 0.055, 0.025, dark);







    sphere(0, 0.56, 0.49, 0.085, 0.065, 0.045, pink);







    sphere(0, 0.12, -0.36, 0.2, 0.2, 0.2, white);







  } else {







    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.72), material);







    body.position.y = 0.75;







    body.castShadow = true;







    root.add(body);







    sphere(-0.2, 0.86, 0.38, 0.085, 0.11, 0.04, white);







    sphere(0.2, 0.86, 0.38, 0.085, 0.11, 0.04, white);







    sphere(-0.2, 0.86, 0.415, 0.04, 0.06, 0.025, dark);







    sphere(0.2, 0.86, 0.415, 0.04, 0.06, 0.025, dark);







    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.28, 8), dark);







    antenna.position.set(0, 1.35, 0);







    root.add(antenna);







    sphere(0, 1.52, 0, 0.09, 0.09, 0.09, pink);







    sphere(-0.57, 0.74, 0, 0.12, 0.3, 0.12, dark);







    sphere(0.57, 0.74, 0, 0.12, 0.3, 0.12, dark);







    sphere(-0.25, 0.18, 0, 0.15, 0.18, 0.16, dark);







    sphere(0.25, 0.18, 0, 0.15, 0.18, 0.16, dark);







  }















  root.userData.kind = "creature";







  root.userData.baseY = 0;







  return root;







}















function makeToy(color, shape = "sphere") {







  const group = new THREE.Group();







  const material = new THREE.MeshStandardMaterial({







    color,







    roughness: 0.42,







    metalness: 0.04,







  });







  material.userData.studioTint = true;







  let geometry;















  if (shape === "box") geometry = new THREE.BoxGeometry(0.65, 0.65, 0.65);







  else if (shape === "ring") geometry = new THREE.TorusGeometry(0.36, 0.12, 12, 28);







  else geometry = new THREE.IcosahedronGeometry(0.43, 1);















  const mesh = new THREE.Mesh(geometry, material);







  mesh.castShadow = true;







  mesh.receiveShadow = true;







  group.add(mesh);







  group.userData.kind = "toy";







  return group;







}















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







    target: null







  });















  const mountRef = useRef(null);







  const videoRef = useRef(null);







  const sceneApi = useRef(null);







  const handTask = useRef(null);







  const cameraStream = useRef(null);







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







    setStatus((old) => old === value ? old : value);







  }, []);















  const addCreature = useCallback((id) => {







    const api = sceneApi.current;







    if (!api) return;







    const creature = CREATURES.find((item) => item.id === id) || CREATURES[0];







    const group = makeCreature(creature.type, creature.color);







    const index = api.objects.length;







    group.position.set(((index % 5) - 2) * 1.35, 0, -Math.floor(index / 5) * 1.1);







    group.userData.phase = Math.random() * Math.PI * 2;







    group.userData.name = creature.name;







    group.userData.creatureId = id;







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







    const colors = [0xf3a88e, 0x91b9e7, 0xe7c67e, 0xb6a0e0];







    const toy = makeToy(colors[api.objects.length % colors.length], shape);







    toy.position.set((Math.random() - 0.5) * 4.8, 0.45, (Math.random() - 0.5) * 2.8);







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







    api.objects.forEach((object) => api.scene.remove(object));







    api.objects.length = 0;







    setObjectCount(0);







    setMessage("A fresh canvas. Make something wonderful.");







  }, []);















  useEffect(() => {







    const host = mountRef.current;







    if (!host) return;















    const scene = new THREE.Scene();







    scene.background = mode === "world" ? new THREE.Color(0xe8f1e9) : null;















    const camera = new THREE.PerspectiveCamera(42, host.clientWidth / host.clientHeight, 0.1, 100);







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







    renderer.shadowMap.type = THREE.PCFSoftShadowMap;







    renderer.setClearColor(0xe8f1e9, mode === "world" ? 1 : 0);







    host.appendChild(renderer.domElement);















    const ambient = new THREE.HemisphereLight(0xffffff, 0x9aaf9d, 2.0);







    scene.add(ambient);















    const sun = new THREE.DirectionalLight(0xffffff, 2.0);







    sun.position.set(-4, 8, 6);







    sun.castShadow = true;







    sun.shadow.mapSize.set(1024, 1024);







    scene.add(sun);















    const floor = new THREE.Mesh(







      new THREE.PlaneGeometry(40, 40),







      new THREE.MeshStandardMaterial({







        color: mode === "world" ? 0xdce9df : 0xffffff,







        roughness: 0.9,







        transparent: mode === "camera",







        opacity: mode === "camera" ? 0.14 : 1,







      })







    );







    floor.rotation.x = -Math.PI / 2;







    floor.position.y = -0.02;







    floor.receiveShadow = true;







    scene.add(floor);















    const grid = new THREE.GridHelper(24, 24, 0xb4cbbb, 0xc9d9ce);







    grid.position.y = 0;







    if (mode === "camera") {







      grid.material.transparent = true;







      grid.material.opacity = 0.22;







    }







    scene.add(grid);















    const handCursor = new THREE.Group();















    const cursorRing = new THREE.Mesh(







      new THREE.TorusGeometry(0.24, 0.025, 8, 40),







      new THREE.MeshBasicMaterial({







        color: 0x65e6bd,







        transparent: true,







        opacity: 0.95,







        depthWrite: false,







      })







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







      })







    );







    cursorDot.position.y = 0.055;







    handCursor.add(cursorDot);







    handCursor.visible = false;







    scene.add(handCursor);















    const selectionHalo = new THREE.Mesh(







      new THREE.TorusGeometry(1, 0.025, 8, 48),







      new THREE.MeshBasicMaterial({







        color: 0xffbd68,







        transparent: true,







        opacity: 0.9,







        depthWrite: false,







      })







    );







    selectionHalo.rotation.x = -Math.PI / 2;







    selectionHalo.position.y = 0.025;







    selectionHalo.visible = false;







    scene.add(selectionHalo);















    const objects = [];







    const api = {







      scene, camera, renderer, objects, host, floor, grid,







      handCursor, cursorRing, selectionHalo,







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







          : "Toy grabbed! Move it around."







      );







    };















    const onPointerMove = (event) => {







      if (!pointerDrag.current) return;







      const rect = renderer.domElement.getBoundingClientRect();







      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;







      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;







      raycaster.setFromCamera(pointer, camera);







      if (raycaster.ray.intersectPlane(plane, intersection)) {







        pointerDrag.current.target.position.x = THREE.MathUtils.clamp(intersection.x, -5, 5);







        pointerDrag.current.target.position.z = THREE.MathUtils.clamp(intersection.z, -3.5, 3.5);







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







    window.addEventListener("resize", resize);















    let animationId;







    const clock = new THREE.Clock();















    const animate = () => {







      animationId = requestAnimationFrame(animate);















      const delta = Math.min(clock.getDelta(), 0.035);







      const elapsed = clock.elapsedTime;







      const now = performance.now();















      if (handDrag.current?.target) {







        const target = handDrag.current.target;







        selectionHalo.visible = true;







        selectionHalo.position.x = target.position.x;







        selectionHalo.position.z = target.position.z;







        selectionHalo.position.y = 0.025;







      } else {







        selectionHalo.visible = false;







      }















      objects.forEach((object) => {







        if (







          object === pointerDrag.current?.target ||







          object === handDrag.current?.target







        ) return;















        const data = object.userData;







        const phase = data.phase || 0;















        if (data.kind === "creature") {







          // Individual movement personalities







          const id = data.creatureId;







          const speed = id === "bot" ? 0.65 : id === "bunny" ? 1.0 : 0.45;







          const range = id === "bunny" ? 0.85 : 0.55;















          const wanderX =







            (data.homeX || 0) + Math.sin(elapsed * speed + phase) * range;















          const wanderZ =







            (data.homeZ || 0) + Math.cos(elapsed * speed * 0.7 + phase) * 0.35;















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















          const bob = Math.sin(elapsed * 2 + phase) * 0.07;







          object.position.y = bob + data.jumpHeight;















          // Different movement styles







          if (id === "bunny") {







            object.rotation.z = Math.sin(elapsed * 3 + phase) * 0.045;







            object.scale.y = 1 + Math.sin(elapsed * 3 + phase) * 0.045;







          } else if (id === "bot") {







            object.rotation.y =







              Math.sin(elapsed * 0.8 + phase) * 0.22;







            object.rotation.x = Math.sin(elapsed * 1.5 + phase) * 0.025;







          } else {







            object.rotation.y =







              Math.sin(elapsed * 0.7 + phase) * 0.2;







            object.scale.y = 1 + Math.sin(elapsed * 2.4 + phase) * 0.035;







          }















          // Temporary excitement reaction







          if (data.reactionUntil > now) {







            const pulse = 1 + Math.sin(elapsed * 18) * 0.07;







            object.scale.x = pulse;







            object.scale.z = pulse;







          } else {







            object.scale.x += (1 - object.scale.x) * delta * 5;







            object.scale.z += (1 - object.scale.z) * delta * 5;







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







            object.position.x = THREE.MathUtils.clamp(







              object.position.x, -5, 5







            );







            data.vx *= -0.65;







          }















          if (object.position.z < -3.5 || object.position.z > 3.5) {







            object.position.z = THREE.MathUtils.clamp(







              object.position.z, -3.5, 3.5







            );







            data.vz *= -0.65;







          }















          // Rotation responds to movement







          object.rotation.x += (data.vz * 0.7 + 0.003) * delta;







          object.rotation.z -= data.vx * 0.7 * delta;







          object.rotation.y += 0.35 * delta;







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







          ) continue;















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















      if (game.target) {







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
            pointerDrag.current?.target ||
            handDrag.current?.target;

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















    animate();















    addCreature("blob");







    addCreature("bunny");







    addCreature("bot");















    updateStatus("Playground ready");















    return () => {







      cancelAnimationFrame(animationId);







      window.removeEventListener("resize", resize);







      renderer.domElement.removeEventListener("pointerdown", onPointerDown);







      renderer.domElement.removeEventListener("pointermove", onPointerMove);







      renderer.domElement.removeEventListener("pointerup", onPointerUp);







      renderer.domElement.removeEventListener("pointercancel", onPointerUp);







      scene.traverse((item) => {







        if (item.geometry) item.geometry.dispose();







        if (item.material) {







          if (Array.isArray(item.material)) item.material.forEach((m) => m.dispose());







          else item.material.dispose();







        }







      });







      renderer.dispose();







      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);







      sceneApi.current = null;







      pointerDrag.current = null;







    };







  }, [addCreature, updateStatus]);















  useEffect(() => {







    const api = sceneApi.current;







    if (!api) return;















    const cameraMode = mode === "camera";







      const preset = ENVIRONMENTS[environment] || ENVIRONMENTS.meadow;







    api.scene.background = cameraMode ? null : new THREE.Color(preset.background);







    api.renderer.setClearColor(preset.background, cameraMode ? 0 : 1);















    api.floor.material.color.setHex(cameraMode ? 0xffffff : preset.floor);







    api.floor.material.transparent = cameraMode;







    api.floor.material.opacity = cameraMode ? 0.14 : 1;







    api.floor.material.needsUpdate = true;















    api.grid.material.transparent = cameraMode;







    api.grid.material.opacity = cameraMode ? 0.22 : 1;







    api.grid.material.needsUpdate = true;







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















    const latestToy = [...api.objects]







      .reverse()







      .find((object) => object.userData.kind === "toy");















    if (latestToy) {







      tintObject(latestToy);







      latestToy.scale.setScalar(studioScale);







    }







  }, [studioColor, studioScale, selected, objectCount]);















  const stopCamera = useCallback(() => {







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







      } catch {







        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });







      }















      cameraStream.current = stream;







      if (videoRef.current) {







        videoRef.current.srcObject = stream;







        await videoRef.current.play();







      }







      setCameraOn(true);







      setMode("camera");







      updateStatus("Camera connected");







      setMessage("Your world is now around you.");







    } catch (error) {







      updateStatus(error.name === "NotAllowedError" ? "Camera permission was denied" : "Could not open camera");







      setMessage("Allow camera access in your browser settings, then try again.");







    }







  }, [updateStatus]);















  const startHandTracking = useCallback(async () => {







    if (!cameraStream.current || !videoRef.current) {







      await startCamera();







      return;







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







          modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",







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







            thumb.y - index.y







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







            stageHeight / videoHeight







          );















          const renderedWidth = videoWidth * scale;







          const renderedHeight = videoHeight * scale;















          const cropX = (renderedWidth - stageWidth) / 2;







          const cropY = (renderedHeight - stageHeight) / 2;















          const midpointX = (thumb.x + index.x) / 2;







          const midpointY = (thumb.y + index.y) / 2;















          const visibleX =







            (midpointX * renderedWidth - cropX) / stageWidth;















          const visibleY =







            (midpointY * renderedHeight - cropY) / stageHeight;















          // Match the mirrored front-camera display.







          const screenX = 1 - visibleX;







          const screenY = visibleY;















          const pointer = new THREE.Vector2(







            screenX * 2 - 1,







            1 - screenY * 2







          );















          const raycaster = new THREE.Raycaster();







          raycaster.setFromCamera(pointer, api.camera);















          // Intersect the actual 3D floor instead of using fixed multipliers.







          const floor = new THREE.Plane(







            new THREE.Vector3(0, 1, 0),







            0







          );















          const floorPoint = new THREE.Vector3();







          const hasFloorPoint = raycaster.ray.intersectPlane(







            floor,







            floorPoint







          );















          // Hysteresis: easier to maintain a pinch than to accidentally start one.







          const pinch = handDrag.current







            ? pinchDistance < 0.085







            : pinchDistance < 0.055;















          if (hasFloorPoint) {







            api.handCursor.visible = true;







            api.handCursor.position.set(floorPoint.x, 0, floorPoint.z);







            api.cursorRing.material.color.setHex(







              pinch ? 0xffb45e : 0x65e6bd







            );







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







                  2.8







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







              5







            );















            const desiredZ = THREE.MathUtils.clamp(







              floorPoint.z + drag.offsetZ,







              -3.5,







              3.5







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







      setMessage("Check your internet connection and try again. Touch and mouse still work.");







    } finally {







      setTrackingLoading(false);







    }







  }, [startCamera, updateStatus]);















  useEffect(() => {







    return () => {







      if (trackingFrame.current) cancelAnimationFrame(trackingFrame.current);







      if (handTask.current) handTask.current.close();







      if (cameraStream.current) cameraStream.current.getTracks().forEach((track) => track.stop());







    };







  }, []);















  const chosen = CREATURES.find((item) => item.id === selected) || CREATURES[0];























  // Star Catcher target lifecycle







  const removeStarTarget = () => {







    const game = gameRef.current;







    const api = sceneApi.current;







    if (game.target && api) {







      api.scene.remove(game.target);







      game.target.traverse((child) => {







        if (child.geometry) child.geometry.dispose();







        if (child.material) {







          if (Array.isArray(child.material)) {







            child.material.forEach((material) => material.dispose());







          } else {







            child.material.dispose();







          }







        }







      });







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







      roughness: 0.35







    });







    const ringMaterial = new THREE.MeshBasicMaterial({







      color: 0xffe4a0,







      transparent: true,







      opacity: 0.8







    });















    const star = new THREE.Mesh(







      new THREE.OctahedronGeometry(0.28, 1),







      starMaterial







    );







    star.position.y = 0.82;







    star.scale.set(1, 1.25, 0.55);







    target.add(star);















    const ring = new THREE.Mesh(







      new THREE.TorusGeometry(0.43, 0.035, 8, 36),







      ringMaterial







    );







    ring.rotation.x = Math.PI / 2;







    ring.position.y = 0.42;







    target.add(ring);















    target.position.set(







      (Math.random() - 0.5) * 8,







      0,







      (Math.random() - 0.5) * 5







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







    setMessage("Star Catcher started! Move your creatures and toys to collect stars.");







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







    <main className="app-shell">







      <header className="topbar">







        <a className="brand" href="#home" aria-label="MoveSync home">







          <span className="brand-icon">m</span>







          <span>movesync<span className="brand-dot">.</span></span>







        </a>







        <div className="top-center"><span className="live-dot" /> YOUR INTERACTIVE PLAYGROUND</div>







        <div className="top-right">







          <span className="save-label"><span className="tiny-dot" /> SESSION READY</span>







          <div className="avatar">M</div>







        </div>







      </header>















      <section className="workspace">







        <aside className="left-panel">







          <div className="eyebrow">THE PLAYGROUND</div>







          <h1>Make a little<br /><em>magic.</em></h1>







          <p className="intro">A world that moves with you. Meet your creatures, play with objects, and let your hands lead the way.</p>















          <div className="section-label">YOUR WORLD</div>







          <div className="mode-switch">







            <button className={mode === "world" ? "mode active" : "mode"} onClick={() => setMode("world")}>







              <span className="mode-icon">◈</span><span><b>Virtual world</b><small>Explore the space</small></span>







            </button>







            <button className={mode === "camera" ? "mode active" : "mode"} onClick={() => { if (cameraOn) setMode("camera"); else startCamera(); }}>







              <span className="mode-icon">◎</span><span><b>Camera world</b><small>Play in your space</small></span>







            </button>







          </div>















          <div className="section-label creatures-heading">MEET YOUR CREATURES <span>03</span></div>







          <div className="creature-list">







            {CREATURES.map((creature, index) => (







              <button key={creature.id} className={selected === creature.id ? "creature-card selected" : "creature-card"} onClick={() => { setSelected(creature.id); setMessage(`${creature.name} says hello!`); }}>







                <span className={`creature-thumb creature-${creature.id}`}><i>{["●", "◡", "▪"][index]}</i></span>







                <span className="creature-info"><b>{creature.name}</b><small>{creature.description}</small></span>







                <span className="creature-arrow">↗</span>







              </button>







            ))}







          </div>















          <div className="sidebar-note">







            <span className="sparkle">✳</span>







            <div><b>Little tip</b><p>Try pinching your thumb and index finger to pick things up.</p></div>







          </div>







        </aside>















        <section className="stage-column">







          <div className="stage-heading">







            <div><div className="eyebrow">LIVE SCENE / 01</div><h2>{mode === "world" ? "Your little universe" : "Your camera world"}</h2></div>







            <div className="stage-tools">







              <span className="object-count">{String(objectCount).padStart(2, "0")} OBJECTS</span>







              <button className="icon-button" title="Reset playground" onClick={clearPlayground}>↺</button>







            </div>







          </div>















          <div className={`stage ${mode === "camera" ? "camera-stage" : ""}`}>







            <video ref={videoRef} className="camera-video" autoPlay muted playsInline />







            <div className="scene-mount" ref={mountRef} />







            <div className="stage-topline"><span className="stage-chip"><i /> {mode === "camera" ? "CAMERA OVERLAY" : "WORLD MODE"}</span><span className="stage-coordinates">SPACE 01 — OPEN PLAY</span></div>







            <div className="stage-bottomline">







              <span className="status-pill"><i className={handSeen ? "status-live" : ""} />{status}</span>







              <span className="drag-hint">DRAG TO MOVE <b>↗</b></span>







            </div>







            {mode === "camera" && !cameraOn && <div className="camera-placeholder"><span>◎</span><b>Your camera world</b><p>Turn on your camera to bring the playground into your space.</p><button className="primary-button" onClick={startCamera}>Enable camera</button></div>}







          </div>















          <div className="scene-caption"><span className="caption-sparkle">✳</span><span>{message}</span><span className="caption-right">MADE FOR CURIOUS MINDS</span></div>















          <div className="control-dock">







            <div className="dock-group">







              <span className="dock-label">CREATE</span>







              <button className={activeTool === "creatures" ? "dock-button active" : "dock-button"} onClick={() => setActiveTool("creatures")}><span>♧</span> Creatures</button>







              <button className={activeTool === "objects" ? "dock-button active" : "dock-button"} onClick={() => setActiveTool("objects")}><span>◇</span> Objects</button>







            </div>







            <div className="dock-divider" />







            <div className="dock-group gesture-group">







              <span className="dock-label">INTERACTION</span>







              <button className="gesture-button" onClick={trackingOn ? stopCamera : startHandTracking} disabled={trackingLoading}>







                <span className="hand-symbol">☝</span>







                <span><b>{trackingLoading ? "Loading..." : trackingOn ? "Hand tracking on" : "Use hand gestures"}</b><small>{trackingOn ? "Pinch to grab" : "Camera required"}</small></span>







                <i className={trackingOn ? "toggle on" : "toggle"} />







              </button>







            </div>







            <div className="dock-divider" />







            <button className="camera-action" onClick={cameraOn ? stopCamera : startCamera}><span>◎</span>{cameraOn ? "Turn camera off" : "Turn camera on"}</button>







          </div>















          <div className="mobile-create">







            <button onClick={() => setActiveTool("creatures")}>Creatures</button>







            <button onClick={() => setActiveTool("objects")}>Objects</button>







            <button onClick={cameraOn ? stopCamera : startCamera}>{cameraOn ? "Camera off" : "Camera on"}</button>







          </div>







        </section>















        <aside className="right-panel">







          <div className="right-heading"><div className="eyebrow">CREATIVE TOOLS</div><span className="tool-count">01 / 02</span></div>







          <div className="tool-card">







            <div className="tool-card-top"><span className="tool-icon">✳</span><span className="tool-kicker">PLAY MODE</span></div>







            <h3>{activeTool === "creatures" ? "Bring a friend." : "Make something."}</h3>







            <p>{activeTool === "creatures" ? "Add a new character to your little world." : "Drop playful shapes into the scene and move them around."}</p>







            {activeTool === "creatures" ? (







              <div className="add-list">







                {CREATURES.map((creature) => <button key={creature.id} onClick={() => addCreature(creature.id)}><span className={`mini-creature mini-${creature.id}`} /> <span>{creature.name}</span><b>+</b></button>)}







              </div>







            ) : (







              <div className="shape-list">







                <button onClick={() => addToy("sphere")}><span className="shape-ball" />Sphere <b>+</b></button>







                <button onClick={() => addToy("box")}><span className="shape-box" />Cube <b>+</b></button>







                <button onClick={() => addToy("ring")}><span className="shape-ring" />Ring <b>+</b></button>







              </div>







            )}







          </div>















          <div className="tool-card studio-card">







            <div className="tool-card-top">







              <span className="tool-icon">✳</span>







              <span className="tool-kicker">CREATIVE STUDIO</span>







            </div>







            <h3>Make it yours.</h3>







            <p>Change your creature, plaything and world appearance.</p>















            <label className="studio-field">







              <span>CREATURE / TOY COLOUR</span>







              <input







                type="color"







                value={studioColor}







                onChange={(event) => setStudioColor(event.target.value)}







                aria-label="Choose creature and toy colour"







              />







            </label>















            <div className="studio-swatches">







              {["#91d8bd", "#f0b5c4", "#f2c879", "#91b9e7", "#b6a0e0", "#f3a88e"].map((color) => (







                <button







                  key={color}







                  type="button"







                  className={studioColor === color ? "studio-swatch active" : "studio-swatch"}







                  style={{ backgroundColor: color }}







                  onClick={() => setStudioColor(color)}







                  aria-label={"Set colour " + color}







                  title={color}







                />







              ))}







            </div>















            <label className="studio-field studio-range">







              <span>LATEST TOY SIZE</span>







              <b>{studioScale.toFixed(2)}×</b>







              <input







                type="range"







                min="0.65"







                max="1.6"







                step="0.05"







                value={studioScale}







                onChange={(event) => setStudioScale(Number(event.target.value))}







              />







            </label>















            <div className="studio-field">







              <span>WORLD ENVIRONMENT</span>







              <div className="environment-options">







                {Object.entries(ENVIRONMENTS).map(([key, preset]) => (







                  <button







                    key={key}







                    type="button"







                    className={environment === key ? "environment-button active" : "environment-button"}







                    onClick={() => setEnvironment(key)}







                  >







                    {preset.name}







                  </button>







                ))}







              </div>







            </div>







          </div>















          <div className="tool-card gesture-card">







            <div className="tool-card-top"><span className="tool-icon hand-card-icon">☝</span><span className="tool-kicker">NATURAL CONTROL</span></div>







            <h3>Move with a pinch.</h3>







            <p>Your hands become the controller. No extra hardware, no complicated setup.</p>







            <div className="gesture-steps">







              <div><span>01</span><i>☝</i><p>Show your hand</p></div>







              <div><span>02</span><i>⌁</i><p>Pinch to grab</p></div>







              <div><span>03</span><i>✳</i><p>Move and release</p></div>







            </div>







            <button className="outline-button" onClick={trackingOn ? stopCamera : startHandTracking}>{trackingOn ? "Stop hand control" : "Try hand control"} <span>↗</span></button>







          </div>























          <div className="tool-card star-catcher-card">







            <div className="tool-card-top">







              <span className="tool-icon">✦</span>







              <span className="tool-kicker">MINI GAME / 01</span>







            </div>







            <h3>Star Catcher.</h3>







            <p>Guide your creatures and toys into floating stars. Collect as many as you can before time runs out.</p>















            <div className="star-game-stats">







              <div>







                <span>STARS</span>







                <strong>{gameScore}</strong>







              </div>







              <div>







                <span>TIME LEFT</span>







                <strong className={gameTime <= 10 ? "star-time-warning" : ""}>{gameTime}s</strong>







              </div>







            </div>















            <div className="star-game-progress">







              <span style={{ width: ((60 - gameTime) / 60 * 100) + "%" }} />







            </div>















            {gameStatus === "playing" ? (







              <button className="star-game-primary" onClick={pauseStarCatcher}>Pause game</button>







            ) : gameStatus === "paused" ? (







              <button className="star-game-primary" onClick={pauseStarCatcher}>Resume game</button>







            ) : (







              <button className="star-game-primary" onClick={startStarCatcher}>







                {gameStatus === "finished" ? "Play again" : "Start Star Catcher"}







              </button>







            )}















            {gameStatus !== "idle" && (







              <button className="star-game-reset" onClick={resetStarCatcher}>Reset game</button>







            )}















            <div className="star-game-hint">







              {gameStatus === "playing"







                ? "Move anything in the playground into the glowing star."







                : gameStatus === "paused"







                ? "Your game is paused."







                : gameStatus === "finished"







                ? "Final score: " + gameScore + " stars."







                : "60 seconds. Every creature and toy can collect a star."}







            </div>







          </div>















          <div className="selected-card">







            <div className="selected-label">CURRENTLY SELECTED</div>







            <div className="selected-row"><span className={`selected-orb orb-${chosen.id}`} /><div><b>{chosen.name}</b><small>{chosen.type} · Your companion</small></div><span className="selected-check">✓</span></div>







          </div>







        </aside>







      </section>















      <footer className="footer"><span>© 2026 MOVESYNC STUDIO</span><span>MOVE A LITTLE. IMAGINE A LOT.</span><span>BUILT FOR PLAY <b>✳</b></span></footer>







    </main>







  );







}















export default App;
