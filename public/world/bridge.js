/* World bridge (3D world batches: DEMO + CDU, Dec 2026).
   The 3D world pages (village, Brain Gym hall, English Adda park, Drive School track) are the home screen for
   batches DEMO and CDU. They open the REAL games and lessons of the main app (index.html) and come back here after.
   Anyone else is sent to the normal app. It also keeps the world's own extras on the server (see below). */
(function () {
  let me = null; try { me = JSON.parse(localStorage.getItem('bg_auth')); } catch (e) {}
  if (!me || !/^(DEMO$|CDU )/.test(me.pilot || '')) {   // world batches: DEMO + CDU (same rule as index.html worldBatch)
  location.replace('/'); return; }
  try { localStorage.setItem('gc_user_v1', JSON.stringify({ id: me.roll, name: me.name, at: Date.now() })); } catch (e) {}
  const page = () => location.pathname.split('/').pop() || 'index.html';
  window.GCW = {
    me,
    // kind: 'bg' (Brain Gym game id), 'adda' (English Adda game id), 'drive' (Drive School day number)
    play(kind, id, back) {
      try {
        sessionStorage.removeItem('gc_classic');
        sessionStorage.setItem('gc_world_back', back || page());
        if (kind !== 'bg') sessionStorage.setItem('gc_world_open', JSON.stringify({ kind, id }));
      } catch (e) {}
      location.href = kind === 'bg' ? '/#g-' + id : kind === 'adda' ? '/#english' : '/#drive';
    },
    // a page of the normal app (leaderboard, profiles); "Back to the world" returns to `back`
    go(hash, back) { try { sessionStorage.removeItem('gc_classic'); sessionStorage.setItem('gc_world_back', back || page()); } catch (e) {} location.href = '/#' + hash; },
    // the normal (2D) app, until the next login or "Go to the 3D world"
    classic(back) { try { sessionStorage.setItem('gc_classic', '1'); sessionStorage.setItem('gc_world_back', back || page() + location.search); } catch (e) {} location.href = '/#home'; },
    // resolves once this student's saved world extras are in localStorage (each page's module waits for it, max 4 s)
    ready: null,
  };

  /* ---- world extras on the server (/api/world): avatar, kart looks, race coins + medals, hall/park day state, park bests,
     tips seen, settings. The pages keep using localStorage; this copies those keys to and from the server.
     gc_wsync = { id, k: { key: { h: the value last synced, t } } }. A key whose value differs from h changed on this device. ---- */
  const MID = String(me.id || me.roll), META = 'gc_wsync';
  const KEY_RE = /^(gc_avatar_v1|gc[vhad]3?_[a-z0-9_]{1,40}(:\d{1,10})?)$/;          // same rule as api/world.js
  const mine = k => KEY_RE.test(k) && (!/:/.test(k) || k.endsWith(':' + MID));     // the track's per-student key: only this student's
  const keys = () => { const a = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (mine(k)) a.push(k); } } catch (e) {} return a; };
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  let meta = null; try { meta = JSON.parse(localStorage.getItem(META)); } catch (e) {}
  if (meta && meta.id !== MID) {                    // another student used this browser: their world extras are not yours
    keys().forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
    meta = null;
  }
  const fresh = !meta;                               // first sync on this browser for this student
  meta = meta || { id: MID, k: {} };
  const keep = () => { try { localStorage.setItem(META, JSON.stringify(meta)); } catch (e) {} };
  keep();
  const post = (body, ms) => {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
    return fetch('/api/world', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal })
      .then(r => r.json()).catch(() => null).finally(() => clearTimeout(t));
  };
  // what changed here since the last sync (null = removed)
  // Removals are never sent: a cleared browser (or another student's login) must not wipe what the server keeps.
  function changes() {
    let cur = null; try { cur = JSON.parse(localStorage.getItem(META)); } catch (e) {}
    if (!cur || cur.id !== MID) return null;           // this browser's storage was reset or reused under us: send nothing
    const items = {}, now = Date.now(); let n = 0;
    keys().forEach(k => { const v = get(k), was = meta.k[k]; if (v !== null && (!was || was.h !== v)) { items[k] = { v, t: now }; n++; } });
    return n ? items : null;
  }
  let pushing = false;
  async function push() {
    const items = changes(); if (!items || pushing || !me.token) return;
    pushing = true;
    const r = await post({ action: 'save', token: me.token, items }, 10000);
    pushing = false;
    if (r && r.ok) { Object.entries(items).forEach(([k, it]) => { meta.k[k] = { h: it.v, t: it.t }; }); keep(); }
  }
  async function load() {
    const r = await post({ action: 'load', token: me.token }, 4000);
    if (!r || !r.ok || !r.data) return;
    Object.entries(r.data).forEach(([k, s]) => {
      if (!mine(k) || !s || s.v == null) return;      // nothing saved for this key
      const v = get(k), was = meta.k[k];
      const localEdit = !fresh && (was ? was.h !== v : v !== null);   // changed here and not sent yet: this device wins
      if (localEdit) return;
      if (v !== s.v) try { localStorage.setItem(k, s.v); } catch (e) {}
      meta.k[k] = { h: s.v, t: s.t };
    });
    keep();
  }
  window.GCW.flush = push;
  window.GCW.ready = me.token ? Promise.race([load(), new Promise(ok => setTimeout(ok, 4000))]).catch(() => {}) : Promise.resolve();
  window.GCW.ready.then(() => { push(); setInterval(push, 15000); });
  // leaving the page (a game, the 2D app, another world spot, closing the tab): send what's left
  const beacon = () => {
    const items = changes(); if (!items || !me.token) return;
    try { if (navigator.sendBeacon('/api/world', new Blob([JSON.stringify({ action: 'save', token: me.token, items })], { type: 'application/json' })))
      { Object.entries(items).forEach(([k, it]) => { meta.k[k] = { h: it.v, t: it.t }; }); keep(); } } catch (e) {}
  };
  addEventListener('pagehide', beacon);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') beacon(); });
})();
