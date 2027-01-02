// Gałka analogowa na ekranie (jeden palec, płynnie): const J = joystick(el) → { x, y, on, reset() } — x w prawo, y do przodu (w górę ekranu), razem od 0 do 1.
// el — pole dotyku; w środku element .knob (sama gałka, przesuwana przez transform). Odchylenie liczone od środka pola, więc już pierwsze dotknięcie
// z boku skręca; palec może wyjechać poza pole. o.dead — martwa strefa (część promienia, 0.12), o.r — promień wychylenia jako część szerokości pola (0.3).
// Po puszczeniu, utracie okna albo schowaniu pola wraca na środek. Drugi palec działa niezależnie (guziki, dotykanie świata).
// wymaga: (nic)
'use strict';
function joystick(el, o = {}) {
  const knob = el.querySelector('.knob'), dead = o.dead ?? .12, rr = o.r ?? .3, J = { x: 0, y: 0, on: false, reset }; let id = -1;
  function set(e) {
    const b = el.getBoundingClientRect(), R = b.width*rr; let dx = e.clientX - b.left - b.width/2, dy = e.clientY - b.top - b.height/2; const d = Math.hypot(dx, dy), m = Math.min(1, d/R);
    if (d > R) { dx *= R/d; dy *= R/d; } knob.style.transform = `translate(${dx}px,${dy}px)`; const k = m <= dead ? 0 : (m - dead)/(1 - dead)/m; J.x = dx/R*k; J.y = -dy/R*k;
  }
  function reset() { id = -1; J.x = J.y = 0; J.on = false; knob.style.transform = ''; el.classList.remove('on'); }
  el.addEventListener('pointerdown', e => { e.preventDefault(); if (J.on) return; id = e.pointerId; J.on = true; el.classList.add('on'); try { el.setPointerCapture(id); } catch (_) {} set(e); });
  el.addEventListener('pointermove', e => { if (J.on && e.pointerId === id) set(e); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, e => { if (e.pointerId === id) reset(); });
  addEventListener('blur', reset); return J;
}
