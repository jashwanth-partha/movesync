import * as THREE from "three";

import { ENVIRONMENTS } from "../data";
import { createLandscapes } from "./landscapes";

function createTerrainGeometry(relief) {
  const geometry = new THREE.PlaneGeometry(54, 42, 64, 50);
  geometry.rotateX(-Math.PI / 2);

  const positions = geometry.getAttribute("position");
  const basePositions = positions.array.slice();
  geometry.userData.basePositions = basePositions;

  updateTerrainGeometry(geometry, relief);
  return geometry;
}

function smoothStep(edge0, edge1, value) {
  const normalized = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return normalized * normalized * (3 - 2 * normalized);
}

function updateTerrainGeometry(geometry, relief) {
  const positions = geometry.getAttribute("position");
  const basePositions = geometry.userData.basePositions;

  for (let index = 0; index < positions.count; index += 1) {
    const offset = index * 3;
    const x = basePositions[offset];
    const z = basePositions[offset + 2];
    const edgeDistance = Math.max(Math.abs(x) / 6, Math.abs(z) / 4.4);
    const edge = smoothStep(0.92, 1.52, edgeDistance);
    const rollingHeight =
      Math.sin(x * 0.29 + Math.cos(z * 0.16)) * 0.34 +
      Math.cos(z * 0.32 - x * 0.08) * 0.25 +
      Math.sin((x + z) * 0.17) * 0.12;

    positions.array[offset + 1] =
      basePositions[offset + 1] + edge * relief * rollingHeight;
  }

  positions.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
}

function createPlantMaterials(preset) {
  const stem = new THREE.MeshStandardMaterial({
    color: preset.foliage,
    roughness: 0.84,
  });
  const leaf = new THREE.MeshStandardMaterial({
    color: preset.foliageLight,
    roughness: 0.78,
  });
  const flower = new THREE.MeshStandardMaterial({
    color: preset.pollen,
    roughness: 0.68,
  });

  return { stem, leaf, flower };
}

function addPlant(environment, position, scale, phase, materials, geometries) {
  const plant = new THREE.Group();
  plant.position.set(position[0], 0, position[1]);
  plant.scale.setScalar(scale);
  plant.rotation.y = phase;

  const stem = new THREE.Mesh(geometries.stem, materials.stem);
  stem.position.y = 0.34;
  stem.castShadow = true;
  plant.add(stem);

  const leftLeaf = new THREE.Mesh(geometries.leaf, materials.leaf);
  leftLeaf.position.set(-0.19, 0.25, 0);
  leftLeaf.scale.set(0.25, 0.1, 0.13);
  leftLeaf.rotation.z = -0.5;
  plant.add(leftLeaf);

  const rightLeaf = new THREE.Mesh(geometries.leaf, materials.leaf);
  rightLeaf.position.set(0.19, 0.4, 0);
  rightLeaf.scale.set(0.25, 0.1, 0.13);
  rightLeaf.rotation.z = 0.5;
  plant.add(rightLeaf);

  const bloom = new THREE.Group();
  bloom.position.y = 0.73;
  for (let index = 0; index < 5; index += 1) {
    const angle = (index / 5) * Math.PI * 2;
    const petal = new THREE.Mesh(geometries.petal, materials.flower);
    petal.position.set(Math.cos(angle) * 0.1, Math.sin(angle) * 0.1, 0);
    petal.scale.set(0.095, 0.065, 0.045);
    petal.rotation.z = angle;
    bloom.add(petal);
  }
  plant.add(bloom);

  environment.add(plant);
  return { object: plant, phase, amplitude: 0.035 + scale * 0.012 };
}

function createPollen(environment, color) {
  const count = 22;
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);

  for (let index = 0; index < count; index += 1) {
    const offset = index * 3;
    positions[offset] = ((index * 37) % 170) / 10 - 8.5;
    positions[offset + 1] = 0.35 + ((index * 19) % 28) / 10;
    positions[offset + 2] = ((index * 53) % 120) / 10 - 6;
    phases[index] = index * 1.71;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color,
    size: 0.055,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const pollen = new THREE.Points(geometry, material);
  pollen.userData.basePositions = positions.slice();
  pollen.userData.phases = phases;
  environment.add(pollen);
  return pollen;
}

