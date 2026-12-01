// Kocie nagrania CC0 z Freesound → lib/audio/catsamples-data.js (base64 mp3, gra działa z jednego pliku i offline).
// Pobiera podglądy HQ (bez logowania), tnie wg CUTS, wyrównuje głośność, koduje mono 22 kHz. Strona do odsłuchu: tmp/catsamples/index.html
// użycie: node tools/catsamples.mjs   wymaga: ffmpeg
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const DIR = 'tmp/catsamples', SR = 22050, KBPS = '40k', TARGET_DB = -16, FADE_IN = .01, FADE_OUT = .06;
const OUT = 'lib/audio/catsamples-data.js';
// źródło: [ścieżka podglądu na cdn.freesound.org/previews, autor] — wszystkie CC0
const SRC = {
  m1: ['110/110011_1537422', 'tuberatanka'], m2: ['333/333916_4930786', 'lextrack'], m3: ['412/412017_3652520', 'skymary'],
  m5: ['362/362652_5966858', 'TRNGLE'], m6: ['436/436541_1196472', 'Mafon2'],
  m8: ['196/196251_544580', 'lolamadeus'], m9: ['383/383427_7146007', 'deleted_user_7146007'], m10: ['120/120160_1978054', 'Oneirophile'],
  m11: ['149/149191_2688492', 'videog'],
  d2: ['496/496273_10774386', '16GPanskaZlochova_Eliska'], d4: ['473/473923_25142', 'VoxHumanaMusiCurators'], d6: ['344/344584_5144331', 'vcspran'],
  d8: ['498/498835_10807806', '16FPanskaRollerova_Adriena'], d10: ['322/322409_3294528', 'Glitchedtones'],
  s1: ['182/182019_3394736', 'safadancer'], s3: ['114/114603_2007362', 'Flash_Shumway'], s7: ['125/125549_2273305', 'krissyeliot'],
  p1: ['555/555418_12455127', 'kuchtaa'], p3: ['94/94989_1391979', 'deleted_user_1391979'], p4: ['324/324453_5581813', 'KataVlogsYT'],
  p6: ['446/446000_9159316', 'Breviceps'], p7: ['163/163386_2943714', 'Under7dude'], p8: ['249/249583_1181971', 'ycbcr'],
  r4: ['529/529605_11309845', 'ChaliceWell'], r5: ['86/86756_1397784', 'skyn production'], r6: ['252/252645_1407536', 'yetcop'],
  r10: ['386/386736_5768130', 'ken788'], r13: ['401/401825_1036512', 'jochen1988'],
};
// bank → [źródło, od s, do s]; serie miauczeń podzielone na pojedyncze, drapanie: d10 główne (pierwsze), reszta fragmenty
const CUTS = {
  meow: [['m1', .05, 1.55], ['m2', .08, 1.4], ['m3', .07, 1.4], ['m5', .04, 1.18], ['m6', 0, .6],
    ['m9', 0, .85], ['m9', 2, 3], ['m9', 5.25, 6.4], ['m9', 8.35, 9.75], ['m9', 10.22, 11.9],
    ['m10', .05, 1], ['m10', 1.45, 2.5], ['m10', 2.9, 3.75], ['m10', 4.1, 5.1], ['m10', 5.5, 6.6], ['m10', 7.07, 8.2], ['m10', 8.6, 9.4]],
  kitten: [['m8', .45, 1.05], ['m8', 1.46, 2.1], ['m8', 2.78, 3.4], ['m8', 4.75, 5.68], ['m8', 7.1, 7.9],
    ['m11', 1.95, 2.5], ['m11', 3.37, 3.8], ['m11', 6.22, 6.58], ['m11', 7.05, 7.56], ['m11', 8.35, 8.8]],
  // mruczenie: najrówniejsze 2,5 s (tmp/purrwin.py), r10 najlepsze — kilka kawałków
  purr: [['r10', 3.6, 6.1], ['r10', 13.5, 16], ['r10', 22.6, 25.1], ['r4', 3.3, 5.8], ['r5', .6, 3.1], ['r6', 2.9, 5.4], ['r13', 6.2, 8.7]],
  scratch: [['d10', 0, 2.4], ['d2', 4.2, 6.3], ['d4', .4, 1.7], ['d4', 4.25, 5.95], ['d6', 4.7, 6.4], ['d8', 3, 5.5]],
  pee: [['s1', 4.1, 6.4], ['s3', 6.1, 8.4], ['s3', .05, 1.72], ['s7', 11.8, 12.7]],
  fart: [['p1', .15, 1.1], ['p3', 0, 1.38], ['p4', 0, .95], ['p6', 0, .9], ['p7', 0, .63], ['p8', 0, .2]],
};

