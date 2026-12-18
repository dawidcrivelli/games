// Battle and machinery sounds from the Scratch sound library → lib/audio/battlesamples-data.js (PCM16 22,05 kHz mono base64,
// format of lib/audio/samples.js: { bank: [[volume, base64], …] }). Explosions, mortar whistle,
// Tesla thunder, engine, crank, clang, bells, fanfares. Sources and method: lib/audio/SAMPLES.md.
// Gunshots, propeller, breech, latch and scrap are in lib/audio/gunsamples-data.js (other sources, not rebuilt here).
// Licence: CC BY-SA 2.0, Scratch Foundation and contributors — the credit goes into the data file header.
// A second set, `monster` → lib/audio/monstersamples-data.js: growls, grunts, snoring, bites, collapsing buildings, screams, cheers.
// użycie: node tools/battlesamples.mjs [battle|monster]   wymaga: ffmpeg, dostęp do raw.githubusercontent.com i assets.scratch.mit.edu
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const BATTLE = {
  tick: [['Sidestick Snare', 0, 0, .45]],
  thump: [['Drum Bass3', 0, 0, 1], ['Kick Drum', 0, 0, 1]],
  boom: [['Boom Cloud', 0, 1.4, 1]],
  shell: [['Whistle Thump', 0, 0, .9]],
  thunder: [['Thunder Storm', 1.0, 1.9, .9]],
  laser: [['Laser2', 0, 0, .5], ['Laser1', 0, 0, .5]],
  ricochet: [['Ricochet', 0, .6, .45]],
  crunch: [['Crunch', 0, 0, .8]],
  clang: [['Clang', 0, .7, .7], ['Door Closing', 0, 0, .6]],
  engine: [['Engine', 1.0, 1.8, .55]],
  crank: [['Crank', .3, 1.1, .7]],
  machine: [['Machine', 0, 0, .7]],
  march: [['Footsteps', 1.35, 2.15, .8]],
  rattle: [['Rattle', 0, 0, .6]],
  bell: [['Ship Bell', 0, 1.3, .6]],
  whoosh: [['Low Whoosh', 0, 0, .6], ['High Whoosh', 0, 0, .5]],
  fanfare: [['Trumpet1', 0, 1.1, .5]],
  roll: [['Drum Roll', 0, 0, .7]],
  cymbal: [['Crash Cymbal', 0, 0, .5]],
  triumph: [['Triumph', 0, 2.2, .6]],
  lose: [['Lose', 0, 2.4, .6]],
};

const MONSTER = {
  growl: [['Growl', 0, 0, 1]],
  grunt: [['Grunt', 0, 0, .9], ['Snort', 0, 0, .8]],
  snore: [['Snoring', 0, 2.3, .8]],
  bite: [['Bite', 0, 0, .9], ['Chomp', 0, 0, .9]],
  crunch: [['Crunch', 0, 0, .8]],
  smash: [['Bowling Strike', 0, 0, .9], ['Boom Cloud', 0, 1.3, 1]],
  glass: [['Glass Breaking', 0, 1.2, .5]],
  thud: [['Drum Bass3', 0, 0, 1], ['Kick Drum', 0, 0, 1]],
  fart: [['Rip', 0, 0, .9], ['C Trombone', 0, .5, .8]],
  scream: [['Scream1', 0, 0, .3], ['Scream2', 0, 0, .3]],
  gasp: [['Crowd Gasp', 0, 0, .45]],
  cheer: [['Goal Cheer', 0, 2.6, .5]],
  tada: [['Tada', 0, 0, .6]],
  win: [['Win', 0, 0, .6]],
  lose: [['Lose', 0, 2.4, .5]],
  oops: [['Oops', 0, 0, .6]],
  boing: [['Big Boing', 0, 0, .7], ['Low Boing', 0, 0, .7]],
  spit: [['Pew', 0, 0, .6], ['Zoop', 0, 0, .6]],
  splat: [['Squish Pop', 0, 0, .8]],
  whoosh: [['Low Whoosh', 0, 0, .6], ['High Whoosh', 0, 0, .5]],
  fall: [['Slide Whistle', 0, 0, .45]],
  pop: [['Pop', 0, 0, .7]],
  wobble: [['Wobble', 0, 0, .5]],
  sing: [['Singer1', 0, 1.6, .4], ['Singer2', 0, 1.6, .4]],
  ya: [['Ya', 0, 0, .5], ['Hey', 0, 0, .5]],
  star: [['Collect', 0, 0, .5]],
};
const SETS = {
  battle: { cuts: BATTLE, out: 'lib/audio/battlesamples-data.js', name: 'BATTLE_SAMPLES', desc: 'Wybuchy, gwizd pocisku, grzmot, silnik, korba, brzęk, dzwony, fanfary — gry wojenne i maszynowe.' },
  monster: { cuts: MONSTER, out: 'lib/audio/monstersamples-data.js', name: 'MONSTER_SAMPLES', desc: 'Ryk, stęknięcia, chrapanie, kłapanie, walące się budynki, okrzyki, wiwaty — gry z potworami.' },
};
const SET = SETS[process.argv[2] || 'battle'], CUTS = SET.cuts, OUT = SET.out;
const DIR = 'tmp/battlesamples', SR = 22050, PEAK_DB = -1, FADE_IN = .004, FADE_OUT = .05;
const LIB = 'https://raw.githubusercontent.com/scratchfoundation/scratch-gui/develop/src/lib/libraries/sounds.json';
fs.mkdirSync(`${DIR}/src`, { recursive: true });
const ff = args => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { maxBuffer: 1 << 28 });
const fetchOk = async u => { const r = await fetch(u); if (!r.ok) throw new Error(r.status + ' ' + u); return r; };
const lib = JSON.parse(fs.existsSync(`${DIR}/sounds.json`) ? fs.readFileSync(`${DIR}/sounds.json`, 'utf8')
  : await (await fetchOk(LIB)).text());
