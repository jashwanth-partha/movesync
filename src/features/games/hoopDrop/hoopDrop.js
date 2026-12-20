import * as THREE from "three";
import {
  GAME_STATUS_FINISHED,
  GAME_STATUS_IDLE,
  GAME_STATUS_PAUSED,
  GAME_STATUS_PLAYING,
  GAME_EVENT_FINISH,
  GAME_EVENT_PAUSE,
  GAME_EVENT_REPLAY,
  GAME_EVENT_RESET,
  GAME_EVENT_RESUME,
  GAME_EVENT_SCORE,
  GAME_EVENT_START,
  GameController,
  GameDefinition,
  GameEvent,
} from "../gameTypes.js";
import { disposeObjectResources } from "../../playground/scene/actors.js";
import { progressStore as sharedProgressStore } from "../../../shared/progress/progressStore.mjs";
import {
  getNextHoopSpotIndex,
  getRemainingRoundSeconds,
  HOOP_DROP_DURATION_SECONDS,
  HOOP_DROP_GAME_ID,
  HOOP_INNER_RADIUS,
  HOOP_RESPAWN_SPOTS,
  HOOP_REST_HEIGHT,
  HOOP_SPOTS,
  isHoopDropRoundOver,
  isInsideHoop,
} from "./hoopDropLogic.mjs";

const GAME_NAME = "Hoop Drop";
const GAME_DESCRIPTION =
  "Drag playthings into the glowing hoop before the 45-second round ends.";

export class HoopDropController extends GameController {
  constructor({ definition, worldInterface, progressStore } = {}) {
    super({
      definition:
        definition ??
        new GameDefinition({
          id: HOOP_DROP_GAME_ID,
          name: GAME_NAME,
          description: GAME_DESCRIPTION,
        }),
      worldInterface,
    });
    this.progressStore = progressStore ?? sharedProgressStore;
    this.elapsed = 0;
    this.displayedSeconds = HOOP_DROP_DURATION_SECONDS;
    this.spotIndex = 0;
    this.pendingDrops = new Set();
    this.group = null;
    this.hoop = null;
    this.message = "Drag a plaything into the glowing hoop.";
    this.onTimerChange = null;
  }

  start() {
    if (this.status === GAME_STATUS_PAUSED) {
      this.resume();
      return;
    }
    if (this.status === GAME_STATUS_FINISHED) this.reset();
    if (this.status !== GAME_STATUS_IDLE) return;

    this.elapsed = 0;
    this.score = 0;
    this.displayedSeconds = HOOP_DROP_DURATION_SECONDS;
    this.spotIndex = 0;
    this.pendingDrops.clear();
    this.message = "Drag a plaything into the glowing hoop.";
    this._createVisuals();
    this.emit(
      new GameEvent(GAME_EVENT_START, performance.now(), {
        gameId: HOOP_DROP_GAME_ID,
      }),
    );
    this.progressStore.dispatch({
      type: "game:started",
      gameId: HOOP_DROP_GAME_ID,
    });
    this._notifyTimerChange();
  }

  pause() {
    if (this.status !== GAME_STATUS_PLAYING) return;
    this.message = "Round paused. Resume when you are ready.";
    this.emit(new GameEvent(GAME_EVENT_PAUSE, performance.now()));
  }

  resume() {
    if (this.status !== GAME_STATUS_PAUSED) return;
    this._createVisuals();
    this.message = "Round resumed. Drag a plaything into the hoop.";
    this.emit(new GameEvent(GAME_EVENT_RESUME, performance.now()));
    this._notifyTimerChange();
  }

  suspend() {
    if (this.status === GAME_STATUS_PLAYING) this.pause();
    this._disposeVisuals();
  }

  reset() {
    this._endRound();
    this.progressStore.dispatch({
      type: "game:reset",
      gameId: HOOP_DROP_GAME_ID,
    });
    this.emit(
      new GameEvent(GAME_EVENT_RESET, performance.now(), {
        gameId: HOOP_DROP_GAME_ID,
      }),
    );
    this._notifyTimerChange();
  }

  replay() {
    this.reset();
    this.emit(
      new GameEvent(GAME_EVENT_REPLAY, performance.now(), {
        gameId: HOOP_DROP_GAME_ID,
      }),
    );
    this.start();
  }

  handleToyDrop(toy) {
    if (
      this.status !== GAME_STATUS_PLAYING ||
      toy?.userData?.kind !== "toy" ||
      !toy.parent ||
      !this.worldInterface
        ?.getObjects?.()
        .some((reference) => reference.object === toy && reference.kind === "toy")
    ) {
      return false;
    }

    this.pendingDrops.add(toy);
    this.message = "Plaything dropped. Let it settle inside the hoop to score.";
    return true;
  }

  update(delta) {
    if (this.status !== GAME_STATUS_PLAYING || !Number.isFinite(delta) || delta <= 0) {
      return;
    }

    this.elapsed = Math.min(
      HOOP_DROP_DURATION_SECONDS,
      this.elapsed + delta,
    );
    this._resolvePendingDrops();

    const remaining = getRemainingRoundSeconds(this.elapsed);
    if (remaining !== this.displayedSeconds) {
      this.displayedSeconds = remaining;
      this._notifyTimerChange();
    }

    if (isHoopDropRoundOver(this.elapsed)) this._finish();
  }

