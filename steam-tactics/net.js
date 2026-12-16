// Online play: two browsers, peer-to-peer over WebRTC (PeerJS, MIT — loaded from a CDN only when online play is opened).
// Model: both sides run the same deterministic rules on the same command log. Every command carries its index and the state
// hash after it; a mismatch or a gap makes the guest ask the host (authority) for the full log and replay it.
// Reconnects: heartbeat every 2 s; the guest redials with backoff, the host keeps listening on its room id; both resume from
// localStorage after a reload (title → "Resume online game"). Chat = preset quick messages.
// Testing locally: ?netlib=../tmp/peerjs.min.js&qrlib=../tmp/qrcode.js&peerhost=127.0.0.1&peerport=9000 (peerjs --port 9000 --host 127.0.0.1)
// ICE servers (TURN for strict networks): localStorage 'bst-ice' = JSON array of RTCIceServer, else public STUN.
// wymaga: game.js (GAMEAPI, at call time), ui.js (UI), data.js/core.js via GAMEAPI
'use strict';
const NET = (() => {
  const N = { available: true, peer: null, conn: null, role: null, code: null, gameId: null, lastRx: 0, status: '', retry: 0 };
  const Qn = new URLSearchParams(location.search);
  const LIB = { peer: Qn.get('netlib') || 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', qr: Qn.get('qrlib') || 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js' };
  const EMOTES = ['👍 Well played!', '😅 Oops…', '⚙️ Hmm…', '🔥 Full steam!', '😠 Grr!', '🎩 Tally-ho!', '⏳ Thinking…', '👋 Good game!'];
  const PREFIX = 'bst-room-';
  const store = () => GAMEAPI.store;
  const body = () => $('onlineBody');
  const esc = s => UI.esc(String(s));
  let loading = null, queue = Promise.resolve(), hbT = 0, redialT = 0;

  function load(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('blocked')); document.head.appendChild(s); }); }
  function libs() { return loading || (loading = Promise.all([window.Peer ? 0 : load(LIB.peer), window.qrcode ? 0 : load(LIB.qr).catch(() => 0)]).catch(e => { loading = null; throw e; })); }
  function peerOpts() {
    let ice; try { ice = JSON.parse(localStorage.getItem('bst-ice') || 'null'); } catch (e) {}
    const o = { debug: 0, config: { iceServers: ice || [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] } };
    if (Qn.get('peerhost')) Object.assign(o, { host: Qn.get('peerhost'), port: +(Qn.get('peerport') || 9000), path: Qn.get('peerpath') || '/', secure: location.protocol === 'https:' });
    return o;
  }
  const newCode = () => { const A = 'abcdefghjkmnpqrstuvwxyz'; let c = '';   /* letters only: the pixel font's digits are easy to misread */ for (let i = 0; i < 6; i++) c += A[(Math.random() * A.length) | 0]; return c; };
  const joinURL = code => location.origin + location.pathname + '?join=' + code;

  // ── screens ───────────────────────────────────────────────────────────────
  function show(html) { body().innerHTML = html; $('online').hidden = false; }
  function hide() { $('online').hidden = true; }
  function menu(err) {
    const last = store().get('bst-net-last', null);
    show(`${err ? `<p class="help" style="color:var(--rd4)">${esc(err)}</p>` : ''}
      <p class="help">Play a friend on another phone or computer. One of you hosts and shares a code; the other joins with it.</p>
      <div class="seg" style="flex-direction:column">
        <button class="btn" id="nHost">Host a game</button>
        <div class="seg"><input id="nCode" maxlength="6" placeholder="code" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn dark" id="nJoin">Join</button></div>
        ${last ? `<button class="btn dark" id="nResume">Resume online game (${esc(last.code)})</button>` : ''}
        <button class="btn dark" id="nBack">Back</button></div>`);
    $('nHost').onclick = () => { hide(); GAMEAPI.openSetup('net'); };
    $('nJoin').onclick = () => { const c = $('nCode').value.trim().toLowerCase(); if (/^[a-z]{6}$/.test(c)) join(c); else UI.toast('Codes have 6 letters.'); };
    $('nCode').onkeydown = e => { if (e.key === 'Enter') $('nJoin').click(); };
    if (last) $('nResume').onclick = () => resume(last);
    $('nBack').onclick = hide;
  }
  N.open = async (code) => {
    show('<p class="help">Connecting the telegraph…</p>');
    try { await libs(); } catch (e) {
      show(`<p class="help">Online play needs a network connection to the matchmaking service, which this page cannot reach.
        It works in the GitHub Pages version of the game. Here you can play <b>Vs Computer</b> or <b>2 Players · 1 Device</b>.</p>
        <div id="startRow"><button class="btn" id="nBack">OK</button></div>`);
      $('nBack').onclick = hide; return;
    }
    if (code) join(code); else menu();
  };
  function waiting(code) {
    const url = joinURL(code);
    show(`<p class="help">Share this code or link with your opponent:</p>
      <div class="netcode">${code.toUpperCase()}</div>
      <div class="netqr" id="nQR"></div>
      <div class="seg"><input id="nURL" readonly value="${esc(url)}"><button class="btn dark" id="nCopy">Copy link</button></div>
      <p class="help" id="nWait">Waiting for an opponent…</p>
      <div id="startRow"><button class="btn dark" id="nCancel">Cancel</button></div>`);
    drawQR($('nQR'), url);
    $('nCopy').onclick = async () => { try { await navigator.clipboard.writeText(url); UI.toast('Link copied'); } catch (e) { $('nURL').select(); } };
    $('nCancel').onclick = () => { N.leave(true); hide(); };
  }
  function drawQR(el, text) {
    if (!window.qrcode) { el.hidden = true; return; }
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(), s = 4, cv = document.createElement('canvas'); cv.width = cv.height = (n + 8) * s;
    const g = cv.getContext('2d'); g.fillStyle = '#f3efe4'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#120e17';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 4) * s, (y + 4) * s, s, s);
    el.appendChild(cv);
  }

  // ── status chip in the HUD ────────────────────────────────────────────────
  function setStatus(st, text) { N.status = st; const el = $('net'); if (!el) return; el.hidden = false; el.className = 'panel ' + st; el.textContent = text; }

  // ── hosting ───────────────────────────────────────────────────────────────
  // cfg from the setup screen: { map, cos, side } — the host plays `side`.
  N.host = async (setup) => {
    try { await libs(); } catch (e) { return N.open(); }
    const code = newCode(), gameId = code + '-' + Date.now().toString(36);
    const cfg = { mode: 'net', map: setup.map, cos: setup.cos, side: setup.side, seed: (Math.random() * 1e9) | 0, gameId, code };
    N.role = 'host'; N.code = code; N.gameId = gameId; N.cfg = cfg; N.log = [];
    store().set('bst-net-last', { role: 'host', code, gameId });
    store().set('bst-net-' + gameId, { cfg: local(cfg), log: [] });
    waiting(code); openPeer(PREFIX + code);
  };
  function openPeer(id) {
    if (N.peer && !N.peer.destroyed) N.peer.destroy();
    const p = new Peer(id, peerOpts()); N.peer = p;
    p.on('open', () => { N.retry = 0; if (N.role === 'guest') dial(); });
    p.on('connection', c => { if (N.role !== 'host') { c.close(); return; } if (N.conn && N.conn !== c) try { N.conn.close(); } catch (e) {} attach(c); });
    p.on('disconnected', () => { if (!p.destroyed) setTimeout(() => { try { p.reconnect(); } catch (e) {} }, 1000); });
    p.on('error', e => {
      if (e.type === 'unavailable-id') { setTimeout(() => N.peer === p && openPeer(id), 3000); return; }  // our old id still held after a reload
      if (e.type === 'peer-unavailable') { scheduleRedial(); return; }
      if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' || e.type === 'socket-closed') { setStatus('bad', 'Offline'); setTimeout(() => N.peer === p && openPeer(id), backoff()); return; }
      if (!GAMEAPI.G.S) menu('Connection failed (' + e.type + ').');
    });
  }
  const backoff = () => Math.min(15000, 1000 * 2 ** Math.min(4, N.retry++));

  // ── joining ───────────────────────────────────────────────────────────────
  async function join(code, gameId) {
    try { await libs(); } catch (e) { return N.open(); }
    N.role = 'guest'; N.code = code; N.gameId = gameId || null;
    show(`<p class="help">Joining ${esc(code.toUpperCase())}…</p><div id="startRow"><button class="btn dark" id="nCancel">Cancel</button></div>`);
    $('nCancel').onclick = () => { N.leave(true); hide(); };
    openPeer(undefined);
  }
  function dial() {
    if (!N.peer || N.peer.destroyed || N.role !== 'guest') return;
    if (N.peer.disconnected) { try { N.peer.reconnect(); } catch (e) {} return; }
    const c = N.peer.connect(PREFIX + N.code, { reliable: true, serialization: 'json' });
    attach(c);
  }
  function scheduleRedial() { clearTimeout(redialT); setStatus('warn', 'Reconnecting…'); redialT = setTimeout(dial, backoff()); }
  function resume(last) {
    const sv = store().get('bst-net-' + last.gameId, null);
    if (last.role === 'host') {
      if (!sv) { store().del('bst-net-last'); return menu('That game is no longer saved.'); }
      N.role = 'host'; N.code = last.code; N.gameId = last.gameId; N.cfg = sv.cfg;
      hide(); GAMEAPI.startGame(sv.cfg, sv.log); setStatus('warn', 'Waiting…'); openPeer(PREFIX + last.code);
    } else {
      if (sv) { N.gameId = last.gameId; hide(); GAMEAPI.startGame(sv.cfg, sv.log); }
      join(last.code, last.gameId);
      if (sv) { hide(); setStatus('warn', 'Reconnecting…'); }
    }
  }
  N.resume = () => { const last = store().get('bst-net-last', null); if (last) libs().then(() => resume(last), () => N.open()); };

  // ── connection ────────────────────────────────────────────────────────────
  function attach(c) {
    N.conn = c;
    c.on('open', () => {
      N.retry = 0; N.lastRx = performance.now(); setStatus('ok', 'Online');
      if (N.role === 'guest') send({ t: 'join', gameId: N.gameId, n: GAMEAPI.G.log.length });
      clearInterval(hbT); hbT = setInterval(heartbeat, 2000);
    });
    c.on('data', d => { N.lastRx = performance.now(); onData(d); });
    c.on('close', () => { if (N.conn === c) { setStatus('warn', 'Reconnecting…'); if (N.role === 'guest') scheduleRedial(); } });
    c.on('error', () => { if (N.conn === c && N.role === 'guest') scheduleRedial(); });
  }
  function send(m) { try { if (N.conn && N.conn.open) { N.conn.send(m); return true; } } catch (e) {} return false; }
  function heartbeat() {
    const G = GAMEAPI.G; send({ t: 'ping', n: G.log.length });
    const quiet = performance.now() - N.lastRx;
    if (quiet > 7000) { setStatus('warn', 'Reconnecting…'); if (N.role === 'guest' && quiet > 9000) { N.lastRx = performance.now(); try { N.conn && N.conn.close(); } catch (e) {} scheduleRedial(); } }
    else if (N.status !== 'ok') setStatus('ok', 'Online');
  }
  const local = cfg => {                    // this browser's view of the shared config
    const me = N.role === 'host' ? cfg.side : 1 - cfg.side, ctrl = []; ctrl[me] = 'human'; ctrl[1 - me] = 'remote';
    return { ...cfg, me, ctrl };
  };
  function hello() { const G = GAMEAPI.G; send({ t: 'hello', cfg: N.cfg, log: G.cfg && G.cfg.gameId === N.gameId ? G.log : (store().get('bst-net-' + N.gameId, {}).log || []) }); }
  function onData(m) {
    if (!m || typeof m !== 'object') return;
    const G = GAMEAPI.G;
    if (m.t === 'ping') { send({ t: 'pong', n: G.log.length }); if (N.role === 'guest' && m.n > G.log.length && !G.busy) send({ t: 'need' }); return; }
    if (m.t === 'pong') return;
    if (m.t === 'join' && N.role === 'host') {
      if (m.gameId && m.gameId !== N.gameId) { send({ t: 'bye', why: 'That game has ended.' }); return; }
      const fresh = !G.cfg || G.cfg.gameId !== N.gameId;
      hello(); if (fresh) { hide(); GAMEAPI.startGame(local(N.cfg), []); }
      UI.toast('Opponent connected'); setStatus('ok', 'Online'); return;
    }
    if (m.t === 'need' && N.role === 'host') { hello(); return; }
    if (m.t === 'hello' && N.role === 'guest') {
      N.cfg = m.cfg; N.gameId = m.cfg.gameId; store().set('bst-net-last', { role: 'guest', code: N.code, gameId: N.gameId });
      if (!G.cfg || G.cfg.gameId !== N.gameId || G.log.length !== m.log.length || hashOf(G) !== hashOfLog(m.cfg, m.log)) {
        queue = queue.then(() => { hide(); GAMEAPI.startGame(local(m.cfg), m.log); });
      }
      hide(); setStatus('ok', 'Online'); return;
    }
    if (m.t === 'cmd') { queue = queue.then(() => applyRemote(m)).catch(e => console.warn(e)); return; }
    if (m.t === 'chat') { const fac = CORE.D.FACTIONS[m.o]; UI.toast(`${fac.short}: ${EMOTES[m.i] || ''}`); SFX.play('blip'); return; }
    if (m.t === 'bye') { UI.toast(m.why || 'Opponent left.'); }
  }
  const hashOf = G => G.S ? CORE.hash(G.S) : 0;
  function hashOfLog(cfg, log) { const s = CORE.newGame(ST_MAPS[cfg.map], { seed: cfg.seed, cos: cfg.cos }); for (const c of log) CORE.exec(s, c, c.t === 'resign' ? c.p : undefined); return CORE.hash(s); }
  async function applyRemote(m) {
    const G = GAMEAPI.G;
    while (G.busy) await GAMEAPI.wait(.05);
    if (!G.cfg || G.cfg.gameId !== N.gameId) return;
    if (m.n <= G.log.length) return;                                       // already have it (replayed by a sync)
    if (m.n !== G.log.length + 1) { if (N.role === 'guest') send({ t: 'need' }); else hello(); return; }
    const ev = await GAMEAPI.execute(m.cmd, { remote: true, by: m.cmd.t === 'resign' ? m.cmd.p : undefined });
    if (!ev || (m.h && m.h !== CORE.hash(G.S))) {                         // desync: the host's log wins
      console.warn('net: desync at', m.n);
      if (N.role === 'guest') send({ t: 'need' }); else hello();
    }
  }

  // ── hooks used by game.js ─────────────────────────────────────────────────
  N.send = (cmd, n) => { send({ t: 'cmd', cmd, n, h: CORE.hash(GAMEAPI.G.S) }); };
  N.waitTurn = () => setStatus(N.conn && N.conn.open ? 'ok' : 'warn', N.conn && N.conn.open ? 'Their turn' : 'Reconnecting…');
  N.turnDone = () => {};
  N.chat = i => { const G = GAMEAPI.G; if (!G.cfg || G.cfg.mode !== 'net') return; send({ t: 'chat', i, o: G.cfg.me }); UI.toast(`You: ${EMOTES[i]}`); };
  N.emotes = EMOTES;
  N.ended = () => { store().del('bst-net-last'); };
  N.leave = (forget) => {
    clearInterval(hbT); clearTimeout(redialT);
    if (forget) { send({ t: 'bye', why: 'Opponent left the game.' }); store().del('bst-net-last'); }
    try { N.conn && N.conn.close(); } catch (e) {} try { N.peer && N.peer.destroy(); } catch (e) {}
    N.conn = N.peer = null; N.role = null; $('net').hidden = true;
  };
  // back from the background (phones suspend tabs): redial at once
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !N.role) return;
    if (N.peer && N.peer.disconnected && !N.peer.destroyed) try { N.peer.reconnect(); } catch (e) {}
    if (N.role === 'guest' && !(N.conn && N.conn.open)) { N.retry = 0; dial(); }
  });
  addEventListener('pagehide', () => { if (N.role) send({ t: 'ping', n: GAMEAPI.G.log.length }); });
  return N;
})();
