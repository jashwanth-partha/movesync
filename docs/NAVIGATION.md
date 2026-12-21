# Navigation and experience lifecycle

MoveSync uses hash navigation; it does not use a client-side router. `App.jsx`
owns the route state and keeps `FieldOverlay` mounted while the selected
experience changes. Outside `#world`, the field is shown as an inert preview.

| Route | Route responsibility and return path |
| --- | --- |
| `#home` | Experience hub. Links open the Living World, arcade, Gesture Play, Studio, and Companion. |
| `#world` | Interactive Living World with Friends and Plaything tools, environment and camera controls, and a Studio link. Pointer/touch interaction works without camera access. |
| `#games` | Lists 12 playable arcade games with game controls, scores, and replay actions. |
| `#gestures` | Offers Portal Runner, Magic Hands, and Gesture Playground. Pointer/touch works without a camera; camera and hand tracking are optional controls on this screen. |
| `#studio` | Opens the interactive character and world workshop. Creations can be previewed, saved, reopened, edited, applied, and removed. |
| `#companion` | Opens chat with Piku, Tiku, or Miku and their separate in-page histories, plus their local Play Together activities. Live AI requires a configured backend endpoint; an unavailable service is reported without a simulated reply. |

`#playground` aliases to `#world`; unknown hashes are replaced with `#home`.

## Leaving and returning to the Living World

- Changing from `#world` to another route keeps the `FieldOverlay` mounted as
  an inert preview. Scene resources are disposed when the owning app component
  unmounts.
- Leaving `#world` stops active or pending camera/tracking resources. Camera
  access is not restarted automatically when returning; it requires another
  user action.
- Game scores and completion are stored in versioned browser storage.
- Leaving the app's world/gesture experience stops active or pending camera
  and tracking resources. Camera access is not restarted automatically when
  returning; it requires another user action.
- Leaving `#companion` unmounts its in-page chat state. Histories are separate
  per character while the Companion view is open, but are not persisted.
- Opening `#studio` does not duplicate or reset the Living World; the shared
  character models and world state remain owned by the app.
