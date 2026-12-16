# Credits

All art (3D models, pixel textures, portraits, effects), maps, unit and commander designs, names and numbers were made for
this game, in code. No downloaded game assets are used.

## Sounds

Sound effects are edited excerpts from the [Scratch sound library](https://scratch.mit.edu/), Scratch Foundation and
contributors, https://scratch.mit.edu/credits/, licensed [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/):
Boom Cloud, Clang, Crank, Crash Cymbal, Crunch, Door Closing, Drum Bass3, Drum Roll, Engine, Finger Snap, Flam Snare,
Footsteps, High Whoosh, Kick Drum, Laser1, Laser2, Lose, Low Whoosh, Machine, Rattle, Ricochet, Ship Bell, Sidestick Snare,
Snare Drum, Tap Snare, Thunder Storm, Triumph, Trumpet1, Whistle Thump, Wood Tap. Trimmed, peak-normalised and resampled
by `tools/battlesamples.mjs` into `lib/audio/battlesamples-data.js` (same licence).

## Libraries and fonts

| What | Licence | Use |
|---|---|---|
| [three.js](https://threejs.org/) r128 | MIT | 3D rendering (loaded from cdnjs, inlined in the offline build) |
| [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) by CodeMan38 | SIL Open Font License 1.1 (`font-OFL.txt`) | UI font, Latin subset embedded in `font.css` |
| [PeerJS](https://peerjs.com/) 1.5.5 | MIT | Online play (loaded from jsDelivr only when online play is opened) |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4 by Kazuhiko Arase | MIT | QR code of the invite link (loaded with PeerJS) |

Online play also uses the free public PeerJS matchmaking server (0.peerjs.com) and public STUN servers.
