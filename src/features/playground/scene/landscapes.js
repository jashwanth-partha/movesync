import * as THREE from "three";

function makeMaterial(color, roughness = 0.9) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

function addMound(group, geometry, material, position, scale, rotation = 0) {
  const mound = new THREE.Mesh(geometry, material);
  mound.position.set(position[0], position[1], position[2]);
  mound.scale.set(scale[0], scale[1], scale[2]);
  mound.rotation.y = rotation;
  mound.receiveShadow = true;
  group.add(mound);
  return mound;
}

function addRockCluster(group, preset, specs, geometry) {
  const material = makeMaterial(preset.rock);
  specs.forEach(([x, y, z, sx, sy, sz, rotation]) => {
    const rock = new THREE.Mesh(geometry, material);
    rock.position.set(x, y, z);
    rock.scale.set(sx, sy, sz);
    rock.rotation.set(rotation * 0.35, rotation, rotation * 0.18);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  });
}

function createMeadowLandscape(preset) {
  const group = new THREE.Group();
  group.name = "meadow-landscape";

  const moundGeometry = new THREE.SphereGeometry(1, 24, 16);
  const farMounds = makeMaterial(preset.ridgeBack);
  const nearMounds = makeMaterial(preset.ridgeFront);
  [
    { position: [-15, -1.6, -13], scale: [12, 3.2, 6] },
    { position: [-3, -1.9, -15], scale: [13, 3.4, 7] },
    { position: [10, -1.8, -14], scale: [14, 3.1, 7] },
    { position: [21, -2, -17], scale: [11, 3, 6] },
  ].forEach(({ position, scale }, index) => {
    addMound(
      group,
      moundGeometry,
      index % 2 ? nearMounds : farMounds,
      position,
      scale,
      index * 0.37,
    );
  });

  const trunkGeometry = new THREE.CylinderGeometry(0.13, 0.2, 1, 7);
  const foliageGeometry = new THREE.ConeGeometry(1, 1, 7);
  const trunkMaterial = makeMaterial(0x65523e);
  const foliageMaterials = [
    makeMaterial(0x355d42),
    makeMaterial(0x426b4a),
    makeMaterial(0x52764b),
  ];

  [
    [-14, -0.5, -8, 1.15],
    [-10, -0.5, -10, 0.8],
    [-6.8, -0.5, -12, 0.63],
    [6.8, -0.5, -12, 0.7],
    [10.5, -0.5, -10, 0.95],
    [15, -0.5, -8, 1.2],
  ].forEach(([x, ground, z, scale], index) => {
    const tree = new THREE.Group();
    tree.position.set(x, ground, z);
    tree.scale.setScalar(scale);

    const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
    trunk.position.y = 0.5;
    trunk.castShadow = true;
    tree.add(trunk);

    for (let tier = 0; tier < 3; tier += 1) {
      const crown = new THREE.Mesh(
        foliageGeometry,
        foliageMaterials[(index + tier) % foliageMaterials.length],
      );
      const radius = 0.88 - tier * 0.12;
      const height = 1.25 - tier * 0.12;
      crown.position.y = 0.9 + tier * 0.62;
      crown.scale.set(radius, height, radius);
      crown.castShadow = true;
      tree.add(crown);
    }

    group.add(tree);
  });

  addRockCluster(
    group,
    preset,
    [
      [-7.3, 0.02, -4.4, 0.85, 0.34, 0.58, 0.25],
      [-8.1, 0.03, -3.8, 0.47, 0.28, 0.38, 0.8],
      [7.2, 0.02, -4.9, 0.74, 0.32, 0.53, 1.2],
      [8.1, 0.02, -4.3, 0.46, 0.26, 0.35, 0.45],
      [-8.8, 0.02, 2.8, 0.69, 0.3, 0.48, 1.7],
      [8.8, 0.02, 2.4, 0.8, 0.35, 0.56, 0.7],
    ],
    new THREE.DodecahedronGeometry(0.6, 0),
  );

  return group;
}

