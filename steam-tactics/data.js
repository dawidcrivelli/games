// Brass & Steam Tactics — game data: terrain, movement costs, units, damage tables, commanders.
// All numbers are original and meant to be rebalanced here (nothing else hard-codes them).
// stData() → { TERRAIN, TCHAR, MT, UNITS, ORDER, DMG, COS, FACTIONS, RULES }
// The whole file is one function so the AI Worker can be built from its source text (stData.toString()).
// wymaga: nic (no DOM, no three.js) — also loaded by tests in Node.
'use strict';
function stData() {
  // ── Terrain ────────────────────────────────────────────────────────────────────
  // def: defence stars 0–4. cost: movement cost per movement type; 0 = impassable.
  // Movement types: foot (Rifle Corps), boots (Sapper Squad), treads, wheels, air.
  const TERRAIN = {
    plains:   { name: 'Plains',       def: 1, cost: { foot: 1, boots: 1, treads: 1, wheels: 2, air: 1 } },
    forest:   { name: 'Forest',       def: 2, cost: { foot: 1, boots: 1, treads: 2, wheels: 3, air: 1 } },
    hills:    { name: 'Hills',        def: 2, cost: { foot: 2, boots: 1, treads: 2, wheels: 3, air: 1 } },
    mountain: { name: 'Mountains',    def: 3, cost: { foot: 3, boots: 2, treads: 0, wheels: 0, air: 1 } },
    road:     { name: 'Road',         def: 0, cost: { foot: 1, boots: 1, treads: 1, wheels: 1, air: 1 } },
    bridge:   { name: 'Bridge',       def: 0, cost: { foot: 1, boots: 1, treads: 1, wheels: 1, air: 1 } },
    river:    { name: 'River',        def: 0, cost: { foot: 2, boots: 1, treads: 0, wheels: 0, air: 1 } },
    sea:      { name: 'Sea',          def: 0, cost: { foot: 0, boots: 0, treads: 0, wheels: 0, air: 1 } },
    city:     { name: 'City',         def: 3, prop: true, income: 1000, cost: { foot: 1, boots: 1, treads: 1, wheels: 1, air: 1 } },
    factory:  { name: 'Factory',      def: 2, prop: true, income: 1000, build: 'ground', cost: { foot: 1, boots: 1, treads: 1, wheels: 1, air: 1 } },
    dock:     { name: 'Airship Dock', def: 2, prop: true, income: 1000, build: 'air', cost: { foot: 1, boots: 1, treads: 1, wheels: 1, air: 1 } },
    hq:       { name: 'HQ',           def: 4, prop: true, income: 1000, cost: { foot: 1, boots: 1, treads: 1, wheels: 1, air: 1 } },
  };
  // Map files use one character per tile.
  const TCHAR = { '.': 'plains', 'f': 'forest', 'h': 'hills', 'm': 'mountain', '=': 'road', 'b': 'bridge', '~': 'river', 'w': 'sea',
    'c': 'city', 'F': 'factory', 'D': 'dock', 'H': 'hq' };
  const MT = ['foot', 'boots', 'treads', 'wheels', 'air'];

  // ── Units ──────────────────────────────────────────────────────────────────────
  // hp is stored 0–100 internally and shown as ceil(hp/10) (1–10).
  // rng: [min, max] attack range; min > 1 = indirect (no counter, cannot fire after moving).
  // ammo: primary weapon ammo (0 = no primary). fuel: per tile moved; air units also burn `burn` per turn.
  // cls: inf (can capture, can ride a Supply Wagon), veh, air. Built at factory (inf/veh) or dock (air).
  const UNITS = {
    rifle:   { name: 'Rifle Corps',         short: 'Rifles',  cost: 1200,  move: 3, mt: 'foot',   rng: [1, 1], ammo: 0, fuel: 60, cls: 'inf', capture: true,
               desc: 'Cheap infantry in pith helmets. Captures buildings.' },
    sapper:  { name: 'Sapper Squad',        short: 'Sappers', cost: 2800,  move: 2, mt: 'boots',  rng: [1, 1], ammo: 4, fuel: 60, cls: 'inf', capture: true,
               desc: 'Heavy infantry with dynamite. Captures. Strong vs machines, at home in hills.' },
    scout:   { name: 'Velocipede Scout',    short: 'Scout',   cost: 4500,  move: 7, mt: 'wheels', rng: [1, 1], ammo: 0, fuel: 70, cls: 'veh',
               desc: 'Fast steam velocipede with a Gatling. Weak armour.' },
    tank:    { name: 'Clockwork Tank',      short: 'Tank',    cost: 7500,  move: 5, mt: 'treads', rng: [1, 1], ammo: 7, fuel: 60, cls: 'veh',
               desc: 'Mainline armour: boiler, cannon and a wind-up turret.' },
    dread:   { name: 'Dreadnought Crawler', short: 'Dreadnt', cost: 16500, move: 4, mt: 'treads', rng: [1, 1], ammo: 5, fuel: 45, cls: 'veh',
               desc: 'Slow, huge and very expensive. Crushes armour.' },
    mortar:  { name: 'Mortar Carriage',     short: 'Mortar',  cost: 6500,  move: 4, mt: 'treads', rng: [2, 3], ammo: 6, fuel: 45, cls: 'veh',
               desc: 'Indirect fire at range 2–3. Cannot move and fire in one turn.' },
    tesla:   { name: 'Tesla Battery',       short: 'Tesla',   cost: 13000, move: 4, mt: 'wheels', rng: [3, 5], ammo: 4, fuel: 40, cls: 'veh',
               desc: 'Long-range lightning at range 3–5. Cannot move and fire in one turn.' },
    wagon:   { name: 'Supply Wagon',        short: 'Wagon',   cost: 4500,  move: 5, mt: 'treads', rng: [0, 0], ammo: 0, fuel: 80, cls: 'veh', carry: 1, supply: true,
               desc: 'Carries 1 infantry unit and resupplies adjacent allies. Unarmed.' },
    flak:    { name: 'Flak Wagon',          short: 'Flak',    cost: 8500,  move: 5, mt: 'treads', rng: [1, 1], ammo: 8, fuel: 55, cls: 'veh',
               desc: 'Anti-air pom-poms. Also shreds infantry.' },
    gunship: { name: 'Airship Gunship',     short: 'Airship', cost: 10500, move: 5, mt: 'air',    rng: [1, 1], ammo: 5, fuel: 70, burn: 3, cls: 'air',
               desc: 'Bombs ground targets. Ignores terrain. Burns fuel every turn.' },
    ornith:  { name: 'Ornithopter',         short: 'Ornith',  cost: 14000, move: 7, mt: 'air',    rng: [1, 1], ammo: 5, fuel: 60, burn: 4, cls: 'air',
               desc: 'Fast flapping interceptor. Hunts other air units only.' },
  };
  const ORDER = Object.keys(UNITS);

  // ── Damage ─────────────────────────────────────────────────────────────────────
  // Base damage (% of a full-HP target, before HP scaling and terrain) for each attacker → defender.
  // P = primary weapon (uses 1 ammo), S = secondary (unlimited). Missing entry = cannot attack that target.
  // Order of defenders: rifle sapper scout tank dread mortar tesla wagon flak gunship ornith
  const row = a => Object.fromEntries(ORDER.map((k, i) => [k, a[i]]).filter(([, v]) => v != null));
  const _ = null;
  const DMG = {
    rifle:   { S: row([48, 38, 16,  4,  1, 18, 28, 20,  6,  8, _]) },
    sapper:  { P: row([ _,  _, 72, 58, 28, 70, 78, 70, 62,  _, _]), S: row([58, 48, 20,  5,  1, 20, 32, 22,  7, 10, _]) },
    scout:   { S: row([66, 56, 32,  7,  2, 36, 42, 38,  8, 14, _]) },
    tank:    { P: row([ _,  _, 80, 50, 18, 66, 74, 70, 60,  _, _]), S: row([70, 60, 36,  7,  2, 40, 44, 40,  8, 12, _]) },
    dread:   { P: row([ _,  _, 98, 82, 48, 96,102, 98, 94,  _, _]), S: row([96, 86, 42,  9,  3, 44, 50, 46,  9, 14, _]) },
    mortar:  { P: row([84, 78, 72, 62, 38, 70, 76, 72, 64,  _, _]) },
    tesla:   { P: row([90, 84, 86, 76, 52, 82, 84, 80, 78,  _, _]) },
    wagon:   {},
    flak:    { P: row([92, 86, 56, 24, 10, 46, 52, 48, 36,104, 72]) },
    gunship: { P: row([ _,  _, 58, 52, 32, 62, 64, 62, 22,  _, _]), S: row([68, 60, 28,  9,  3, 28, 34, 26,  9, 36, _]) },
    ornith:  { P: row([ _,  _,  _,  _,  _,  _,  _,  _,  _, 96, 58]) },
  };

  // ── Factions & commanders ─────────────────────────────────────────────────────
  const FACTIONS = [
    { id: 'brass', name: 'The Brass Dominion', short: 'Brass', motto: 'Polish, pressure, progress.' },
    { id: 'iron',  name: 'The Iron Covenant',  short: 'Iron',  motto: 'Forged, not born.' },
  ];
  // charge: Overdrive meter size in "damage value" (1 point = 1000 funds of unit value destroyed).
  // Damage dealt fills RULES.chargeDealt of its value, damage taken RULES.chargeTaken.
  // Effects are read by core.js through these ids (passive/od fields are the tuning knobs).
  const COS = {
    cogsworth:  { fac: 0, name: 'Field Marshal Augusta Cogsworth', short: 'Cogsworth',
      line: 'Chin up, chaps! Victory is served at four o\'clock sharp.',
      passive: { text: 'Parade Drill: direct-fire ground units +15% attack.', atkDirect: 15 },
      od: { name: 'Full Steam Ahead!', text: 'All units +1 move and +30% attack until your next turn.', move: 1, atk: 30 }, charge: 28 },
    fizzlewick: { fac: 0, name: 'Professor Barnaby Fizzlewick', short: 'Fizzlewick',
      line: 'Stand back! This is either genius or an explosion.',
      passive: { text: 'Calibrated Optics: indirect units +10% attack.', atkIndirect: 10 },
      od: { name: 'Galvanic Storm', text: 'Lightning deals 1 HP to every enemy (never below 1 HP). Indirect units +1 range and +20% attack.', zap: 10, atkIndirect: 20, range: 1 }, charge: 34 },
    grimsteel:  { fac: 1, name: 'Baron Ottokar Grimsteel', short: 'Grimsteel',
      line: 'Iron does not bend. Neither do I.',
      passive: { text: 'Riveted Plating: all units +5% defence.', def: 5 },
      od: { name: 'Iron Bulwark', text: 'All units +30% defence and repair 2 HP.', def: 30, heal: 20 }, charge: 30 },
    lark:       { fac: 1, name: 'Captain Vesper Lark', short: 'Lark',
      line: 'Last one above the clouds buys the tea!',
      passive: { text: 'Tailwind: all units +5% attack; air units +15% more and burn 1 less fuel per turn.', atk: 5, atkAir: 15, burn: 1 },
      od: { name: 'Second Wind', text: 'Every unit that already acted this turn may act again. Air units refuel.', refresh: true }, charge: 32 },
  };

  const RULES = {
    hp: 100,               // internal HP of a full unit (shown as 10)
    capture: 20,           // capture points of a building
    repair: 20,            // internal HP healed per turn on an owned building (2 shown HP)
    starCut: 8,            // % damage reduction per terrain star
    luck: 9,               // random bonus 0..luck (in % of base damage), seeded
    chargeDealt: .5, chargeTaken: 1,
    maxDays: 99,           // safety net: after this many days the side with more property value wins
  };
  return { TERRAIN, TCHAR, MT, UNITS, ORDER, DMG, COS, FACTIONS, RULES };
}
