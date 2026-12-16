// Brass & Steam Tactics — HTML overlay: HUD, info panels, action menu, damage forecast, build menu, banners, settings,
// level select, help, dialogs. Pure DOM; game.js decides when to call what.
// wymaga: lib/common/dom.js ($), stData/CORE (data), PORTRAIT, PIX, SFX, pixel.js (PAL), game.js (wait — game-time timer)
'use strict';
const UI = (() => {
  const UIx = {};
  const U = () => CORE.D.UNITS;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  UIx.esc = esc;
  // ── settings (persisted) ───────────────────────────────────────────────────
  const DEF = { pixel: true, scale: 0, quant: true, outline: true, battle: true, fastAI: false, sound: true, volume: .78 };
  UIx.set = (() => { try { return { ...DEF, ...JSON.parse(localStorage.getItem('bst-settings') || '{}') }; } catch (e) { return { ...DEF }; } })();
  UIx.saveSet = () => { try { localStorage.setItem('bst-settings', JSON.stringify(UIx.set)); } catch (e) {} };
  UIx.applySet = () => {
    const s = UIx.set; PIX.pixel = s.pixel; PIX.quant = s.quant; PIX.outline = s.outline; PIX.auto = !s.scale; if (s.scale) PIX.scale = s.scale;
    PIX.resize(); SFX.mute(!s.sound, s.volume);
  };
  UIx.renderSettings = () => {
    const s = UIx.set, row = (label, key, opts) => `<span>${label}</span><div class="seg">${opts.map(([v, t]) => `<button class="btn dark${s[key] === v ? ' on' : ''}" data-k="${key}" data-v='${JSON.stringify(v)}'>${t}</button>`).join('')}</div>`;
    $('setList').innerHTML = [
      row('Pixel mode', 'pixel', [[true, 'Pixel'], [false, 'Smooth']]),
      row('Pixel size', 'scale', [[0, 'Auto'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']]),
      row('Palette lock', 'quant', [[true, 'On'], [false, 'Off']]),
      row('Outlines', 'outline', [[true, 'On'], [false, 'Off']]),
      row('Battle scenes', 'battle', [[true, 'On'], [false, 'Off']]),
      row('Computer speed', 'fastAI', [[false, 'Normal'], [true, 'Fast']]),
      row('Sound', 'sound', [[true, 'On'], [false, 'Off']]),
      row('Volume', 'volume', [[.4, 'Low'], [.78, 'Normal'], [1, 'High']]),
      '<span>Audition</span><div class="seg">' + [['rifle','Rifle'],['cannon','Tank gun'],['move','Airship']].map(([cue,label]) => '<button class="btn dark" data-preview="'+cue+'"'+(s.sound?'':' disabled')+'>'+label+'</button>').join('') + '</div>',
    ].join('');
    $('setList').querySelectorAll('[data-preview]').forEach(b => b.onclick = () => { SFX.init(); SFX.play(b.dataset.preview, 'gunship'); });
    $('setList').querySelectorAll('[data-k]').forEach(b => b.onclick = () => { s[b.dataset.k] = JSON.parse(b.dataset.v); UIx.saveSet(); UIx.applySet(); UIx.renderSettings(); SFX.play('blip'); });
  };
  // ── toast, banner, floating labels ─────────────────────────────────────────
  let toastT = 0;
  UIx.toast = (msg, ms = 2200) => { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); };
  UIx.banner = (html, cls = '', ms = 1600) => new Promise(res => {
    const b = $('banner'); b.innerHTML = `<div class="bar panel ${cls}">${html}</div>`;
    const bar = b.firstElementChild;
    wait(ms / 1000).then(() => { bar.remove(); res(); });
  });
  UIx.pop = (text, sx, sy, color) => {
    const e = document.createElement('div'); e.className = 'pop'; e.textContent = text; e.style.left = (sx - 20) + 'px'; e.style.top = (sy - 30) + 'px';
    if (color) e.style.color = color; document.body.appendChild(e); setTimeout(() => e.remove(), 1150);
  };
  // ── HUD ────────────────────────────────────────────────────────────────────
  UIx.hud = (S, viewer) => {
    const o = S.cur, p = S.pl[o], co = CORE.D.COS[p.co], fac = CORE.D.FACTIONS[o];
    $('pbar').className = 'panel t' + o;
    $('pImg').src = PORTRAIT.portraitURL(p.co, p.od ? 'happy' : 'calm');
    $('pName').textContent = co.short;
    $('funds').textContent = '£' + p.funds;
    $('pFac').textContent = fac.short + ' · +£' + CORE.income(S, o) + '/turn';
    const ready = S.units.filter(u => u.o === o && !u.done).length;
    $('bReady').hidden = viewer !== o || !ready || !!S.win;
    $('bReady').textContent = 'Next unit · ' + ready;
    const cells = 10, filled = Math.floor(Math.min(1, p.charge / co.charge) * cells + 1e-6);
    $('gauge').innerHTML = Array.from({ length: cells }, (_, i) => `<i class="${i < filled ? 'f' : ''}"></i>`).join('');
    $('gauge').classList.toggle('full', filled >= cells && !p.od);
    $('bPow').hidden = !(p.charge >= co.charge && !p.od && viewer === o);
    $('day').textContent = 'DAY ' + S.day;
    $('bEnd').hidden = viewer !== o;
  };
  const stars = n => `<span class="stars">${'★'.repeat(n)}<i>${'★'.repeat(4 - n)}</i></span>`;
  UIx.tileInfo = (S, x, y) => {
    if (x == null || !CORE.inside(S, x, y)) { $('tileInfo').hidden = true; return; }
    const t = CORE.tAt(S, x, y), T2 = CORE.D.TERRAIN[t], p = CORE.propAt(S, x, y);
    let h = `<b>${T2.name}</b>${stars(T2.def)}`;
    if (p) h += `<div class="row"><span>${p.o < 0 ? 'Neutral' : CORE.D.FACTIONS[p.o].short}</span><span>⚑${p.cp}</span></div>`;
    $('tileInfo').innerHTML = h; $('tileInfo').hidden = false;
    $('tileInfo').className = 'panel tile' + (p && p.o >= 0 ? ' t' + p.o : '');
  };
  UIx.unitInfo = (S, u) => {
    const el = $('unitInfo'); if (!u) { el.hidden = true; return; }
    const d = U()[u.k];
    el.className = 'panel t' + u.o;
    el.innerHTML = `<b>${d.short}</b><div class="row"><span>HP</span><span>${CORE.disp(u.hp)}</span></div>` +
      (d.ammo ? `<div class="row"><span>Ammo</span><span>${u.ammo}/${d.ammo}</span></div>` : '') +
      `<div class="row"><span>Fuel</span><span>${u.fuel}/${d.fuel}</span></div>` + (u.cargo ? `<div class="row"><span>Cargo</span><span>${U()[u.cargo.k].short}</span></div>` : '');
    el.hidden = false;
  };
  UIx.unitDialog = (S, u) => {
    const d = U()[u.k], r = CORE.rangeOf(S, u);
    $('unitDlgBody').innerHTML = `<h2>${d.name}</h2><p>${d.desc}</p>
      <div>HP ${CORE.disp(u.hp)}/10 · Move ${CORE.moveOf(S, u)} (${d.mt}) · Range ${r[1] ? (r[0] === r[1] ? r[0] : r[0] + '–' + r[1]) : '—'}</div>
      <div>Ammo ${d.ammo ? u.ammo + '/' + d.ammo : '∞ (machine gun)'} · Fuel ${u.fuel}/${d.fuel}${d.burn ? ' (−' + CORE.burnOf(S, u) + '/turn)' : ''} · Cost £${d.cost}</div>
      <div id="startRow"><button class="btn" id="udOk">OK</button></div>`;
    $('unitDlg').hidden = false; $('udOk').onclick = () => $('unitDlg').hidden = true;
  };
  // ── action menu & forecast ─────────────────────────────────────────────────
  const ACT_NAMES = { fire: 'Fire', capture: 'Capture', load: 'Board', unload: 'Unload', supply: 'Supply', wait: 'Wait', cancel: 'Cancel' };
  UIx.actions = (list, sx, sy, cb, captureText) => {
    const el = $('acts');
    el.innerHTML = list.map(a => `<button class="btn${a === 'cancel' ? ' dark' : a === 'fire' ? ' red' : ''}" data-a="${a}">${a === 'capture' && captureText ? captureText : ACT_NAMES[a]}</button>`).join('');
    el.hidden = false;
    const w = el.offsetWidth, h = el.offsetHeight, vw = innerWidth, vh = innerHeight;
    let x = sx + 40, y = sy - h / 2; if (x + w > vw - 8) x = sx - 40 - w; x = Math.max(8, Math.min(vw - w - 8, x)); y = Math.max(70, Math.min(vh - h - 70, y));
    el.style.left = x + 'px'; el.style.top = y + 'px';
    el.querySelectorAll('button').forEach(b => b.onclick = e => { e.stopPropagation(); SFX.play(b.dataset.a === 'cancel' ? 'cancel' : 'select'); cb(b.dataset.a); });
    const f = el.querySelector('button'); if (f && UIx.keyboard) f.focus();
  };
  UIx.hideActions = () => { $('acts').hidden = true; };
  // quick-chat picker (online): reuses the action list panel under the chat button
  UIx.chat = (list, sx, sy, cb) => {
    const el = $('acts');
    el.innerHTML = list.map((t, i) => `<button class="btn dark" data-i="${i}">${UIx.esc(t)}</button>`).join('') + '<button class="btn dark" data-i="-1">Close</button>';
    el.hidden = false; const w = el.offsetWidth;
    el.style.left = Math.max(8, Math.min(innerWidth - w - 8, sx - w / 2)) + 'px'; el.style.top = (sy + 6) + 'px';
    el.querySelectorAll('button').forEach(b => b.onclick = e => { e.stopPropagation(); el.hidden = true; if (+b.dataset.i >= 0) cb(+b.dataset.i); });
  };
  UIx.forecast = (S, a, ax, ay, d, onFire, onBack) => {
    const maxLuck = CORE.R.luck;
    const targetHP = luck => Math.max(0, d.hp - CORE.calcDamage(S, a, d, d.x, d.y, luck));
    const lowD = targetHP(maxLuck), highD = targetHP(0);
    const counter = CORE.dist(ax, ay, d.x, d.y) === 1 && CORE.isDirect(d) && CORE.weapon(d, a);
    const attackerHP = (remaining, luck) => remaining && counter
      ? Math.max(0, a.hp - CORE.calcDamage(S, d, a, ax, ay, luck, remaining)) : a.hp;
    function hpSide(unit, low, high, caption) {
      const lo = CORE.disp(low), hi = CORE.disp(high);
      const range = hi === 0 ? 'KO' : lo === hi ? String(lo) : lo + '–' + hi;
      return '<div class="side"><span>'+U()[unit.k].short+'</span><b>'+CORE.disp(unit.hp)+' → '+range+'</b><span>'+caption+'</span></div>';
    }
    $('forecast').innerHTML = hpSide(a, attackerHP(highD, maxLuck), attackerHP(lowD, 0),
      counter && highD ? 'HP after counter' : 'No return fire') + '<div class="vs">VS</div>' +
      hpSide(d, lowD, highD, 'HP after hit') +
      '<div class="btns"><button class="btn dark" id="fcBack">Back</button><button class="btn red" id="fcFire">Fire!</button></div>';
    $('forecast').hidden = false; if (UIx.keyboard) $('fcFire').focus();
    $('fcFire').onclick = e => { e.stopPropagation(); onFire(); }; $('fcBack').onclick = e => { e.stopPropagation(); onBack(); };
  };
  UIx.hideForecast = () => { $('forecast').hidden = true; };
  // ── build menu with pixel thumbnails of the actual 3D models ──────────────
  const thumbs = {};
  UIx.thumb = (k, o) => {
    const key = k + o; if (thumbs[key]) return thumbs[key];
    const sc = new T.Scene(), lean = new T.Group(); lean.rotation.x = LEAN; sc.add(lean);
    const m = buildSteamUnit(k, TEAMS[o]); m.rotation.y = o ? Math.PI : 0; lean.add(m); m.userData.anim(0, false);
    const fly = m.userData.fly; lean.position.y = fly * .4;
    return thumbs[key] = PIX.snapshot(sc, 40, 30, 32, 0, .3 + fly * .3, 0).toDataURL();
  };
  UIx.build = (S, prop, cb) => {
    const kind = CORE.D.TERRAIN[prop.k].build, funds = S.pl[S.cur].funds;
    $('buildTitle').textContent = (kind === 'air' ? 'Airship Dock' : 'Factory') + ' · £' + funds;
    $('buildList').innerHTML = CORE.buildable(S, prop).map(k => { const d = U()[k];
      return `<button class="u" data-k="${k}"${d.cost > funds ? ' disabled' : ''}><img src="${UIx.thumb(k, S.cur)}" alt=""><div><b>${d.name}</b><span>£${d.cost}</span><small>${d.desc}</small></div></button>`; }).join('');
    $('build').hidden = false;
    // only a press that started inside the menu counts (the tap that opened it must not buy anything)
    let armed = !!UIx.keyboard; $('build').onpointerdown = () => { armed = true; };
    $('buildList').querySelectorAll('.u').forEach(b => b.onclick = () => { if (b.disabled || !armed) return; $('build').hidden = true; cb(b.dataset.k); });
    $('bBuildX').onclick = () => { $('build').hidden = true; SFX.play('cancel'); cb(null); };
  };
  UIx.confirm = (title, body, yes = 'Yes', no = 'No') => new Promise(res => {
    $('confTitle').textContent = title; $('confBody').innerHTML = body; $('confYes').textContent = yes; $('confNo').textContent = no;
    $('confirm').hidden = false; if (UIx.keyboard) $('confNo').focus();
    $('confYes').onclick = () => { $('confirm').hidden = true; res(true); }; $('confNo').onclick = () => { $('confirm').hidden = true; res(false); };
  });
  // ── minimap for the level list ─────────────────────────────────────────────
  const MINI = { plains: 'gr3', forest: 'gr1', hills: 'ea2', mountain: 'gry4', road: 'ea3', bridge: 'ea3', river: 'wa2', sea: 'wa1', city: 'gry6', factory: 'gry5', dock: 'st3', hq: 'br4' };
  UIx.minimap = (m, px = 4) => {
    const cv = document.createElement('canvas'); cv.width = m.w * px; cv.height = m.h * px; const g = cv.getContext('2d');
    m.rows.forEach((r, y) => [...r].forEach((ch, x) => {
      const t = CORE.D.TCHAR[ch], own = (m.props || []).find(p => p.x === x && p.y === y);
      g.fillStyle = PAL[own ? (own.o ? 'bl3' : 'rd3') : MINI[t]]; g.fillRect(x * px, y * px, px, px);
      if (CORE.D.TERRAIN[t].prop) { g.fillStyle = PAL.ink0; g.fillRect(x * px + px / 2 - 1, y * px + 1, 2, px - 2); }
    }));
    return cv;
  };
  // ── help ───────────────────────────────────────────────────────────────────
  $('helpBody').innerHTML = `
    <p><b>Goal.</b> Capture the enemy HQ with infantry, or destroy every enemy unit.</p>
    <p><b>Your turn.</b> Tap a unit, then tap a blue tile to move. Pick an action: Fire, Capture, Wait… Until you pick, Cancel undoes the move. Greyed units are done. Tap End turn when finished.</p>
    <p><b>Combat.</b> Damage depends on the matchup, on the attacker's HP and on the defender's terrain (★). A survivor next to its attacker fires back. Mortars and Tesla Batteries fire at range, never take return fire, and cannot move and fire in one turn.</p>
    <p><b>Capture.</b> Rifles and Sappers capture buildings: each turn they remove points equal to their HP (20 to take a building). Moving away resets it.</p>
    <p><b>Money.</b> Every building you own pays £1000 a turn. Tap your empty Factory (ground) or Airship Dock (air) to build. New units wait a turn. Units on your buildings repair 2 HP (paid) and refill.</p>
    <p><b>Supply.</b> Wagons carry one infantry unit and refill neighbours. Air units burn fuel every turn and crash at zero.</p>
    <p><b>Overdrive.</b> Fighting fills your commander's gauge. When full, unleash their Overdrive.</p>
    <p><b>Controls.</b> Drag to pan, wheel or pinch to zoom, right-click or Esc to cancel, long-press or right-click a unit for details. Keys: arrows/WASD, Enter/Space, Esc. N selects the next ready unit. The forecast shows both sides’ possible remaining HP.</p>
    <p><small>Audio credits. Gun Shot and Helicopter from TimGM6mb by Tim Brechbill and David Bolton (GPL-2.0), trimmed, looped and resampled. Camera shutter by horsthorstensen (CC BY-SA 3.0) and trash-empty by Dr. Richard Boulanger et al. (CC BY 3.0) from sound-theme-freedesktop, edited into breech, latch and debris sounds. Additional edited recordings from the Scratch sound library, Scratch Foundation and contributors (CC BY-SA 2.0). Font: Press Start 2P (OFL). <a href="https://github.com/arbruijn/TimGM6mb" target="_blank" rel="noopener">TimGM6mb</a> · <a href="https://gitlab.freedesktop.org/xdg/sound-theme-freedesktop" target="_blank" rel="noopener">freedesktop sounds</a> · <a href="https://scratch.mit.edu/credits/" target="_blank" rel="noopener">Scratch</a>.</small></p>`;
  return UIx;
})();
