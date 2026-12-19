import { registerGame } from "./gameRegistry.js";
import {
  createClockworkGroveController,
  createClockworkGroveDefinition,
} from "./clockwork-grove/clockworkGrove.js";
import {
  createHoopDropController,
  createHoopDropDefinition,
} from "./hoopDrop/hoopDrop.js";

registerGame(createClockworkGroveDefinition, createClockworkGroveController);
registerGame(createHoopDropDefinition, createHoopDropController);
