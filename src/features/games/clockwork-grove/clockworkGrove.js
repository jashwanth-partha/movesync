import {
  GAME_STATUS_IDLE,
  GAME_STATUS_PAUSED,
  GAME_STATUS_FINISHED,
  GAME_STATUS_PLAYING,
  GAME_EVENT_START,
  GAME_EVENT_PAUSE,
  GAME_EVENT_RESUME,
  GAME_EVENT_RESET,
  GAME_EVENT_REPLAY,
  GAME_EVENT_SCORE,
  GAME_EVENT_FINISH,
  GameController,
  GameDefinition,
  GameEvent,
} from "../gameTypes.js";
import { SleepingGrove } from "./sleepingGrove.js";
import { progressStore as sharedProgressStore } from "../../../shared/progress/progressStore.mjs";

const GAME_ID = "clockwork-grove";
const GAME_NAME = "The Clockwork Grove: The Sleeping Grove";
const GAME_DESCRIPTION =
  "Wake the grove with Piku's bounce, Tiku's high hop, and Miku's energy-redirection scan.";

export const CLOCKWORK_GROVE_READY = true;

const CHARACTER_ABILITIES = {
  blob: {
    character: "Piku",
    modelType: "Blob",
    ability: {
      id: "squash-bounce-propel",
      name: "Bounce the gear",
      description: "Bounce the loose brass gear into its waiting socket.",
      affects: ["gear"],
      autoScores: false,
    },
  },
  bunny: {
    character: "Tiku",
    modelType: "Bunny",
    ability: {
      id: "hop-activate",
      name: "Hop to the switch",
      description: "Make a directed hop to ring the elevated bell-switch.",
      affects: ["elevated-switch"],
      autoScores: false,
    },
  },
  bot: {
    character: "Miku",
    modelType: "Robot",
    ability: {
      id: "scan-redirect",
      name: "Scan the conduit",
      description: "Reveal hidden mirrors, then tap them to redirect the energy.",
      affects: ["hidden-mirrors", "energy-route"],
      autoScores: false,
    },
  },
};

class ClockworkGroveController extends GameController {
  constructor({ definition, worldInterface, progressStore }) {
    super({ definition, worldInterface });
    this.level = null;
    this.progressStore = progressStore ?? sharedProgressStore;
  }

  start() {
    if (this.status === GAME_STATUS_PAUSED) {
      this.resume();
      return;
    }
    if (this.status === GAME_STATUS_FINISHED) this.reset();
    if (this.status !== GAME_STATUS_IDLE) return;

    this.level = new SleepingGrove(this.worldInterface);
    this.level.onStepComplete = (step, message) => {
      const checkpointId = [
        "gear-seated",
        "bell-switch-rung",
        "energy-redirected",
      ][step - 1];
      this.progressStore.dispatch({
        type: "checkpoint:reached",
        gameId: GAME_ID,
        checkpointId,
      });
      this.progressStore.dispatch({
        type: "score:changed",
        gameId: GAME_ID,
        score: step,
      });
      this.emit(
        new GameEvent(GAME_EVENT_SCORE, performance.now(), {
          score: step,
          step,
          message,
        }),
      );
      if (step === 3) {
        this.progressStore.dispatch({
          type: "game:completed",
          gameId: GAME_ID,
          score: step,
        });
        this.emit(
          new GameEvent(GAME_EVENT_FINISH, performance.now(), {
            gameId: GAME_ID,
            score: step,
            message,
          }),
        );
      }
    };
    this.emit(
      new GameEvent(GAME_EVENT_START, performance.now(), {
        gameId: GAME_ID,
        level: "the-sleeping-grove",
      }),
    );
    this.progressStore.dispatch({
      type: "game:started",
      gameId: GAME_ID,
    });
  }

  pause() {
    if (this.status !== GAME_STATUS_PLAYING) return;
    this.emit(new GameEvent(GAME_EVENT_PAUSE, performance.now()));
  }

  resume() {
    if (this.status !== GAME_STATUS_PAUSED) return;
    this.emit(new GameEvent(GAME_EVENT_RESUME, performance.now()));
  }

  reset() {
    this._endRound();
    this.progressStore.dispatch({
      type: "game:reset",
      gameId: GAME_ID,
    });
    this.emit(
      new GameEvent(GAME_EVENT_RESET, performance.now(), { gameId: GAME_ID }),
    );
  }

  replay() {
    this._endRound();
    this.progressStore.dispatch({
      type: "game:reset",
      gameId: GAME_ID,
    });
    this.emit(
      new GameEvent(GAME_EVENT_REPLAY, performance.now(), { gameId: GAME_ID }),
    );
    this.start();
  }

  activate(creatureId) {
    if (this.status !== GAME_STATUS_PLAYING || !this.level) {
      return "Start The Sleeping Grove to use a character ability.";
    }
    const message = this.level.activate(creatureId);
    return message;
  }

  handlePointer(raycaster) {
    if (this.status !== GAME_STATUS_PLAYING || !this.level) return false;
    const handled = this.level.handlePointer(raycaster);
    return handled;
  }

  update(delta, elapsed) {
    if (
      this.status === GAME_STATUS_PLAYING ||
      this.status === GAME_STATUS_FINISHED
    ) {
      this.level?.update(delta, elapsed);
    }
  }

  getSnapshot() {
    return (
      this.level?.getSnapshot() ?? {
        step: 0,
        objectives: [
          "Piku: bounce the brass gear into its socket",
          "Tiku: hop to the raised bell-switch",
          "Miku: scan the dormant conduit to reveal its mechanisms",
        ],
        scanned: false,
        mirrorsAligned: [false, false],
        message: "Start The Sleeping Grove to wake the grove.",
      }
    );
  }

  _endRound() {
    this.level?.dispose();
    this.level = null;
  }

  dispose() {
    this._endRound();
    super.dispose();
  }
}

export function createClockworkGroveDefinition() {
  return new GameDefinition({
    id: GAME_ID,
    name: GAME_NAME,
    description: GAME_DESCRIPTION,
    status: GAME_STATUS_IDLE,
    score: 0,
    events: [],
  });
}

export function createClockworkGroveController({
  definition,
  worldInterface,
  progressStore,
} = {}) {
  return new ClockworkGroveController({
    definition: definition ?? createClockworkGroveDefinition(),
    worldInterface,
    progressStore,
  });
}

export { GAME_ID, GAME_NAME, GAME_DESCRIPTION, CHARACTER_ABILITIES };