function createDuskLandscape(preset) {
  const group = new THREE.Group();
  group.name = "dusk-landscape";

  const mountainGeometry = new THREE.ConeGeometry(1, 1, 7, 1);
  const mountainMaterials = [
    makeMaterial(preset.ridgeBack),
    makeMaterial(preset.ridgeFront),
    makeMaterial(0x49465d),
  ];
  [
    [-18, 8, -13, 8, 0],
    [-11, 10, -12, 10, 1],
    [-2, 7, -14, 7, 0],
    [8, 11, -13, 11, 1],
    [18, 8, -14, 8, 2],
  ].forEach(([x, radius, z, height, materialIndex], index) => {
    const peak = new THREE.Mesh(
      mountainGeometry,
      mountainMaterials[materialIndex],
    );
    peak.position.set(x, height / 2 - 0.9, z);
    peak.scale.set(radius, height, radius * 0.82);
    peak.rotation.y = index * 0.49;
    peak.castShadow = true;
    group.add(peak);
  });

  const ridgeGeometry = new THREE.SphereGeometry(1, 20, 12);
  const ridgeMaterial = makeMaterial(preset.ridgeBack);
  addMound(
    group,
    ridgeGeometry,
    ridgeMaterial,
    [0, -0.4, -10.5],
    [22, 2.2, 5.2],
  );

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(0.82, 24, 16),
    new THREE.MeshStandardMaterial({
      color: 0xf1dfbd,
      emissive: 0xffc89b,
      emissiveIntensity: 0.38,
      roughness: 0.7,
    }),
  );
  moon.position.set(-8, 7.4, -13);
  group.add(moon);

  const starPositions = new Float32Array(20 * 3);
  for (let index = 0; index < 20; index += 1) {
    const offset = index * 3;
    starPositions[offset] = ((index * 47) % 300) / 10 - 15;
    starPositions[offset + 1] = 4.2 + ((index * 17) % 55) / 10;
    starPositions[offset + 2] = -15 - ((index * 23) % 40) / 10;
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(starPositions, 3),
  );
  const stars = new THREE.Points(
    starGeometry,
    new THREE.PointsMaterial({
      color: 0xf1dfbd,
      size: 0.035,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    }),
  );
  group.add(stars);

  addRockCluster(
    group,
    preset,
    [
      [-8.4, 0.05, -4.5, 0.7, 0.55, 0.5, 0.4],
      [8.1, 0.05, -4.2, 0.65, 0.48, 0.6, 1.1],
      [-7.7, 0.04, 3.2, 0.65, 0.4, 0.5, 0.8],
      [8.5, 0.04, 2.8, 0.75, 0.44, 0.6, 0.3],
    ],
    new THREE.IcosahedronGeometry(0.62, 0),
  );

  return group;
}

function createCandyLandscape(preset) {
  const group = new THREE.Group();
  group.name = "candy-landscape";

  const moundGeometry = new THREE.SphereGeometry(1, 24, 16);
  const farMounds = makeMaterial(preset.ridgeBack);
  const nearMounds = makeMaterial(preset.ridgeFront);
  [
    { position: [-15, -1.5, -12], scale: [12, 3.4, 6] },
    { position: [-3, -1.9, -15], scale: [13, 3.7, 7] },
    { position: [10, -1.5, -13], scale: [14, 3.3, 7] },
    { position: [21, -2, -16], scale: [11, 3.1, 6] },
  ].forEach(({ position, scale }, index) => {
    addMound(
      group,
      moundGeometry,
      index % 2 ? nearMounds : farMounds,
      position,
      scale,
      index * 0.34,
    );
  });

  const crystalGeometry = new THREE.OctahedronGeometry(1, 0);
  const crystalMaterials = [
    makeMaterial(0xc17da0, 0.46),
    makeMaterial(0xe4b77a, 0.46),
    makeMaterial(0xa6c6d4, 0.46),
  ];
  [
    [-13, 1.3, -8, 1.1],
    [-9, 0.8, -10, 0.7],
    [-6.8, 0.7, -12, 0.6],
    [7, 0.9, -12, 0.7],
    [10, 1.2, -10, 0.95],
    [14, 1.45, -8, 1.2],
  ].forEach(([x, y, z, scale], index) => {
    const crystal = new THREE.Mesh(
      crystalGeometry,
      crystalMaterials[index % crystalMaterials.length],
    );
    crystal.position.set(x, y, z);
    crystal.scale.set(scale * 0.7, scale, scale * 0.7);
    crystal.rotation.set(index * 0.21, index * 0.41, index * 0.15);
    crystal.castShadow = true;
    group.add(crystal);
  });

  addRockCluster(
    group,
    preset,
    [
      [-7.4, 0.03, -4.2, 0.8, 0.4, 0.62, 0.2],
      [-8.2, 0.03, -3.6, 0.5, 0.34, 0.4, 1],
      [7.3, 0.03, -4.7, 0.76, 0.38, 0.56, 1.3],
      [8.2, 0.03, -4, 0.47, 0.3, 0.4, 0.5],
      [-8.4, 0.03, 2.9, 0.74, 0.38, 0.5, 1.8],
      [8.6, 0.03, 2.3, 0.83, 0.4, 0.58, 0.7],
    ],
    new THREE.DodecahedronGeometry(0.62, 0),
  );

  return group;
}

export function createLandscapes(presets) {
  const landscapes = {
    meadow: createMeadowLandscape(presets.meadow),
    dusk: createDuskLandscape(presets.dusk),
    candy: createCandyLandscape(presets.candy),
  };

  Object.entries(landscapes).forEach(([key, landscape]) => {
    landscape.visible = key === "meadow";
  });

  return landscapes;
}
