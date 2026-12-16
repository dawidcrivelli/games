// Brass & Steam Tactics — commander portraits, drawn pixel by pixel (32×32) from simple shapes in palette colours,
// then given a 1-pixel dark outline and top-left lighting like hand-made sprites.
// portrait(coId, mood) → canvas (mood: 'calm' | 'happy' | 'angry') · portraitURL(coId, mood) → data URL (cached)
// wymaga: pixel.js (PAL)
'use strict';
const PORTRAIT = (() => {
  const S = 32, cache = {};
  function canvasFor(fn) {
    const px = new Array(S * S).fill(null);
    const set = (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < S && y < S) px[y * S + x] = c; };
    const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c); };
    const ell = (cx, cy, rx, ry, c, shade) => {
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry; if (dx * dx + dy * dy <= 1) set(x, y, shade && dx + dy * .6 > .55 ? shade : c);
      }
    };
    const line = (x0, y0, x1, y1, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) set(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c); };
    fn({ set, rect, ell, line, get: (x, y) => px[y * S + x] });
    // outline: transparent pixels touching a filled one become dark (same idea as the 3D outline pass)
    const out = px.slice();
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (!px[y * S + x]) {
      const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < S && Y < S && px[Y * S + X]; });
      if (n) out[y * S + x] = 'ink0';
    }
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
    out.forEach((c, i) => { if (c) { g.fillStyle = PAL[c]; g.fillRect(i % S, (i / S) | 0, 1, 1); } });
    return cv;
  }
  // shared face: skin with right-side shadow, eyes, nose, mouth by mood
  function face(p, mood, o = {}) {
    p.ell(16, 16, 7, 8, 'ea4', 'cu2');
    p.rect(13, 23, 6, 3, 'cu2');                                            // neck
    p.set(17, 18, 'cu2'); p.set(17, 17, 'cu2');                              // nose
    const ey = 15;
    for (const x of [12, 19]) { p.rect(x, ey, 2, 2, 'wht'); p.set(x + (o.look || 1) - 1 + 1, ey + 1, 'ink0'); p.set(x + 1, ey, 'ink1'); }
    p.line(11, ey - 2 + (mood === 'angry' ? 1 : 0), 14, ey - 2, o.brow || 'ea1'); p.line(18, ey - 2, 21, ey - 2 + (mood === 'angry' ? 1 : 0), o.brow || 'ea1');
    if (mood === 'happy') { p.line(13, 20, 19, 20, 'rd1'); p.line(14, 21, 18, 21, 'rd2'); p.set(13, 19, 'rd1'); p.set(19, 19, 'rd1'); }
    else if (mood === 'angry') { p.line(13, 21, 19, 21, 'rd1'); p.set(13, 20, 'rd1'); p.set(19, 20, 'rd1'); }
    else p.line(14, 21, 18, 21, 'rd1');
    if (o.cheeks) { p.set(11, 19, 'rd3'); p.set(21, 19, 'rd3'); }
  }
  const DRAW = {
    cogsworth(p, mood) {
      p.rect(3, 26, 26, 6, 'rd2'); p.rect(3, 26, 26, 1, 'rd3'); p.rect(12, 26, 8, 6, 'rd1');
      p.rect(3, 26, 6, 2, 'br4'); p.rect(23, 26, 6, 2, 'br4'); p.rect(15, 27, 2, 5, 'br3');        // epaulettes, buttons
      p.ell(16, 15, 9, 9, 'gry6', 'gry5');                                      // silver hair
      p.ell(23, 19, 3, 3, 'gry5');                                              // bun
      face(p, mood, { cheeks: true, brow: 'gry4' });
      // bicorne hat with gold trim and a cockade
      p.ell(16, 7, 13, 4.5, 'rd2', 'rd1'); p.rect(4, 9, 24, 2, 'rd1'); p.line(4, 10, 27, 10, 'br4'); p.line(6, 5, 26, 5, 'rd3');
      p.ell(16, 7, 2, 2, 'br4'); p.set(16, 7, 'wht');
      p.set(12, 20, 'ea2');
    },
    fizzlewick(p, mood) {
      p.rect(3, 26, 26, 6, 'gry6'); p.rect(3, 26, 26, 1, 'wht'); p.rect(14, 25, 4, 3, 'rd3'); p.set(13, 26, 'rd2'); p.set(18, 26, 'rd2');  // lab coat, bow tie
      // wild white hair tufts
      for (const [x, y, r] of [[7, 14, 3], [25, 14, 3], [6, 19, 2.5], [26, 19, 2.5], [9, 10, 3], [23, 10, 3]]) p.ell(x, y, r, r, 'wht', 'gry6');
      face(p, mood, { brow: 'gry5' });
      // round brass spectacles
      for (const x of [13, 20]) { p.ell(x, 16, 3, 3, 'br3'); p.ell(x, 16, 2, 2, 'wa4'); p.set(x, 16, 'ink0'); }
      p.line(15, 16, 17, 16, 'br3');
      // mustache
      p.rect(12, 19, 8, 2, 'wht'); p.set(11, 20, 'gry6'); p.set(20, 20, 'gry6');
      // tall top hat with goggle band
      p.rect(9, 1, 14, 8, 'ink2'); p.rect(19, 1, 4, 8, 'ink1'); p.rect(6, 8, 20, 2, 'ink2'); p.rect(9, 5, 14, 2, 'cu1');
      p.ell(13, 6, 1.6, 1.6, 'br4'); p.ell(18, 6, 1.6, 1.6, 'br4'); p.set(13, 6, 'wa4'); p.set(18, 6, 'wa4');
    },
    grimsteel(p, mood) {
      p.rect(3, 26, 26, 6, 'bl1'); p.rect(3, 26, 26, 1, 'bl2'); p.rect(10, 24, 12, 4, 'bl2'); p.rect(10, 24, 12, 1, 'st4');   // high collar
      p.rect(5, 28, 4, 1, 'st4'); p.rect(23, 28, 4, 1, 'st4');
      face(p, mood, { brow: 'ink2' });
      // handlebar mustache
      p.rect(11, 19, 10, 2, 'ea1'); p.line(10, 18, 8, 16, 'ea1'); p.line(21, 18, 23, 16, 'ea1'); p.set(8, 15, 'ea1'); p.set(23, 15, 'ea1');
      // monocle on the right eye
      p.ell(20, 16, 2.6, 2.6, 'st4'); p.ell(20, 16, 1.6, 1.6, 'wa4'); p.set(20, 16, 'ink0'); p.line(22, 18, 23, 24, 'st3');
      p.line(10, 12, 12, 14, 'cu1');                                           // scar
      // spiked iron helmet
      p.ell(16, 10, 9, 6, 'st2', 'st1'); p.rect(6, 11, 20, 2, 'st1'); p.line(7, 12, 25, 12, 'st3');
      p.rect(15, 1, 2, 5, 'st3'); p.set(15, 1, 'st4'); p.ell(16, 7, 2, 1.5, 'st4');
    },
    lark(p, mood) {
      p.rect(3, 26, 26, 6, 'bl2'); p.rect(3, 26, 26, 1, 'bl3'); p.rect(3, 24, 9, 4, 'ea4'); p.rect(20, 24, 9, 4, 'ea4');  // fur collar
      p.rect(12, 24, 8, 4, 'wht'); p.line(20, 27, 27, 31, 'wht'); p.line(21, 27, 28, 31, 'gry6');                       // scarf
      p.ell(16, 17, 9, 9, 'cu2', 'cu1');                                        // auburn hair
      face(p, mood, { cheeks: false, brow: 'cu1' });
      p.set(12, 18, 'cu2'); p.set(14, 19, 'cu2'); p.set(19, 19, 'cu2'); p.set(21, 18, 'cu2');   // freckles
      // leather flying cap with ear flaps, goggles pushed up
      p.ell(16, 9, 9, 6, 'ea1', 'ea0'); p.rect(6, 10, 3, 9, 'ea1'); p.rect(23, 10, 3, 9, 'ea0');
      p.ell(12, 9, 3, 2.5, 'br3'); p.ell(20, 9, 3, 2.5, 'br3'); p.ell(12, 9, 2, 1.5, 'wa3'); p.ell(20, 9, 2, 1.5, 'wa3');
      p.set(11, 8, 'wht'); p.set(19, 8, 'wht'); p.line(15, 9, 17, 9, 'ea0');
    },
  };
  const portrait = (id, mood = 'calm') => canvasFor(p => DRAW[id](p, mood));
  const portraitURL = (id, mood = 'calm') => cache[id + mood] || (cache[id + mood] = portrait(id, mood).toDataURL());
  return { portrait, portraitURL };
})();
