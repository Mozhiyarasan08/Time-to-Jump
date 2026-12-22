# Time Jump

A small browser arcade game with a neon sci-fi style, powered by Phaser 3.90.0.

## Run

The Phaser engine is loaded from jsDelivr, so an internet connection is required.

```powershell
npm start
```

Open `http://localhost:3000`.

## Controls

- `Left` / `Right` Arrow or `A` / `D`: Move
- `Space` or `Arrow Up`: Jump (hold for a higher leap; tap for a short hop)
- `Shift`: Rewind
- `P` or `Escape`: Pause
- Enter: Start, continue, or restart

## Player

The player sprite is generated at runtime in Phaser, so no image asset is required. Phaser Arcade Physics handles gravity, ground and platform collisions, and world bounds. Level 1 opens with two ascending platforms, spaced as a short staircase; its objectives are to reach 100 m, land on both steps, collect three chrono cells, and avoid hazards. Completing it unlocks Level 2, with four narrower platforms at varied heights and a longer 150 m target. Level 2 asks the player to land on all four platforms, collect four chrono cells, and avoid hazards. Objective progress appears in the game HUD, rewinds with the timeline, and shows a Level Complete screen when all four goals are met. Platform positions and collectible locations are defined in the level data in `src/game.js`. A failed jump that hits a hazard automatically rewinds to a safe point when history and rewind energy are available; otherwise the run ends. Holding Rewind restores the player, moving hazards, particles, distance, objective progress, and timeline from a bounded history, with random spawns replaying consistently. Rewind uses violet scanlines and motion streaks plus a brief camera shake and flash; these effects respect reduced-motion preferences. A short afterimage trail visualizes recent movement. Adjust player movement and jump tuning in the `player` object: `width`, `height`, `runSpeed`, `maxRunSpeed`, `moveSpeed`, `jumpVelocity`, `gravity`, `jumpBufferDuration`, `jumpHoldDuration`, `jumpHoldGravityScale`, and `rewindRate`. Jump input is buffered briefly before landing, and holding jump reduces gravity during takeoff for a higher leap.
