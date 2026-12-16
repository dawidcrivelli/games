// Nagrane próbki zamiast syntezy: sampleBank(DANE) — DANE z pliku *-data.js ({ bank: [[głośność, PCM16 22,05 kHz mono base64], …] }).
// const SB = sampleBank(CARTOON_SAMPLES); SB.play('boom', { delay, vol, rate, loop }) → { o, g } (loop: zatrzymaj o.stop / wycisz g)
// SB.throttled('hen', .4) — funkcja, która nie gra częściej niż co 0,4 s i kolejno zmienia warianty (zwierzęta nie zagłuszają gry).
// Bufory powstają synchronicznie przy pierwszym użyciu (bez dekodowania mp3 — gra od razu, także na iPhonie).
// Skąd próbki i jak je dodać: lib/audio/SAMPLES.md.  wymaga: lib/audio/synth.js (AU)
'use strict';
function sampleBank(DATA, { sr = 22050, pitch = .03 } = {}) {   // pitch: ± losowa zmiana tempa (bez monotonii)
  const buf = new Map();
  function get(k, i) {
    const id = k + i; if (buf.has(id)) return buf.get(id);
    const bytes = atob(DATA[k][i][1]), b = AU.ctx.createBuffer(1, bytes.length >> 1, sr), ch = b.getChannelData(0);
    for (let j = 0; j < ch.length; j++) { const v = bytes.charCodeAt(2*j) | bytes.charCodeAt(2*j + 1) << 8; ch[j] = (v >= 32768 ? v - 65536 : v)/32768; }
    buf.set(id, b); return b;
  }
  function play(k, o = {}) {
    const c = AU.ctx; if (!c || !DATA[k] || (!o.loop && AU.muted())) return null;
    const i = o.i ?? (Math.random()*DATA[k].length | 0), lv = DATA[k][i][0]*(o.vol ?? 1), s = c.createBufferSource(), g = c.createGain();
    s.buffer = get(k, i); s.loop = !!o.loop; s.playbackRate.value = (o.rate || 1)*(o.loop ? 1 : 1 + (Math.random()*2 - 1)*pitch);
    if (o.loop) { g.gain.value = 0; g.gain.setTargetAtTime(lv, c.currentTime, .14); } else g.gain.value = lv;
    s.connect(g); g.connect(AU.master); s.onended = () => { s.disconnect(); g.disconnect(); }; const at = c.currentTime + (o.delay || 0);
    s.start(at);
    if (o.span && o.span < s.buffer.duration / s.playbackRate.value) {
      const end = at + o.span;
      g.gain.setValueAtTime(lv, Math.max(at, end - .05)); g.gain.linearRampToValueAtTime(0, end);
      s.stop(end);
    }
    return { o: s, g };
  }
  function throttled(k, gap) { let next = 0, n = 0; return () => { if (!AU.ctx || AU.ctx.currentTime < next) return; next = AU.ctx.currentTime + gap; play(k, { i: n++ % DATA[k].length }); }; }
  return { play, throttled, has: k => !!DATA[k] };
}
