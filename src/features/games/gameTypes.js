export const GAME_STATUS_IDLE = "idle";
export const GAME_STATUS_PLAYING = "playing";
export const GAME_STATUS_PAUSED = "paused";
export const GAME_STATUS_FINISHED = "finished";

export const GAME_STATUS_VALUES = [
  GAME_STATUS_IDLE,
  GAME_STATUS_PLAYING,
  GAME_STATUS_PAUSED,
  GAME_STATUS_FINISHED,
];

export function isGameStatus(value) {
  return GAME_STATUS_VALUES.includes(value);
}

export const GAME_EVENT_START = "game.start";
export const GAME_EVENT_PAUSE = "game.pause";
export const GAME_EVENT_RESUME = "game.resume";
export const GAME_EVENT_RESET = "game.reset";
export const GAME_EVENT_REPLAY = "game.replay";
export const GAME_EVENT_SCORE = "game.score";
export const GAME_EVENT_FINISH = "game.finish";
export const GAME_EVENT_DISPOSE = "game.dispose";

export const GAME_EVENT_TYPES = [
  GAME_EVENT_START,
  GAME_EVENT_PAUSE,
  GAME_EVENT_RESUME,
  GAME_EVENT_RESET,
  GAME_EVENT_REPLAY,
  GAME_EVENT_SCORE,
  GAME_EVENT_FINISH,
  GAME_EVENT_DISPOSE,
];

export function isGameEventType(value) {
  return GAME_EVENT_TYPES.includes(value);
}

export class GameEvent {
  constructor(type, timestamp, data = null) {
    if (!isGameEventType(type)) {
      throw new Error(`Invalid game event type: ${type}`);
    }
    this.type = type;
    this.timestamp = timestamp ?? performance.now();
    this.data = data;
  }
}

export class GameResult {
  constructor(gameId, status, score = 0, events = [], completedAt = null) {
    this.gameId = gameId;
    this.status = status;
    this.score = score;
    this.events = events;
    this.completedAt = completedAt;
  }
}

export class GameDefinition {
  constructor({
    id,
    name,
    description,
    status = GAME_STATUS_IDLE,
    score = 0,
    events = [],
  } = {}) {
    this.id = id;
    this.name = name;
    this.description = description;
    this.status = status;
    this.score = score;
    this.events = events;
  }

  toResult() {
    return new GameResult(
      this.id,
      this.status,
      this.score,
      this.events,
      this.status === GAME_STATUS_FINISHED ? performance.now() : null
    );
  }
}

export class WorldObjectRef {
  constructor(object) {
    this.object = object;
    this.id = object.userData?.worldId ?? object.userData?.id ?? null;
    this.kind = object.userData?.kind ?? null;
    this.creatureId = object.userData?.creatureId ?? null;
    this.position = object.position
      ? { x: object.position.x, y: object.position.y, z: object.position.z }
      : null;
  }
}

export class WorldInterface {
  constructor() {
    if (this.constructor === WorldInterface) {
      throw new Error("WorldInterface is abstract");
    }
  }

  getObjects() {
    throw new Error("getObjects not implemented");
  }

  getSelectedCreatureId() {
    throw new Error("getSelectedCreatureId not implemented");
  }

  spawnGameTarget() {
    throw new Error("spawnGameTarget not implemented");
  }

  removeGameTarget() {
    throw new Error("removeGameTarget not implemented");
  }

  onObjectMoved(callback) {
    throw new Error("onObjectMoved not implemented");
  }

  dispose() {
    // no-op by default
  }
}

export class GameController {
  constructor({ definition, worldInterface } = {}) {
    this.definition = definition ?? new GameDefinition({ id: "unknown" });
    this.worldInterface = worldInterface ?? null;
    this.status = GAME_STATUS_IDLE;
    this.score = 0;
    this.events = [];
    this.listeners = new Set();
  }

  get id() {
    return this.definition.id;
  }

  get name() {
    return this.definition.name;
  }

  get description() {
    return this.definition.description;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(event) {
    if (!isGameEventType(event.type)) return;
    this.events.push(event);
    this.definition.events.push(event);
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch {
        // listener errors must not break the game loop
      }
    });

    if (event.type === GAME_EVENT_SCORE && event.data && typeof event.data.score === "number") {
      this.score = event.data.score;
      this.definition.score = this.score;
    }

    switch (event.type) {
      case GAME_EVENT_START:
        this.status = GAME_STATUS_PLAYING;
        break;
      case GAME_EVENT_PAUSE:
        this.status = GAME_STATUS_PAUSED;
        break;
      case GAME_EVENT_RESUME:
        this.status = GAME_STATUS_PLAYING;
        break;
      case GAME_EVENT_RESET:
        this.status = GAME_STATUS_IDLE;
        this.score = 0;
        this.definition.score = 0;
        break;
      case GAME_EVENT_REPLAY:
        this.status = GAME_STATUS_IDLE;
        this.score = 0;
        this.definition.score = 0;
        this.events = [];
        this.definition.events = [];
        break;
      case GAME_EVENT_FINISH:
        this.status = GAME_STATUS_FINISHED;
        break;
      case GAME_EVENT_DISPOSE:
        this.status = GAME_STATUS_IDLE;
        break;
    }
  }

  toResult() {
    return this.definition.toResult();
  }

  start() {
    throw new Error("start not implemented");
  }

  pause() {
    throw new Error("pause not implemented");
  }

  resume() {
    throw new Error("resume not implemented");
  }

  reset() {
    throw new Error("reset not implemented");
  }

  replay() {
    throw new Error("replay not implemented");
  }

  dispose() {
    this.emit(new GameEvent(GAME_EVENT_DISPOSE, performance.now()));
    this.worldInterface?.dispose();
    this.worldInterface = null;
    this.listeners.clear();
  }
}
