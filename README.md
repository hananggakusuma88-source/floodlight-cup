# floodlight-cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/hananggakusuma88-source/floodlight-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/hananggakusuma88-source/floodlight-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Floodlight Cup is a 5-a-side arcade soccer game that runs in a desktop browser from static files: Ember Foxes vs North Pier Athletic, two minutes under the lights, with passing, pressing, shooting, stamina and a crowd that erupts on every goal.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and press Enter (or click KICK OFF) to start the match.

## How to play

- **WASD / arrow keys** — move the highlighted player (control switches to the Fox nearest the ball)
- **SPACE** — shoot at goal (aims for the far post)
- **X** — pass to the best-placed teammate
- **Click the pitch** — shoot toward the mouse
- **SHIFT** — sprint (drains stamina, shown bottom-left)
- **P** — pause, **M** — mute

Win the two-minute match: most goals wins the cup. A goal triggers a banner, confetti and a crowd roar; full time shows the result and a Play Again button.

## How it is built

Plain HTML5 canvas and ES modules, no libraries and no network requests. The source is split by job: `game/src/config.js` (pitch, teams, timings), `game/src/world.js` (state and physics), `game/src/ai.js` (pressing, support runs, goalkeeping), `game/src/input.js` (keyboard and mouse), `game/src/render.js` (pitch, crowd, scoreboard, overlays), `game/src/audio.js` (synthesized WebAudio sounds), `game/src/shots.js` (fixed scene presets for screenshots) and `game/src/main.js` (the loop and match states). `main.ts` hands the game in to make.fun, and `tools/shots.mjs` takes the screenshots with headless Chrome over CDP.

---

<sub>Entered on [make.fun](https://make.fun/?ref=e6pqa84h&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