fs.mkdirSync(`${DIR}/src`, { recursive: true });
const ff = (args, input) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 28 });
async function source(k) {
  const f = `${DIR}/src/${k}.mp3`;
  if (!fs.existsSync(f)) fs.writeFileSync(f, Buffer.from(await (await fetch(`https://cdn.freesound.org/previews/${SRC[k][0]}-hq.mp3`)).arrayBuffer()));
  return f;
}
// głośność wg RMS głośniejszej połowy 10-ms ramek (cisza nie zaniża), miękkie obcięcie szczytów, krótkie zaniki na brzegach
function level(x) {
  const HOP = Math.round(SR/100), rms = [];
  for (let i = 0; i + HOP <= x.length; i += HOP) { let s = 0; for (let j = i; j < i + HOP; j++) s += x[j]*x[j]; rms.push(s/HOP); }
  rms.sort((a, b) => b - a); const loud = rms.slice(0, Math.max(1, rms.length >> 1)), g = 10**(TARGET_DB/20)/Math.sqrt(loud.reduce((a, b) => a + b)/loud.length);
  const fi = FADE_IN*SR, fo = FADE_OUT*SR;
  return x.map((v, i) => Math.tanh(v*g)*Math.min(1, i/fi, (x.length - i)/fo));
}

const data = {}, rows = [];
for (const [bank, cuts] of Object.entries(CUTS)) {
  data[bank] = [];
  for (const [i, [k, a, b]] of cuts.entries()) {
    const raw = ff(['-ss', `${a}`, '-to', `${b}`, '-i', await source(k), '-ac', '1', '-ar', `${SR}`, '-f', 'f32le', '-']);
    const x = level(new Float32Array(raw.buffer, raw.byteOffset, raw.length/4)), name = `${bank}${i + 1}.mp3`;
    ff(['-f', 'f32le', '-ar', `${SR}`, '-ac', '1', '-i', '-', '-b:a', KBPS, `${DIR}/${name}`], Buffer.from(x.buffer));
    data[bank].push(fs.readFileSync(`${DIR}/${name}`).toString('base64'));
    rows.push(`<div><b>${bank}${i + 1}</b> <audio controls preload=none src="${name}"></audio> ${k} ${a}–${b} s · ${SRC[k][1]}</div>`);
  }
}
const credits = Object.entries(SRC).map(([k, [p, u]]) => `//   ${u}: https://freesound.org/s/${p.split('/')[1].split('_')[0]}/`).join('\n');
fs.writeFileSync(OUT, `// Wygenerowane przez tools/catsamples.mjs — nie edytować. Kocie nagrania (mp3 base64) dla lib/audio/catsamples.js.
// Licencja CC0 (Freesound), autorzy:\n${credits}\nconst CAT_SAMPLES_B64 = ${JSON.stringify(data, null, 1)};\n`);
fs.writeFileSync(`${DIR}/index.html`, `<!DOCTYPE html><meta charset=utf-8><title>Kocie próbki</title><style>body{font:14px system-ui;background:#1b1b22;color:#eee}b{display:inline-block;width:6em;color:#ffd23f}audio{height:28px;vertical-align:middle}</style>${rows.join('\n')}`);
console.log(OUT, (fs.statSync(OUT).size/1024).toFixed(0), 'KiB,', rows.length, 'próbek');
