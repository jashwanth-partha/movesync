# Navigation and experience lifecycle

MoveSync uses hash navigation; it does not use a client-side router. `App.jsx`
owns the route state and keeps `FieldOverlay` mounted while the selected
experience changes. Outside `#world`, the field is shown as an inert preview.

| Route | Route responsibility and return path |
| --- | --- |
| `#home` | Experience hub. Cards open the Living World, launch/resume either game, or navigate to the gesture, Studio, and Companion information screens. |
| `#world` | Interactive Living World and its Friends, Play, Worlds, Studio, and Game panels. The Game panel selects either The Sleeping Grove or Hoop Drop. This route owns active world interaction. |
| `#games` | Lists both playable games with current session plays, best score, completion, and launch/resume actions. Launching either game returns to `#world` and opens its Game panel. |
| `#gestures` | Explains optional hand tracking. Tracking starts only after the user selects Start; that action returns to `#world`. The alternate action returns without camera access. |
| `#studio` | Studio introduction. Opening the controls returns to `#world` and opens the Studio panel. |
| `#companion` | Honest unavailable state because no secure chat service is connected; links return to the hub or Living World. |

`#playground` aliases to `#world`; unknown hashes are replaced with `#home`.

## Leaving and returning to the Living World

- Changing from `#world` to another route does not recreate the Three.js scene
  or game controller. `FieldOverlay` remains mounted in preview mode. Scene and
  controller resources are disposed when the owning app component unmounts.
- Leaving `#world` stops active or pending camera/tracking resources. Camera
  access is not restarted automatically when returning; it requires another
  user action.
- If the Grove is playing when the route changes away from `#world`, its
  controller pauses and its state remains in the current app session. Returning
  to `#world` preserves that controller; the user can resume from the hub's
  Grove card or the `#games` action.
- If Hoop Drop is playing when the route changes away from `#world`, its
  45-second clock pauses and its hoop scene layer is removed and disposed.
  Returning to the world preserves the round; resuming recreates the hoop layer
  at its current spot. Reset, round completion, and app teardown also dispose
  the layer.
- Both games publish validated gameplay events to the shared in-memory
  progress store. Plays, best scores, completion, and Grove checkpoints remain
  available across routes in the current app session only; they are not saved
  across reloads. Persistence is reserved for F1.
- Starting a gesture activity from `#gestures` returns to `#world` and starts
  hand tracking from that user action. The camera/tracking cleanup runs when
  leaving the world route.
- Opening Studio from `#studio` returns to the same Living World and opens its
  Studio panel. The existing world is not duplicated or reset by navigation.
