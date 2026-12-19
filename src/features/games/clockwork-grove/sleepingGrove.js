import * as THREE from "three";
import { disposeObjectResources } from "../../playground/scene/actors.js";

const GEAR_START = new THREE.Vector3(-3.05, 0.62, 0.15);
const GEAR_SOCKET = new THREE.Vector3(-1.25, 0.28, 0.15);
const SWITCH_POSITION = new THREE.Vector3(0.25, 1.36, 0.95);
const BEAM_Z = -2.05;
const MIRROR_POSITIONS = [-1.25, 0.65];
const CORE_POSITION = new THREE.Vector3(2.75, 0.88, BEAM_Z);

function addMesh(parent, geometry, material, position, scale) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  if (scale) mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function cylinderBetween(mesh, start, end) {
  const direction = new THREE.Vector3().subVectors(end, start);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.scale.set(1, direction.length(), 1);
  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.normalize(),
  );
}

export class SleepingGrove {
  constructor(worldInterface) {
    this.worldInterface = worldInterface;
    this.group = new THREE.Group();
    this.group.name = "clockwork-grove-sleeping-grove";
    this.step = 0;
    this.message = null;
    this.scanned = false;
    this.mirrorsAligned = [false, false];
    this.gearVelocity = new THREE.Vector3();
    this.scanPulse = null;
    this.energyBeams = [];
    this.mirrors = [];
    this.core = null;
    this.switchLight = null;
    this._build();
    this.worldInterface?.addGameLayer?.(this.group);
  }

  getSnapshot(message) {
    const objectives = [
      "Piku: bounce the brass gear into its socket",
      "Tiku: hop to the raised bell-switch",
      this.scanned
        ? "Miku: align both revealed mirrors to redirect the energy"
        : "Miku: scan the dormant conduit to reveal its mechanisms",
    ];
    return {
      step: this.step,
      objectives,
      scanned: this.scanned,
      mirrorsAligned: [...this.mirrorsAligned],
      message:
        message ??
        this.message ??
        (this.step === 3
          ? "The Sleeping Grove is awake. Piku, Tiku, and Miku brought its heart back to life!"
          : objectives[this.step]),
    };
  }

