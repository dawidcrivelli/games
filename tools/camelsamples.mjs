// Ryki i pomruki wielbłądów, CC0 z Freesound → lib/audio/camelsamples-data.js (PCM16 base64 dla lib/audio/samples.js).
// Pobiera podglądy HQ (bez logowania), tnie wg CUTS, usuwa dudnienie, wyrównuje szczyt, koduje mono 22,05 kHz.
// użycie: node tools/camelsamples.mjs   wymaga: ffmpeg
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const DIR = 'tmp/camelsamples', OUT = 'lib/audio/camelsamples-data.js', SR = 22050;
const SRC = { a: ['685/685761_2892555', 'jlseagull'], b: ['437/437937_2524442', 'craigsmith'], c: ['693/693564_954919', 'schots'], d: ['675/675448_2524442', 'craigsmith'], e: ['385/385912_7097737', 'Pól'] };   // wszystkie CC0
// bank → [źródło, od s, do s, głośność]
const CUTS = {
  camel: [['a', 4.6, 6.6, .8], ['a', 8.1, 10.1, .8], ['a', 11.95, 13.9, .8], ['a', 18.0, 19.95, .8], ['c', 26.2, 28.7, .85], ['c', 10.9, 12.6, .7], ['c', 18, 19.9, .7]],
  camelmoan: [['b', 1.25, 3.2, .7], ['b', 9.4, 11.45, .7], ['b', 13, 15, .7], ['d', 1.5, 3.95, .8], ['e', 12.2, 14.5, .6]],
};
fs.mkdirSync(DIR, { recursive: true }); const out = {}; let bytes = 0;
for (const k in SRC) { const f = `${DIR}/${k}.mp3`; if (!fs.existsSync(f)) { const r = await fetch(`https://cdn.freesound.org/previews/${SRC[k][0]}-hq.mp3`); if (!r.ok) throw new Error(k + ' ' + r.status); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); } }
for (const b in CUTS) out[b] = CUTS[b].map(([k, t0, t1, v]) => {
  const p = execFileSync('ffmpeg', ['-v', 'error', '-i', `${DIR}/${k}.mp3`, '-ss', t0, '-to', t1, '-af', 'highpass=f=75', '-ac', '1', '-ar', SR, '-f', 's16le', '-'].map(String), { maxBuffer: 1 << 28 }), n = p.length >> 1, x = new Float32Array(n); let m = 1;
  for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(x[i] = p.readInt16LE(i*2)));
  for (let i = 0; i < n; i++) { const g = Math.min(1, i/(SR*.03), (n - 1 - i)/(SR*.14)); p.writeInt16LE(Math.round(x[i]/m*29000*g), i*2); }
  bytes += p.length; return [v, p.toString('base64')]; });
fs.writeFileSync(OUT, `// Nagrania wielbłądów — [głośność, PCM16 22,05 kHz mono base64] dla lib/audio/samples.js. Buduje: node tools/camelsamples.mjs\n// Freesound, CC0 1.0: ${Object.values(SRC).map(s => `#${s[0].split('/')[1].split('_')[0]} ${s[1]}`).join(', ')}\nconst CAMEL_SAMPLES = ${JSON.stringify(out)};\n`);
console.log(OUT, (bytes/1024 | 0) + ' KB PCM');
