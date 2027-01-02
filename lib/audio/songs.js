// Melodie do lib/audio/songplayer.js — SONG.play(SONGS.nazwa). Każdy utwór ma 4 warstwy: 1 serce i bas, 2 główny puls, 3 tło, 4 melodia na górze.
// harp — harfa palcami, 100 BPM, a-moll (bas, puls na górze, flażolety z echem) · harpCello — to samo, bas i melodia na wiolonczeli
// deep — elektryczne pianino, 84 BPM, e-moll (miękkie akordy, szelest, rzadka melodia fortepianu)
// drops — kalimba, 132 BPM, C-dur (wysoko co 3, nisko co 4, dzwonki co 5 szesnastek — wzór się przesuwa)
// pulse — szesnastki fortepianu, 126 BPM, d-moll (w stylu Rez) · finale — ósemki fortepianu, smyczki, wiolonczela, 112 BPM, g-moll (kończy się D-dur)
// breeze — pęcherzyki: dzwoneczki jak na wietrze, flet, pad, 72 BPM, D-dur lidyjski · windpipe — tchawica: flet staccato ósemkami, dzwonki, 90 BPM, A-miksolidyjski
// sniffle — gardło i nos: bas z kalimbą na 2 i 4 (shuffle), gwizdek fletu, elektryczne pianino, 104 BPM, G-dur
// blossom — łąka w słońcu: harfa, kalimba i śpiewny flet, 100 BPM, G-dur · honey — ciepły ul: elektryczne pianino, dzwonki i pad, 80 BPM, F-dur
// caravan — karawana: lutniowe arpeggia i flet w skali hidżaz, bębny darbuka, 112 BPM, d (pustynia, orientalny targ)
//   (płucne bez bicia serca; jeden oddech w grze = 2 takty utworu)
// Akord: [bas, dźwięki…] (numery MIDI); warstwa: (P, t, s, g, c) — P instrumenty, t czas, s szesnastka w takcie, g od początku, c akord.
// wymaga: nic (instrumenty przychodzą z lib/audio/songplayer.js jako P)
'use strict';
const SONGS = (() => {
  const harp = cello => ({ bpm: 100, swing: .1, bars: 1, dly: 3, lead: 'harp',
    ch: [[45, 52, 57, 60, 64, 67, 71], [41, 48, 53, 57, 60, 64, 69], [48, 43, 55, 59, 60, 64, 67], [43, 50, 55, 59, 62, 64, 67]],
    L: [
      (P, t, s, g, c) => { P.heart(t, s, .8); if (cello) { if (s === 0 || s === 8) P.cello(0, t, c[s ? 1 : 0], .11, 7.6*P.s16()); }
        else { if (s === 0 || s === 8) P.note(0, 'harp', t, c[0], .7); if (s === 4 || s === 12) P.note(0, 'harp', t, c[1], .5); } },
      (P, t, s, g, c) => { const k = { 2: 5, 4: 4, 6: 6, 10: 5, 12: 3, 14: 4 }[s]; if (k) P.note(1, 'harp', t, c[k], .4); },
      (P, t, s, g, c) => { if ((s === 0 && g % 32 === 0) || s === 7) P.note(2, 'bell', t, c[s ? 4 : 6] + 12, .09); },
      (P, t, s, g, c) => { const k = { 0: [6, 6], 6: [5, 2], 8: [4, 16], 24: [3, 4], 28: [4, 20], 40: [6, 4], 44: [5, 4], 48: [6, 6], 54: [4, 10] }[g % 64];
        if (k) cello ? P.cello(3, t, c[k[0]], .09, k[1]*P.s16()) : P.note(3, 'harp', t, c[k[0]] + 12, .34); } ] });
  return {
    harp: harp(false), harpCello: harp(true),
    deep: { bpm: 84, swing: .14, bars: 1, dly: 3, lead: 'rhodes',
      ch: [[40, 55, 59, 62, 66], [36, 52, 55, 59, 62], [45, 55, 59, 60, 64], [47, 52, 57, 59, 64]],
      L: [
        (P, t, s, g, c) => { P.heart(t, s); if (s === 4 || s === 12 || s === 14) P.bass(t, c[0], s === 14 ? .3 : .45, .5); },
        (P, t, s, g, c) => { const v = { 0: .22, 6: .15, 10: .17 }[s]; if (v) for (let i = 1; i < c.length; i++) P.note(1, 'rhodes', t, c[i], v, s ? .8 : 1.6); },
        (P, t, s, g, c) => { if (s === 0) P.pad(2, t, [c[0] + 12, ...c.slice(1, 4)], 16*P.s16()); if (s % 2) P.shaker(2, t, s % 4 === 3 ? .07 : .04); },
        (P, t, s, g, c) => { const k = { 0: 4, 3: 3, 6: 2, 20: 4, 22: 3, 32: 1, 38: 2, 40: 3 }[g % 64]; if (k) P.note(3, 'piano', t, c[k] + 12, .28); } ] },
    drops: { bpm: 132, swing: 0, bars: 2, dly: 2, lead: 'kal',
      ch: [[36, 60, 64, 67, 71, 74], [33, 57, 60, 64, 67, 71], [41, 53, 57, 60, 64, 67], [43, 55, 60, 62, 65, 69]],
      L: [
        (P, t, s, g, c) => { P.heart(t, s, .9); if (s === 0 || s === 6) P.bass(t, c[0], .42, .45); if (s % 4 === 2) P.shaker(0, t, .06); },
        (P, t, s, g, c) => { if (g % 3 === 0) P.note(1, 'kal', t, c[1 + (g/3) % 5], .38); },
        (P, t, s, g, c) => { if (s % 4 === 2) P.note(2, 'kal', t, c[1 + (s/4 | 0) % 3] - 12, .34); },
        (P, t, s, g, c) => { if (g % 5 === 0) P.note(3, 'bell', t, c[1 + (g/5) % 5] + 12, .08); } ] },
    pulse: { bpm: 126, swing: 0, bars: 2, dly: 3, lead: 'piano',
      ch: [[38, 62, 65, 69, 72, 76], [34, 58, 62, 65, 69, 72], [41, 57, 60, 64, 65, 69], [36, 55, 60, 62, 64, 67]],
      L: [
        (P, t, s, g, c) => { P.heart(t, s); if (s === 4 || s === 6 || s === 12 || s === 14) P.bass(t, c[0], .42, .3); },
        (P, t, s, g, c) => { const p = [0, 1, 2, 3, 4, 3, 2, 1, 0, 2, 4, 2, 1, 3, 4, 3][(g >> 4) % 2 ? 15 - s : s]; P.note(1, 'piano', t, c[1 + p], s % 4 === 0 ? .5 : .3); },
        (P, t, s, g, c) => { if (s === 0 && g % 32 === 0) P.pad(2, t, c.slice(1, 5).map(m => m - 12), 32*P.s16()); if (s === 0) P.note(2, 'piano', t, c[0] + 12, .35); },
        (P, t, s, g, c) => { const k = { 0: 5, 6: 4, 10: 3, 32: 4, 38: 5, 44: 3, 48: 2 }[g % 64]; if (k) P.note(3, 'bell', t, c[k] + 12, .12); } ] },
    caravan: { bpm: 112, swing: .04, bars: 1, dly: 3, lead: 'harp',
      ch: [[38, 62, 66, 69, 70, 74], [39, 63, 67, 70, 72, 75], [43, 62, 67, 70, 72, 74], [38, 61, 66, 69, 73, 74]],
      L: [
        (P, t, s, g, c) => { if (s === 0 || s === 6 || s === 8) P.bass(t, c[0], s ? .34 : .5, .35); if (s === 0 || s === 8) P.heart(t, 0, .5); if (s % 2 === 0) P.shaker(0, t, s === 4 || s === 12 ? .1 : .035); if (s === 3 || s === 7 || s === 10 || s === 14) P.shaker(0, t, .055); },
        (P, t, s, g, c) => { const k = [1, 0, 3, 2, 0, 4, 3, 0, 5, 0, 4, 3, 2, 0, 3, 2][s]; if (k) P.note(1, 'harp', t, c[k], s % 8 === 0 ? .42 : .26); },
        (P, t, s, g, c) => { if (s === 0 && g % 32 === 0) P.pad(2, t, c.slice(1, 4).map(m => m - 12), 32*P.s16()); if (s === 12 || s === 14) P.note(2, 'kal', t, c[5] + 12, .12); },
        (P, t, s, g, c) => { const k = { 0: [74, 3], 3: [75, 1], 4: [74, 2], 6: [72, 2], 8: [70, 6], 16: [72, 2], 18: [70, 2], 20: [69, 2], 22: [67, 2], 24: [66, 7], 34: [66, 2], 36: [67, 2], 38: [69, 2], 40: [70, 4], 44: [72, 2], 46: [70, 2], 48: [69, 3], 51: [70, 1], 52: [69, 2], 54: [66, 2], 56: [62, 8] }[g % 64]; if (k) P.note(3, 'flute', t, k[0], .3, k[1]*P.s16()); } ] },
    breeze: { bpm: 72, swing: 0, bars: 1, dly: 3, lead: 'bell',
      ch: [[38, 62, 66, 69, 73, 76], [40, 64, 68, 71, 74, 78], [35, 62, 66, 69, 71, 74], [43, 62, 66, 69, 71, 74]],
      L: [
        (P, t, s, g, c) => { if (s === 0) P.bass(t, c[0], .5, 3); if (s % 4 === 0) P.note(0, 'bell', t, c[1 + (s/4 + (g >> 4)) % 4], s ? .4 : .55); if (s % 4 === 2) P.shaker(0, t, .045); },      // warstwa 1 (od startu): dzwonki na ćwierćnuty
        (P, t, s, g, c) => { if (s === 0 || s === 3 || s === 7 || s === 10 || s === 13) P.note(1, 'bell', t, c[1 + (g*7 + (g >> 4)) % 5] + 12, s === 0 ? .26 : .17); },
        (P, t, s, g, c) => { if (s === 0) P.pad(2, t, c.slice(1, 5), 16*P.s16()); if (s % 4 === 2) P.shaker(2, t, .04); },
        (P, t, s, g, c) => { const k = { 0: [5, 6], 8: [4, 4], 12: [3, 4], 16: [2, 10], 28: [3, 4], 32: [4, 6], 40: [5, 4], 44: [4, 4], 48: [3, 14] }[g % 64]; if (k) P.note(3, 'flute', t, c[k[0]] + 12, .34, k[1]*P.s16()); } ] },
    windpipe: { bpm: 90, swing: .06, bars: 1, dly: 2, lead: 'bell',
      ch: [[45, 61, 64, 67, 69, 73], [43, 59, 62, 67, 71, 74], [38, 57, 62, 66, 69, 74], [40, 59, 64, 68, 71, 76]],
      L: [
        (P, t, s, g, c) => { if (s === 0 || s === 6 || s === 10) P.bass(t, c[0], s ? .32 : .44, .5); if (s % 4 === 0) P.note(0, 'bell', t, c[1 + (s/4) % 3] - 12, .45); if (s % 2 === 1) P.shaker(0, t, s % 4 === 3 ? .06 : .035); },
        (P, t, s, g, c) => { if (s % 2 === 0) P.note(1, 'flute', t, c[1 + [0, 1, 2, 3, 4, 3, 2, 1][s/2]], s % 8 === 0 ? .24 : .17, .16); },
        (P, t, s, g, c) => { if (s === 0 && g % 32 === 0) P.pad(2, t, c.slice(1, 5).map(m => m - 12), 32*P.s16()); if (s % 4 === 2) P.shaker(2, t, .05); },
        (P, t, s, g, c) => { const k = { 0: 5, 6: 4, 8: 3, 14: 2, 16: 3, 22: 4, 24: 5, 32: 4, 38: 3, 40: 2, 48: 1, 52: 2, 56: 3 }[g % 64]; if (k) P.note(3, 'bell', t, c[k] + 12, .3); } ] },
    sniffle: { bpm: 104, swing: .16, bars: 1, dly: 2, lead: 'kal',
      ch: [[43, 62, 67, 71, 74, 79], [40, 64, 67, 71, 72, 76], [36, 60, 64, 67, 72, 76], [38, 62, 66, 69, 72, 74]],
      L: [
        (P, t, s, g, c) => { if (s === 0 || s === 8) P.bass(t, c[0], s ? .48 : .56, .4); if (s === 4 || s === 12) { P.note(0, 'kal', t, c[1], .52); P.note(0, 'kal', t, c[2], .4); } if (s % 4 === 2) P.shaker(0, t, s === 14 ? .09 : .055); },      // warstwa 1: bas i „pac” kalimby na 2 i 4, szuranie z akcentem na końcu taktu (pociągnięcie nosem)
        (P, t, s, g, c) => { if (s === 3 || s === 11) { P.note(1, 'flute', t, c[5] + 12, .16, .09); P.note(1, 'flute', t + P.s16()*.5, c[4] + 12, .14, .12); } },      // gwizdek w nosie: dwa krótkie ćwierknięcia
        (P, t, s, g, c) => { if (s === 0 && g % 32 === 0) P.pad(2, t, c.slice(1, 4), 32*P.s16()); if (s % 2 === 1) P.shaker(2, t, .03); },
        (P, t, s, g, c) => { const k = { 0: [4, .5], 2: [3, .3], 4: [2, .5], 8: [3, 1], 16: [5, .5], 18: [4, .3], 20: [3, .5], 24: [2, 1], 32: [1, .5], 34: [2, .3], 36: [3, .5], 40: [4, .8], 48: [5, .4], 50: [4, .4], 52: [3, .4], 56: [2, 1.4] }[g % 64]; if (k) P.note(3, 'rhodes', t, c[k[0]], .26, k[1]); } ] },
    blossom: { bpm: 100, swing: .1, bars: 1, dly: 3, lead: 'kal',
      ch: [[43, 62, 67, 71, 74, 79], [40, 59, 64, 67, 71, 76], [36, 60, 64, 67, 71, 76], [38, 62, 66, 69, 74, 78], [43, 62, 67, 71, 74, 79], [47, 62, 66, 71, 74, 78], [36, 60, 64, 67, 72, 76], [38, 60, 66, 69, 72, 74]],
      L: [
        (P, t, s, g, c) => { if (s === 0 || s === 10) P.bass(t, c[0], s ? .26 : .42, .9); if (s % 2 === 0) P.note(0, 'harp', t, c[1 + [0, 2, 1, 3, 2, 4, 3, 2][s/2]], s % 8 === 0 ? .38 : .26); if (s % 4 === 2) P.shaker(0, t, .03); },
        (P, t, s, g, c) => { const k = { 0: 4, 3: 3, 6: 4, 8: 5, 11: 4, 14: 3, 16: 4, 19: 2, 22: 3, 24: 4, 32: 5, 35: 4, 38: 5, 40: 3, 43: 4, 46: 2, 48: 3, 54: 2, 56: 4 }[g % 64]; if (k) P.note(1, 'kal', t, c[k] + 12, .24); },
        (P, t, s, g, c) => { if (s === 0) P.pad(2, t, c.slice(1, 4), 16*P.s16()); if (s === 7 || s === 15) P.note(2, 'bell', t, c[5] + 12, .06); },
        (P, t, s, g, c) => { const k = { 0: [4, 6], 6: [5, 2], 8: [4, 4], 12: [3, 4], 16: [4, 12], 32: [3, 4], 36: [4, 4], 40: [5, 8], 48: [4, 4], 52: [3, 4], 56: [2, 8] }[g % 64]; if (k && g % 128 < 64) P.note(3, 'flute', t, c[k[0]], .22, k[1]*P.s16()*.92); } ] },
    honey: { bpm: 80, swing: .16, bars: 1, dly: 3, lead: 'bell',
      ch: [[41, 57, 60, 64, 67, 72], [38, 57, 60, 65, 69, 72], [46, 58, 62, 65, 69, 74], [36, 55, 60, 64, 67, 70]],
      L: [
        (P, t, s, g, c) => { if (s === 0 || s === 7) P.bass(t, c[0], s ? .24 : .42, 1); const v = { 0: .2, 6: .13, 10: .15 }[s]; if (v) for (let i = 1; i < 5; i++) P.note(0, 'rhodes', t + i*.012, c[i], v, s ? .7 : 1.3); if (s % 4 === 2) P.shaker(0, t, .03); },
        (P, t, s, g, c) => { const k = { 2: 3, 5: 4, 8: 5, 12: 4, 18: 2, 21: 3, 24: 4, 34: 3, 37: 5, 40: 4, 44: 3, 50: 2, 56: 3 }[g % 64]; if (k) P.note(1, 'kal', t, c[k] + 12, .24); },
        (P, t, s, g, c) => { if (s === 0) P.pad(2, t, c.slice(1, 5), 16*P.s16()); },
        (P, t, s, g, c) => { const k = { 0: 5, 6: 4, 8: 3, 16: 4, 32: 5, 38: 3, 40: 4, 48: 2 }[g % 64]; if (k) P.note(3, 'bell', t, c[k] + 12, .11); } ] },
    finale: { bpm: 112, swing: 0, bars: 2, dly: 3, lead: 'piano',
      ch: [[43, 55, 58, 62, 65, 69], [39, 55, 58, 62, 63, 67], [36, 55, 58, 60, 62, 67], [38, 54, 57, 60, 62, 66]],
      L: [
        (P, t, s, g, c) => { P.heart(t, s); if (s === 3 || s === 6 || s === 11 || s === 14) P.bass(t, c[0], .4, .28); },
        (P, t, s, g, c) => { if (s % 2 === 0) { const p = [0, 2, 4, 2, 1, 3, 4, 3][s/2]; P.note(1, 'piano', t, c[1 + p], s % 8 === 0 ? .45 : .3); } },
        (P, t, s, g, c) => { if (s === 0 && g % 32 === 0) P.pad(2, t, c.slice(1, 4).map(m => m - 12), 32*P.s16()); },
        (P, t, s, g, c) => { const k = { 0: [5, 12], 12: [4, 4], 16: [3, 16], 32: [4, 8], 40: [5, 8], 48: [2, 14] }[g % 64]; if (k) P.cello(3, t, c[k[0]] - 12, .1, k[1]*P.s16()); } ] }
  };
})();