  _build() {
    const brass = new THREE.MeshStandardMaterial({
      color: 0xb98545,
      metalness: 0.64,
      roughness: 0.34,
    });
    const brassLight = new THREE.MeshStandardMaterial({
      color: 0xe6bf72,
      metalness: 0.54,
      roughness: 0.3,
    });
    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x304c45,
      metalness: 0.36,
      roughness: 0.48,
    });
    const leaf = new THREE.MeshStandardMaterial({
      color: 0x426b4c,
      roughness: 0.82,
    });
    const pale = new THREE.MeshStandardMaterial({
      color: 0xc9dba3,
      emissive: 0x657944,
      emissiveIntensity: 0.24,
      roughness: 0.38,
    });
    const energy = new THREE.MeshBasicMaterial({
      color: 0x9de8d0,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
    });
    const hidden = new THREE.MeshBasicMaterial({
      color: 0xb9ffdf,
      transparent: true,
      opacity: 0.001,
      depthWrite: false,
    });

    const gearBed = addMesh(
      this.group,
      new THREE.CylinderGeometry(0.72, 0.82, 0.14, 12),
      darkMetal,
      new THREE.Vector3(-3.05, 0.09, 0.15),
    );
    gearBed.rotation.y = Math.PI / 12;

    const gear = new THREE.Group();
    gear.position.copy(GEAR_START);
    gear.userData.groveGear = true;
    addMesh(
      gear,
      new THREE.TorusGeometry(0.47, 0.12, 10, 28),
      brassLight,
      new THREE.Vector3(0, 0, 0),
    );
    addMesh(
      gear,
      new THREE.CylinderGeometry(0.13, 0.13, 0.18, 12),
      brass,
      new THREE.Vector3(0, 0, 0),
    );
    const spokeGeometry = new THREE.BoxGeometry(0.57, 0.1, 0.12);
    for (let index = 0; index < 4; index += 1) {
      const spoke = addMesh(
        gear,
        spokeGeometry,
        brass,
        new THREE.Vector3(0, 0, 0),
      );
      spoke.rotation.y = (Math.PI / 4) * index;
    }
    for (let index = 0; index < 8; index += 1) {
      const tooth = addMesh(
        gear,
        new THREE.BoxGeometry(0.2, 0.16, 0.16),
        brassLight,
        new THREE.Vector3(0, 0, 0),
      );
      const angle = (Math.PI * 2 * index) / 8;
      tooth.position.set(Math.sin(angle) * 0.52, Math.cos(angle) * 0.52, 0);
      tooth.rotation.z = -angle;
    }
    this.gear = gear;
    this.group.add(gear);

    this.socket = addMesh(
      this.group,
      new THREE.TorusGeometry(0.55, 0.055, 8, 40),
      pale,
      new THREE.Vector3(GEAR_SOCKET.x, 0.1, GEAR_SOCKET.z),
    );
    this.socket.rotation.x = Math.PI / 2;
    addMesh(
      this.group,
      new THREE.CylinderGeometry(0.42, 0.48, 0.12, 12),
      darkMetal,
      new THREE.Vector3(GEAR_SOCKET.x, 0.06, GEAR_SOCKET.z),
    );
    addMesh(
      this.group,
      new THREE.TorusGeometry(0.78, 0.035, 8, 40),
      brass,
      new THREE.Vector3(-2.15, 0.07, 0.15),
    ).rotation.x = Math.PI / 2;

    const switchBase = addMesh(
      this.group,
      new THREE.CylinderGeometry(0.36, 0.48, 0.2, 12),
      darkMetal,
      new THREE.Vector3(SWITCH_POSITION.x, 0.12, SWITCH_POSITION.z),
    );
    switchBase.rotation.y = Math.PI / 12;
    const switchPost = addMesh(
      this.group,
      new THREE.CylinderGeometry(0.1, 0.16, 1.02, 10),
      brass,
      new THREE.Vector3(SWITCH_POSITION.x, 0.72, SWITCH_POSITION.z),
    );
    switchPost.rotation.z = -0.08;
    this.switchLight = addMesh(
      this.group,
      new THREE.SphereGeometry(0.29, 20, 14),
      new THREE.MeshStandardMaterial({
        color: 0xf3cb82,
        emissive: 0x543819,
        emissiveIntensity: 0.45,
        roughness: 0.28,
      }),
      SWITCH_POSITION,
      [1, 0.48, 1],
    );
    this.switchLight.userData.groveSwitch = true;
    const switchRing = addMesh(
      this.group,
      new THREE.TorusGeometry(0.39, 0.035, 8, 32),
      brassLight,
      SWITCH_POSITION.clone().add(new THREE.Vector3(0, -0.12, 0)),
    );
    switchRing.rotation.x = Math.PI / 2;

    const source = addMesh(
      this.group,
      new THREE.SphereGeometry(0.21, 18, 12),
      new THREE.MeshStandardMaterial({
        color: 0x89bfa7,
        emissive: 0x214f3f,
        emissiveIntensity: 0.8,
        roughness: 0.3,
      }),
      new THREE.Vector3(-3.35, 0.88, BEAM_Z),
    );
    source.userData.groveSource = true;
    addMesh(
      this.group,
      new THREE.CylinderGeometry(0.3, 0.42, 0.5, 10),
      darkMetal,
      new THREE.Vector3(-3.35, 0.32, BEAM_Z),
    );
    this.source = source;

    this.mirrors = MIRROR_POSITIONS.map((x, index) => {
      const mirror = new THREE.Group();
      mirror.position.set(x, 0.88, BEAM_Z);
      mirror.userData.groveMirrorId = index;
      mirror.userData.aligned = false;
      mirror.visible = false;
      addMesh(
        mirror,
        new THREE.BoxGeometry(0.3, 0.55, 0.13),
        brassLight,
        new THREE.Vector3(0, 0, 0),
      );
      const glass = addMesh(
        mirror,
        new THREE.BoxGeometry(0.18, 0.38, 0.04),
        new THREE.MeshStandardMaterial({
          color: 0xa5dfd1,
          emissive: 0x174d45,
          emissiveIntensity: 0.5,
          metalness: 0.4,
          roughness: 0.2,
        }),
        new THREE.Vector3(0, 0, 0.09),
      );
      glass.rotation.z = 0.45;
      const clickTarget = addMesh(
        mirror,
        new THREE.SphereGeometry(0.46, 12, 8),
        hidden,
        new THREE.Vector3(0, 0, 0),
      );
      clickTarget.userData.groveMirrorId = index;
      mirror.userData.clickTarget = clickTarget;
      this.group.add(mirror);
      return mirror;
    });

    this.core = addMesh(
      this.group,
      new THREE.IcosahedronGeometry(0.42, 1),
      new THREE.MeshStandardMaterial({
        color: 0x8dd9bc,
        emissive: 0x1b4439,
        emissiveIntensity: 0.48,
        metalness: 0.18,
        roughness: 0.24,
      }),
      CORE_POSITION,
    );
    this.core.scale.set(1.05, 1.3, 0.75);
    addMesh(
      this.group,
      new THREE.TorusGeometry(0.68, 0.045, 8, 36),
      brass,
      CORE_POSITION.clone(),
      [1, 1, 0.65],
    ).rotation.x = Math.PI / 2;
    this.core.visible = false;

    const sparkleMaterial = new THREE.MeshBasicMaterial({
      color: 0xd9f27a,
      transparent: true,
      opacity: 0,
    });
    this.sparkles = [];
    for (let index = 0; index < 9; index += 1) {
      const sparkle = addMesh(
        this.group,
        new THREE.SphereGeometry(0.06 + (index % 3) * 0.025, 8, 6),
        sparkleMaterial.clone(),
        CORE_POSITION.clone().add(
          new THREE.Vector3(Math.cos(index) * 0.9, Math.sin(index * 2) * 0.55, 0),
        ),
      );
      sparkle.visible = false;
      this.sparkles.push(sparkle);
    }

    const beamGeometry = new THREE.CylinderGeometry(0.045, 0.045, 1, 8);
    for (let index = 0; index < 3; index += 1) {
      const beam = new THREE.Mesh(beamGeometry, energy.clone());
      beam.visible = false;
      this.group.add(beam);
      this.energyBeams.push(beam);
    }

    this._layoutOn();
    this._setLevelDecoration(leaf, brass, pale);
  }

  _setLevelDecoration(leaf, brass, pale) {
    for (let index = 0; index < 4; index += 1) {
      const x = -3.2 + index * 1.8;
      const sprout = addMesh(
        this.group,
        new THREE.SphereGeometry(0.2, 10, 8),
        leaf,
        new THREE.Vector3(x, 0.26, 1.55),
        [1.4, 0.42, 0.7],
      );
      sprout.rotation.y = index * 0.7;
    }
    const arch = addMesh(
      this.group,
      new THREE.TorusGeometry(0.83, 0.07, 8, 28, Math.PI),
      brass,
      new THREE.Vector3(2.75, 0.83, BEAM_Z),
    );
    arch.rotation.z = Math.PI;
    const smallGlow = addMesh(
      this.group,
      new THREE.SphereGeometry(0.16, 12, 8),
      pale,
      new THREE.Vector3(-2.35, 0.42, 0.15),
    );
    smallGlow.scale.y = 0.62;
  }

  _layoutOn() {
    const stem = addMesh(
      this.group,
      new THREE.CylinderGeometry(0.035, 0.035, 0.08, 8),
      new THREE.MeshBasicMaterial({ color: 0x8bd6b8 }),
      new THREE.Vector3(0, 0, 0),
    );
    stem.visible = false;
    this._updateEnergy();
  }

  _updateEnergy() {
    const points = [
      this.source.position.clone(),
      this.mirrors[0].position.clone(),
      this.mirrors[1].position.clone(),
      CORE_POSITION.clone(),
    ];
    let activeSegments = 0;
    for (let index = 0; index < this.energyBeams.length; index += 1) {
      const beam = this.energyBeams[index];
      const enabled =
        this.scanned &&
        (index === 0 || this.mirrorsAligned[index - 1]) &&
        (index === 2 || this.mirrorsAligned[index]);
      beam.visible = enabled;
      if (enabled) {
        cylinderBetween(beam, points[index], points[index + 1]);
        activeSegments += 1;
      }
    }
    this.core.visible =
      this.scanned && this.mirrorsAligned.every(Boolean) && this.step >= 2;
    return activeSegments;
  }

  scan() {
    if (this.step !== 2) {
      return "Miku's conduit is still asleep. Finish the gear and bell puzzles first.";
    }
    if (this.scanned) {
      return "The hidden mirrors are revealed. Tap each one to redirect the beam.";
    }
    this.scanned = true;
    this.message =
      "Miku revealed two dormant mirrors. Close this panel, then tap both mirrors to align the energy.";
    const miku = this._creature("bot");
    if (miku) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.025, 6, 28),
        new THREE.MeshBasicMaterial({
          color: 0x9de8d0,
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
        }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(miku.position.x, 0.08, miku.position.z);
      this.group.add(ring);
      this.scanPulse = { ring, elapsed: 0 };
    }
    this.mirrors.forEach((mirror) => {
      mirror.visible = true;
      mirror.rotation.z = -0.45;
    });
    this._updateEnergy();
    return this.message;
  }

  handlePointer(raycaster) {
    if (!this.scanned || this.step !== 2) return false;
    const hits = raycaster.intersectObjects(this.group.children, true);
    const hit = hits.find((item) => Number.isInteger(item.object.userData.groveMirrorId));
    if (!hit) return false;

    let mirror = hit.object;
    while (mirror.parent && mirror.parent !== this.group) {
      mirror = mirror.parent;
    }
    const index = mirror.userData.groveMirrorId;
    if (!Number.isInteger(index) || this.mirrorsAligned[index]) return true;

    this.mirrorsAligned[index] = true;
    this.message = `Miku aligned mirror ${index + 1}. ${
      this.mirrorsAligned.every(Boolean)
        ? "The redirected light is flowing into the grove's heart!"
        : "Find and align the other hidden mirror."
    }`;
    mirror.userData.aligned = true;
    mirror.rotation.z = 0;
    const glass = mirror.children.find(
      (child) => child.isMesh && child.material?.emissive,
    );
    if (glass) {
      glass.material.emissive.setHex(0x397d65);
      glass.material.emissiveIntensity = 1.1;
    }
    this._updateEnergy();
    return true;
  }

  propelGear() {
    if (this.step !== 0) return "The brass gear is already turning.";
    const piku = this._creature("blob");
    if (!piku) return "Piku needs to be in the grove before bouncing the gear.";
    const distance = Math.hypot(
      piku.position.x - this.gear.position.x,
      piku.position.z - this.gear.position.z,
    );
    if (distance > 3.2) {
      return "Move Piku closer to the brass gear, then try the bounce again.";
    }

    piku.userData.reactionUntil = performance.now() + 1000;
    piku.userData.jumpVelocity = 5.2;
    const direction = new THREE.Vector3(
      GEAR_SOCKET.x - this.gear.position.x,
      0,
      GEAR_SOCKET.z - this.gear.position.z,
    ).normalize();
    this.gearVelocity.copy(direction).multiplyScalar(4.4);
    this.gearVelocity.y = 1.2;
    return "Piku's bounce sent the gear rolling toward its socket!";
  }

  hopToSwitch() {
    if (this.step !== 1) return "The bell-switch will wake after Piku turns the gear.";
    const tiku = this._creature("bunny");
    if (!tiku) return "Tiku needs to be in the grove before hopping to the switch.";

    tiku.userData.groveHopTarget = {
      x: SWITCH_POSITION.x,
      z: SWITCH_POSITION.z,
    };
    tiku.userData.groveHopActive = true;
    tiku.userData.jumpVelocity = 7.2;
    tiku.userData.reactionUntil = performance.now() + 1100;
    return "Tiku sprang toward the elevated bell-switch!";
  }

  activate(creatureId) {
    if (this.step === 0) {
      if (creatureId !== "blob") return "Choose Piku to bounce the brass gear.";
      return this.propelGear();
    }
    if (this.step === 1) {
      if (creatureId !== "bunny") return "Choose Tiku to reach the elevated switch.";
      return this.hopToSwitch();
    }
    if (this.step === 2) {
      if (creatureId !== "bot") return "Choose Miku to scan and redirect the energy.";
      return this.scan();
    }
    return "The Sleeping Grove is awake. You solved it together!";
  }

  update(delta, elapsed) {
    if (this.step === 0 && this.gearVelocity.lengthSq() > 0) {
      this.gear.position.addScaledVector(this.gearVelocity, delta);
      this.gearVelocity.multiplyScalar(Math.pow(0.96, delta * 60));
      this.gear.rotation.z += delta * 5;
      this.gearVelocity.y -= 9.8 * delta;
      this.gear.position.y += this.gearVelocity.y * delta;
      if (this.gear.position.y < 0.62) {
        this.gear.position.y = 0.62;
        this.gearVelocity.y = Math.abs(this.gearVelocity.y) * 0.32;
        if (this.gearVelocity.y < 0.5) this.gearVelocity.y = 0;
      }
      if (this.gear.position.distanceTo(GEAR_SOCKET) < 0.56) {
        this.gear.position.copy(GEAR_SOCKET);
        this.gear.position.y = 0.62;
        this.gearVelocity.set(0, 0, 0);
        this.step = 1;
        this._completeStep("The gear clicked into place. A raised bell-switch lit up for Tiku.");
      }
    }

    if (this.step === 1) {
      const tiku = this._creature("bunny");
      if (
        tiku &&
        tiku.userData.groveHopActive &&
        (tiku.userData.jumpHeight > 1.05 ||
          (tiku.userData.jumpHeight === 0 && tiku.userData.jumpVelocity === 0)) &&
        Math.hypot(
          tiku.position.x - SWITCH_POSITION.x,
          tiku.position.z - SWITCH_POSITION.z,
        ) < 1
      ) {
        tiku.userData.groveHopActive = false;
        tiku.userData.groveHopTarget = null;
        this.switchLight.material.emissive.setHex(0x9d6723);
        this.switchLight.material.emissiveIntensity = 1.4;
        this.step = 2;
        this._completeStep("Tiku rang the high switch. Miku can now reveal the hidden energy path.");
      }
    }

    if (this.scanPulse) {
      const pulse = this.scanPulse;
      pulse.elapsed += delta;
      pulse.ring.scale.setScalar(1 + Math.min(pulse.elapsed * 2.8, 4));
      pulse.ring.material.opacity = Math.max(0, 0.65 - pulse.elapsed * 0.48);
      if (pulse.elapsed > 1.35) {
        this.group.remove(pulse.ring);
        pulse.ring.geometry.dispose();
        pulse.ring.material.dispose();
        this.scanPulse = null;
      }
    }

    if (this.step === 2 && this.scanned && this.mirrorsAligned.every(Boolean)) {
      this.step = 3;
      this.core.visible = true;
      this.sparkles.forEach((sparkle) => {
        sparkle.visible = true;
        sparkle.userData.phase = Math.random() * Math.PI * 2;
      });
      this._completeStep("The energy found its way home. The Sleeping Grove is awake!");
    }

    if (this.step === 3) {
      if (this.core) this.core.rotation.y = elapsed * 0.55;
      this.sparkles.forEach((sparkle, index) => {
        sparkle.material.opacity = 0.42 + Math.sin(elapsed * 2 + index) * 0.24;
        sparkle.position.y =
          CORE_POSITION.y +
          Math.sin(elapsed * 1.5 + (sparkle.userData.phase || 0)) * 0.18;
      });
    }
  }

  _completeStep(message) {
    this.message = message;
    this.onStepComplete?.(this.step, message);
  }

  _creature(id) {
    return (
      this.worldInterface
        ?.getObjects?.()
        .find((reference) => reference.creatureId === id)?.object ?? null
    );
  }

  dispose() {
    const tiku = this._creature("bunny");
    if (tiku?.userData.groveHopActive) {
      tiku.userData.groveHopActive = false;
      tiku.userData.groveHopTarget = null;
      tiku.userData.jumpHeight = 0;
      tiku.userData.jumpVelocity = 0;
    }
    if (this.group.parent) {
      this.worldInterface?.removeGameLayer?.(this.group);
    }
    disposeObjectResources(this.group);
    this.worldInterface = null;
  }
}
