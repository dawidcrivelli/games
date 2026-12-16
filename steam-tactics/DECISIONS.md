# Decisions

Notes on choices that are not obvious from the code.

## Stack: the repository's conventions instead of the original spec's
The first spec asked for Vite + TypeScript + Vitest. This repository's games are classic scripts sharing one global scope,
with shared code in `lib/` and `models/`, tests via `node --test`, screenshots via `tools/quick.mjs` and single-file builds
via `tools/build.mjs`. The game follows those conventions so it fits the launcher, tools and review flow. Plain JavaScript;
three.js r128 like the other games.

## Pixel art from 3D
Everything is modelled as low-poly 3D and rendered into a small render target (32×24 art pixels per tile), then scaled up
by a whole number. A post pass adds 1-pixel outlines from depth edges (dark shade of the occluding colour) and a warm rim
on selected materials, and quantizes to a fixed 48-colour palette. Materials have 4 hard light bands from one fixed
top-left light. The camera position is snapped to the art-pixel grid, and the leftover fraction is applied as a
whole-device-pixel offset, so scrolling is smooth without shimmering pixels.
- Units lean back (`LEAN = −0.5 rad`) so the tilted camera sees their side, like sprites.
- Units get a depth bias toward the camera (`UNIT_BIAS`), so a unit always draws over its own tile's building or trees
  (as sprites would) but still behind objects one row closer.
- Overlays (move range, attack range) use a checkerboard of opaque palette pixels instead of transparency; translucent
  colours were lost after palette quantization.

## Rules
- Deterministic engine: all randomness (damage luck) comes from a seeded generator stored in the state, so a game is
  fully described by its config + command log. Saves, online sync and replays all rely on this.
- HP is 0–100 internally, shown as 1–10 (rounded up). Damage scales with displayed HP.
- Numbers (costs, damage table, moves, fuel) are our own and were tuned with AI-vs-AI games, not copied from any game.

## Computer opponent
- Greedy, per unit: each unit scores every reachable tile × action (damage traded in funds, capture value, strategic
  distance fields, threat map) and takes the best. Production scores units by usefulness against the enemy mix within the
  budget, with an infantry quota for captures.
- Aggression grows with the day count and with a material lead, so games end instead of stalling.
- **Hard** = Normal's play + 15% income bonus, stated on the difficulty button. We tried rollouts (8 random unit orders,
  keep the best evaluated end position, also with a simulated enemy reply): they played *worse* than greedy and took up to
  3 s per turn (Normal vs Hard-rollouts 3–4 with 5 draws; Hard-with-bonus beat Normal 7–1).
- **Easy** adds noise, forgets a unit now and then, and buys more or less at random.
- The AI runs in a Web Worker built from the source of `stData`, `stCore`, `stAI` (a Blob URL), with a main-thread
  fallback, so the page stays responsive.

## Commander balance
Measured with Normal-vs-Normal games on 3 maps × 2 seeds × both seats (12 games per pairing). The first version had
Fizzlewick at 10–0 and 8–0; his permanent +1 artillery range moved into his Overdrive, the Galvanic Storm went from 2 to
1 HP, Cogsworth got +15%/+30%, Grimsteel's defence went from 10% to 5%, Lark gained +5% attack for all units. Many
equal-AI games end in a draw at the turn cap (symmetric maps, equal play), which is expected.

## Online
- Peer-to-peer with PeerJS (WebRTC data channel, public PeerJS matchmaking). No game server.
- Both peers run the same rules on the same command log. Every command message carries its index and the state hash after
  it. A gap or a hash mismatch makes the guest ask the host for the full log; the host's log wins.
- Heartbeat every 2 s. The guest redials with exponential backoff (1–15 s); the host keeps listening on its room id.
  Phones suspend tabs, so returning to the page redials at once. Both sides persist the game in localStorage and can
  resume after a reload.
- Room codes are 6 letters (no digits: the pixel font's 8 looks like &).
- Not done: the manual offer/answer fallback (copying SDP text by hand) from the original spec. Without a signalling server
  it needs two long text exchanges per connection; a TURN server setting (`bst-ice`) covers the strict-network case better.
- Claude artifacts block WebRTC and external scripts, so the preview build shows a note instead of the online menu.

## Not included (yet)
Naval units, fog of war and a campaign (optional in the spec).
