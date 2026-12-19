import { registerGame } from "./gameRegistry.js";
import {
  createClockworkGroveController,
  createClockworkGroveDefinition,
} from "./clockwork-grove/clockworkGrove.js";

registerGame(createClockworkGroveDefinition, createClockworkGroveController);
