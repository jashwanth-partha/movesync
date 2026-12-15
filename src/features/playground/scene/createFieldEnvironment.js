import * as THREE from "three";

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
  const count = 34;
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

export function createFieldEnvironment(scene, preset) {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({
      color: preset.floor,
      roughness: 0.92,
      metalness: 0,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.035;
  floor.receiveShadow = true;
  scene.add(floor);

  const grid = new THREE.GridHelper(
    26,
    26,
    preset.gridMajor,
    preset.gridMinor,
  );
  grid.position.y = -0.015;
  for (const material of Array.isArray(grid.material)
    ? grid.material
    : [grid.material]) {
    material.transparent = true;
    material.opacity = 0.045;
    material.depthWrite = false;
  }
  scene.add(grid);

  const fog = new THREE.Fog(preset.background, 13, 36);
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
  sunlight.position.set(-5, 9, 6);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(1024, 1024);
  sunlight.shadow.camera.left = -10;
  sunlight.shadow.camera.right = 10;
  sunlight.shadow.camera.top = 10;
  sunlight.shadow.camera.bottom = -10;
  sunlight.shadow.bias = -0.0004;
  scene.add(sunlight);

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

  return {
    floor,
    grid,
    ambient,
    sunlight,
    fog,
    environment,
    plants,
    ring,
    pollen,
    materials,
    preset,
  };
}

export function applyFieldEnvironment(field, preset) {
  field.preset = preset;
  field.floor.material.color.setHex(preset.floor);
  const gridMaterials = Array.isArray(field.grid.material)
    ? field.grid.material
    : [field.grid.material];
  gridMaterials.forEach((material, index) => {
    material.color.setHex(index === 0 ? preset.gridMajor : preset.gridMinor);
  });
  field.ambient.color.setHex(preset.sky);
  field.ambient.groundColor.setHex(preset.ground);
  field.ambient.intensity = preset.ambientIntensity;
  field.sunlight.color.setHex(preset.sunlight);
  field.sunlight.intensity = preset.sunlightIntensity;
  field.fog.color.setHex(preset.background);
  field.materials.stem.color.setHex(preset.foliage);
  field.materials.leaf.color.setHex(preset.foliageLight);
  field.materials.flower.color.setHex(preset.pollen);
  field.pollen.material.color.setHex(preset.pollen);
  field.ring.material.color.setHex(preset.path);
}
