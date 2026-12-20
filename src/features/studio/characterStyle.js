import * as THREE from "three";

export const CHARACTER_FINISHES = {
  satin: {
    id: "satin",
    label: "Satin",
    roughness: 0.36,
    metalness: 0.04,
    clearcoat: 0.44,
    clearcoatRoughness: 0.34,
    sheen: 0.0,
  },
  gloss: {
    id: "gloss",
    label: "Gloss",
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 0.96,
    clearcoatRoughness: 0.1,
    sheen: 0.0,
  },
  matte: {
    id: "matte",
    label: "Matte",
    roughness: 0.8,
    metalness: 0.01,
    clearcoat: 0.0,
    clearcoatRoughness: 0.9,
    sheen: 0.0,
  },
  velvet: {
    id: "velvet",
    label: "Velvet",
    roughness: 0.88,
    metalness: 0.02,
    clearcoat: 0.0,
    clearcoatRoughness: 0.85,
    sheen: 0.65,
  },
};

export const CHARACTER_ACCESSORIES = [
  { id: "none", label: "None" },
  { id: "crown", label: "Crown" },
  { id: "scarf", label: "Scarf" },
  { id: "star-halo", label: "Star halo" },
  { id: "glasses", label: "Glasses" },
];

export const STAGE_EFFECTS = [
  { id: "halo", label: "Halo" },
  { id: "sparkles", label: "Sparkles" },
  { id: "prism", label: "Prism rings" },
  { id: "clean", label: "Clean" },
];

export const IDLE_STYLES = [
  { id: "gentle", label: "Gentle", note: "Soft breathing sway" },
  { id: "bouncy", label: "Bouncy", note: "Cheerful hop rhythm" },
  { id: "curious", label: "Curious", note: "Look-around tilt" },
  { id: "calm", label: "Calm", note: "Slow serene float" },
];

export const COLOR_PALETTE = [
  { hex: "#91d8bd", label: "Mint" },
  { hex: "#f0b5c4", label: "Blush" },
  { hex: "#f2c879", label: "Amber" },
  { hex: "#91b9e7", label: "Sky" },
  { hex: "#b6a0e0", label: "Iris" },
  { hex: "#f3a88e", label: "Coral" },
  { hex: "#d9f27a", label: "Lime" },
  { hex: "#7fd8d6", label: "Lagoon" },
  { hex: "#e8eef2", label: "Pearl" },
];

export const ENVIRONMENT_DESCRIPTIONS = {
  meadow: "Sun-warmed green field",
  dusk: "Quiet twilight peaks",
  candy: "Pastel crystal garden",
  aurora: "Northern teal glow",
  sunlit: "Golden amber terrace",
};

export const DEFAULT_CHARACTER_SCALE = 1;
export const MIN_CHARACTER_SCALE = 0.75;
export const MAX_CHARACTER_SCALE = 1.35;

export function clampCharacterScale(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return DEFAULT_CHARACTER_SCALE;
  return Math.max(MIN_CHARACTER_SCALE, Math.min(MAX_CHARACTER_SCALE, numeric));
}

export function applyCharacterAppearanceToMesh(mesh, appearance) {
  if (!mesh || !appearance) return;

  const finishCfg =
    CHARACTER_FINISHES[appearance.finish] ?? CHARACTER_FINISHES.satin;

  mesh.traverse((child) => {
    if (!child.isMesh || child.userData.isAccessory) return;
    const mats = Array.isArray(child.material)
      ? child.material
      : [child.material];
    mats.forEach((m) => {
      if (!m?.userData?.studioTint) return;
      if (appearance.color) {
        m.color.set(appearance.color);
      }
      m.roughness = finishCfg.roughness;
      m.metalness = finishCfg.metalness;
      if ("clearcoat" in m) {
        m.clearcoat = finishCfg.clearcoat;
        m.clearcoatRoughness = finishCfg.clearcoatRoughness;
      }
      if ("sheen" in m) {
        m.sheen = finishCfg.sheen;
      }
      m.needsUpdate = true;
    });
  });

  if (appearance.characterScale !== undefined) {
    const safeScale = clampCharacterScale(appearance.characterScale);
    mesh.scale.setScalar(safeScale);
  }
}

