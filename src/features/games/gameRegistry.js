import { GameController } from "./gameTypes.js";

const REGISTRY = new Map();

export function registerGame(definitionFactory, controllerFactory = null) {
  const definition = definitionFactory();
  if (!definition || !definition.id) {
    throw new Error("Game definition must have an id");
  }
  if (REGISTRY.has(definition.id)) {
    throw new Error(`Game already registered: ${definition.id}`);
  }
  REGISTRY.set(definition.id, { definitionFactory, controllerFactory });
  return definition.id;
}

export function getGame(id) {
  const registration = REGISTRY.get(id);
  if (!registration) return null;
  return registration.definitionFactory();
}

export function getAllGames() {
  return [...REGISTRY.keys()].map((id) => {
    const def = REGISTRY.get(id).definitionFactory();
    return { id: def.id, name: def.name, description: def.description };
  });
}

export function createGameController(id, { worldInterface } = {}) {
  const registration = REGISTRY.get(id);
  if (!registration) {
    throw new Error(`Unknown game: ${id}`);
  }
  const definition = registration.definitionFactory();
  if (registration.controllerFactory) {
    return registration.controllerFactory({ definition, worldInterface });
  }
  return new GameController({ definition, worldInterface });
}

export function hasGame(id) {
  return REGISTRY.has(id);
}
