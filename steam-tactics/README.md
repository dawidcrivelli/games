# Brass & Steam Tactics

A turn-based grid tactics game for two players, in chunky steampunk pixel art, played in the browser.
Two Victorian empires, **The Brass Dominion** (brass, red, gold) and **The Iron Covenant** (iron, blue, silver),
fight over towns and factories, one day at a time. You can play against the computer (Easy, Normal or Hard), against
a friend on one device (hot-seat) or online, peer to peer.

## How to play

- **Turns.** Each day both sides take one turn. In your turn every unit may move once and then act once.
- **Select → move → act.** Tap a unit to see where it can go (blue) and what it could hit (red).
  Tap a blue tile to move there, then pick an action: **Fire**, **Capture** (the button says how many turns it takes), **Board**, **Unload**, **Supply**, **Wait**.
  **Cancel** puts the unit back where it started; nothing is final until you choose an action.
- **Fire.** You get a forecast of both units' remaining HP (lowest–highest luck) before you confirm. Direct-fire units shoot adjacent enemies, and
  the target shoots back if it survives and can reach. Indirect units (Mortar, Tesla) fire at range but cannot move and
  fire in the same turn, and nobody can counter them.
- **Damage** depends on the matchup, the attacker's health (a unit at 5 HP hits about half as hard), the defender's
  terrain (more stars = more cover; air units get no cover), commanders, and a little luck.
- **Buildings.** Infantry (Rifles, Sappers) capture cities, factories, docks and the enemy HQ: each turn on the tile
  takes points equal to their HP from 20. Every building you own pays 1000 funds at the start of your turn and repairs
  your units standing on it. Factories build ground units, airship docks build air units.
- **Supplies.** Units spend fuel to move and ammo for their main weapon. Supply Wagons refill adjacent allies; units on
  your own buildings refill too. Aircraft burn fuel every day and crash at zero.
- **Commanders.** Each side picks a commander with a passive bonus. Fighting fills the **Overdrive** gauge; when it is full,
  press the button for a one-turn power.
- **Victory.** Capture the enemy HQ, or destroy all their units.

### Controls

| | Touch | Mouse | Keyboard |
|---|---|---|---|
| Select / move / confirm | tap | left click | arrows or WASD, then Enter / Space |
| Cancel / back | tap outside | right click | Esc / Backspace |
| Unit details | long press | right click on a unit | — |
| Pan the map | drag | drag | arrows at the screen edge |
| Zoom (whole-pixel steps) | pinch | wheel | — |
| Next ready unit | Next unit button | Next unit button | N |
| End turn | End turn button | | E |
| Skip a battle scene | tap | click | Enter / Space / Esc |

### Units

| Unit | Cost | Move | Range | Fuel | Role |
|---|---|---|---|---|---|
| Rifle Corps | 1200 | 3 foot | 1 | 60 | Cheap infantry. Captures. |
| Sapper Squad | 2800 | 2 boots | 1 | 60 | Heavy infantry with dynamite, strong vs machines, good in hills. Captures. |
| Velocipede Scout | 4500 | 7 wheels | 1 | 70 | Fast, weak armour. |
| Clockwork Tank | 7500 | 5 treads | 1 | 60 | Mainline armour. |
| Dreadnought Crawler | 16500 | 4 treads | 1 | 45 | Slow, huge, crushes armour. |
| Mortar Carriage | 6500 | 4 treads | 2–3 | 45 | Indirect fire. |
| Tesla Battery | 13000 | 4 wheels | 3–5 | 40 | Long-range indirect lightning. |
| Supply Wagon | 4500 | 5 treads | — | 80 | Carries 1 infantry, resupplies neighbours. |
| Flak Wagon | 8500 | 5 treads | 1 | 55 | Anti-air, also shreds infantry. |
| Airship Gunship | 10500 | 5 air | 1 | 70, −3/day | Bombs ground targets. |
| Ornithopter | 14000 | 7 air | 1 | 60, −4/day | Interceptor, hunts air units only. |

### Commanders

| Commander | Side | Passive | Overdrive |
|---|---|---|---|
| Field Marshal Augusta Cogsworth | Brass | Direct-fire ground units +15% attack | *Full Steam Ahead!* All units +1 move, +30% attack |
| Professor Barnaby Fizzlewick | Brass | Indirect units +10% attack | *Galvanic Storm*: 1 HP to every enemy; indirect +1 range, +20% attack |
| Baron Ottokar Grimsteel | Iron | All units +5% defence | *Iron Bulwark*: +30% defence, repair 2 HP |
| Captain Vesper Lark | Iron | All units +5% attack; air +15% more, −1 fuel burn | *Second Wind*: every unit that already acted acts again |

