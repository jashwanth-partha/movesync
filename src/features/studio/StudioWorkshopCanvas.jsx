import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { CREATURES, ENVIRONMENTS } from "../playground/data";
import {
  disposeObjectResources,
  makeCreature,
} from "../playground/scene/actors";
import {
  applyCharacterAppearanceToMesh,
  clampCharacterScale,
  mountCharacterAccessory,
} from "./characterStyle";

const ENV_PALETTES = {
  meadow: {
    bgTop: "#1c4335",
    bgBottom: "#0c1d16",
    fog: 0x153428,
    hemiSky: 0xdff6e8,
    hemiGround: 0x264234,
    keyColor: 0xfff0d6,
    rimColor: 0x8ae8c8,
    accent: 0x9be8d0,
    pedestalTop: 0x1e382f,
    ring: 0x9be8d0,
    floor: 0x162d24,
    grid: "#9be8d0",
  },
  dusk: {
    bgTop: "#20274a",
    bgBottom: "#0d1022",
    fog: 0x181e3a,
    hemiSky: 0xcbd7ff,
    hemiGround: 0x252647,
    keyColor: 0xffd1a0,
    rimColor: 0x91b9e7,
    accent: 0xa6c4ff,
    pedestalTop: 0x232844,
    ring: 0xa6c4ff,
    floor: 0x151930,
    grid: "#91b9e7",
  },
  candy: {
    bgTop: "#492d4a",
    bgBottom: "#1f1224",
    fog: 0x37223a,
    hemiSky: 0xffe4f0,
    hemiGround: 0x3b233a,
    keyColor: 0xfff0df,
    rimColor: 0xf4b6cf,
    accent: 0xf4b6cf,
    pedestalTop: 0x412844,
    ring: 0xf4b6cf,
    floor: 0x2b192e,
    grid: "#f0b5c4",
  },
  aurora: {
    bgTop: "#113847",
    bgBottom: "#081721",
    fog: 0x0d2836,
    hemiSky: 0xb8fff0,
    hemiGround: 0x122c3c,
    keyColor: 0xd9fff4,
    rimColor: 0x72e6ff,
    accent: 0x7efce0,
    pedestalTop: 0x143343,
    ring: 0x7efce0,
    floor: 0x0c212c,
    grid: "#7efce0",
  },
  sunlit: {
    bgTop: "#544026",
    bgBottom: "#231a10",
    fog: 0x3f301d,
    hemiSky: 0xffe8bd,
    hemiGround: 0x3a2a17,
    keyColor: 0xffe09c,
    rimColor: 0xf4c87a,
    accent: 0xf4c87a,
    pedestalTop: 0x46351f,
    ring: 0xf4c87a,
    floor: 0x2e2214,
    grid: "#f4c87a",
  },
};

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

