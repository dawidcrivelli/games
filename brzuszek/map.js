'use strict';
// Mikro-Doktor: Brzuszek — mapa ciała na płótnie 2D: sylwetka, płuca, wątroba, żołądek, jelita, trasa (przebyta jaśniej) i kropka łodzi.
// mapDraw(ctx, w, h, lv, f, o) — rysuje całość (o.big: duża mapa w menu z numerami poziomów, o.stars: gwiazdki poziomów, o.t: czas do pulsowania).
// wymaga: BODY, ROUTE, LEVELS, routeAt (brzuszek/route.js), clamp (lib/common/math.js)

const MAP_COL = ['#ff8fa8', '#ff7a9a', '#ffc04a', '#c88a52', '#a86a3a'];      // kolor odcinka trasy (poziomu)
const _mapBgs = {};
function mapBg(w, h, big) {
  const key = w + 'x' + h + big; if (_mapBgs[key]) return _mapBgs[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), k = Math.min(w/100, h/170), ox = (w - 100*k)/2, oy = (h - 170*k)/2;
  const P = pts => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(ox + x*k, oy + y*k) : g.moveTo(ox + x*k, oy + y*k)); g.closePath(); };
  const sm = pts => { const q = catmull2(pts.concat([pts[0], pts[1]]), 6); P(q.slice(0, q.length - 8)); };
  // sylwetka: ręce pod tułowiem, potem tułów z szyją i udami, głowa z uszami i włosami
  g.lineJoin = 'round'; g.fillStyle = '#ffe0cc'; g.strokeStyle = '#7a4a5a'; g.lineWidth = Math.max(1.5, k*.8);
  for (const part of [BODY.armL, BODY.armR, BODY.torso]) { sm(part); g.fill(); g.stroke(); }
  const H = BODY.head, ell = (x, y, rx, ry, a0, a1) => { g.beginPath(); g.ellipse(ox + x*k, oy + y*k, rx*k, ry*k, 0, a0 || 0, a1 || TAU); };
  for (const sx of [-1, 1]) { ell(50 + sx*H.rx*.98, 17, 1.7, 3.1); g.fill(); g.stroke(); }
  ell(H.x, H.y, H.rx, H.ry); g.fill(); g.stroke();
  // włosy: czapka na czubku i grzywka zaczesana na bok (falisty brzeg nad czołem)
  g.fillStyle = '#6a4030'; ell(H.x, H.y, H.rx*1.03, H.ry*1.03, PI*.97, PI*2.03);
  const X = x => ox + x*k, Y = y => oy + y*k;
  g.quadraticCurveTo(X(58.5), Y(11.5), X(55), Y(10.6)); g.quadraticCurveTo(X(50), Y(13.6), X(45), Y(11.2)); g.quadraticCurveTo(X(42), Y(13), X(H.x - H.rx*1.03), Y(H.y + .5)); g.fill();
  g.strokeStyle = '#7a4a5a'; ell(H.x, H.y, H.rx, H.ry); g.stroke();
  // twarz: oczy, nos, uśmiech; pępek
  g.fillStyle = '#3a2030'; for (const sx of [-1, 1]) { g.beginPath(); g.arc(ox + (50 + sx*3.6)*k, oy + 15.5*k, 1.1*k, 0, TAU); g.fill(); }
  g.lineWidth = Math.max(1, k*.55); g.beginPath(); g.moveTo(ox + 50*k, oy + 16.5*k); g.lineTo(ox + 49.2*k, oy + 19.3*k); g.lineTo(ox + 50.4*k, oy + 19.5*k); g.stroke();
  g.fillStyle = '#9a3048'; g.beginPath(); g.moveTo(ox + 46.6*k, oy + 20.6*k); g.quadraticCurveTo(ox + 50*k, oy + 21.6*k, ox + 53.4*k, oy + 20.6*k); g.quadraticCurveTo(ox + 50*k, oy + 26*k, ox + 46.6*k, oy + 20.6*k); g.fill(); g.stroke();   // otwarta buzia: wejście trasy
  g.fillStyle = '#c88a7a'; g.beginPath(); g.ellipse(ox + 50*k, oy + 109*k, .9*k, 1.3*k, 0, 0, TAU); g.fill();
  g.lineWidth = Math.max(1.5, k*.8);
  // narządy w tle
  g.globalAlpha = .5; g.fillStyle = '#ffa8b8'; sm(BODY.lungL); g.fill(); sm(BODY.lungR); g.fill(); g.fillStyle = '#d8404a'; sm(BODY.heart); g.fill(); g.fillStyle = '#a8483a'; sm(BODY.liver); g.fill(); g.globalAlpha = 1;
  // przewód: gruby, miękki kontur pod trasą
  ROUTE.forEach((r, i) => { g.lineCap = g.lineJoin = 'round'; g.strokeStyle = i === 1 ? '#ff9ab0' : i >= 3 ? '#d8a070' : '#ffb0a0'; g.lineWidth = (i === 1 ? 9 : i === 3 ? 5.5 : i === 2 ? 3.4 : 3.2)*k;
    g.beginPath(); r.pts.forEach(([x, y], j) => j ? g.lineTo(ox + x*k, oy + y*k) : g.moveTo(ox + x*k, oy + y*k)); g.stroke(); });
  return (_mapBgs[key] = { c, k, ox, oy });
}
// wyrostek na mapie: od początku jelita grubego (kątnica) w dół, zawinięty; appxAt(f) — punkt w ułamku f długości
const APPX_MAP = [[37, 130.5], [37.6, 133.6], [39.2, 136.3], [41.6, 137.2]];
function appxAt(f) { const P = APPX_MAP, x = clamp(f, 0, 1)*(P.length - 1), i = Math.min(P.length - 2, Math.floor(x)), t = x - i; return [P[i][0] + (P[i + 1][0] - P[i][0])*t, P[i][1] + (P[i + 1][1] - P[i][1])*t]; }
// o: { big, t, appx (0..1 — łódź w wyrostku) }
function mapDraw(ctx, w, h, lv, f, o = {}) {
  const B = mapBg(w, h, !!o.big), { k, ox, oy } = B; ctx.clearRect(0, 0, w, h); ctx.drawImage(B.c, 0, 0);
  const line = (pts, col, lw, dash) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.setLineDash(dash || []); ctx.beginPath(); pts.forEach(([x, y], j) => j ? ctx.lineTo(ox + x*k, oy + y*k) : ctx.moveTo(ox + x*k, oy + y*k)); ctx.stroke(); ctx.setLineDash([]); };
  ctx.lineCap = ctx.lineJoin = 'round';
  // cała trasa przerywana, przebyta pełna (poprzednie poziomy + część bieżącego)
  ROUTE.forEach((r, i) => line(r.pts, 'rgba(90,30,50,.55)', Math.max(1, k*.7), [k*1.4, k*1.4]));
  line(APPX_MAP, 'rgba(90,30,50,.55)', Math.max(1, k*.7), [k*1.4, k*1.4]);       // wyrostek: boczny tunel przy kątnicy
  if (o.appx != null) line(APPX_MAP.slice(0, 1 + Math.ceil(o.appx*(APPX_MAP.length - 1))).concat([appxAt(o.appx)]), '#ffc83a', Math.max(2, k*1.3));
  for (let i = 0; i < lv; i++) line(ROUTE[i].pts, MAP_COL[i], Math.max(2, k*1.3));
  if (f > 0) { const r = ROUTE[lv], L = r.len[r.len.length - 1]*f, pts = r.pts.filter((p, j) => r.len[j] <= L); pts.push(routeAt(lv, f)); line(pts, MAP_COL[lv], Math.max(2, k*1.5)); }
  if (o.big) {      // przystanki poziomów: numer w kółku na początku odcinka, gwiazdki
    LEVELS.forEach((d, i) => { const [x, y] = routeAt(i, .5), X = ox + x*k + (i === 2 ? 0 : i === 3 ? -8*k : 7*k), Y = oy + y*k;
      ctx.fillStyle = MAP_COL[i]; ctx.strokeStyle = '#3a1428'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X, Y, 4.2*k, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `800 ${5*k}px "Lilita One","Baloo 2",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = '#3a1428'; ctx.lineWidth = 3; ctx.strokeText(i + 1, X, Y + .3*k); ctx.fillText(i + 1, X, Y + .3*k); });
  }
  // łódź: pulsująca kropka z poświatą
  const [x, y] = o.appx != null ? appxAt(o.appx) : routeAt(lv, f), X = ox + x*k, Y = oy + y*k, pu = 1 + Math.sin((o.t || 0)*6)*.25;
  const gr = ctx.createRadialGradient(X, Y, 0, X, Y, 6*k*pu); gr.addColorStop(0, 'rgba(120,255,220,.9)'); gr.addColorStop(1, 'rgba(120,255,220,0)'); ctx.fillStyle = gr; ctx.fillRect(X - 7*k, Y - 7*k, 14*k, 14*k);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0d5f6a'; ctx.lineWidth = Math.max(1.5, k*.6); ctx.beginPath(); ctx.arc(X, Y, Math.max(3, 2.2*k), 0, TAU); ctx.fill(); ctx.stroke();
}
