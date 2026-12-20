import { WorldObjectRef } from "./gameTypes.js";

// Games receive world references and bounded ownership of their own scene
// layers; they cannot mutate persisted Living World state.
//
// Movement-event integration (notifying games when a world object is dragged
// or moved) is a documented future integration point. It is intentionally NOT
// wired yet: there is no single "object moved" event in the current pointer /
// hand-drag implementation, and adding polling or a second animation loop
// would violate the project's lifecycle constraints. When movement events are
// added, hook them here and notify onObjectMoved listeners.
export class LivingWorldAdapter {
  constructor(sceneApi) {
    this.sceneApi = sceneApi;
  }

  getObjects() {
    const api = this.sceneApi;
    if (!api || !Array.isArray(api.objects)) return [];
    return api.objects.map((object) => new WorldObjectRef(object));
  }

  getSelectedCreatureId() {
    const api = this.sceneApi;
    if (!api) return null;
    return api.selectedCreatureId ?? null;
  }

  getHandWorldPosition() {
    return this.sceneApi?.handWorldPosition ?? null;
  }

  addGameLayer(layer) {
    this.sceneApi?.scene?.add(layer);
  }

  removeGameLayer(layer) {
    this.sceneApi?.scene?.remove(layer);
  }

  dispose() {
    this.sceneApi = null;
  }
}