function createPedestalDialTexture(accentHex) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  [92, 146, 198, 224, 244].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = idx === 2 ? `${accentHex}88` : `${accentHex}2e`;
    ctx.lineWidth = idx === 2 ? 2.5 : 1.25;
    ctx.stroke();
  });

  for (let i = 0; i < 72; i += 1) {
    const angle = (i / 72) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const inner = isMajor ? 204 : 213;
    const outer = 224;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    ctx.strokeStyle = isMajor ? `${accentHex}bb` : `${accentHex}44`;
    ctx.lineWidth = isMajor ? 2.2 : 1.1;
    ctx.stroke();
  }

  ctx.strokeStyle = `${accentHex}22`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 190, cy);
  ctx.lineTo(cx + 190, cy);
  ctx.moveTo(cx, cy - 190);
  ctx.lineTo(cx, cy + 190);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48,
  );
  grad.addColorStop(0, "rgba(0, 0, 0, 0.56)");
  grad.addColorStop(0.55, "rgba(0, 0, 0, 0.22)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Lightweight horizon backdrop silhouettes matching each world theme
function buildWorkshopBackdrops() {
  const backdrops = {};

  // Meadow: rolling hills + layered pines
  const meadow = new THREE.Group();
  const hillGeo = new THREE.SphereGeometry(1, 20, 14);
  const farHillMat = new THREE.MeshStandardMaterial({ color: 0x244e39, roughness: 0.9 });
  const nearHillMat = new THREE.MeshStandardMaterial({ color: 0x2f6144, roughness: 0.88 });
  [
    [-8, -1.6, -9, 7, 2.2, 4],
    [0, -1.8, -10.5, 9, 2.4, 4.5],
    [8.5, -1.6, -9.2, 7.5, 2.1, 4],
  ].forEach(([x, y, z, sx, sy, sz], i) => {
    const h = new THREE.Mesh(hillGeo, i % 2 ? nearHillMat : farHillMat);
    h.position.set(x, y, z);
    h.scale.set(sx, sy, sz);
    meadow.add(h);
  });
  const pineTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4634, roughness: 0.9 });
  const pineLeafMat = new THREE.MeshStandardMaterial({ color: 0x3b6e49, roughness: 0.84 });
  const trunkGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.9, 6);
  const coneGeo = new THREE.ConeGeometry(0.75, 1.3, 7);
  [
    [-5.8, -0.2, -5.8, 1.05],
    [-4.3, -0.2, -7.2, 0.78],
    [4.6, -0.2, -6.8, 0.86],
    [6.1, -0.2, -5.6, 1.12],
  ].forEach(([x, y, z, s]) => {
    const tree = new THREE.Group();
    const tr = new THREE.Mesh(trunkGeo, pineTrunkMat);
    tr.position.y = 0.45;
    const c1 = new THREE.Mesh(coneGeo, pineLeafMat);
    c1.position.y = 1.15;
    const c2 = new THREE.Mesh(coneGeo, pineLeafMat);
    c2.position.y = 1.85;
    c2.scale.setScalar(0.76);
    tree.add(tr, c1, c2);
    tree.position.set(x, y, z);
    tree.scale.setScalar(s);
    meadow.add(tree);
  });
  backdrops.meadow = meadow;

  // Dusk: mountain peaks + warm crescent/moon + stars
  const dusk = new THREE.Group();
  const peakGeo = new THREE.ConeGeometry(1, 1, 6);
  const duskPeakMat = new THREE.MeshStandardMaterial({ color: 0x2d3354, roughness: 0.86 });
  const duskPeakLit = new THREE.MeshStandardMaterial({ color: 0x454a70, roughness: 0.84 });
  [
    [-7.8, 2.2, -9.2, 3.8, 5.4, 3.2],
    [-3.2, 2.6, -10.4, 4.4, 6.2, 3.6],
    [3.4, 2.9, -10.2, 4.8, 6.8, 3.8],
    [8.2, 2.1, -9.0, 3.6, 5.2, 3.1],
  ].forEach(([x, y, z, sx, sy, sz], i) => {
    const p = new THREE.Mesh(peakGeo, i % 2 ? duskPeakLit : duskPeakMat);
    p.position.set(x, y, z);
    p.scale.set(sx, sy, sz);
    p.rotation.y = i * 0.5;
    dusk.add(p);
  });
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 22, 16),
    new THREE.MeshBasicMaterial({ color: 0xf6e2b8 }),
  );
  moon.position.set(-4.6, 4.4, -10.2);
  dusk.add(moon);
  backdrops.dusk = dusk;

  // Candy: pastel hills + glowing crystal spires
  const candy = new THREE.Group();
  const candyHillMat = new THREE.MeshStandardMaterial({ color: 0x6f4a73, roughness: 0.78 });
  const candyHillLit = new THREE.MeshStandardMaterial({ color: 0x9b6690, roughness: 0.76 });
  [
    [-8, -1.5, -8.8, 7.2, 2.4, 4],
    [0.5, -1.7, -10.2, 9.2, 2.7, 4.5],
    [8.5, -1.5, -9.1, 7.5, 2.3, 4],
  ].forEach(([x, y, z, sx, sy, sz], i) => {
    const h = new THREE.Mesh(hillGeo, i % 2 ? candyHillLit : candyHillMat);
    h.position.set(x, y, z);
    h.scale.set(sx, sy, sz);
    candy.add(h);
  });
  const crystGeo = new THREE.OctahedronGeometry(0.65, 0);
  const crystColors = [0xf0b5c4, 0xf2c879, 0x91d8bd];
  [
    [-5.6, 0.75, -5.8, 0.9, 1.85],
    [-3.9, 0.45, -7.2, 0.65, 1.25],
    [4.4, 0.55, -6.9, 0.72, 1.4],
    [5.9, 0.85, -5.5, 0.95, 1.95],
  ].forEach(([x, y, z, sx, sy], i) => {
    const c = new THREE.Mesh(
      crystGeo,
      new THREE.MeshStandardMaterial({
        color: crystColors[i % crystColors.length],
        emissive: crystColors[i % crystColors.length],
        emissiveIntensity: 0.28,
        roughness: 0.3,
        metalness: 0.25,
      }),
    );
    c.position.set(x, y, z);
    c.scale.set(sx, sy, sx);
    c.rotation.z = (i % 2 ? -1 : 1) * 0.16;
    candy.add(c);
  });
  backdrops.candy = candy;

  // Aurora: icy peaks + sweeping northern lights ribbons
  const aurora = new THREE.Group();
  const icePeakMat = new THREE.MeshStandardMaterial({ color: 0x16394e, roughness: 0.72 });
  const icePeakLit = new THREE.MeshStandardMaterial({ color: 0x265d75, roughness: 0.62 });
  [
    [-7.5, 2.1, -9.2, 3.6, 5.2, 3.0],
    [-2.5, 2.8, -10.5, 4.4, 6.4, 3.4],
    [3.8, 2.5, -10.0, 4.2, 5.8, 3.4],
    [8.4, 2.0, -9.0, 3.6, 5.0, 3.0],
  ].forEach(([x, y, z, sx, sy, sz], i) => {
    const p = new THREE.Mesh(peakGeo, i % 2 ? icePeakLit : icePeakMat);
    p.position.set(x, y, z);
    p.scale.set(sx, sy, sz);
    aurora.add(p);
  });
  [0x72f7df, 0x7cb8ff].forEach((col, i) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-9.5, 3.6 + i * 0.7, -8.5 - i),
      new THREE.Vector3(-3, 4.7 + i * 0.5, -9.5 - i),
      new THREE.Vector3(3.2, 3.9 + i * 0.7, -9.0 - i),
      new THREE.Vector3(9.5, 4.8 + i * 0.5, -8.8 - i),
    ]);
    const arc = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 32, 0.28, 6, false),
      new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    aurora.add(arc);
  });
  backdrops.aurora = aurora;

  // Sunlit: golden dunes + low warm sun + stone pillars
  const sunlit = new THREE.Group();
  const duneMatA = new THREE.MeshStandardMaterial({ color: 0x755936, roughness: 0.88 });
  const duneMatB = new THREE.MeshStandardMaterial({ color: 0x9c7848, roughness: 0.85 });
  [
    [-8, -1.6, -9, 7.6, 2.1, 4],
    [0, -1.8, -10.5, 9.6, 2.3, 4.5],
    [8.2, -1.6, -9.2, 7.4, 2.1, 4],
  ].forEach(([x, y, z, sx, sy, sz], i) => {
    const h = new THREE.Mesh(hillGeo, i % 2 ? duneMatB : duneMatA);
    h.position.set(x, y, z);
    h.scale.set(sx, sy, sz);
    sunlit.add(h);
  });
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(1.35, 24, 18),
    new THREE.MeshBasicMaterial({ color: 0xffe09c }),
  );
  sun.position.set(4.8, 3.8, -10.6);
  sunlit.add(sun);
  const colMat = new THREE.MeshStandardMaterial({ color: 0xc9a471, roughness: 0.76 });
  const colGeo = new THREE.CylinderGeometry(0.24, 0.3, 2.1, 10);
  [
    [-5.4, 0.65, -5.8, 1.0],
    [5.2, 0.55, -6.2, 0.85],
  ].forEach(([x, y, z, s]) => {
    const col = new THREE.Mesh(colGeo, colMat);
    col.position.set(x, y, z);
    col.scale.setScalar(s);
    sunlit.add(col);
  });
  backdrops.sunlit = sunlit;

  return backdrops;
}

