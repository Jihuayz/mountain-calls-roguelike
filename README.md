# When the Mountain Calls

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Jihuayz/mountain-calls-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Jihuayz/mountain-calls-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike of one seeded mountain pass: nine connected regions — Gate Meadow, Frozen Tarn, Cliff Path, Scree Slope, Lantern Cave, Pinewood, Summit Shrine, Glacier Teeth and the Beast's Hollow — one `@` adventurer on keyboard turns, and exactly one quest per seed: recover the Dawn Relic, break the pass curse, or drive out the Hollow Beast.

## How to play

| Control | Action |
| --- | --- |
| Arrows / WASD / vi keys (hjkl, qezc) | Move (8 directions); bump a monster to fight it |
| Click a neighbouring tile | Step or strike that way |
| `.` / Space | Wait a turn |
| R | Restart the run |
| M | Mute |
| Enter | Start / new seed after death or victory |

## Features

- **Nine connected regions** generated per seed, each with its own terrain, decor and dangers, carved chambers joined by corridors, fog of war with explored memory, and a sidebar minimap that fills in as you climb.
- **One quest per seed** — relic, curse or beast — with a **true clue** on a tablet `≡` that tells you exactly what the quest demands and what will kill you if you ignore it.
- **Gear gates the danger**: lantern `☼` for the cave dark (it eats the unlit), climbing rope `§` for the cliff path, spiked boots `b` for scree and glacier ice, a pass sword `/` the beast actually fears, a ward charm `✚`, trail rations `%`.
- **The pass changes on the way back**: finishing the quest breaks a storm — rockfalls seal the cave corridors, snow falls, storm wolves hunt the low regions, and you must still reach the gate `⌂`.
- **Death ends the run**, and every run reports its outcome: quest, turns, regions visited, kills, gear carried, whether the clue was read.
- Coloured ASCII throughout, synthesised WebAudio (steps, steel, clue chimes, the storm), no libraries, no network, no external assets, no borrowed art.

## Run locally

```sh
node serve.ts --port=8080
```

Then open <http://localhost:8080>. Add `?seed=N` for a different pass and quest. Deterministic screenshot presets: `?shot=pass&seed=14`, `?shot=title`, `?shot=shrine`, `?shot=outcome`.

## Code structure

| File | Job |
| --- | --- |
| `game/index.html` | Page + canvas |
| `game/src/world.js` | Seeded pass generation: nine regions, quest, clue, gear, monsters |
| `game/src/main.js` | Turns, bump combat, terrain hazards, storm, outcome, shot presets |
| `game/src/render.js` | Coloured ASCII map, fog, quest/gear/minimap sidebar, overlays |
| `game/src/audio.js` | WebAudio synth sound board |
| `main.ts` | Builds `dossier.json` for make.fun |
| `serve.ts` | Local static server |

## License

MIT — see [LICENSE](LICENSE).

---

Built for the [u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) competition on make.fun.
