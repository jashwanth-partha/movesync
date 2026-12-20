import * as THREE from "three";

function createRoundedBlock(width, height, depth, radius) {
  const shape = new THREE.Shape();
  const left = -width / 2;
  const right = width / 2;
  const bottom = -height / 2;
  const top = height / 2;

  shape.moveTo(left + radius, bottom);
  shape.lineTo(right - radius, bottom);
  shape.quadraticCurveTo(right, bottom, right, bottom + radius);
  shape.lineTo(right, top - radius);
  shape.quadraticCurveTo(right, top, right - radius, top);
  shape.lineTo(left + radius, top);
  shape.quadraticCurveTo(left, top, left, top - radius);
  shape.lineTo(left, bottom + radius);
  shape.quadraticCurveTo(left, bottom, left + radius, bottom);

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: radius * 0.35,
    bevelThickness: radius * 0.45,
    curveSegments: 5,
    steps: 1,
  });

  geometry.center();

  return geometry;
}

export function makeCreature(type, color) {
  const root = new THREE.Group();
  const sphereGeometry = new THREE.SphereGeometry(1, 24, 18);

  const material = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.38,
    metalness: 0.015,
    clearcoat: 0.42,
    clearcoatRoughness: 0.36,
  });
  material.userData.studioTint = true;

  const dark = new THREE.MeshStandardMaterial({
    color: 0x253b35,
    roughness: 0.42,
  });

  const white = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.22,
    clearcoat: 0.45,
  });

  const pink = new THREE.MeshStandardMaterial({
    color: 0xf08ca4,
    roughness: 0.48,
  });

  const sphere = (x, y, z, sx, sy, sz, mat, parent = root) => {
    const mesh = new THREE.Mesh(sphereGeometry, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const eyes = [];
  const addEye = (x, y, z, whiteScale, pupilScale, pupilOffset) => {
    const whiteEye = sphere(x, y, z, ...whiteScale, white);
    const pupil = sphere(x, y, z + pupilOffset, ...pupilScale, dark);
    eyes.push(whiteEye, pupil);
    return { whiteEye, pupil };
  };

  if (type === "Blob") {
    const body = sphere(0, 0.78, 0, 0.68, 0.7, 0.57, material);
    body.userData.baseScaleX = body.scale.x;
    body.userData.baseScaleY = body.scale.y;
    body.userData.baseScaleZ = body.scale.z;
    addEye(-0.22, 0.92, 0.51, [0.09, 0.12, 0.07], [0.045, 0.065, 0.035], 0.065);
    addEye(0.22, 0.92, 0.51, [0.09, 0.12, 0.07], [0.045, 0.065, 0.035], 0.065);
    sphere(-0.39, 0.7, 0.49, 0.08, 0.045, 0.025, pink);
    sphere(0.39, 0.7, 0.49, 0.08, 0.045, 0.025, pink);
    sphere(0, 0.69, 0.57, 0.11, 0.045, 0.035, pink);
    sphere(-0.48, 0.25, 0, 0.18, 0.22, 0.2, material);
    sphere(0.48, 0.25, 0, 0.18, 0.22, 0.2, material);
    root.userData.body = body;
  } else if (type === "Bunny") {
    sphere(0, 0.63, 0, 0.57, 0.55, 0.5, material);
    const leftEar = sphere(-0.28, 1.38, 0, 0.16, 0.52, 0.15, material);
    const rightEar = sphere(0.28, 1.38, 0, 0.16, 0.52, 0.15, material);
    leftEar.rotation.z = -0.16;
    rightEar.rotation.z = 0.16;
    leftEar.userData.baseRotationZ = leftEar.rotation.z;
    rightEar.userData.baseRotationZ = rightEar.rotation.z;
    sphere(-0.28, 1.38, 0.12, 0.075, 0.34, 0.055, pink);
    sphere(0.28, 1.38, 0.12, 0.075, 0.34, 0.055, pink);
    addEye(-0.19, 0.77, 0.43, [0.075, 0.095, 0.06], [0.038, 0.055, 0.025], 0.06);
    addEye(0.19, 0.77, 0.43, [0.075, 0.095, 0.06], [0.038, 0.055, 0.025], 0.06);
    sphere(0, 0.56, 0.49, 0.085, 0.065, 0.045, pink);
    sphere(0, 0.12, -0.36, 0.2, 0.2, 0.2, white);
    root.userData.ears = [leftEar, rightEar];
  } else {
    const body = new THREE.Mesh(
      createRoundedBlock(0.9, 0.9, 0.72, 0.12),
      material,
    );
    body.position.y = 0.75;
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);
    addEye(-0.2, 0.86, 0.38, [0.085, 0.11, 0.04], [0.04, 0.06, 0.025], 0.035);
    addEye(0.2, 0.86, 0.38, [0.085, 0.11, 0.04], [0.04, 0.06, 0.025], 0.035);
    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.28, 8),
      dark,
    );
    antenna.position.set(0, 1.35, 0);
    root.add(antenna);
    const antennaLight = sphere(0, 1.52, 0, 0.09, 0.09, 0.09, pink);
    antenna.userData.baseRotationZ = antenna.rotation.z;
    antennaLight.userData.baseScale = antennaLight.scale.x;
    root.userData.antenna = antenna;
    root.userData.antennaLight = antennaLight;
    sphere(-0.57, 0.74, 0, 0.12, 0.3, 0.12, dark);
    sphere(0.57, 0.74, 0, 0.12, 0.3, 0.12, dark);
    sphere(-0.25, 0.18, 0, 0.15, 0.18, 0.16, dark);
    sphere(0.25, 0.18, 0, 0.15, 0.18, 0.16, dark);
  }

  root.userData.kind = "creature";
  root.userData.baseY = 0;
  root.userData.eyes = eyes;
  eyes.forEach((eye) => {
    eye.userData.baseScaleY = eye.scale.y;
  });
  return root;
}

export function makeToy(color, shape = "sphere") {
  const group = new THREE.Group();
  const material = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.31,
    metalness: 0.035,
    clearcoat: 0.5,
    clearcoatRoughness: 0.3,
  });
  material.userData.studioTint = true;

  let geometry;
  if (shape === "box") {
    geometry = createRoundedBlock(0.65, 0.65, 0.65, 0.1);
  } else if (shape === "ring") {
    geometry = new THREE.TorusGeometry(0.36, 0.12, 16, 40);
  } else {
    geometry = new THREE.IcosahedronGeometry(0.43, 2);
  }

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  group.userData.kind = "toy";
  return group;
}

export function disposeObjectResources(object) {
  const geometries = new Set();
  const materials = new Set();

  object.traverse((child) => {
    if (child.geometry) geometries.add(child.geometry);
    if (!child.material) return;

    for (const material of Array.isArray(child.material)
      ? child.material
      : [child.material]) {
      materials.add(material);
    }
  });

  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
}