export default function StudioWorkshopCanvas({
  creatureId,
  color,
  finish = "satin",
  characterScale = 1,
  accessory = "none",
  idleStyle = "gentle",
  environment = "meadow",
  effect = "halo",
  turntable = true,
  resetSignal = 0,
  reactEvent = null,
}) {
  const hostRef = useRef(null);
  const stateRef = useRef({
    creatureId,
    color,
    finish,
    characterScale,
    accessory,
    idleStyle,
    environment,
    effect,
    turntable,
  });
  const apiRef = useRef(null);

  stateRef.current = {
    creatureId,
    color,
    finish,
    characterScale,
    accessory,
    idleStyle,
    environment,
    effect,
    turntable,
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x153428, 0.042);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 60);
    const camSpherical = {
      theta: 0.28,
      phi: 1.24,
      radius: 4.35,
      targetTheta: 0.28,
      targetPhi: 1.24,
      targetRadius: 4.35,
    };

    // Studio 3-point + hemisphere rig
    const hemiLight = new THREE.HemisphereLight(0xdff6e8, 0x264234, 0.98);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff0d6, 2.08);
    keyLight.position.set(4.2, 6.2, 4.8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -3.5;
      keyLight.shadow.camera.right = 3.5;
      keyLight.shadow.camera.top = 3.5;
      keyLight.shadow.camera.bottom = -3.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x8ae8c8, 1.4);
    rimLight.position.set(-4.5, 3.2, -3.8);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0xffffff, 0.58, 14);
    fillLight.position.set(-2.5, 1.6, 3.2);
    scene.add(fillLight);

    // Environment backdrop group (diorama silhouette behind pedestal)
    const backdrops = buildWorkshopBackdrops();
    Object.values(backdrops).forEach((bg) => scene.add(bg));

    // Tiered futuristic creative workshop pedestal
    const workshopGroup = new THREE.Group();
    scene.add(workshopGroup);

    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x162028,
      roughness: 0.42,
      metalness: 0.68,
    });
    const topMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e382f,
      roughness: 0.28,
      metalness: 0.35,
      clearcoat: 0.5,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x9be8d0,
      emissive: 0x9be8d0,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.72,
    });
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x162d24,
      roughness: 0.8,
      metalness: 0.14,
    });

    const outerPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(2.35, 2.65, 0.22, 64),
      baseMat,
    );
    outerPlinth.position.y = -0.3;
    outerPlinth.receiveShadow = true;
    workshopGroup.add(outerPlinth);

    const mainDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 2.05, 0.16, 64),
      topMat,
    );
    mainDeck.position.y = -0.1;
    mainDeck.receiveShadow = true;
    workshopGroup.add(mainDeck);

    const glowRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.93, 0.022, 12, 80),
      ringMat,
    );
    glowRim.rotation.x = Math.PI / 2;
    glowRim.position.y = -0.02;
    workshopGroup.add(glowRim);

    const outerHaloTrim = new THREE.Mesh(
      new THREE.TorusGeometry(2.45, 0.015, 10, 80),
      new THREE.MeshStandardMaterial({
        color: 0xcfdce6,
        roughness: 0.3,
        metalness: 0.85,
      }),
    );
    outerHaloTrim.rotation.x = Math.PI / 2;
    outerHaloTrim.position.y = -0.2;
    workshopGroup.add(outerHaloTrim);

    let dialTexture = createPedestalDialTexture("#9be8d0");
    dialTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const dialMat = new THREE.MeshBasicMaterial({
      map: dialTexture,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const dialDisc = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), dialMat);
    dialDisc.rotation.x = -Math.PI / 2;
    dialDisc.position.y = -0.016;
    workshopGroup.add(dialDisc);

    const shadowTex = createContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.05, 2.05),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = -0.012;
    workshopGroup.add(contactShadow);

    const labFloor = new THREE.Mesh(new THREE.CircleGeometry(22, 64), floorMat);
    labFloor.rotation.x = -Math.PI / 2;
    labFloor.position.y = -0.42;
    workshopGroup.add(labFloor);

    // Subject turntable container — ONLY the selected MoveSync character + additive effects
    const turntableGroup = new THREE.Group();
    scene.add(turntableGroup);

    const effectsGroup = new THREE.Group();
    turntableGroup.add(effectsGroup);

    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.018, 12, 72),
      new THREE.MeshStandardMaterial({
        color: 0x9be8d0,
        emissive: 0x9be8d0,
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.8,
      }),
    );
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.y = 0.04;
    effectsGroup.add(haloRing);

    const prismRingA = new THREE.Mesh(
      new THREE.TorusGeometry(1.32, 0.014, 10, 64),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x9be8d0,
        emissiveIntensity: 0.55,
        roughness: 0.15,
        metalness: 0.9,
      }),
    );
    prismRingA.position.y = 0.85;
    prismRingA.rotation.x = 0.55;
    effectsGroup.add(prismRingA);

    const prismRingB = new THREE.Mesh(
      new THREE.TorusGeometry(1.52, 0.011, 10, 64),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xf4c87a,
        emissiveIntensity: 0.45,
        roughness: 0.15,
        metalness: 0.9,
      }),
    );
    prismRingB.position.y = 0.88;
    prismRingB.rotation.z = -0.6;
    effectsGroup.add(prismRingB);

    const SPARKLE_COUNT = 36;
    const sparkleGeo = new THREE.OctahedronGeometry(0.036, 0);
    const sparkleMat = new THREE.MeshBasicMaterial({
      color: 0xcfffe8,
      transparent: true,
      opacity: 0.84,
    });
    const sparkles = new THREE.InstancedMesh(sparkleGeo, sparkleMat, SPARKLE_COUNT);
    sparkles.frustumCulled = false;
    const sparkleSeeds = Array.from({ length: SPARKLE_COUNT }, (_, i) => ({
      angle: (i / SPARKLE_COUNT) * Math.PI * 2 + Math.random() * 0.4,
      radius: 1.18 + (i % 5) * 0.28,
      yBase: 0.25 + ((i * 7) % 11) * 0.16,
      speed: 0.35 + (i % 4) * 0.12,
      phase: i * 1.17,
      scale: 0.55 + (i % 3) * 0.3,
    }));
    effectsGroup.add(sparkles);

    const _dummy = new THREE.Object3D();

    let creatureMesh = null;
    let mountedCreatureId = null;
    let currentCharScale = clampCharacterScale(stateRef.current.characterScale);
    let popInProgress = 1;
    let reactionType = "bounce";
    let reactionStart = -1;
    let reactionDuration = 900;

    const applyCharacterStyle = () => {
      if (!creatureMesh) return;
      applyCharacterAppearanceToMesh(creatureMesh, {
        color: stateRef.current.color,
        finish: stateRef.current.finish,
      });
      mountCharacterAccessory(
        creatureMesh,
        stateRef.current.creatureId,
        stateRef.current.accessory,
      );
    };

    const syncCreature = () => {
      const targetId = stateRef.current.creatureId;
      if (mountedCreatureId !== targetId) {
        if (creatureMesh) {
          turntableGroup.remove(creatureMesh);
          disposeObjectResources(creatureMesh);
          creatureMesh = null;
        }
        const meta = CREATURES.find((c) => c.id === targetId) ?? CREATURES[0];
        // EXACT original character model from actors.js — zero geometry/proportion changes
        creatureMesh = makeCreature(meta.type, stateRef.current.color);
        creatureMesh.position.set(0, 0, 0);
        creatureMesh.scale.setScalar(currentCharScale * 0.72);
        turntableGroup.add(creatureMesh);
        mountedCreatureId = targetId;
        popInProgress = 0;
      }
      applyCharacterStyle();
    };

    const syncEnvironment = () => {
      const envKey = stateRef.current.environment;
      const palette = ENV_PALETTES[envKey] ?? ENV_PALETTES.meadow;
      scene.fog.color.setHex(palette.fog);
      hemiLight.color.setHex(palette.hemiSky);
      hemiLight.groundColor.setHex(palette.hemiGround);
      keyLight.color.setHex(palette.keyColor);
      rimLight.color.setHex(palette.rimColor);
      topMat.color.setHex(palette.pedestalTop);
      ringMat.color.setHex(palette.ring);
      ringMat.emissive.setHex(palette.ring);
      floorMat.color.setHex(palette.floor);
      haloRing.material.color.setHex(palette.accent);
      haloRing.material.emissive.setHex(palette.accent);
      prismRingA.material.emissive.setHex(palette.accent);
      sparkleMat.color.setHex(palette.hemiSky);

      Object.entries(backdrops).forEach(([key, bg]) => {
        bg.visible = key === envKey;
      });

      const nextTex = createPedestalDialTexture(palette.grid);
      nextTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      dialMat.map = nextTex;
      dialMat.needsUpdate = true;
      dialTexture.dispose();
      dialTexture = nextTex;
    };

    const syncEffects = () => {
      const eff = stateRef.current.effect;
      haloRing.visible = eff === "halo" || eff === "prism";
      prismRingA.visible = eff === "prism";
      prismRingB.visible = eff === "prism";
      sparkles.visible = eff === "sparkles" || eff === "prism";
    };

    syncCreature();
    syncEnvironment();
    syncEffects();

    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture?.(e.pointerId);
      renderer.domElement.style.cursor = "grabbing";
    };
    const onPointerMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      camSpherical.targetTheta -= dx * 0.0085;
      camSpherical.targetPhi = THREE.MathUtils.clamp(
        camSpherical.targetPhi - dy * 0.0065,
        0.55,
        1.52,
      );
    };
    const onPointerUp = (e) => {
      dragging = false;
      renderer.domElement.releasePointerCapture?.(e.pointerId);
      renderer.domElement.style.cursor = "grab";
    };
    const onWheel = (e) => {
      e.preventDefault();
      camSpherical.targetRadius = THREE.MathUtils.clamp(
        camSpherical.targetRadius + e.deltaY * 0.0028,
        2.5,
        7.2,
      );
    };
    const onDoubleClick = () => {
      camSpherical.targetTheta = 0.28;
      camSpherical.targetPhi = 1.24;
      camSpherical.targetRadius = 4.35;
    };

    renderer.domElement.style.cursor = "grab";
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointercancel", onPointerUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });
    renderer.domElement.addEventListener("dblclick", onDoubleClick);

    const resize = () => {
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");

    apiRef.current = {
      syncCreature,
      syncEnvironment,
      syncEffects,
      resetView: onDoubleClick,
      triggerReact: (type = "bounce") => {
        reactionType = type;
        reactionStart = performance.now();
        reactionDuration = type === "spin" ? 950 : 880;
      },
    };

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
      elapsed += delta;

      const damp = isSoftwareGl ? 24 : 9.5;
      camSpherical.theta = THREE.MathUtils.damp(camSpherical.theta, camSpherical.targetTheta, damp, delta);
      camSpherical.phi = THREE.MathUtils.damp(camSpherical.phi, camSpherical.targetPhi, damp, delta);
      camSpherical.radius = THREE.MathUtils.damp(camSpherical.radius, camSpherical.targetRadius, damp, delta);

      const sinPhi = Math.sin(camSpherical.phi);
      camera.position.set(
        camSpherical.radius * sinPhi * Math.sin(camSpherical.theta),
        0.74 + camSpherical.radius * Math.cos(camSpherical.phi),
        camSpherical.radius * sinPhi * Math.cos(camSpherical.theta),
      );
      camera.lookAt(0, 0.72, 0);

      const allowMotion = !reducedMotion?.matches;
      if (allowMotion && stateRef.current.turntable && !dragging) {
        turntableGroup.rotation.y += delta * 0.34;
      }

      if (creatureMesh) {
        // Smooth uniform scale damping + gentle pop-in on character switch
        const targetScale = clampCharacterScale(stateRef.current.characterScale);
        currentCharScale = THREE.MathUtils.damp(currentCharScale, targetScale, 10, delta);
        if (popInProgress < 1) {
          popInProgress = Math.min(1, popInProgress + delta * 3.8);
        }
        const popEase = 1 - (1 - popInProgress) ** 3;
        creatureMesh.scale.setScalar(currentCharScale * (allowMotion ? 0.76 + popEase * 0.24 : 1));
        contactShadow.scale.setScalar(currentCharScale);

        // Idle animation style
        const style = stateRef.current.idleStyle || "gentle";
        let idleY = 0;
        let idleRotZ = 0;
        let idleRotY = 0;
        if (allowMotion) {
          if (style === "bouncy") {
            idleY = Math.abs(Math.sin(elapsed * 3.2)) * 0.14;
            idleRotZ = Math.sin(elapsed * 3.2) * 0.04;
          } else if (style === "curious") {
            idleY = Math.sin(elapsed * 2.0) * 0.03;
            idleRotZ = Math.sin(elapsed * 1.4) * 0.1;
            idleRotY = Math.sin(elapsed * 0.9) * 0.22;
          } else if (style === "calm") {
            idleY = Math.sin(elapsed * 1.1) * 0.045;
          } else {
            idleY = Math.sin(elapsed * 2.1) * 0.025;
          }
        }

        // Reaction override (bounce / spin / wave)
        let reactY = 0;
        let reactRotY = 0;
        let reactRotZ = 0;
        if (reactionStart >= 0) {
          const t = (now - reactionStart) / reactionDuration;
          if (t >= 1) {
            reactionStart = -1;
          } else {
            if (reactionType === "spin") {
              reactRotY = (1 - (1 - t) ** 3) * Math.PI * 2;
              reactY = Math.sin(t * Math.PI) * 0.28;
            } else if (reactionType === "wave") {
              reactRotZ = Math.sin(t * Math.PI * 4) * 0.18 * (1 - t * 0.4);
              reactY = Math.sin(t * Math.PI) * 0.16;
            } else {
              reactY = Math.abs(Math.sin(t * Math.PI * 2)) * 0.36 * (1 - t * 0.3);
            }
          }
        }

        creatureMesh.position.y = idleY + reactY;
        creatureMesh.rotation.y = idleRotY + reactRotY;
        creatureMesh.rotation.z = idleRotZ + reactRotZ;

        if (creatureMesh.userData.ears) {
          const [lEar, rEar] = creatureMesh.userData.ears;
          const amp = style === "bouncy" ? 0.11 : 0.06;
          const wiggle = allowMotion ? Math.sin(elapsed * 2.8) * amp : 0;
          lEar.rotation.z = lEar.userData.baseRotationZ + wiggle;
          rEar.rotation.z = rEar.userData.baseRotationZ - wiggle;
        }
        if (creatureMesh.userData.antenna) {
          const sway = allowMotion ? Math.sin(elapsed * 3.1) * 0.09 : 0;
          creatureMesh.userData.antenna.rotation.z = sway;
        }

        // Gentle float for star-halo accessory
        const acc = creatureMesh.userData.accessoryGroup;
        if (acc?.userData?.floatingHalo && allowMotion) {
          acc.position.y = acc.userData.baseY + Math.sin(elapsed * 2.6) * 0.04;
          acc.rotation.y = elapsed * 0.7;
        }
      }

      if (prismRingA.visible && allowMotion) {
        prismRingA.rotation.y = elapsed * 0.48;
        prismRingA.rotation.x = 0.52 + Math.sin(elapsed * 0.7) * 0.18;
        prismRingB.rotation.x = -elapsed * 0.36;
        prismRingB.rotation.z = -0.58 + Math.cos(elapsed * 0.6) * 0.2;
      }
      if (haloRing.visible && allowMotion) {
        haloRing.material.emissiveIntensity = 0.7 + Math.sin(elapsed * 2.4) * 0.22;
      }
      if (sparkles.visible) {
        for (let i = 0; i < SPARKLE_COUNT; i += 1) {
          const seed = sparkleSeeds[i];
          const a = seed.angle + (allowMotion ? elapsed * seed.speed : 0);
          _dummy.position.set(
            Math.cos(a) * seed.radius,
            seed.yBase + (allowMotion ? Math.sin(elapsed * 1.6 + seed.phase) * 0.14 : 0),
            Math.sin(a) * seed.radius,
          );
          _dummy.rotation.set(elapsed * 0.9 + seed.phase, elapsed * 1.1, 0);
          _dummy.scale.setScalar(seed.scale);
          _dummy.updateMatrix();
          sparkles.setMatrixAt(i, _dummy.matrix);
        }
        sparkles.instanceMatrix.needsUpdate = true;
      }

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
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointercancel", onPointerUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      renderer.domElement.removeEventListener("dblclick", onDoubleClick);
      apiRef.current = null;
      disposeObjectResources(scene);
      dialTexture.dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    apiRef.current?.syncCreature();
  }, [creatureId, color, finish, accessory]);

  useEffect(() => {
    apiRef.current?.syncEnvironment();
  }, [environment]);

  useEffect(() => {
    apiRef.current?.syncEffects();
  }, [effect]);

  useEffect(() => {
    if (resetSignal > 0) apiRef.current?.resetView();
  }, [resetSignal]);

  useEffect(() => {
    if (reactEvent?.id) apiRef.current?.triggerReact(reactEvent.type || "bounce");
  }, [reactEvent]);

  const palette = ENV_PALETTES[environment] ?? ENV_PALETTES.meadow;

  return (
    <div
      className="studio-lab-canvas"
      style={{
        background: `radial-gradient(circle at 52% 38%, ${palette.bgTop} 0%, ${palette.bgBottom} 76%)`,
      }}
      aria-label={`Interactive 3D workshop preview of ${CREATURES.find((c) => c.id === creatureId)?.name ?? "character"} in ${ENVIRONMENTS[environment]?.name ?? "Meadow"}`}
    >
      <div className="studio-lab-mount" ref={hostRef} />
    </div>
  );
}