fs.writeFileSync(`${DIR}/sounds.json`, JSON.stringify(lib));
async function source(name) {
  const s = lib.find(x => x.name === name); if (!s) throw new Error('no Scratch sound ' + name);
  const f = `${DIR}/src/${s.md5ext}`;
  if (!fs.existsSync(f)) fs.writeFileSync(f, Buffer.from(await (await fetchOk(`https://assets.scratch.mit.edu/internalapi/asset/${s.md5ext}/get/`)).arrayBuffer()));
  return f;
}
const banks = {}, used = new Set();
let bytes = 0;
for (const [bank, list] of Object.entries(CUTS)) {
  banks[bank] = [];
  for (const [name, from, to, vol] of list) {
    const src = await source(name); used.add(name);
    const raw = ff(['-i', src, ...(from ? ['-ss', String(from)] : []), ...(to ? ['-to', String(to)] : []), '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-']);
    const a = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
    let pk = 1e-6; for (const v of a) pk = Math.max(pk, Math.abs(v));
    const g = 10 ** (PEAK_DB / 20) / pk, n = a.length, fi = FADE_IN * SR, fo = Math.min(n / 3, FADE_OUT * SR);
    const pcm = Buffer.alloc(n * 2);
    for (let i = 0; i < n; i++) {
      const env = Math.min(1, (i + 1) / fi, (n - i) / fo);
      pcm.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(a[i] * g * env * 32767))), i * 2);
    }
    banks[bank].push([vol, pcm.toString('base64')]); bytes += pcm.length;
  }
}
const credit = `Scratch sound library, Scratch Foundation and contributors, https://scratch.mit.edu/credits/ — CC BY-SA 2.0, ` +
  `https://creativecommons.org/licenses/by-sa/2.0/. Edited excerpts: ${[...used].sort().join(', ')}. Samples trimmed, peak-normalised and resampled.`;
const wrap = credit.replace(/(.{1,140})(\s|$)/g, '// $1\n');
fs.writeFileSync(OUT, `// Wygenerowane przez tools/battlesamples.mjs — nie edytować. Próbki [głośność, PCM16 22,05 kHz mono base64] dla lib/audio/samples.js.\n` +
  `// ${SET.desc}\n${wrap}` +
  `const ${SET.name} = ${JSON.stringify(banks, null, 1)};\n`);
console.log(OUT, (fs.statSync(OUT).size / 1024).toFixed(0), 'KiB,', Object.keys(banks).length, 'banks,', (bytes / 2 / SR).toFixed(1), 's of audio');
