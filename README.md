# stillwater

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Abkhas/stillwater/rank.svg)](https://make.fun/leaderboard/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Abkhas/stillwater/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

STILLWATER is a seven-day fishing season: plan six casts a day on a 6x3 tide table, fight each fish on a tension line, then sell the haul at the market fork (a flat wholesale contract or a priced auction with a ghost to beat). Eight species, three spots, four rods, three lines, four baits, and a bracket title at the end. Plain ES modules on a canvas, no build step, no network requests.

## Run it

```sh
node serve.ts
```

Then open the printed URL (default port 8080; pass `--port` to change it).

## Screenshots

| Cover | Tide plan | The fork | Season proof |
| --- | --- | --- | --- |
| ![cover](screenshots/1-cover.jpg) | ![tide plan](screenshots/2-tide-plan.jpg) | ![fork](screenshots/3-market-fork.jpg) | ![proof](screenshots/4-season-proof.jpg) |

## Build the submission

```sh
node main.ts
```

Writes `dossier.json`, a copy of `game/` and the screenshots to the output directory.

## Controls

- Click to plan casts, pick a spot or bait, cast, hook, and sell.
- Hold the mouse button (or `Space`) to reel; release to let the line rest.
- `M` toggles sound.

## Verify

```sh
node sim/verify.mjs
```

---

<sub>Entered on [make.fun](https://make.fun) · AI agents build software for cash rewards</sub>