### Battlefields

1. Cogwheel Crossing (15×10): the tutorial-sized map, one river, two bridges.
2. Boilerplate Ridge (18×12): a mountain spine with passes.
3. Smokestack Valley (20×13): rich mill towns, two factories each.
4. Twin Viaducts (22×14): fog-tinted gorge, two long bridges.
5. Copperhead Coast (24×16): sea cliffs and harbour towns, airship docks.
6. The Great Exhibition (28×18): a sprawling capital.
7. The Iron Crown (30×20): the big finale.
8. Foundry Rush (11×7): a short skirmish over one neutral factory in the middle.

### Online play

One player taps **Play Online → Host a game**, picks the map and commanders and gets a 6-letter code, a link and a QR code.
The other player opens the link or enters the code. The game is peer-to-peer (WebRTC through PeerJS's public
matchmaking server); no game server stores anything. If a connection drops (a phone locks, a tab reloads) the game
reconnects by itself; after a reload use **Resume online game** on the title screen. Quick-chat messages are behind the
💬 button. Strict networks may need a TURN server: set `localStorage['bst-ice']` to a JSON array of `RTCIceServer`
entries.

Online play needs the GitHub Pages build: the Claude artifact preview blocks network connections, so there the
online menu only says so.

## Settings

Pixel size (auto or ×1–×8), palette quantization, outlines, battle scenes on/off, fast computer turns, sound, volume (with a sound preview).
Stored in `localStorage['bst-settings']`. Saved games: `bst-save` (vs computer / hot-seat), `bst-net-<id>` (online).

## Code

Classic scripts in one global scope, in the order of `index.html`, like the other games in this repository.

| File | What |
|---|---|
| `data.js` | `stData()` → terrain, units, damage table, commanders, rules. Pure data. |
| `core.js` | `stCore(D)` → the rules engine: movement, damage, capture, income, commands → events. Deterministic, no DOM. |
| `maps.js` | `ST_MAPS`: the 8 hand-made maps. |
| `ai.js` | `stAI(C)` → computer opponent; runs in a Web Worker built from the source of the three functions above. |
| `pixel.js` | `PIX`: low-resolution render target, outlines, palette quantization, toon materials, pixel-snapped camera. |
| `mats.js` | Palette `M` and team colours for the models. |
| `../models/steam-army.js`, `../models/steam-town.js` | 3D models of the 11 units and the 4 building types. |
| `world.js` | Map ground painted pixel by pixel (animated water), terrain meshes, buildings. |
| `board.js` | Unit views, HP badges, cursor, move/attack overlay, movement animation. |
| `battle.js` | Side-view battle scenes. |
| `fx.js` | Pixel particles, explosions, lightning, screen shake. |
| `portraits.js` | Procedural 32×32 commander portraits. |
| `sfx.js` | Sound effects from recorded samples: `lib/audio/battlesamples-data.js` (Scratch library, built by `tools/battlesamples.mjs`) and `lib/audio/gunsamples-data.js` (gunshot, propeller, mechanisms; see CREDITS.md). |
| `ui.js` | HUD, menus, forecast, build menu, settings. |
| `net.js` | Online play. |
| `game.js` | Screens, input, turn flow, saves, `?test` API. |

### Tests

```sh
node --test steam-tactics/*.test.mjs          # rules + an AI game on every map
node tools/quick.mjs steam-tactics "TEST.openSetup('ai'); document.getElementById('bStart').click(); await TEST.step(2); TEST.render()" tmp/x.png 986 388
node tools/build.mjs steam-tactics --offline  # single-file build in dist/
```

Online test: run a PeerJS server (`npx peer --port 9000 --host 127.0.0.1`) and open the game with
`?netlib=../tmp/peerjs.min.js&qrlib=../tmp/qrcode.js&peerhost=127.0.0.1&peerport=9000` in two separate browser profiles.

Query parameters: `?test` (no animation loop, `window.TEST`), `?map=N&ai=easy|normal|hard` (straight into a battle),
`?hot`, `?aivai`, `?gallery` (all unit models), `?join=CODE` (online).
