// Brass & Steam Tactics — material palette M (contract for models/steam-*.js) and team colour sets.
// Every material is a toon ramp from pixel.js; "R" suffix = with the 1-pixel rim light (metal parts).
// TEAMS[o] — unit materials for player o; TOWN(o) — building materials (o = −1 neutral).
// wymaga: pixel.js (PIX, F_OUT, F_RIM)
'use strict';
const RIM = F_OUT | F_RIM;
const M = {
  wood: PIX.toon('wood'), woodL: PIX.toon('woodL'), iron: PIX.toon('iron'), ironR: PIX.toon('iron', RIM),
  steel: PIX.toon('steel'), brass: PIX.toon('brass'), brassR: PIX.toon('brass', RIM), brassD: PIX.toon('brassD'),
  copper: PIX.toon('copper'), copperR: PIX.toon('copper', RIM), soot: PIX.toon('soot'), rubber: PIX.toon('rubber'),
  khaki: PIX.toon('khaki'), canvas: PIX.toon('canvas'), skin: PIX.toon('skin'), leather: PIX.toon('leather'),
  glass: PIX.toon('glass'), red: PIX.toon('red'), white: PIX.toon('white'), grey: PIX.toon('grey'),
  brick: PIX.toon('brick'), fire: PIX.toon('fire', 0), glow: PIX.toon('glow', 0),
};
const TEAMS = [
  { hull: PIX.toon('brass', RIM), hullD: PIX.toon('brassD', RIM), acc: PIX.toon('red', RIM), accD: PIX.toon('redD'), trim: PIX.toon('gold', RIM),
    coat: PIX.toon('red'), pants: PIX.toon('ironD'), helmet: PIX.toon('canvas'), flag: PIX.toon('red') },
  { hull: PIX.toon('iron', RIM), hullD: PIX.toon('ironD', RIM), acc: PIX.toon('blue', RIM), accD: PIX.toon('blueD'), trim: PIX.toon('silver', RIM),
    coat: PIX.toon('blue'), pants: PIX.toon('soot'), helmet: PIX.toon('steel', RIM), flag: PIX.toon('blue') },
];
const TOWN = o => o === 0 ? { roof: PIX.toon('red'), roofD: PIX.toon('redD'), flag: PIX.toon('red'), trim: PIX.toon('gold', RIM) }
  : o === 1 ? { roof: PIX.toon('blue'), roofD: PIX.toon('blueD'), flag: PIX.toon('blue'), trim: PIX.toon('silver', RIM) }
  : { roof: PIX.toon('slate', RIM), roofD: PIX.toon('ironD'), flag: PIX.toon('white'), trim: PIX.toon('grey') };