function getAccessoryMount(creatureId) {
  // Coordinates aligned directly to original actors.js geometry (zero edits to actors.js!)
  if (creatureId === "bunny") {
    return {
      crownY: 1.24,
      crownZ: 0.04,
      crownScale: 0.85,
      scarfY: 0.24,
      scarfRadius: 0.44,
      glassesY: 0.77,
      glassesZ: 0.49,
      glassesSpread: 0.19,
      haloY: 1.98,
    };
  }
  if (creatureId === "bot") {
    return {
      crownY: 1.25,
      crownZ: 0.0,
      crownScale: 0.92,
      scarfY: 0.34,
      scarfRadius: 0.47,
      glassesY: 0.86,
      glassesZ: 0.43,
      glassesSpread: 0.2,
      haloY: 1.76,
    };
  }
  // Piku ("blob")
  return {
    crownY: 1.48,
    crownZ: 0.02,
    crownScale: 0.95,
    scarfY: 0.34,
    scarfRadius: 0.56,
    glassesY: 0.92,
    glassesZ: 0.58,
    glassesSpread: 0.22,
    haloY: 1.66,
  };
}

function buildAccessoryGroup(accessoryId, creatureId) {
  const group = new THREE.Group();
  group.name = `accessory-${accessoryId}`;
  group.userData.isAccessory = true;
  group.userData.accessoryId = accessoryId;

  const mark = (obj) => {
    obj.userData.isAccessory = true;
    return obj;
  };

  const m = getAccessoryMount(creatureId);

  if (accessoryId === "crown") {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf4c868,
      metalness: 0.86,
      roughness: 0.24,
      emissive: 0x6b4706,
      emissiveIntensity: 0.2,
    });
    const gemMat = new THREE.MeshPhysicalMaterial({
      color: 0x7df4d9,
      emissive: 0x2fb39a,
      emissiveIntensity: 0.5,
      roughness: 0.1,
      metalness: 0.2,
      clearcoat: 1.0,
    });

    const band = mark(
      new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.12, 16, 1, false), goldMat),
    );
    band.castShadow = true;
    group.add(band);

    const rim = mark(
      new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.028, 10, 24), goldMat),
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.05;
    group.add(rim);

    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      const point = mark(new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.18, 5), goldMat));
      point.position.set(Math.cos(a) * 0.2, 0.12, Math.sin(a) * 0.2);
      point.castShadow = true;
      group.add(point);

      const jewel = mark(new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), gemMat));
      jewel.position.set(Math.cos(a) * 0.2, 0.22, Math.sin(a) * 0.2);
      group.add(jewel);
    }

    group.position.set(0, m.crownY, m.crownZ);
    group.scale.setScalar(m.crownScale);
    group.rotation.z = creatureId === "blob" ? 0.08 : 0;
  } else if (accessoryId === "scarf") {
    const scarfMat = new THREE.MeshPhysicalMaterial({
      color: 0xe66f7d,
      roughness: 0.82,
      metalness: 0.02,
      sheen: 0.6,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xfff0c8,
      roughness: 0.72,
    });

    const wrap = mark(
      new THREE.Mesh(new THREE.TorusGeometry(m.scarfRadius, 0.085, 14, 36), scarfMat),
    );
    wrap.rotation.x = Math.PI / 2;
    wrap.castShadow = true;
    wrap.receiveShadow = true;
    group.add(wrap);

    const knot = mark(
      new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), scarfMat),
    );
    knot.position.set(m.scarfRadius * 0.56, -0.02, m.scarfRadius * 0.84);
    knot.scale.set(1.2, 0.9, 0.85);
    group.add(knot);

    const tail = mark(
      new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.06), scarfMat),
    );
    tail.position.set(m.scarfRadius * 0.56, -0.15, m.scarfRadius * 0.88);
    tail.rotation.z = -0.22;
    tail.rotation.x = -0.28;
    group.add(tail);

    const stripe = mark(
      new THREE.Mesh(new THREE.BoxGeometry(0.166, 0.045, 0.066), trimMat),
    );
    stripe.position.set(m.scarfRadius * 0.585, -0.24, m.scarfRadius * 0.91);
    stripe.rotation.z = -0.22;
    stripe.rotation.x = -0.28;
    group.add(stripe);

    group.position.set(0, m.scarfY, 0);
  } else if (accessoryId === "star-halo") {
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf4df8d,
      emissive: 0xd9c255,
      emissiveIntensity: 0.75,
      metalness: 0.8,
      roughness: 0.18,
    });
    const ring = mark(
      new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.022, 12, 36), ringMat),
    );
    ring.rotation.x = Math.PI / 2;
    group.add(ring);

    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      const star = mark(
        new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), ringMat),
      );
      star.position.set(Math.cos(a) * 0.36, 0.04, Math.sin(a) * 0.36);
      group.add(star);
    }

    group.position.set(0, m.haloY, 0);
    group.userData.floatingHalo = true;
    group.userData.baseY = m.haloY;
  } else if (accessoryId === "glasses") {
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x222c36,
      metalness: 0.82,
      roughness: 0.24,
    });
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0xb7eef8,
      transparent: true,
      opacity: 0.32,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
    });

    const leftRim = mark(
      new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 10, 26), frameMat),
    );
    leftRim.position.x = -m.glassesSpread;
    const rightRim = mark(
      new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 10, 26), frameMat),
    );
    rightRim.position.x = m.glassesSpread;

    const leftLens = mark(
      new THREE.Mesh(new THREE.CircleGeometry(0.102, 20), lensMat),
    );
    leftLens.position.x = -m.glassesSpread;
    const rightLens = mark(
      new THREE.Mesh(new THREE.CircleGeometry(0.102, 20), lensMat),
    );
    rightLens.position.x = m.glassesSpread;

    const bridgeW = Math.max(0.06, m.glassesSpread * 2 - 0.22);
    const bridge = mark(
      new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, bridgeW, 8), frameMat),
    );
    bridge.rotation.z = Math.PI / 2;

    const templeGeo = new THREE.BoxGeometry(0.02, 0.02, 0.36);
    const leftTemple = mark(new THREE.Mesh(templeGeo, frameMat));
    leftTemple.position.set(-m.glassesSpread - 0.115, 0, -0.18);
    const rightTemple = mark(new THREE.Mesh(templeGeo, frameMat));
    rightTemple.position.set(m.glassesSpread + 0.115, 0, -0.18);

    group.add(leftRim, rightRim, leftLens, rightLens, bridge, leftTemple, rightTemple);
    group.position.set(0, m.glassesY, m.glassesZ);
  }

  return group;
}

export function disposeAccessoryGroup(group) {
  if (!group) return;
  const geos = new Set();
  const mats = new Set();
  group.traverse((child) => {
    if (child.geometry) geos.add(child.geometry);
    if (!child.material) return;
    for (const mat of Array.isArray(child.material)
      ? child.material
      : [child.material]) {
      mats.add(mat);
    }
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
}

export function mountCharacterAccessory(creatureMesh, creatureId, accessoryId) {
  if (!creatureMesh) return null;

  const existing = creatureMesh.userData.accessoryGroup;
  if (existing && existing.userData.accessoryId === accessoryId) {
    return existing;
  }

  if (existing) {
    creatureMesh.remove(existing);
    disposeAccessoryGroup(existing);
    creatureMesh.userData.accessoryGroup = null;
  }

  if (!accessoryId || accessoryId === "none") {
    return null;
  }

  const nextGroup = buildAccessoryGroup(accessoryId, creatureId);
  creatureMesh.add(nextGroup);
  creatureMesh.userData.accessoryGroup = nextGroup;
  return nextGroup;
}
