'use strict';
// Mikro-Doktor: Brzuszek — mapa ciała na płótnie 2D jak w podręczniku: sylwetka, płuca, serce, przełyk, wątroba z pęcherzykiem, trzustka, żołądek, jelita, trasa (przebyta w kolorze) i kropka łodzi.
// mapDraw(ctx, w, h, lv, f, o) — rysuje całość (o.big: duża mapa w menu z numerami poziomów, o.crop: kadr gry — tułów bez rąk, o.t: czas do pulsowania).
// wymaga: BODY, ROUTE, LEVELS, PATH, PATHS, routeAt (brzuszek/route.js), clamp (lib/common/math.js)

const MAP_COL = PATHS.brzuch.col.slice();      // kolor odcinka trasy (poziomu) — bieżącej trasy (setPath)
const _mapBgs = {};
// kadr: cała sylwetka (menu, koniec poziomu) albo w grze tylko tułów od głowy do miednicy, bez rąk — trasa większa
const MAP_VIEW = { full: { x: 0, y: 0, w: 100, h: 170 }, crop: { x: 22, y: 4, w: 56, h: 150 } };
function mapBg(w, h, big, crop) {
  const key = PATH + w + 'x' + h + big + crop; if (_mapBgs[key]) return _mapBgs[key];
  const V = MAP_VIEW[crop ? 'crop' : 'full'], c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), k = Math.min(w/V.w, h/V.h), ox = (w - V.w*k)/2 - V.x*k, oy = (h - V.h*k)/2 - V.y*k;
  const P = pts => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(ox + x*k, oy + y*k) : g.moveTo(ox + x*k, oy + y*k)); g.closePath(); };
  const sm = pts => { const q = catmull2(pts.concat([pts[0], pts[1]]), 6); P(q.slice(0, q.length - 8)); };
  const path = pts => { g.beginPath(); pts.forEach(([x, y], j) => j ? g.lineTo(ox + x*k, oy + y*k) : g.moveTo(ox + x*k, oy + y*k)); };
  const tube = (pts, wd, fill, edge) => { g.lineCap = g.lineJoin = 'round'; path(pts); g.strokeStyle = edge; g.lineWidth = (wd + 1.1)*k; g.stroke(); path(pts); g.strokeStyle = fill; g.lineWidth = wd*k; g.stroke(); };
  // sylwetka: ręce pod tułowiem (nie w kadrze gry), potem tułów z szyją i udami, głowa z uszami i włosami
  g.lineJoin = 'round'; g.fillStyle = '#ffe0cc'; g.strokeStyle = '#7a4a5a'; g.lineWidth = Math.max(1.5, k*.8);
  for (const part of crop ? [BODY.torso] : [BODY.armL, BODY.armR, BODY.torso]) { sm(part); g.fill(); g.stroke(); }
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
  const lw = Math.max(1, k*.5); g.lineWidth = lw;
  if (PATHS[PATH].map) { PATHS[PATH].map({ g, k, X, Y, sm, tube, ell, path, lw }); return (_mapBgs[key] = { c, k, ox, oy }); }      // inna trasa rysuje swoje narządy
  // narządy jak w podręczniku: płuca i serce w tle, przewód pokarmowy wypełniony, z obrysem
  g.globalAlpha = .45; g.fillStyle = '#ffa8b8'; sm(BODY.lungL); g.fill(); sm(BODY.lungR); g.fill(); g.fillStyle = '#d8404a'; sm(BODY.heart); g.fill(); g.globalAlpha = 1;
  tube(ROUTE[0].pts, 2.6, '#ffb0a0', '#a85060');                                                                     // przełyk
  g.fillStyle = '#f2c060'; g.strokeStyle = '#a07020'; sm(BODY.pancreas); g.fill(); g.stroke();                      // trzustka (za żołądkiem)
  g.fillStyle = '#ff9ab0'; g.strokeStyle = '#a84060'; sm(BODY.stomach); g.fill(); g.stroke();                       // żołądek
  g.fillStyle = '#ffd8cc'; g.strokeStyle = '#d89088'; sm(BODY.gut); g.fill(); g.stroke();                            // tło zwojów jelita cienkiego
  tube(ROUTE[2].pts, 3, '#ffb4a4', '#b05a60');                                                                       // jelito cienkie
  tube(ROUTE[3].pts, 6.2, '#e0a878', '#8a5030');                            // jelito grube + odbytnica
  g.strokeStyle = 'rgba(120,64,36,.6)'; g.lineWidth = lw; for (let i = 3; i < ROUTE[3].pts.length - 1; i += 3) { const [x0, y0] = ROUTE[3].pts[i - 1], [x1, y1] = ROUTE[3].pts[i + 1], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, [x, y] = ROUTE[3].pts[i];
    g.beginPath(); g.moveTo(X(x - dy/L*3), Y(y + dx/L*3)); g.lineTo(X(x + dy/L*3), Y(y - dx/L*3)); g.stroke(); }       // hałstry: poprzeczne przewężenia
  g.globalAlpha = .92; g.fillStyle = '#b0503c'; g.strokeStyle = '#6a2a20'; sm(BODY.liver); g.fill(); g.stroke(); g.globalAlpha = 1;      // wątroba nachodzi na żołądek
  g.fillStyle = '#7ab848'; g.strokeStyle = '#3a6a20'; ell(BODY.gall.x, BODY.gall.y, BODY.gall.rx, BODY.gall.ry); g.fill(); g.stroke();
  return (_mapBgs[key] = { c, k, ox, oy });
}
// wyrostek na mapie: od początku jelita grubego (kątnica) w dół, zawinięty; appxAt(f) — punkt w ułamku f długości
const APPX_MAP = [[37, 130.5], [37.6, 133.6], [39.2, 136.3], [41.6, 137.2]];
function appxAt(f) { const P = APPX_MAP, x = clamp(f, 0, 1)*(P.length - 1), i = Math.min(P.length - 2, Math.floor(x)), t = x - i; return [P[i][0] + (P[i + 1][0] - P[i][0])*t, P[i][1] + (P[i + 1][1] - P[i][1])*t]; }
// o: { big, t, appx (0..1 — łódź w wyrostku) }
function mapDraw(ctx, w, h, lv, f, o = {}) {
  const B = mapBg(w, h, !!o.big, !!o.crop), { k, ox, oy } = B; ctx.clearRect(0, 0, w, h); ctx.drawImage(B.c, 0, 0);
  const line = (pts, col, lw, dash) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.setLineDash(dash || []); ctx.beginPath(); pts.forEach(([x, y], j) => j ? ctx.lineTo(ox + x*k, oy + y*k) : ctx.moveTo(ox + x*k, oy + y*k)); ctx.stroke(); ctx.setLineDash([]); };
  ctx.lineCap = ctx.lineJoin = 'round';
  // cała trasa przerywana, przebyta pełna (poprzednie poziomy + część bieżącego)
  ROUTE.forEach((r, i) => line(r.pts, 'rgba(90,30,50,.55)', Math.max(1, k*.7), [k*1.4, k*1.4]));
  if (PATH === 'brzuch') line(APPX_MAP, 'rgba(90,30,50,.55)', Math.max(1, k*.7), [k*1.4, k*1.4]);       // wyrostek: boczny tunel przy kątnicy
  if (o.appx != null) line(APPX_MAP.slice(0, 1 + Math.ceil(o.appx*(APPX_MAP.length - 1))).concat([appxAt(o.appx)]), '#ffc83a', Math.max(2, k*1.3));
  for (let i = 0; i < lv; i++) line(ROUTE[i].pts, MAP_COL[i], Math.max(2, k*1.3));
  if (f > 0) { const r = ROUTE[lv], L = r.len[r.len.length - 1]*f, pts = r.pts.filter((p, j) => r.len[j] <= L); pts.push(routeAt(lv, f)); line(pts, MAP_COL[lv], Math.max(2, k*1.5)); }
  if (o.big) {      // przystanki poziomów: numer w kółku na początku odcinka, gwiazdki
    LEVELS.forEach((d, i) => { const lab = d.mapLab || [i === 3 ? .72 : .5, i === 2 ? 0 : 7], [x, y] = routeAt(i, lab[0]), X = ox + x*k + lab[1]*k, Y = oy + y*k;      // mapLab: [miejsce na odcinku, przesunięcie w bok]
      ctx.fillStyle = MAP_COL[i]; ctx.strokeStyle = '#3a1428'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X, Y, 4.2*k, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `800 ${5*k}px "Lilita One","Baloo 2",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = '#3a1428'; ctx.lineWidth = 3; ctx.strokeText(i + 1, X, Y + .3*k); ctx.fillText(i + 1, X, Y + .3*k); });
  }
  // łódź: duża kropka z ciemnym obrysem i pulsującym pierścieniem (widać ją kątem oka)
  const [x, y] = o.appx != null ? appxAt(o.appx) : routeAt(lv, f), X = ox + x*k, Y = oy + y*k, ph = ((o.t || 0)*1.4) % 1, R = Math.max(6, (o.big ? 2.6 : 4.2)*k);
  ctx.strokeStyle = `rgba(20,200,180,${(1 - ph)*.9})`; ctx.lineWidth = Math.max(2, R*.35); ctx.beginPath(); ctx.arc(X, Y, R*(1.1 + ph*1.4), 0, TAU); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#0a4a55'; ctx.lineWidth = Math.max(2, R*.38); ctx.beginPath(); ctx.arc(X, Y, R, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#18c8b0'; ctx.beginPath(); ctx.arc(X, Y, R*.45, 0, TAU); ctx.fill();
}
