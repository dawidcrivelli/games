// Próbki z gotowej strony (const recordings = { klucz: [głośność, PCM16 22,05 kHz mono base64] }) → plik danych dla lib/audio/samples.js.
// Warianty klucz, klucz2, klucz3… łączy w jeden bank. Opis źródeł i sposobu: lib/audio/SAMPLES.md
// użycie: node tools/extractsamples.mjs strona.html lib/audio/cartoonsamples-data.js CARTOON_SAMPLES
import fs from 'node:fs';
const [html, out, name] = process.argv.slice(2), s = fs.readFileSync(html, 'utf8');
const i = s.indexOf('const recordings = '), line = s.slice(i, s.indexOf('\n', i)), credits = (s.match(/\/\* Audio: ([^*]*)\*\//) || [])[1] || '';
const rec = JSON.parse(line.slice(line.indexOf('{'), line.lastIndexOf('}') + 1)), banks = {};
for (const [k, v] of Object.entries(rec)) (banks[k.replace(/\d+$/, '')] ||= []).push(v);
const wrap = credits.trim().replace(/(.{1,140})(\s|$)/g, '// $1\n');
fs.writeFileSync(out, `// Wygenerowane przez tools/extractsamples.mjs — nie edytować. Próbki [głośność, PCM16 22,05 kHz mono base64] dla lib/audio/samples.js.\n${wrap}const ${name} = ${JSON.stringify(banks, null, 1)};\n`);
console.log(out, (fs.statSync(out).size/1024).toFixed(0), 'KiB,', Object.keys(banks).length, 'banków,', Object.keys(rec).length, 'próbek');
