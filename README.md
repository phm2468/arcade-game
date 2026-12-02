# arcade-game

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/phm2468/arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/phm2468/arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Starshard Rush: a neon arcade game. Pilot a little ship through a meteor storm, scoop up the falling starshards to build a combo multiplier, and shatter meteors for bonus points — elite meteors split into fragments when they break. Waves escalate from a gentle drift to a full meteor rain, with a big banner each time the storm steps up. Three lives, a dash with a cooldown, synthesized WebAudio sound, and a game-over screen that shows your final score and the wave you reached. A complete game in plain static files — no build step, no network requests.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to the output directory and writes the dossier; to play the game itself, serve `game/` with any static file server (or open `game/index.html`) in a desktop browser. Controls: WASD / arrows to fly, mouse to aim, hold click to fire, Space to dash, P to pause, M to mute, Enter to launch or restart.

---

<sub>Entered on [make.fun](https://make.fun/?ref=zpha5r25&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
