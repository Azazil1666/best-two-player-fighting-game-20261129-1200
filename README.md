# EMBER CLASH

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Azazil1666/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Azazil1666/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**EMBER CLASH** is a dark, cinematic 2.5D two-player fighting game set in a volcanic colosseum at night. Two original warriors — BARA, the ember brawler, and PETIR, the storm striker — clash in a best-of-three round battle with a full fighting-game move set: jabs, heavies, specials, blocks, projectiles, dashes, and devastating finisher moves.

Built entirely with static files, Three.js for 3D rendering, and Web Audio API for synthesised sound. No external dependencies at runtime — everything is bundled.

## How to Play

Open a terminal in the repo root and run:

```bash
node --experimental-strip-types serve.ts
```

Then open **http://localhost:8080/** in desktop Chrome. Press **Enter** or click **START** to begin.

### Controls

| Action      | Player 1 (BARA)  | Player 2 (PETIR)  |
|-------------|-----------------|-------------------|
| Move Left   | A               | ← Arrow           |
| Move Right  | D               | → Arrow           |
| Jump        | W               | ↑ Arrow           |
| Block       | S (hold)        | ↓ Arrow (hold)    |
| Jab         | F               | J                 |
| Heavy       | G               | K                 |
| Special / Finisher | H        | L                 |

| Global Key | Action                   |
|------------|--------------------------|
| Enter      | Start match / Rematch    |
| R          | Restart match            |
| P          | Pause / Unpause          |
| M          | Mute / Unmute            |

### Mechanics

- **Best of 3 rounds**, 60-second timer each
- **Meter gauge** fills as you deal and take damage; at 100 meter, your Special becomes the **Finisher** when the opponent is at ≤15% health — a cinematic slow-motion kill blow
- **BARA** (slow, heavy): throws an **Ember Bolt** projectile; finisher: *EMBERFALL* (rising fire uppercut)
- **PETIR** (fast, light): closes distance with a **Lightning Dash** strike; finisher: *SKYSTRIKE* (lightning slam)
- **Block** (hold away/block key while grounded) — reduces damage to chip, shows blue spark
- Hits produce **hitstop**, **screen shake**, and **hit sparks** at the exact contact point
- KO triggers **slow motion** for dramatic effect
