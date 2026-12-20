Follow AGENTS.md and IMPLEMENTATION_PLAN.md first. docs/ARCHITECTURE.md is target direction only. Use Windows CMD syntax for terminal commands. Use `.github/prompts/ui-ux-pro-max.prompt.md` for UI rules; keep `tokens.css` colors and fonts.

## UI/UX implementation

- For UI/UX design, review, implementation, or fixes, read and follow `.github/prompts/ui-ux-pro-max.prompt.md` and its relevant Quick Reference and stack guidance.
- Where relevant, use its bundled `scripts/search.py` with `--design-system`, focused `--domain` searches for design or component concerns, and `--stack` searches for implementation guidance. Choose the smallest relevant search and verify results fit MoveSync before applying them; do not persist unverified output.
- Apply its accessibility, responsive-layout, visual-hierarchy, typography, and motion guidance. Keep controls keyboard-operable and clearly labeled, and honor reduced-motion preferences.
- Preserve MoveSync's product identity and architecture. Use existing colors and fonts from `src/styles/tokens.css`; do not introduce a replacement palette, fonts, dependencies, router, or framework. Preserve the hash navigation, Piku/Tiku/Miku identities, and existing Three.js, MediaPipe, and scene/camera ownership patterns.