function createFireflies(environment, preset) {
  const count = 34;
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);

  for (let index = 0; index < count; index += 1) {
    const offset = index * 3;
    const angle = (index / count) * Math.PI * 2 + (index % 5) * 0.27;
    const radius = 3.2 + ((index * 13) % 48) / 10;
    positions[offset] = Math.cos(angle) * radius;
    positions[offset + 1] = 0.45 + ((index * 11) % 34) / 10;
    positions[offset + 2] = Math.sin(angle) * radius * 0.82;
    phases[index] = index * 2.13;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const tint =
    preset.id === "dusk"
      ? 0xffdfb0
      : preset.id === "candy"
        ? 0xffc6ec
        : preset.id === "aurora"
          ? 0x7efce0
          : preset.id === "sunlit"
            ? 0xffe49b
            : 0xe9ff9c;
  const material = new THREE.PointsMaterial({
    color: tint,
    size: preset.id === "dusk" || preset.id === "aurora" ? 0.11 : 0.085,
    transparent: true,
    opacity: preset.id === "dusk" || preset.id === "aurora" ? 0.92 : 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const fireflies = new THREE.Points(geometry, material);
  fireflies.name = "world-fireflies";
  fireflies.userData.basePositions = positions.slice();
  fireflies.userData.phases = phases;
  environment.add(fireflies);
  return fireflies;
}

function createDiscoveryOrbs(environment, preset) {
  const specs = [
    { id: "orb-north", pos: [-3.9, 1.45, -2.5], color: 0x9be8d8, phase: 0.4 },
    { id: "orb-east", pos: [4.25, 1.25, -1.6], color: 0xf4c87a, phase: 1.9 },
    { id: "orb-west", pos: [-4.4, 1.15, 1.35], color: 0xf0b5c4, phase: 3.1 },
    { id: "orb-south", pos: [3.85, 1.5, 1.85], color: 0x91b9e7, phase: 4.5 },
  ];
  const crystalGeo = new THREE.OctahedronGeometry(0.22, 0);
  const haloGeo = new THREE.RingGeometry(0.28, 0.34, 24);
  const orbs = specs.map((spec) => {
    const group = new THREE.Group();
    group.name = spec.id;
    group.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);

    const mat = new THREE.MeshStandardMaterial({
      color: spec.color,
      emissive: spec.color,
      emissiveIntensity: preset.id === "dusk" ? 0.85 : 0.48,
      roughness: 0.18,
      metalness: 0.32,
      transparent: true,
      opacity: 0.94,
    });
    const crystal = new THREE.Mesh(crystalGeo, mat);
    crystal.castShadow = true;
    crystal.userData = { discoveryOrbId: spec.id };
    group.add(crystal);

    const haloMat = new THREE.MeshBasicMaterial({
      color: spec.color,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = Math.PI * 0.42;
    group.add(halo);

    environment.add(group);
    return {
      id: spec.id,
      group,
      crystal,
      halo,
      baseY: spec.pos[1],
      phase: spec.phase,
      pulse: 0,
      cooldown: 0,
    };
  });
  return orbs;
}

function createChimePad(environment, preset) {
  const padGroup = new THREE.Group();
  padGroup.name = "world-chime-pad";
  padGroup.position.set(0, 0.015, 2.35);

  const baseMat = new THREE.MeshStandardMaterial({
    color: preset.path,
    roughness: 0.48,
    metalness: 0.18,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.76, 0.06, 28), baseMat);
  base.receiveShadow = true;
  base.userData = { isChimePad: true };
  padGroup.add(base);

  const ringMat = new THREE.MeshBasicMaterial({
    color: preset.pollen,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.54, 32), ringMat);
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.036;
  padGroup.add(innerRing);

  environment.add(padGroup);
  return { group: padGroup, base, innerRing, pulse: 0 };
}

export function createFieldEnvironment(scene, preset) {
  const floor = new THREE.Mesh(
    createTerrainGeometry(preset.terrainRelief),
    new THREE.MeshStandardMaterial({
      color: preset.floor,
      roughness: 0.96,
      metalness: 0,
    }),
  );
  floor.position.y = -0.035;
  floor.receiveShadow = true;
  scene.add(floor);

  const fog = new THREE.Fog(preset.background, preset.fogNear, preset.fogFar);
  scene.fog = fog;

  const ambient = new THREE.HemisphereLight(
    preset.sky,
    preset.ground,
    preset.ambientIntensity,
  );
  scene.add(ambient);

  const sunlight = new THREE.DirectionalLight(
    preset.sunlight,
    preset.sunlightIntensity,
  );
  sunlight.position.set(...preset.sunlightPosition);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(1024, 1024);
  sunlight.shadow.camera.left = -10;
  sunlight.shadow.camera.right = 10;
  sunlight.shadow.camera.top = 10;
  sunlight.shadow.camera.bottom = -10;
  sunlight.shadow.bias = -0.0004;
  sunlight.shadow.radius = 5;
  scene.add(sunlight);

  const rimColor =
    preset.id === "dusk"
      ? 0xffb38a
      : preset.id === "candy"
        ? 0xffb7e2
        : preset.id === "aurora"
          ? 0x72f7df
          : preset.id === "sunlit"
            ? 0xffd58a
            : 0xbde8ff;
  const rimLight = new THREE.DirectionalLight(
    rimColor,
    preset.id === "dusk" || preset.id === "aurora" ? 0.95 : 0.65,
  );
  rimLight.position.set(-6.5, 5.2, -7.5);
  scene.add(rimLight);

  const landscapes = createLandscapes(ENVIRONMENTS);
  Object.values(landscapes).forEach((landscape) => scene.add(landscape));

  const environment = new THREE.Group();
  environment.name = "field-environment";
  scene.add(environment);

  const materials = createPlantMaterials(preset);
  const geometries = {
    stem: new THREE.CylinderGeometry(0.035, 0.055, 0.72, 7),
    leaf: new THREE.SphereGeometry(1, 10, 8),
    petal: new THREE.SphereGeometry(1, 10, 8),
  };
  const plantSpecs = [
    { position: [-7.2, -4.5], scale: 1.15, phase: 0.1 },
    { position: [7.3, -3.8], scale: 0.86, phase: 1.3 },
    { position: [-7.5, 0.2], scale: 0.84, phase: 2.4 },
    { position: [7.2, 1.8], scale: 1.08, phase: 0.8 },
    { position: [-6.6, 4.7], scale: 0.76, phase: 2.9 },
    { position: [6.8, 4.8], scale: 0.92, phase: 1.8 },
    { position: [-5.2, -3.1], scale: 0.7, phase: 2.2 },
    { position: [5.2, -3.3], scale: 0.72, phase: 0.4 },
    { position: [-5.3, 2.1], scale: 0.66, phase: 1.7 },
    { position: [5.3, 2.4], scale: 0.7, phase: 2.6 },
  ];
  const plants = plantSpecs.map(({ position, scale, phase }) =>
    addPlant(environment, position, scale, phase, materials, geometries),
  );

  const ringMaterial = new THREE.MeshBasicMaterial({
    color: preset.path,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(5.7, 5.735, 96),
    ringMaterial,
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.005;
  environment.add(ring);

  const pollen = createPollen(environment, preset.pollen);
  const fireflies = createFireflies(environment, preset);
  const discoveryOrbs = createDiscoveryOrbs(environment, preset);
  const chimePad = createChimePad(environment, preset);

  return {
    floor,
    ambient,
    sunlight,
    rimLight,
    fog,
    landscapes,
    environment,
    plants,
    ring,
    pollen,
    fireflies,
    discoveryOrbs,
    chimePad,
    materials,
    preset,
  };
}

export function applyFieldEnvironment(field, preset) {
  field.preset = preset;
  field.floor.material.color.setHex(preset.floor);
  updateTerrainGeometry(field.floor.geometry, preset.terrainRelief);
  field.ambient.color.setHex(preset.sky);
  field.ambient.groundColor.setHex(preset.ground);
  field.ambient.intensity = preset.ambientIntensity;
  field.sunlight.color.setHex(preset.sunlight);
  field.sunlight.intensity = preset.sunlightIntensity;
  field.sunlight.position.set(...preset.sunlightPosition);
  field.fog.color.setHex(preset.background);
  field.fog.near = preset.fogNear;
  field.fog.far = preset.fogFar;
  field.materials.stem.color.setHex(preset.foliage);
  field.materials.leaf.color.setHex(preset.foliageLight);
  field.materials.flower.color.setHex(preset.pollen);
  field.pollen.material.color.setHex(preset.pollen);
  field.ring.material.color.setHex(preset.path);
  if (field.rimLight) {
    field.rimLight.color.setHex(
      preset.id === "dusk"
        ? 0xffb38a
        : preset.id === "candy"
          ? 0xffb7e2
          : preset.id === "aurora"
            ? 0x72f7df
            : preset.id === "sunlit"
              ? 0xffd58a
              : 0xbde8ff,
    );
    field.rimLight.intensity = preset.id === "dusk" || preset.id === "aurora" ? 0.95 : 0.65;
  }
  if (field.fireflies) {
    field.fireflies.material.color.setHex(
      preset.id === "dusk"
        ? 0xffdfb0
        : preset.id === "candy"
          ? 0xffc6ec
          : preset.id === "aurora"
            ? 0x7efce0
            : preset.id === "sunlit"
              ? 0xffe49b
              : 0xe9ff9c,
    );
    field.fireflies.material.size = preset.id === "dusk" || preset.id === "aurora" ? 0.11 : 0.085;
    field.fireflies.material.opacity = preset.id === "dusk" || preset.id === "aurora" ? 0.92 : 0.55;
  }
  if (field.discoveryOrbs) {
    field.discoveryOrbs.forEach((orb) => {
      orb.crystal.material.emissiveIntensity =
        preset.id === "dusk" || preset.id === "aurora" ? 0.85 : 0.48;
    });
  }
  if (field.chimePad) {
    field.chimePad.base.material.color.setHex(preset.path);
    field.chimePad.innerRing.material.color.setHex(preset.pollen);
  }
  Object.entries(field.landscapes).forEach(([key, landscape]) => {
    landscape.visible = key === preset.id;
  });
}
