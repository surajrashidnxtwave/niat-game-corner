/* World bridge (demo accounts only, Dec 2026 review build).
   The 3D world pages (village, Brain Gym hall, English Adda park, Drive School track) are the home screen for
   batch DEMO. They open the REAL games and lessons of the main app (index.html) and come back here after.
   Anyone who is not logged in with a DEMO account is sent to the normal app. */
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
  };
})();
