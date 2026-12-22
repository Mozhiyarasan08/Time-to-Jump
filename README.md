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
- `R` or the restart button: Restart the current level
- `Enter`: Start, continue, or replay/retry from an end screen

## Player

The player sprite is generated at runtime in Phaser, so no image asset is required. Phaser Arcade Physics handles gravity, ground and platform collisions, and world bounds. Level 1 opens with two ascending platforms and has two required objectives: reach 100 m and collect three chrono cells. Completing it unlocks Level 2, with four narrower platforms at varied heights; its two required objectives are reaching 150 m and collecting four chrono cells. Both levels retain their platform and hazard challenges, but these are not completion objectives. Objective progress appears in the game HUD, collectible progress rewinds with the timeline, and a Level Complete screen appears when both goals are met. Completing all objectives in Level 2 wins the campaign; a fatal run displays a distinct Game Over screen with rewind and retry options. The HUD timer displays the current level's elapsed time in minutes and seconds; it pauses and rewinds with the timeline, then resets when the next level starts. The score awards 1 point per meter and 100 points per chrono cell, carries into the next level, and rewinds with the timeline. Best score is saved between visits, separately from best distance. Platform positions and collectible locations are defined in the level data in `src/game.js`. Each level includes patrolling hazards that move along horizontal or vertical paths. Their positions and movement phases rewind with the timeline. A failed jump that hits a hazard automatically rewinds to a safe point when history and rewind energy are available; otherwise the run ends. Holding Rewind restores the player, moving hazards, particles, distance, score, objective progress, and timeline from a bounded history, with random spawns replaying consistently. Rewind uses violet scanlines and motion streaks plus a brief camera shake and flash; these effects respect reduced-motion preferences. A short afterimage trail visualizes recent movement. Adjust player movement and jump tuning in the `player` object: `width`, `height`, `runSpeed`, `maxRunSpeed`, `moveSpeed`, `jumpVelocity`, `gravity`, `jumpBufferDuration`, `jumpHoldDuration`, `jumpHoldGravityScale`, and `rewindRate`. Jump input is buffered briefly before landing, and holding jump reduces gravity during takeoff for a higher leap.
