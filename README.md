# makefun-best-two-player-fighting-game-20261129-1200

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Tiiashtf/makefun-best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Tiiashtf/makefun-best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**EMBER CLASH — Ash vs Vex.** A complete two-player fighting game that runs offline in a desktop browser from static files. Ash, the ember knight, faces Vex, the storm rogue, on the Emberfall Rooftop at dusk: jabs, roundhouses and uppercuts with distinct reach and recovery, blocks that read, dashes, jumps, super meters, projectiles, hitstop, sparks and screen shake, best-of-3 rounds with a 60-second timer and a KO slow-mo finish. Play against a friend on one keyboard, or against the CPU.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html`. No build step, no network requests, no accounts.

## How it plays

- **P1 — Ash:** A/D move, W jump, S crouch, F jab, G roundhouse, H Ember Bolt (needs 50% meter). Double-tap A/D to dash.
- **P2 — Vex:** Arrow keys move/jump/crouch, `,` jab, `.` sweep kick, `/` Gale Shard (needs 50% meter). Double-tap Left/Right to dash.
- **Block:** hold away from your opponent. **Mouse:** click the menu buttons (START, P2 human/CPU, rematch, mute). **M** mutes.
- First to win 2 rounds takes the match. Meter builds as you deal and take damage.

## Layout

- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to the output and writes the dossier.
- `game/` — the game: `index.html` and `src/` (`config.js` fighters and moves, `input.js` keyboard and mouse, `fighter.js` state machine and physics, `combat.js` hits, meter and rounds, `ai.js` CPU opponent, `render.js` stage, fighters and HUD, `audio.js` synthesized sound, `shots.js` screenshot scenes, `main.js` game loop).
- `screenshots/` — four real renders of the game: the title screen, a mid-fight exchange, a blocked super, and the KO.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?ref=635rx196&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
