// Single-file build (e.g. for a Claude artifact): inlines local <script src> and <link rel="stylesheet">
// into dist/<game>.html; drops PWA bits (manifest, icon, service worker), useless in one file.
// Usage: node tools/build.mjs [game...] [--offline]   (default: all games of this repo from gry.json)
//   --offline: also inline three.js r128 from node_modules and drop Google Fonts — fully self-contained file
//   (Claude artifacts and other sandboxes may block CDN scripts). Output: dist/<game>.html
//   --q "day=16": URL parameters baked into the file as window.GAME_Q (games that read it, e.g. egzorcysta: open levels)
import fs from 'node:fs';

const LOCAL = /^(?!https?:)/;
const LOCAL_SCRIPT = /<script src="((?!https?:)[^"]+)"><\/script>/g;
const LOCAL_CSS = /<link rel="stylesheet" href="((?!https?:)[^"]+)">/g;
const OFFLINE = process.argv.includes('--offline'), qi = process.argv.indexOf('--q'), GQ = qi > 0 ? process.argv[qi + 1] : '';
const ARGS = process.argv.slice(2).filter((a, i, all) => !a.startsWith('--') && all[i - 1] !== '--q');
const THREE_CDN = /<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js"><\/script>/;
const OWN = JSON.parse(fs.readFileSync('gry.json', 'utf8')).filter(g => !g.url).map(g => g.id);
fs.mkdirSync('dist', { recursive: true });
for (const g of ARGS.length ? ARGS : OWN) {
  const read = src => fs.readFileSync(`${g}/${src}`, 'utf8');
  let html = fs.readFileSync(`${g}/index.html`, 'utf8')
    .replace(LOCAL_SCRIPT, (_, src) => `<script>\n${read(src).replaceAll('</script', '<\\/script')}</script>`)
    .replace(LOCAL_CSS, (_, src) => `<style>\n${read(src)}</style>`)
    .replace(/<link rel="(manifest|icon)" href="([^"]+)">\n?/g, (m, _, href) => LOCAL.test(href) ? '' : m)
    .replace(/<script>if\('serviceWorker'.*<\/script>\n?/, '');
  if (OFFLINE) html = html
    .replace(THREE_CDN, () => `<script>\n${fs.readFileSync('node_modules/three/build/three.min.js', 'utf8')}</script>`)
    .replace(/<link rel="preconnect"[^>]*>\n?/g, '').replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>\n?/g, '');
  if (GQ) html = html.replace('<head>', () => `<head>\n<script>window.GAME_Q=${JSON.stringify(GQ)};</script>`);
  fs.writeFileSync(`dist/${g}.html`, html);
  console.log(`dist/${g}.html`, html.length);
}