  getSnapshot() {
    return {
      score: this.score,
      remainingSeconds: getRemainingRoundSeconds(this.elapsed),
      spotIndex: this.spotIndex,
      message: this.message,
      bestScore: this.progressStore.getGameProgress(HOOP_DROP_GAME_ID).bestScore,
    };
  }

  _resolvePendingDrops() {
    for (const toy of this.pendingDrops) {
      if (!toy.parent || toy.userData?.kind !== "toy") {
        this.pendingDrops.delete(toy);
        continue;
      }

      const { vy } = toy.userData;
      if (
        !Number.isFinite(toy.position.y) ||
        toy.position.y > HOOP_REST_HEIGHT + 0.01 ||
        (Number.isFinite(vy) && Math.abs(vy) > 0.02)
      ) {
        continue;
      }

      this.pendingDrops.delete(toy);
      const toyRadius =
        (Number.isFinite(toy.userData.radius) ? toy.userData.radius : 0.38) *
        (Number.isFinite(toy.scale?.x) ? toy.scale.x : 1);
      if (!isInsideHoop(toy.position, HOOP_SPOTS[this.spotIndex], toyRadius)) {
        continue;
      }

      this.score += 1;
      this.message = "Nice drop! The hoop moved to a new spot.";
      this.progressStore.dispatch({
        type: "score:changed",
        gameId: HOOP_DROP_GAME_ID,
        score: this.score,
      });
      this.emit(
        new GameEvent(GAME_EVENT_SCORE, performance.now(), {
          gameId: HOOP_DROP_GAME_ID,
          score: this.score,
          message: this.message,
        }),
      );
      this._respawnToy(toy);
      this.spotIndex = getNextHoopSpotIndex(this.spotIndex);
      this._positionHoop();
    }
  }

  _respawnToy(toy) {
    const spawn =
      HOOP_RESPAWN_SPOTS[this.score % HOOP_RESPAWN_SPOTS.length];
    toy.position.set(spawn.x, HOOP_REST_HEIGHT, spawn.z);
    toy.userData.vx = 0;
    toy.userData.vy = 0;
    toy.userData.vz = 0;
  }

  _finish() {
    if (this.status !== GAME_STATUS_PLAYING) return;

    this.elapsed = HOOP_DROP_DURATION_SECONDS;
    this.displayedSeconds = 0;
    this.pendingDrops.clear();
    this.message = "Round over. Your drops are ready for another go.";
    this._disposeVisuals();
    this.progressStore.dispatch({
      type: "game:completed",
      gameId: HOOP_DROP_GAME_ID,
      score: this.score,
    });
    this.emit(
      new GameEvent(GAME_EVENT_FINISH, performance.now(), {
        gameId: HOOP_DROP_GAME_ID,
        score: this.score,
        message: this.message,
      }),
    );
    this._notifyTimerChange();
  }

  _createVisuals() {
    if (this.group) return;

    this.group = new THREE.Group();
    this.group.name = "hoop-drop-target";
    this.hoop = new THREE.Mesh(
      new THREE.TorusGeometry(HOOP_INNER_RADIUS + 0.06, 0.055, 12, 48),
      new THREE.MeshStandardMaterial({
        color: 0xd9f27a,
        emissive: 0x7d9d36,
        emissiveIntensity: 1.15,
        metalness: 0.24,
        roughness: 0.32,
      }),
    );
    this.hoop.rotation.x = -Math.PI / 2;
    this.hoop.position.y = 0.09;
    this.hoop.userData.gameTarget = true;
    this.group.add(this.hoop);
    this.worldInterface?.addGameLayer?.(this.group);
    this._positionHoop();
  }

  _positionHoop() {
    if (!this.hoop) return;
    const spot = HOOP_SPOTS[this.spotIndex];
    this.hoop.position.x = spot.x;
    this.hoop.position.z = spot.z;
  }

  _disposeVisuals() {
    if (!this.group) return;
    this.worldInterface?.removeGameLayer?.(this.group);
    disposeObjectResources(this.group);
    this.group = null;
    this.hoop = null;
  }

  _endRound() {
    this.pendingDrops.clear();
    this._disposeVisuals();
    this.elapsed = 0;
    this.displayedSeconds = HOOP_DROP_DURATION_SECONDS;
    this.spotIndex = 0;
    this.message = "Drag a plaything into the glowing hoop.";
  }

  _notifyTimerChange() {
    this.onTimerChange?.(this.getSnapshot());
  }

  dispose() {
    this._endRound();
    super.dispose();
  }
}

export function createHoopDropDefinition() {
  return new GameDefinition({
    id: HOOP_DROP_GAME_ID,
    name: GAME_NAME,
    description: GAME_DESCRIPTION,
  });
}

export function createHoopDropController(options = {}) {
  return new HoopDropController({
    ...options,
    definition: options.definition ?? createHoopDropDefinition(),
  });
}
