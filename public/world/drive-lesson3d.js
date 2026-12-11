/* Drive School lessons played IN the 3D track scene (track-dive.html).
   The real lesson screens (window.DRIVE_DAYS, made from public/content/drive by make-drive-days.mjs) and the same rules as
   public/drive/drive.js, but every screen is built at today's post:
   - a big roadside gantry board carries the question (header sign) and the answers (exit panels you drive into),
   - Turbo (3D helmet) stands on the road under it; his lines are typed word by word in bubbles, in step with his voice clips,
   - numbers are a speedometer gauge, written answers sit on a notice board (real text fields laid over it),
   - review games play in front of their stations (ramp, cones, traffic light, rewind screen).
   Prototype only: nothing is sent to a server. Cross-day answers (Day 1 guess -> Day 7, Day 12 plans -> Day 19, Day 0 -> Day 28)
   are kept in localStorage gcd_memo_v1. */
import * as THREE from 'three';

export function initLessons(T) {
const { scene, camera, canvas, place, sPost, stations, turbo, car, tween, easeInOut, SFX, reduced, lightLit, LC, toast, confetti } = T;
const DAYS = () => window.DRIVE_DAYS || window.DRIVE_LESSONS || {};     // prototype: drive-days.js; live: public/content/drive/dayN.js, loaded by the track
const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const portrait = () => innerWidth / innerHeight < .8;
const wait = ms => new Promise(r => setTimeout(r, reduced ? Math.min(ms, 60) : ms));

/* ---- small helpers, same as drive.js ---- */
const words = s => (String(s || '').trim().match(/[A-Za-z0-9’']+/g) || []).length;
const norm = v => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fill = (t, d) => String(t).replace(/\{(\w+)\}/g, (m, k) => d[k] != null ? String(d[k]) : m);
const DEC = document.createElement('textarea');
const plain = h => { DEC.innerHTML = String(h ?? '').replace(/<\/p>\s*<p[^>]*>/gi, '\n').replace(/<br\s*\/?>/gi, '\n').replace(/<li[^>]*>/gi, '\n• ').replace(/<[^>]+>/g, ''); return DEC.value.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim(); };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const MEMO_KEY = 'gcd_memo_v1';
const memoGet = () => { if (T.memo) return T.memo(); try {     // live: the server's memo (T.memo)
   return JSON.parse(localStorage.getItem(MEMO_KEY)) || {}; } catch { return {}; } };

/* ---- sounds (synth, like the track) ---- */
function sfx(k) {
  const tn = T.tone;
  if (k === 'tap') tn(520, .05, 'triangle', .05);
  else if (k === 'select') tn(660, .08, 'triangle', .07, 880);
  else if (k === 'correct') [660, 880, 1175].forEach((f, i) => tn(f, .18, 'triangle', .09, null, i * .07));
  else if (k === 'wrong') tn(240, .26, 'sawtooth', .05, 150);
  else if (k === 'softok') tn(740, .1, 'triangle', .07, 990);
  else if (k === 'softbad') tn(300, .16, 'triangle', .06, 220);
  else if (k === 'go') SFX.chime();
  else if (k === 'fanfare') SFX.up();
  else if (k === 'tick') tn(900, .03, 'square', .03);
}

/* ================= DOM: top bar, bottom buttons, the text fields on the notice board ================= */
const css = `
#l3 { position:fixed; inset:0; z-index:16; pointer-events:none; display:none; font-family:'Plus Jakarta Sans', system-ui, sans-serif; color:#17142B; }
#l3.on { display:block; }
.l3-top { position:absolute; left:10px; right:10px; top:calc(10px + env(safe-area-inset-top)); display:flex; align-items:center; gap:8px; pointer-events:auto; }
.l3-ic { width:40px; height:40px; border-radius:50%; background:rgba(255,255,255,.94); box-shadow:0 4px 14px rgba(23,20,43,.16); font-size:15px; font-weight:800; display:grid; place-items:center; flex:none; }
.l3-prog { position:relative; flex:1; height:10px; border-radius:5px; background:rgba(23,20,43,.28); box-shadow:inset 0 0 0 2px rgba(255,255,255,.5); }
.l3-prog i { position:absolute; left:0; top:0; bottom:0; border-radius:5px; background:var(--c, #C6F432); width:0; transition:width 400ms cubic-bezier(.23,1,.32,1); }
.l3-prog b { position:absolute; top:50%; left:0; width:22px; height:22px; margin:-11px 0 0 -11px; border-radius:50%; background:#EE4C8E; border:3px solid #fff; box-shadow:0 2px 6px rgba(0,0,0,.25); transition:left 400ms cubic-bezier(.23,1,.32,1); }
.l3-pts { height:36px; padding:0 12px; border-radius:18px; background:#17142B; color:#fff; display:flex; align-items:center; gap:4px; font:800 18px 'Barlow Condensed'; white-space:nowrap; }
.l3-pts span { color:#FFD23F; font-size:15px; }
.l3-bar { position:absolute; left:50%; bottom:calc(14px + env(safe-area-inset-bottom)); transform:translateX(-50%); display:flex; gap:8px; width:min(520px, calc(100vw - 20px)); pointer-events:auto; flex-wrap:wrap; justify-content:center; }
.l3-bar:empty { display:none; }
.l3b { flex:1; min-width:110px; height:52px; border-radius:16px; background:#5B4BFF; color:#fff; font:800 16px 'Plus Jakarta Sans'; box-shadow:0 6px 0 rgba(0,0,0,.18), 0 10px 24px rgba(23,20,43,.25); transition:transform 140ms cubic-bezier(.23,1,.32,1), opacity 160ms ease; padding:0 14px; }
.l3b:active { transform:translateY(3px); box-shadow:0 3px 0 rgba(0,0,0,.18); }
.l3b.ok { background:#C6F432; color:#141A02; }
.l3b.ghost { background:rgba(255,255,255,.95); color:#17142B; flex:.6; }
.l3b:disabled { background:#D8D5E6; color:#8F8AAE; box-shadow:none; cursor:default; }
.l3b kbd { font:700 10px 'Plus Jakarta Sans'; opacity:.6; margin-left:6px; }
@media (hover:none) { .l3b kbd { display:none; } }
.l3-own { width:100%; display:flex; gap:6px; }
.l3-own input { flex:1; height:44px; border-radius:12px; border:2px solid #D9D5EA; padding:0 12px; font:600 15px 'Plus Jakarta Sans'; background:#fff; color:#17142B; }
.l3-form { position:fixed; z-index:17; overflow:auto; box-sizing:border-box; padding:16px 18px 10px; pointer-events:auto; display:flex; flex-direction:column; gap:8px; scrollbar-width:thin; }
.l3-form[hidden] { display:none; }
.l3-form label, .l3-form .lab { display:block; font-size:13px; font-weight:800; margin:0 0 4px; color:#17142B; }
.l3-form textarea, .l3-form input[type=text] { width:100%; box-sizing:border-box; border:2px solid #D9D5EA; border-radius:10px; padding:8px 10px; font:600 15px/1.4 'Plus Jakarta Sans'; color:#17142B; background:#fff; resize:none; outline:none; }
.l3-form textarea:focus, .l3-form input:focus { border-color:#5B4BFF; }
.l3-form .meta { display:flex; justify-content:space-between; gap:8px; font-size:12px; font-weight:700; color:#6B6785; margin-top:3px; }
.l3-form .good { color:#0E8A5F; }
.l3-form .row { display:flex; gap:6px; }
.l3-form .row input { flex:1; }
.l3-form .addb { height:42px; padding:0 14px; border-radius:10px; background:#17142B; color:#fff; font:800 14px 'Plus Jakarta Sans'; }
.l3-form .chips { display:flex; flex-wrap:wrap; gap:6px; }
.l3-form .chips span { padding:4px 10px; border-radius:9px; font:800 14px 'Plus Jakarta Sans'; background:#EEEDF3; }
.l3-form .chips .hit { background:#D8F5E9; color:#0B5E4E; } .l3-form .chips .miss { background:#FDE1E6; color:#8A1F3B; text-decoration:line-through; }
.l3-form .ex { display:flex; flex-wrap:wrap; gap:6px; }
.l3-form .ex button { text-align:left; padding:6px 10px; border-radius:10px; background:#F1EFF9; font:700 13px 'Plus Jakarta Sans'; color:#17142B; }
.l3-form .quote { background:#F6F4FD; border-left:4px solid #5B4BFF; padding:8px 10px; border-radius:8px; font-size:14px; font-weight:600; }
.l3-form .note { font-size:12.5px; font-weight:600; color:#6B6785; }
.l3-form .fb { font-size:14px; font-weight:700; } .l3-form .fb b.ok { color:#0E8A5F; } .l3-form .fb b.bad { color:#C2304F; }
.l3-form .pt { display:grid; grid-template-columns:auto 1fr; gap:6px 10px; align-items:center; }
.l3-form .pt b { font:800 15px ui-monospace, Consolas, monospace; }
.l3-form pre { margin:0; background:#17142B; color:#C6F432; border-radius:8px; padding:8px 10px; font:700 14px ui-monospace, Consolas, monospace; white-space:pre-wrap; }
.l3-ask { position:absolute; inset:0; display:grid; place-items:center; background:rgba(23,20,43,.35); pointer-events:auto; }
.l3-ask[hidden] { display:none; }
.l3-ask > div { background:#fff; border-radius:20px; padding:20px; width:min(340px, calc(100vw - 30px)); box-shadow:0 20px 50px rgba(0,0,0,.3); }
.l3-ask h3 { margin:0 0 6px; font:800 26px 'Barlow Condensed'; } .l3-ask p { margin:0 0 14px; font-size:14px; font-weight:600; color:#6B6785; }
.l3-ask .l3b { width:100%; margin-top:8px; }
.l3-hint { position:absolute; left:50%; bottom:calc(78px + env(safe-area-inset-bottom)); transform:translateX(-50%); background:rgba(23,20,43,.78); color:#fff; font-size:12px; font-weight:700; padding:5px 12px; border-radius:999px; white-space:nowrap; pointer-events:none; opacity:0; transition:opacity 200ms ease; }
.l3-hint.on { opacity:1; }
@media (prefers-reduced-motion:reduce) { .l3-prog i, .l3-prog b { transition:none; } }
body.lesson3d .top, body.lesson3d #tip, body.lesson3d #tag, body.lesson3d #bubble { display:none !important; }
`;
document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);
document.body.insertAdjacentHTML('beforeend', `<div id="l3" aria-label="Lesson">
  <div class="l3-top"><button class="l3-ic" id="l3-x" aria-label="Close lesson">✕</button><div class="l3-prog" role="progressbar" aria-label="Lesson progress"><i id="l3-fill"></i><b id="l3-car"></b></div>
    <button class="l3-ic" id="l3-voice" aria-label="Turbo’s voice">🗣️</button><div class="l3-pts"><b id="l3-pts">0</b><span>★</span></div></div>
  <div class="l3-form" id="l3-form" hidden></div>
  <div class="l3-hint" id="l3-hint"></div>
  <div class="l3-bar" id="l3-bar"></div>
  <div class="l3-ask" id="l3-ask" hidden><div><h3>Leave this lesson?</h3><p>Progress inside this lesson won’t be saved. You can start it again any time.</p>
    <button class="l3b" id="l3-stay">Keep going</button><button class="l3b ghost" id="l3-go">Leave anyway</button></div></div></div>`);
const FORM = $('l3-form');

/* ================= Turbo's voice (clips copied to voice-drive/ by make-drive-days.mjs) ================= */
const Voice = (() => {
  let pref = true, man = null, au = null, curEnd = null;
  try { pref = localStorage.getItem('ds_voice') !== '0'; } catch {}
  const key = t => String(t).replace(/<[^>]*>/g, '').replace(/\s+/g, '').normalize('NFC');
  fetch((T.voiceBase || 'voice-drive/') + 'manifest.json').then(r => r.ok ? r.json() : null).then(j => { man = j; }).catch(() => {});
  const fire = why => { const f = curEnd; curEnd = null; if (f) f(why); };
  return {
    get pref() { return pref; },
    toggle() { pref = !pref; try { localStorage.setItem('ds_voice', pref ? '1' : '0'); } catch {} if (!pref) this.stop(); return pref; },
    clip(t) { return man && (man.lines[key(t)] || man.lines[key(plain(t))]) || null; },
    get time() { return au ? au.currentTime : 0; },
    stop() { if (au) try { au.pause(); } catch {} fire('stop'); },
    say(text, onEnd) {
      if (!pref || !T.soundOn()) return null;
      const c = this.clip(text); if (!c) return null;
      this.stop();
      if (!au) { au = new Audio(); au.preload = 'auto'; }
      au.src = (T.voiceBase || 'voice-drive/') + c.f; curEnd = onEnd;
      au.onended = () => fire('end');
      const p = au.play(); if (p && p.catch) p.catch(() => fire('blocked'));
      return c;
    }
  };
})();
$('l3-voice').onclick = () => { const on = Voice.toggle(); $('l3-voice').textContent = on ? '🗣️' : '🤐'; };
$('l3-voice').textContent = Voice.pref ? '🗣️' : '🤐';

/* ================= text on 3D things: canvas textures ================= */
const FONT = '"Plus Jakarta Sans","Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",system-ui,sans-serif';
const HEADF = '"Barlow Condensed","Plus Jakarta Sans","Segoe UI Emoji","Apple Color Emoji",sans-serif';
const MONO = 'ui-monospace,Consolas,"Segoe UI Emoji",monospace';
const EMO = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
const mctx = document.createElement('canvas').getContext('2d');
function wrapLines(x, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let cur = '';
    for (const w of para.split(/\s+/).filter(Boolean)) { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; }
    out.push(cur);
  }
  return out;
}
const nLines = (text, wU, px, weight = 700, fam = FONT) => { mctx.font = `${weight} ${px * 100}px ${fam}`; return wrapLines(mctx, text, wU * 100).length; };
function plane(w, h) {
  const k = Math.min(230, 2048 / Math.max(w, h)), cv = document.createElement('canvas'); cv.width = Math.max(8, Math.round(w * k)); cv.height = Math.max(8, Math.round(h * k));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false, fog: false }));
  m.renderOrder = 3; m.userData = { cv, x: cv.getContext('2d'), t, w, h, k }; return m;
}
function fitDraw(x, text, maxW, maxH, px, minPx, weight, fam, lhK = 1.24) {
  for (let s = px; s >= minPx; s -= Math.max(1, px * .04)) { x.font = `${weight} ${s}px ${fam}`; const L = wrapLines(x, text, maxW); if (L.length * s * lhK <= maxH && L.every(l => x.measureText(l).width <= maxW * 1.02)) return { L, s }; }
  x.font = `${weight} ${minPx}px ${fam}`; return { L: wrapLines(x, text, maxW), s: minPx };
}
function linesAt(x, f, cx, cy, lhK = 1.24) { const lh = f.s * lhK; f.L.forEach((l, i) => x.fillText(l, cx, cy + (i - (f.L.length - 1) / 2) * lh)); }

/* ---- header sign: navy board, kicker in the day's colour, white text ---- */
function drawHeader(m, kicker, text, tone) {
  const { x, cv, t, k } = m.userData, W = cv.width, H = cv.height, FU = ST.FU * k;
  x.clearRect(0, 0, W, H);
  x.fillStyle = tone === 'why' ? '#2E2A55' : tone === 'ok' ? '#0F5E48' : tone === 'bad' ? '#6B1E36' : '#17142B';
  x.beginPath(); x.roundRect(0, 0, W, H, .18 * k); x.fill();
  x.fillStyle = L3.c; x.fillRect(.18 * k, H - .07 * k, W - .36 * k, .035 * k);
  let top = .16 * k;
  if (kicker) { x.fillStyle = tone === 'why' ? '#C6F432' : lighten(L3.c); x.font = `800 ${FU * .66}px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'top'; x.fillText(plain(kicker).toUpperCase(), .26 * k, top); top += FU * .66 * 1.45; }
  x.fillStyle = '#FFFFFF'; x.textAlign = 'left'; x.textBaseline = 'middle';
  const f = fitDraw(x, plain(text), W - .52 * k, H - top - .2 * k, FU * 1.1, FU * .72, 800, FONT, 1.22);
  const lh = f.s * 1.22, y0 = top + (H - top - .14 * k - f.L.length * lh) / 2 + lh / 2;
  f.L.forEach((l, i) => x.fillText(l, .26 * k, y0 + i * lh));
  t.needsUpdate = true;
}
const lighten = c => { const q = new THREE.Color(c); q.lerp(new THREE.Color('#FFFFFF'), .45); return '#' + q.getHexString(); };

/* ---- exit panels (answers). States: '' | pick | on | right | wrong | miss | dim ---- */
const PST = { '': ['#FFFFFF', '#D9D5EA', '#17142B'], pick: ['#F2FFD2', '#7FA014', '#17142B'], on: ['#F2FFD2', '#7FA014', '#17142B'], right: ['#D8F5E9', '#13A58A', '#0B4F40'],
  wrong: ['#FDE1E6', '#E5486F', '#7A1A34'], miss: ['#FFF3D1', '#FFB020', '#6A4600'], dim: ['#E9E7F1', '#D2CFE0', '#8F8AAE'], side0: ['#EAF2FF', '#2F6FE0', '#17142B'], side1: ['#FFEFE3', '#FF7A2F', '#17142B'] };
function drawPanel(m, o, st = '') {
  const { x, cv, t, k } = m.userData, W = cv.width, H = cv.height, FU = ST.FU * k, [bg, bd, ink] = PST[st] || PST[''];
  x.clearRect(0, 0, W, H);
  const lw = (st && st !== 'dim' ? .07 : .04) * k;
  x.fillStyle = bg; x.strokeStyle = bd; x.lineWidth = lw;
  x.beginPath(); x.roundRect(lw / 2, lw / 2, W - lw, H - lw, .16 * k); x.fill(); x.stroke();
  let lx = .18 * k, rx = W - .18 * k;
  if (o.num != null) {
    const br = Math.min(H * .3, FU * .78), cx = lx + br;
    x.fillStyle = st === 'right' ? '#13A58A' : st === 'wrong' ? '#E5486F' : st === 'miss' ? '#FFB020' : st === 'pick' || st === 'on' ? '#17142B' : st === 'dim' ? '#B9B5CC' : L3.c;
    x.beginPath(); x.arc(cx, H / 2, br, 0, 7); x.fill();
    x.fillStyle = '#FFFFFF'; x.font = `800 ${br * 1.2}px ${HEADF}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(st === 'right' || st === 'on' ? '✓' : st === 'wrong' ? '✗' : String(o.num), cx, H / 2 + br * .06);
    lx = cx + br + .14 * k;
  }
  if (o.arrow != null) {          // lane arrow: which way the kart goes if you pick this exit
    const ax = rx - .24 * k, ay = H / 2, s = Math.min(H * .3, .26 * k);
    x.save(); x.translate(ax, ay); x.rotate(o.arrow); x.fillStyle = st === 'dim' ? '#C9C5D8' : st ? bd : '#9C97B8';
    x.beginPath(); x.moveTo(0, -s); x.lineTo(s * .8, -s * .1); x.lineTo(s * .3, -s * .1); x.lineTo(s * .3, s); x.lineTo(-s * .3, s); x.lineTo(-s * .3, -s * .1); x.lineTo(-s * .8, -s * .1); x.closePath(); x.fill(); x.restore();
    rx -= .52 * k;
  }
  if (o.num == null && (st === 'right' || st === 'wrong')) {      // ✓ / ✗ stamp on answers with no number badge (two-sided cards)
    const br = Math.min(H * .32, FU * .8), cx = rx - br; x.fillStyle = st === 'right' ? '#13A58A' : '#E5486F';
    x.beginPath(); x.arc(cx, H / 2, br, 0, 7); x.fill(); x.fillStyle = '#FFFFFF'; x.font = `800 ${br * 1.2}px ${HEADF}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(st === 'right' ? '✓' : '✗', cx, H / 2 + br * .06); rx -= br * 2 + .14 * k; if (o.center) lx += br * 2 + .14 * k;
  }
  if (o.tag) { x.font = `800 ${FU * .62}px ${FONT}`; const tw = x.measureText(o.tag).width + .24 * k; x.fillStyle = '#17142B'; x.beginPath(); x.roundRect(rx - tw, .12 * k, tw, FU * .95, .1 * k); x.fill(); x.fillStyle = '#C6F432'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(o.tag, rx - tw / 2, .12 * k + FU * .5); }
  const maxW = rx - lx, maxH = H - .2 * k, text = plain(o.text), sub = o.sub ? plain(o.sub) : '';
  x.textAlign = o.center ? 'center' : 'left'; x.textBaseline = 'middle'; x.fillStyle = ink;
  const fam = o.mono ? MONO : FONT, cx = o.center ? (lx + rx) / 2 : lx;
  if (!sub) { const f = fitDraw(x, text, maxW, maxH, FU * (o.big ? 1.25 : 1), FU * .66, o.bold ? 800 : 700, fam); linesAt(x, f, cx, H / 2); }
  else {
    let s = 1; let a, b;
    for (; s > .55; s -= .05) { x.font = `800 ${FU * s}px ${fam}`; a = wrapLines(x, text, maxW); x.font = `600 ${FU * .84 * s}px ${FONT}`; b = wrapLines(x, sub, maxW); if (a.length * FU * s * 1.22 + b.length * FU * .84 * s * 1.24 + FU * .15 * s <= maxH) break; }
    const ha = a.length * FU * s * 1.22, hb = b.length * FU * .84 * s * 1.24, y0 = H / 2 - (ha + hb + FU * .15 * s) / 2;
    x.font = `800 ${FU * s}px ${fam}`; a.forEach((l, i) => x.fillText(l, cx, y0 + FU * s * 1.22 * (i + .5)));
    x.font = `600 ${FU * .84 * s}px ${FONT}`; x.fillStyle = st === 'dim' ? ink : '#5C5878'; b.forEach((l, i) => x.fillText(l, cx, y0 + ha + FU * .15 * s + FU * .84 * s * 1.24 * (i + .5)));
  }
  t.needsUpdate = true;
}
function panelH(o, wU, FU) {
  const inner = wU - .36 - (o.num != null ? FU * 1.56 + .14 : 0) - (o.arrow != null ? .52 : 0);
  const a = nLines(plain(o.text), inner, FU * (o.big ? 1.25 : 1), o.sub ? 800 : 700, o.mono ? MONO : FONT) * FU * (o.big ? 1.25 : 1) * 1.22;
  const b = o.sub ? nLines(plain(o.sub), inner, FU * .84, 600) * FU * .84 * 1.24 + FU * .15 : 0;
  return Math.max(o.minH || FU * 2.5, a + b + .3);
}

/* ---- boards: a little layout engine for result screens, facts, quotes, tables, charts ---- */
const BST = { paper: { bg: '#FFFDF7', bd: '#2D2A44', ink: '#17142B', mute: '#6B6785', acc: () => darken(L3.c) }, screen: { bg: '#141228', bd: '#2D2A44', ink: '#FFFFFF', mute: '#B9B3E8', acc: () => lighten(L3.c) }, why: { bg: '#FFFFFF', bd: '#5B4BFF', ink: '#17142B', mute: '#6B6785', acc: () => '#5B4BFF' } };
const darken = c => { const q = new THREE.Color(c); q.lerp(new THREE.Color('#17142B'), .25); return '#' + q.getHexString(); };
// each block: { k } kicker, { h } heading, { p } text, { note }, { big }, { facts:[[b, label]] }, { rows:[[a, b]] }, { quote }, { emoji }, { chips:[[t, kind]] }, { bars:[[label, pct]] }, { draw:(x, X, Y, W, H, k)=>{}, h: units }, { list:[...] }, { code }
function blockLayout(x, blocks, Wpx, FU, st, availH = 0) {
  const out = []; let y = 0;
  for (const b of blocks) {
    if (!b) continue;
    let h = 0, o = { b };
    if (b.k != null) { o.f = 800; o.px = FU * .66; o.L = [plain(b.k).toUpperCase()]; h = o.px * 1.5; }
    else if (b.draw) { h = b.fill ? availH * b.fill : b.h * (b.hk ? FU : 1); }
    else if (b.h != null) { o.f = 800; o.px = FU * 1.2; x.font = `800 ${o.px}px ${FONT}`; o.L = wrapLines(x, plain(b.h), Wpx); h = o.L.length * o.px * 1.2 + FU * .2; }
    else if (b.p != null || b.note != null || b.quote != null || b.list != null) {
      const txt = b.list ? b.list.map(t => '• ' + plain(t)).join('\n') : plain(b.p ?? b.note ?? b.quote);
      o.f = b.note != null ? 600 : b.bold ? 800 : 600; o.px = FU * (b.note != null ? .82 : 1); x.font = `${o.f} ${o.px}px ${FONT}`;
      o.L = wrapLines(x, txt, Wpx - (b.quote != null ? FU * .8 : 0)); h = o.L.length * o.px * 1.32 + FU * .25;
    }
    else if (b.code != null) { o.px = FU * .95; x.font = `700 ${o.px}px ${MONO}`; o.L = wrapLines(x, plain(b.code), Wpx - FU); h = o.L.length * o.px * 1.3 + FU * .9; }
    else if (b.big != null) { o.px = FU * (b.size || 2.6); h = o.px * 1.1 + FU * .2; }
    else if (b.emoji != null) { o.px = Math.min(FU * 3, Wpx / Math.max(3, String(b.emoji).split(' ').filter(Boolean).length * 1.35)); h = o.px * 1.35; }
    else if (b.facts) {
      const n = b.facts.length, gap = FU * .4, w = (Wpx - gap * (n - 1)) / n; x.font = `700 ${FU * .92}px ${FONT}`;
      o.cells = b.facts.map(f => wrapLines(x, plain(f[1]), w - FU * .5)); o.w = w; o.gap = gap;
      h = FU * 1.95 + Math.max(...o.cells.map(c => c.length)) * FU * .92 * 1.28 + FU * 1.05;
    }
    else if (b.rows) {
      x.font = `600 ${FU * .92}px ${FONT}`; const aw = Wpx * (b.split || .36);
      o.rows = b.rows.map(r => { x.font = `800 ${FU * .88}px ${FONT}`; const A = wrapLines(x, plain(r[0]), aw - FU * .4); x.font = `600 ${FU * .92}px ${FONT}`; const B = wrapLines(x, plain(r[1]), Wpx - aw); return { A, B, h: Math.max(A.length * FU * .88 * 1.28, B.length * FU * .92 * 1.3) + FU * .35 }; });
      o.aw = aw; h = o.rows.reduce((s, r) => s + r.h, 0);
    }
    else if (b.pairs) {       // Compare screens: left the line, an arrow, right the better version (and "You wrote" under it)
      const aw = (Wpx - FU * 1.6) * .42, bw = Wpx - FU * 1.6 - aw, ip = FU * .45, lA = FU * 1.0 * 1.3, lB = FU * 1.0 * 1.32;
      o.aw = aw; o.bw = bw; o.ip = ip; o.hh = FU * .66 * 1.6;
      o.rows = b.pairs.map((p, i) => {
        x.font = `${b.mono ? 700 : 600} ${FU}px ${b.mono ? MONO : FONT}`; const A = wrapLines(x, plain(p[0]), aw - ip * 2);
        x.font = `800 ${FU}px ${FONT}`; const B = wrapLines(x, plain(p[1]), bw - ip * 2);
        x.font = `600 ${FU * .82}px ${FONT}`; const M = b.mine[i] ? wrapLines(x, 'You wrote: ' + plain(b.mine[i]), bw - ip * 2) : [];
        const hb = B.length * lB + M.length * FU * .82 * 1.3 + (M.length ? FU * .2 : 0);
        return { A, B, M, h: Math.max(A.length * lA, hb) + ip * 2 };
      });
      h = o.hh + o.rows.reduce((t, r) => t + r.h + FU * .35, 0);
    }
    else if (b.chips) { const cf = FU * (b.size || 1); x.font = `800 ${cf * .9}px ${FONT}`; let cx = 0, rows = 1; for (const c of b.chips) { const w = x.measureText(c[0]).width + cf * .9; if (cx + w > Wpx && cx > 0) { rows++; cx = 0; } cx += w + cf * .3; } h = rows * cf * 1.55 + FU * .2; }
    else if (b.bars) { h = b.bars.length * FU * 1.5 + FU * .2; }
    else if (b.draw) { h = b.h * (b.hk ? FU : 1); }
    else if (b.gap != null) { h = b.gap * FU; }
    o.y = y; o.h = h; out.push(o); y += h;
  }
  return { out, H: y };
}
function drawBoard(m, blocks, style = 'paper', align) {
  const { x, cv, t, k } = m.userData, W = cv.width, H = cv.height, S = BST[style] || BST.paper, pad = .26 * k;
  x.clearRect(0, 0, W, H);
  x.fillStyle = S.bg; x.strokeStyle = S.bd; x.lineWidth = .06 * k;
  x.beginPath(); x.roundRect(.03 * k, .03 * k, W - .06 * k, H - .06 * k, .16 * k); x.fill(); if (style !== 'screen') x.stroke();
  const Wpx = W - pad * 2;
  let FU = ST.FU * k, lay;
  for (let s = 1; s >= .5; s -= .05) { lay = blockLayout(x, blocks, Wpx, ST.FU * k * s, S, H - pad * 2); FU = ST.FU * k * s; if (lay.H <= H - pad * 2) break; }
  let y = pad + Math.max(0, (H - pad * 2 - lay.H) / (align === 'top' ? 1e9 : 2));
  const acc = S.acc();
  for (const o of lay.out) {
    const b = o.b, Y = y + o.y;
    x.textBaseline = 'middle'; x.textAlign = 'left';
    if (b.k != null) { x.fillStyle = acc; x.font = `800 ${o.px}px ${FONT}`; x.textAlign = b.center ? 'center' : 'left'; x.fillText(o.L[0], b.center ? W / 2 : pad, Y + o.px * .7); }
    else if (o.L && b.code == null) {
      const qx = b.quote != null ? FU * .8 : 0;
      if (b.quote != null) { x.fillStyle = acc; x.fillRect(pad, Y, FU * .22, o.L.length * o.px * 1.32); }
      x.fillStyle = b.note != null ? S.mute : b.color || S.ink; x.font = `${o.f} ${o.px}px ${FONT}`; x.textAlign = b.center ? 'center' : 'left';
      const lh = o.px * (b.h != null ? 1.2 : 1.32); o.L.forEach((l, i) => x.fillText(l, b.center ? W / 2 : pad + qx, Y + lh * (i + .5)));
    }
    else if (b.code != null) { x.fillStyle = '#17142B'; x.beginPath(); x.roundRect(pad, Y + FU * .15, Wpx, o.h - FU * .3, .1 * k); x.fill(); x.fillStyle = '#C6F432'; x.font = `700 ${o.px}px ${MONO}`; o.L.forEach((l, i) => x.fillText(l, pad + FU * .5, Y + FU * .45 + o.px * 1.3 * (i + .5))); }
    else if (b.big != null) { x.fillStyle = b.color || S.ink; x.font = `800 ${o.px}px ${HEADF}`; x.textAlign = 'center'; x.fillText(String(b.big), W / 2, Y + o.h / 2); }
    else if (b.emoji != null) { x.font = `${o.px}px ${EMO}`; x.textAlign = 'center'; const tk = String(b.emoji).split(' ').filter(Boolean), gap = o.px * 1.3; tk.forEach((e, i) => x.fillText(e, W / 2 + (i - (tk.length - 1) / 2) * gap, Y + o.h / 2)); }
    else if (b.facts) {
      b.facts.forEach((f, i) => {
        const X = pad + i * (o.w + o.gap); x.fillStyle = style === 'screen' ? 'rgba(255,255,255,.08)' : '#F1EFF9'; x.beginPath(); x.roundRect(X, Y, o.w, o.h - FU * .2, .12 * k); x.fill();
        x.fillStyle = style === 'screen' ? '#C6F432' : acc; x.font = `800 ${FU * 1.5}px ${HEADF}`; x.textAlign = 'center'; x.fillText(plain(f[0]), X + o.w / 2, Y + FU * 1.2);
        x.fillStyle = S.ink; x.font = `700 ${FU * .92}px ${FONT}`; o.cells[i].forEach((l, j) => x.fillText(l, X + o.w / 2, Y + FU * 2.4 + j * FU * .92 * 1.28));
      });
    }
    else if (b.rows) {
      let yy = Y; o.rows.forEach(r => { x.fillStyle = acc; x.font = `800 ${FU * .88}px ${FONT}`; r.A.forEach((l, j) => x.fillText(l, pad, yy + FU * .88 * 1.28 * (j + .5)));
        x.fillStyle = S.ink; x.font = `600 ${FU * .92}px ${FONT}`; r.B.forEach((l, j) => x.fillText(l, pad + o.aw, yy + FU * .92 * 1.3 * (j + .5)));
        yy += r.h; x.fillStyle = style === 'screen' ? 'rgba(255,255,255,.1)' : 'rgba(23,20,43,.08)'; x.fillRect(pad, yy - FU * .18, Wpx, 2); });
    }
    else if (b.pairs) {
      const ax = pad + o.aw, bx = ax + FU * 1.6, lA = FU * 1.3, lB = FU * 1.32, dark = style === 'screen';
      x.font = `800 ${FU * .66}px ${FONT}`; x.fillStyle = dark ? '#B9B3E8' : S.mute; x.fillText(plain(b.heads[0]).toUpperCase(), pad + o.ip, Y + o.hh * .45);
      x.fillStyle = acc; x.fillText(plain(b.heads[1]).toUpperCase(), bx + o.ip, Y + o.hh * .45);
      let yy = Y + o.hh;
      o.rows.forEach(r => {
        x.fillStyle = dark ? 'rgba(255,255,255,.07)' : '#F1EFF9'; x.beginPath(); x.roundRect(pad, yy, o.aw, r.h, .12 * k); x.fill();
        x.fillStyle = dark ? 'rgba(198,244,50,.13)' : '#EEF9D8'; x.beginPath(); x.roundRect(bx, yy, o.bw, r.h, .12 * k); x.fill();
        x.fillStyle = dark ? '#C9C4EC' : '#5C5878'; x.font = `${b.mono ? 700 : 600} ${FU}px ${b.mono ? MONO : FONT}`;
        const ya = yy + (r.h - r.A.length * lA) / 2; r.A.forEach((l, j) => x.fillText(l, pad + o.ip, ya + lA * (j + .5)));
        x.fillStyle = acc; x.font = `800 ${FU * 1.2}px ${FONT}`; x.textAlign = 'center'; x.fillText('→', ax + FU * .8, yy + r.h / 2); x.textAlign = 'left';
        x.fillStyle = dark ? '#FFFFFF' : S.ink; x.font = `800 ${FU}px ${FONT}`;
        r.B.forEach((l, j) => x.fillText(l, bx + o.ip, yy + o.ip + lB * (j + .5)));
        if (r.M.length) { x.fillStyle = dark ? '#B9B3E8' : S.mute; x.font = `600 ${FU * .82}px ${FONT}`; const y0 = yy + o.ip + r.B.length * lB + FU * .2; r.M.forEach((l, j) => x.fillText(l, bx + o.ip, y0 + FU * .82 * 1.3 * (j + .5))); }
        yy += r.h + FU * .35;
      });
    }
    else if (b.chips) {
      const FU0 = FU; { const FU = FU0 * (b.size || 1);
      x.font = `800 ${FU * .9}px ${FONT}`; let cx = 0, cy = Y;
      for (const c of b.chips) { const w = x.measureText(c[0]).width + FU * .9; if (cx + w > Wpx && cx > 0) { cy += FU * 1.55; cx = 0; }
        x.fillStyle = c[1] === 'hit' ? '#D8F5E9' : c[1] === 'miss' ? '#FDE1E6' : c[1] === 'on' ? '#C6F432' : style === 'screen' ? 'rgba(255,255,255,.12)' : '#EEEDF3';
        x.beginPath(); x.roundRect(pad + cx, cy + FU * .1, w, FU * 1.3, .1 * k); x.fill(); x.fillStyle = c[1] === 'hit' ? '#0B5E4E' : c[1] === 'miss' ? '#8A1F3B' : c[1] === 'on' ? '#141A02' : S.ink;
        x.textAlign = 'center'; x.fillText(c[0], pad + cx + w / 2, cy + FU * .76); cx += w + FU * .3; } }
    }
    else if (b.bars) {
      b.bars.forEach((r, i) => { const yy = Y + i * FU * 1.5; x.fillStyle = S.ink; x.font = `700 ${FU * .85}px ${FONT}`; x.textAlign = 'left'; x.fillText(plain(r[0]), pad, yy + FU * .6);
        x.fillStyle = 'rgba(23,20,43,.1)'; x.fillRect(pad, yy + FU * 1.05, Wpx, FU * .3); x.fillStyle = acc; x.fillRect(pad, yy + FU * 1.05, Wpx * r[1] / 100, FU * .3); x.textAlign = 'right'; x.fillText(r[1] + '%', W - pad, yy + FU * .6); });
    }
    else if (b.draw) b.draw(x, pad, Y, Wpx, o.h, FU, k, S);
  }
  t.needsUpdate = true;
}
const measureBlocks = (blocks, wU, FU) => { mctx.save(); const r = blockLayout(mctx, blocks, (wU - .52) * 100, FU * 100, BST.paper).H / 100 + .52; mctx.restore(); return r; };

/* ---- Turbo's speech bubble, typed word by word ---- */
function layWords(m, text, padU, tailU, up) {       // up: the tail is on the top edge (Turbo's strip), not the left
  const { x, k, cv } = m.userData, px = ST.FU * k, font = `700 ${px}px ${FONT}`; x.font = font;
  const maxW = cv.width - (padU * 2 + (up ? 0 : tailU)) * k, sp = x.measureText(' ').width, lh = px * 1.3, ws = [];
  let line = 0, cx = 0;
  for (const para of String(text).split('\n')) { for (const w of para.split(/\s+/).filter(Boolean)) { const ww = x.measureText(w).width; if (cx > 0 && cx + ww > maxW) { line++; cx = 0; } ws.push({ w, x: cx, line }); cx += ww + sp; } line++; cx = 0; }
  const top = (cv.height - (up ? tailU * k : 0) - line * lh) / 2 + lh / 2 + (up ? tailU * k : 0);
  for (const q of ws) { q.x += (padU + (up ? 0 : tailU)) * k; q.y = top + q.line * lh; }
  return { ws, font, n: line };
}
function drawBubble(m, lay, n, o = {}) {
  const { x, cv, t, k } = m.userData, W = cv.width, H = cv.height, up = o.tail === 'up', tl = o.tail && !up ? .22 * k : 0, tu = up ? .22 * k : 0;
  x.clearRect(0, 0, W, H);
  x.fillStyle = o.mood === 'ok' ? '#E8FBD0' : o.mood === 'bad' ? '#FFE3EA' : '#FFFFFF';
  x.beginPath(); x.roundRect(tl, tu, W - tl, H - tu, Math.min((H - tu) / 2, .3 * k)); x.fill();
  if (up) { const tx = W - (o.tailX ?? .9) * k; x.beginPath(); x.moveTo(tx - .3 * k, tu + 1); x.lineTo(tx + .12 * k, 0); x.lineTo(tx + .14 * k, tu + 1); x.closePath(); x.fill(); }   // points up at Turbo on the board's corner
  else if (o.tail) { x.beginPath(); x.moveTo(tl + 1, H - .62 * k); x.lineTo(0, H - .22 * k); x.lineTo(tl + .36 * k, H - .3 * k); x.closePath(); x.fill(); }
  if (o.dim) { x.fillStyle = 'rgba(255,255,255,.0)'; }
  x.fillStyle = o.mood === 'bad' ? '#7A1A34' : '#17142B'; x.font = lay.font; x.textAlign = 'left'; x.textBaseline = 'middle';
  for (let i = 0; i < Math.min(n, lay.ws.length); i++) { const q = lay.ws[i]; x.fillText(q.w, q.x, q.y); }
  t.needsUpdate = true;
}
const bubbleH = (text, wU, FU, tailU) => { mctx.font = `700 ${FU * 100}px ${FONT}`; let line = 0, cx = 0; const maxW = (wU - .44 - tailU) * 100, sp = mctx.measureText(' ').width;
  for (const para of String(text).split('\n')) { for (const w of para.split(/\s+/).filter(Boolean)) { const ww = mctx.measureText(w).width; if (cx > 0 && cx + ww > maxW) { line++; cx = 0; } cx += ww + sp; } line++; cx = 0; }
  return line * FU * 1.3 + .3; };
/* typewriter in step with the clip (same timing method as typeOut in drive.js) */
function typer(redraw, nWords, wordsList, sayText, speak) {
  let n = 0, fin = false, t0 = performance.now(), res, at = null, clock = true;
  const done = new Promise(r => res = r);
  const end = () => { if (fin) return; fin = true; n = nWords; redraw(n); res(); };
  const self = { done, get fin() { return fin; }, skip() { if (!fin) { Voice.stop(); end(); } }, tick() {
    if (fin) return; let m;
    if (at && !clock) { const s = Voice.time; m = 0; while (m < at.length && at[m] <= s + .04) m++; }
    else m = Math.floor((performance.now() - t0) / 55) + 1;
    m = Math.min(Math.max(m, 1), nWords); if (m !== n) { n = m; redraw(n); }
    if (clock && n >= nWords) end();
  } };
  if (reduced || !nWords) { end(); return self; }
  const c = speak !== false && Voice.say(sayText, why => { if (why === 'blocked') { clock = true; t0 = performance.now(); } else end(); });
  if (c) { clock = false; at = []; let off = 0; wordsList.forEach((w, i) => { if (c.c) { let j = 0; while (j + 1 < c.c.length && c.c[j + 1] <= off) j++; at.push(c.t[j]); } else at.push(c.d * i / nWords); off += w.length; }); }
  redraw(1);
  L3.typers.push(self);
  return self;
}

/* ---- the gauge (sliders and guesses): a speedometer on a board ---- */
function drawGauge(m, g) {
  const { x, cv, t, k } = m.userData, W = cv.width, H = cv.height, FU = ST.FU * k;
  x.clearRect(0, 0, W, H);
  x.fillStyle = '#141228'; x.beginPath(); x.roundRect(0, 0, W, H, .2 * k); x.fill();
  const cx = W / 2, cy = H * .5, R = Math.min(W * .36, H * .36), a0 = Math.PI * .8, a1 = Math.PI * 2.2;
  const ang = v => a0 + (a1 - a0) * (v - g.min) / (g.max - g.min);
  x.lineCap = 'round'; x.lineWidth = R * .16; x.strokeStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.arc(cx, cy, R, a0, a1); x.stroke();
  x.strokeStyle = g.moved ? '#C6F432' : '#8F8AAE'; x.beginPath(); x.arc(cx, cy, R, a0, ang(g.v)); x.stroke();
  for (let i = 0; i <= 10; i++) { const a = a0 + (a1 - a0) * i / 10; x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = .02 * k; x.beginPath(); x.moveTo(cx + Math.cos(a) * R * .74, cy + Math.sin(a) * R * .74); x.lineTo(cx + Math.cos(a) * R * .64, cy + Math.sin(a) * R * .64); x.stroke(); }
  const needle = (v, c, w) => { const a = ang(v); x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * R * .86, cy + Math.sin(a) * R * .86); x.stroke(); };
  if (g.ans != null) needle(g.ans, '#3BEA6A', .07 * k);
  needle(g.v, '#FF4D8D', .08 * k); x.fillStyle = '#FFFFFF'; x.beginPath(); x.arc(cx, cy, .1 * k, 0, 7); x.fill();
  x.fillStyle = '#FFFFFF'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `800 ${Math.min(R * .42, FU * 2.2)}px ${HEADF}`; x.fillText(g.label || (g.v + (g.unit || '')), cx, cy + R * .5);
  x.font = `700 ${FU * .72}px ${FONT}`; x.fillStyle = '#B9B3E8';
  x.fillText(String(g.minLabel ?? g.min), cx + Math.cos(a0) * R, cy + Math.sin(a0) * R + FU * 1.1); x.fillText(String(g.maxLabel ?? g.max), cx + Math.cos(a1) * R, cy + Math.sin(a1) * R + FU * 1.1);
  if (g.ans != null) { x.fillStyle = '#3BEA6A'; x.font = `800 ${FU * .8}px ${FONT}`; x.fillText('Real answer: ' + g.ans + (g.unit || ''), cx, H - FU * .6); }
  else if (!g.moved && !g.locked) { x.fillStyle = '#C6F432'; x.font = `700 ${FU * .72}px ${FONT}`; x.fillText(T.coarse ? 'Drag the needle' : 'Drag the needle, or use ← →', cx, H - FU * .6); }
  t.needsUpdate = true;
  g.geo = { cx: cx / W, cy: cy / H, a0, a1 };
}

/* ================= stage: rows laid out on a roadside gantry board, framed by the camera ================= */
const L3 = { on: false, typers: [], c: '#7C4DFF' };
let ST = null;
const anchor = new THREE.Group(); scene.add(anchor);
const STATION_AT = { 7: [0, 7.5], 14: [0, 10.5], 21: [0, 6], 28: [0, 7] };      // where the board stands in front of each review station
function setAnchorRoad(d) { const p = place(sPost(d) + 6, 0); anchor.position.set(p.x, 0, p.z); anchor.rotation.set(0, p.h + Math.PI, 0); anchor.quaternion.setFromEuler(anchor.rotation); anchor.updateMatrixWorld(true); }
function setAnchorStation(d) { const pos = V(), q = new THREE.Quaternion(), sc = V(); stations[d].m.decompose(pos, q, sc); anchor.position.copy(pos); anchor.quaternion.copy(q); anchor.updateMatrixWorld(true); }
function disposeTree(o) { o.traverse(c => { if (c.geometry) c.geometry.dispose(); if (c.material) { const ms = [].concat(c.material); ms.forEach(mm => { if (mm.map) mm.map.dispose(); mm.dispose(); }); } }); }
function clearStage() {
  if (!ST) return;
  for (const ty of L3.typers) ty.skip(); L3.typers = [];
  Voice.stop(); clearInterval(L3.timer); clearTimeout(L3.tmo); L3.timer = L3.tmo = 0;
  anchor.remove(ST.g); disposeTree(ST.g);
  FORM.hidden = true; FORM.innerHTML = ''; FORM.style.cssText = '';
  L3.key = null; L3.tapAny = null; hint('');
  ST = null;
}
const GAP = .16;
function stageNew(s, opts = {}) {
  clearStage();
  const P = portrait(), W = P ? 5.4 : (opts.wide ? 12 : 11);
  const g = new THREE.Group(); anchor.add(g);
  if (L3.stationDay) { const [ox, oz] = STATION_AT[L3.stationDay]; g.position.set(ox, 0, oz); }
  g.updateMatrixWorld(true);
  ST = { s, P, W, g, rows: [], taps: [], drags: [], FU: P ? .25 : .21, main: new THREE.Group(), head: new THREE.Group(), why: null, strip: null, noStrip: !!opts.noStrip, objs: [] };
  g.add(ST.main, ST.head);
  return ST;
}
function addRow(role, measure, build) { const r = { role, measure: typeof measure === 'number' ? () => measure : measure, build }; ST.rows.push(r); return r; }
function rectPx() { const P = portrait(), w = innerWidth, h = innerHeight; return P ? { x0: 4, y0: 60, x1: w - 4, y1: h - 80 } : { x0: 18, y0: 62, x1: w - 18, y1: h - 82 }; }
function layoutStage() {
  const { P } = ST, R = rectPx(), PADX = .22, PAD = .26, W0 = ST.W; let W = ST.W;
  if (!ST.noStrip) addStrip();
  const inner = ST.rows.filter(r => r.role !== 'strip'), strip = ST.rows.find(r => r.role === 'strip');
  let FU = ST.FU, hs, hi;
  const meas = () => { hi = inner.map(r => r.measure(FU)); hs = strip ? strip.measure(FU) : 0; return hs + (strip ? GAP : 0) + hi.reduce((a, b) => a + b, 0) + GAP * Math.max(0, hi.length - 1) + PAD * 2; };
  const SW = { 7: 5, 14: 4, 21: 2.5, 28: 6 }[L3.stationDay], XW = !P && SW ? 2.6 + SW + .3 : 0;     // room for the station beside the board
  const fitPPU = H => Math.min((R.x1 - R.x0) / (W + PADX * 2 + .6 + XW), (R.y1 - R.y0) / (H + .4 + perchH() * .92));      // Turbo on the corner is part of the picture
  let H = meas(); const tgt = P ? 16.5 : 18.5;
  const tune = () => { FU = clamp(tgt / fitPPU(H), ST.FU0 * .82, ST.FU0 * 1.5); ST.FU = FU; H = meas(); };
  ST.FU0 = FU; tune();
  if (!P && !XW) for (let it = 0; it < 3; it++) {      // wide screens: a wider board, so tall screens don't shrink the text
    const w2 = clamp((H + .4 + perchH() * .92) * (R.x1 - R.x0) / (R.y1 - R.y0) * .9 - PADX * 2 - .6, W0, 17);
    if (Math.abs(w2 - W) < .4) break; W = ST.W = w2; H = meas(); tune();
  }
  const boardB = 0;      // Turbo's strip is now inside the board, at the top
  // review games on a wide screen: the board stands beside its station, so the ramp / cones / light / screen stay in view
  const side = !P && SW ? W / 2 + PADX + 2.6 + SW / 2 : 0;
  const sg = L3.stationDay === 21 ? -1 : 1;     // the traffic light stands by the road: its board goes over the road, away from the trees
  if (side) { const [ox, oz] = STATION_AT[L3.stationDay]; ST.g.position.set(ox - side * sg, 0, oz); ST.g.updateMatrixWorld(true);
    const kp = ST.g.localToWorld(V(0, 0, -8)); L3.kartPark = { x: kp.x, z: kp.z, h: worldYaw() }; car.x = kp.x; car.z = kp.z; car.h = L3.kartPark.h; L3.kartOut = false; ++L3.kTok; }     // the kart waits behind the board, far enough back that it doesn't peek out under it
  // the gantry: posts, a top beam and the dark backboard everything is mounted on
  const BB = []; const mat = new THREE.MeshLambertMaterial({ color: '#24213D' }), steel = new THREE.MeshLambertMaterial({ color: '#4A4668' });
  const board = new THREE.Mesh(new THREE.BoxGeometry(W + PADX * 2, H - boardB, .22), mat); board.position.set(0, boardB + (H - boardB) / 2, -.16); BB.push(board);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(W + PADX * 2 + .7, .28, .34), steel); beam.position.set(0, H + .14, -.16); BB.push(beam);
  for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.11, .14, H + .3, 8), steel); p.position.set(sx * (W / 2 + PADX + .2), (H + .3) / 2, -.16); BB.push(p); }
  const trim = new THREE.Mesh(new THREE.BoxGeometry(W + PADX * 2, .05, .05), new THREE.MeshBasicMaterial({ color: L3.c, toneMapped: false })); trim.position.set(0, H - .02, -.03); BB.push(trim);
  for (const o of BB) ST.g.add(o);
  let y = H - PAD;
  if (strip) { y -= hs; strip.y = y; strip.h = hs; strip.build(y, hs, FU); y -= GAP; }
  inner.forEach((r, i) => { y -= hi[i]; r.y = y; r.h = hi[i]; r.build(y, hi[i], FU); y -= GAP; });
  perchTurbo(W, H, PADX);
  const mainRows = inner.filter(r => r.role === 'main');
  if (mainRows.length) ST.mainRect = { y0: Math.min(...mainRows.map(r => r.y)), y1: Math.max(...mainRows.map(r => r.y + r.h)) };
  ST.H = H; ST.boardB = boardB;
  ST.bounds = { x0: side && sg < 0 ? -side - SW / 2 - .3 : -W / 2 - PADX - .3, x1: side && sg > 0 ? side + SW / 2 + .3 : W / 2 + PADX + .3, y0: -.05, y1: Math.max(H + .06 + perchH() * .92, side ? (L3.stationDay === 28 ? 6.6 : 4.4) : 0) + .3 }; frameCam(ST.bounds);
}
function frameCam(b) {
  const P = portrait(), R = rectPx(), fov = P ? 50 : 40;
  const W = b.x1 - b.x0, H = b.y1 - b.y0, c = V((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 0), dir = V(0, .1, 1).normalize();
  const t = Math.tan(fov * Math.PI / 360), asp = innerWidth / innerHeight;
  const d = Math.max(H / 2 / t * (innerHeight / (R.y1 - R.y0)), W / 2 / (t * asp) * (innerWidth / (R.x1 - R.x0)));
  LC.pos.copy(ST.g.localToWorld(c.clone().addScaledVector(dir, d))); LC.look.copy(ST.g.localToWorld(c.clone()));
  LC.fov = fov; LC.ox = innerWidth / 2 - (R.x0 + R.x1) / 2; LC.oy = innerHeight / 2 - (R.y0 + R.y1) / 2;
  ST.ppu = Math.min((R.x1 - R.x0) / W, (R.y1 - R.y0) / H);
}
const own = (o, parent) => { (parent || ST.main).add(o); return o; };
function tap(obj, fn) { ST.taps.push({ obj, fn }); }
function worldYaw() { const q = new THREE.Quaternion(); ST.g.getWorldQuaternion(q); return new THREE.Euler().setFromQuaternion(q, 'YXZ').y; }
function placeTurbo(x, h, zoff = .55, turn = .28, y = 0) {
  const sc = h / 2.06; turbo.visible = true; turbo.scale.setScalar(sc); turbo.userData.lessonScale = sc;
  turbo.position.copy(ST.g.localToWorld(V(x, y, zoff))); turbo.rotation.y = worldYaw() + turn;
  turbo.userData.perch = turbo.position.clone(); turbo.userData.perchRy = turbo.rotation.y;
}
/* Turbo sits on the top-right corner of the board, peeking down at the question (owner: not bottom-left) */
const perchH = () => ST.P ? 1.1 : 1.35;
function perchTurbo(W, H, PADX) { const th = perchH(); placeTurbo(W / 2 + PADX - th * .5, th, .32, -.38, H + .06); }
/* a right / wrong answer: Turbo hops for joy or shakes his head. Several paints in one tap = one reaction, and a wrong one wins */
let reactQ = null;
function turboReact(ok) {
  if (reactQ) { reactQ.ok = reactQ.ok && ok; return; }
  reactQ = { ok }; setTimeout(() => {
    const r = reactQ; reactQ = null; const u = turbo.userData; if (!ST || !u.perch || reduced) return;
    const p = u.perch.clone(), ry = u.perchRy, sc = u.lessonScale || 1;
    u.mood = r.ok ? 'happy' : 'oops';
    if (r.ok) tween(520, k => { turbo.position.y = p.y + Math.abs(Math.sin(k * Math.PI * 2)) * .45 * (1 - k * .4); const q = Math.sin(k * Math.PI * 2) * .1; turbo.scale.set(sc * (1 + q * .3), sc * (1 - Math.abs(q) * .4), sc * (1 + q * .3)); }, () => { turbo.position.y = p.y; turbo.scale.setScalar(sc); });
    else tween(560, k => { turbo.rotation.y = ry + Math.sin(k * Math.PI * 5) * .42 * (1 - k); }, () => { turbo.rotation.y = ry; });
  }, 0);
}

/* ---- rows ---- */
function header(kicker, text, o = {}) {
  const h = { kicker, text, tone: '' };
  addRow('head', FU => {
    const texts = o.texts || [text]; const lines = Math.max(...texts.map(tx => nLines(plain(tx), ST.W - .52, FU * 1.1, 800)));
    return Math.max(o.minH || 0, (kicker || o.kick ? FU * .66 * 1.45 : 0) + Math.min(lines, 6) * FU * 1.1 * 1.22 + .4);
  }, (y, hh) => { const m = plane(ST.W, hh); m.position.set(0, y + hh / 2, 0); own(m, ST.head); h.m = m; drawHeader(m, h.kicker, h.text, h.tone); });
  h.set = (k2, t2, tone) => { h.kicker = k2; h.text = t2; h.tone = tone || ''; if (h.m) drawHeader(h.m, k2, t2, tone); };
  return h;
}
/* items: [{ text, sub, num, arrow }]. cfg: { cols, lanes, lr, onTap(i), keys } */
function panels(items, cfg = {}) {
  const n = items.length, hd = { items, objs: [], st: items.map(() => '') };
  const cols = () => {
    if (cfg.cols) return cfg.cols;
    const short = items.every(o => plain(o.text).length <= 18 && !o.sub);
    if (ST.P) return n >= 4 && short ? 2 : 1;
    return n <= 3 ? n : n === 4 ? 2 : 3;
  };
  items.forEach((o, i) => { if (o.num === undefined && cfg.nums !== false) o.num = i + 1; });
  addRow('main', FU => { const c = cols(), pw = (ST.W - (c - 1) * GAP) / c; hd.ph = Math.max(...items.map(o => panelH(o, pw, FU))); const r = Math.ceil(n / c); return r * hd.ph + (r - 1) * GAP; },
    (y, hh) => {
      const c = cols(), pw = (ST.W - (c - 1) * GAP) / c, rows = Math.ceil(n / c);
      items.forEach((o, i) => {
        const r = Math.floor(i / c), cc = i % c, inRow = Math.min(c, n - r * c), x0 = -((inRow - 1) * (pw + GAP)) / 2;
        const m = plane(pw, hd.ph); m.position.set(x0 + cc * (pw + GAP), y + hh - hd.ph / 2 - r * (hd.ph + GAP), .02); own(m);
        drawPanel(m, o, ''); hd.objs.push(m); if (cfg.onTap) tap(m, () => cfg.onTap(i));
      });
      hd.rect = { y0: y, y1: y + hh, rows };
    });
  hd.paint = (i, st) => { hd.st[i] = st; if (st === 'right' || st === 'wrong') turboReact(st === 'right'); if (hd.objs[i]) { drawPanel(hd.objs[i], items[i], st); if (st && st !== 'dim' && !reduced) { const m = hd.objs[i]; tween(220, k => m.scale.setScalar(1 + Math.sin(k * Math.PI) * .05)); } } };
  hd.text = (i, t2, sub) => { items[i].text = t2; if (sub !== undefined) items[i].sub = sub; hd.paint(i, hd.st[i]); };
  hd.all = st => items.forEach((_, i) => hd.paint(i, st));
  if (cfg.keys !== false && cfg.onTap) addKeys(k => { const i = +k - 1; if (k >= '1' && k <= '9' && i < n) { cfg.onTap(i); return true; } });
  if (cfg.lr && cfg.onTap) addKeys((k, e) => { if (e.key === 'ArrowLeft') { cfg.onTap(0); return true; } if (e.key === 'ArrowRight') { cfg.onTap(1); return true; } });
  return hd;
}
function board(h, style = 'paper', o = {}) {
  const hd = { blocks: o.blocks || [], style };
  addRow(o.role || 'main', FU => typeof h === 'function' ? h(FU) : h, (y, hh) => {
    const w = o.w ? o.w * ST.W : ST.W; const m = plane(w, hh); m.position.set(o.x || 0, y + hh / 2, .03); own(m, o.role === 'head' ? ST.head : ST.main); hd.m = m; hd.y = y; hd.h = hh;
    if (o.onTap) tap(m, () => o.onTap()); if (hd.blocks.length) drawBoard(m, hd.blocks, hd.style, o.align);
  });
  hd.draw = (blocks, style2) => { hd.blocks = blocks; if (style2) hd.style = style2; if (hd.m) drawBoard(hd.m, blocks, hd.style, o.align); };
  hd.pop = () => { if (hd.m && !reduced) { const m = hd.m; tween(260, k => m.scale.setScalar(.94 + .06 * Math.sin(k * Math.PI / 2))); } };
  return hd;
}
/* written answers: a cork notice board with paper; real text fields sit on the paper (kept on it while the camera moves) */
function form(h, html) {
  const hd = {};
  FORM.innerHTML = html; FORM.hidden = true;
  addRow('main', FU => typeof h === 'function' ? h(FU) : h, (y, hh) => {
    const W = ST.W, cork = new THREE.Mesh(new THREE.BoxGeometry(W, hh, .12), new THREE.MeshLambertMaterial({ color: '#B8834F' })); cork.position.set(0, y + hh / 2, -.02); own(cork);
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(W - .24, hh - .24), new THREE.MeshBasicMaterial({ color: '#FFFDF7', toneMapped: false })); paper.position.set(0, y + hh / 2, .045); own(paper);
    for (const sx of [-1, 1]) { const pin = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), new THREE.MeshLambertMaterial({ color: sx < 0 ? '#E8356F' : '#5B4BFF' })); pin.position.set(sx * (W / 2 - .28), y + hh - .2, .09); own(pin); }
    ST.form = { x0: -W / 2 + .14, x1: W / 2 - .14, y0: y + .14, y1: y + hh - .14 };
    FORM.hidden = false;
  });
  hd.el = FORM;
  return hd;
}
function gauge(g, o = {}) {
  const hd = { g };
  addRow('main', FU => o.h ? o.h(FU) : FU * (ST.P ? 11 : 12), (y, hh) => {
    const w = Math.min(ST.W, hh * 1.7), m = plane(w, hh); m.position.set(0, y + hh / 2, .03); own(m); hd.m = m; drawGauge(m, g);
    ST.drags.push({ obj: m, fn: uv => { if (g.locked) return; const gx = uv.x - g.geo.cx, gy = (1 - uv.y) - g.geo.cy; let a = Math.atan2(gy * hh, gx * w); if (a < g.geo.a0 - .3) a += Math.PI * 2; const f = clamp((a - g.geo.a0) / (g.geo.a1 - g.geo.a0), 0, 1); set(Math.round(g.min + f * (g.max - g.min))); } });
  });
  const set = v => { v = clamp(v, g.min, g.max); const ch = v !== g.v || !g.moved; g.v = v; g.moved = true; if (ch) { o.onChange && o.onChange(v); drawGauge(hd.m, g); sfx('tick'); } };
  addKeys((k, e) => { if (g.locked) return; const st = e.shiftKey ? Math.max(1, Math.round((g.max - g.min) / 10)) : 1; if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { set(g.v - st); return true; } if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { set(g.v + st); return true; } });
  hd.set = set; hd.redraw = () => drawGauge(hd.m, g);
  return hd;
}
/* Turbo's chat (info / wrap): Turbo on the left, bubbles stacked on the right, newest at the bottom next to his face */
function chat(lines, o = {}) {
  const hd = { lines: lines.map(l => ({ html: l, text: plain(l) })), shown: 0 };
  const geo = FU => { const P = ST.P, tw = 0, bw = P ? ST.W : Math.min(8.4, ST.W); return { tw, bw, hs: hd.lines.map(l => bubbleH(l.text, bw, FU, 0)) }; };     // Turbo sits on the board's corner (perchTurbo), so the bubbles get the full width
  addRow('chat', FU => {
    const g = geo(FU), cap = ST.P ? FU * 22 : FU * 17;
    let best = 0; for (let i = 0; i < g.hs.length; i++) { let s = 0; for (let j = i; j < g.hs.length; j++) { s += g.hs[j] + (j > i ? GAP : 0); if (s > cap) break; best = Math.max(best, s); } }
    hd.areaH = Math.max(best, g.hs[0] || 0, o.minH ? o.minH(FU) : 0); return hd.areaH;
  }, (y, hh, FU) => {
    const g = geo(FU);
    hd.y = y; hd.top = y + hh; hd.bx = 0;
    hd.ms = hd.lines.map((l, i) => { const m = plane(g.bw, g.hs[i]); m.visible = false; own(m); m.userData.lay = layWords(m, l.text, .22, 0); return m; });
  });
  hd.restack = (anim) => {
    let yy = hd.y;
    for (let j = hd.shown - 1; j >= 0; j--) {
      const m = hd.ms[j], hh = m.userData.h, ty = yy + hh / 2, vis = yy + hh <= hd.top + .01;
      yy += hh + GAP;
      if (!m.visible) { m.position.set(hd.bx, ty, .05); m.visible = vis; if (vis && !reduced) tween(220, k => m.scale.setScalar(.9 + .1 * k)); continue; }
      if (!vis) { m.visible = false; continue; }
      const y0 = m.position.y; if (anim && !reduced) tween(240, k => { m.position.y = lerp(y0, ty, easeInOut(k)); }); else m.position.y = ty;
    }
  };
  hd.play = (onDone, onStep) => {     // talkSeq: each line typed in turn, then onDone
    let i = 0, cur = null, fin = false;
    const finish = () => { if (fin) return; fin = true; onDone && onDone(); };
    const step = () => {
      if (fin || !ST || ST.chatHd !== hd) return;
      if (i >= hd.lines.length) return finish();
      const j = i++, m = hd.ms[j], lay = m.userData.lay;
      if (j > 0) drawBubble(hd.ms[j - 1], hd.ms[j - 1].userData.lay, 1e9, {});
      hd.shown = j + 1; hd.restack(true); onStep && onStep(j);
      turbo.userData.wave = 1.5;
      cur = typer(n => drawBubble(m, lay, n, {}), lay.ws.length, lay.ws.map(q => q.w), hd.lines[j].html, true);
      cur.done.then(() => setTimeout(step, reduced ? 0 : 280));
    };
    step();
    return { get busy() { return !fin; }, tapSkip() { if (cur) cur.skip(); },
      skipAll() { if (fin) return; i = hd.lines.length; if (cur) cur.skip(); Voice.stop(); hd.ms.forEach(m => drawBubble(m, m.userData.lay, 1e9, {})); hd.shown = hd.lines.length; hd.restack(false); onStep && onStep(hd.lines.length - 1); finish(); } };
  };
  ST.chatHd = hd;
  return hd;
}
/* the strip at the bottom: Turbo on the road + his bubble (the guide line and feedback) */
function addStrip() {
  const hd = {};
  addRow('strip', FU => FU * (ST.s && ST.s.guide ? 2.1 : 1.3) + .52, (y, hh, FU) => {      // at the TOP of the board: the bubble hangs from Turbo on the corner above it
    const W = ST.W; hd.bw = Math.min(W, ST.P ? W : Math.max(7, W * .72)); hd.bh = hh; hd.bx = W / 2 - hd.bw / 2; hd.top = y + hh; hd.FU = FU; hd.ready = true;
    if (hd.pending) hd.say(...hd.pending);
  });
  hd.say = (text, mood, voiceText, quiet) => {
    if (!hd.ready) { hd.pending = [text, mood, voiceText, quiet]; return; }
    if (hd.ty) hd.ty.skip();
    turbo.userData.mood = mood === 'ok' ? 'happy' : mood === 'bad' ? 'oops' : null;
    if (hd.m) { ST.g.remove(hd.m); disposeTree(hd.m); hd.m = null; }
    if (!text) return;
    const t2 = plain(text);
    mctx.font = `700 ${hd.FU * 100}px ${FONT}`; const one = Math.max(...t2.split('\n').map(l => mctx.measureText(l).width)) / 100 + .5;
    const bw = clamp(one, 2.6, hd.bw), bh = bubbleH(t2, bw, hd.FU, 0) + .22, bx = ST.W / 2 - bw / 2;      // as wide as the line, right under Turbo; a long line may hang a little lower
    hd.m = plane(bw, bh); hd.m.position.set(bx, hd.top - bh / 2, .3); ST.g.add(hd.m);
    const lay = layWords(hd.m, t2, .22, .22, true), tx = (ST.W / 2 + .22 - perchH() * .5) - (bx - bw / 2);   // tail under Turbo
    hd.m.userData.tailX = bw - tx;
    turbo.userData.wave = 1.2;
    const bm = hd.m; hd.ty = typer(n => drawBubble(bm, lay, n, { tail: 'up', tailX: bm.userData.tailX, mood }), lay.ws.length, lay.ws.map(q => q.w), voiceText || text, !quiet);
    if (!reduced) tween(200, k => hd.m.scale.setScalar(.92 + .08 * k));
  };
  ST.strip = hd;
}
function say(text, mood, voiceText, quiet) { if (ST && ST.strip) ST.strip.say(text, mood, voiceText, quiet); }
/* the why box: covers the answers (main rows) when "Why?" is on */
function whyToggle(html) {
  if (!ST.mainRect) return false;
  if (!ST.why) {
    const r = ST.mainRect, m = plane(ST.W, Math.max(r.y1 - r.y0, ST.FU * 8)); m.position.set(0, r.y0 + (r.y1 - r.y0) / 2, .2); ST.g.add(m); ST.why = m; m.visible = false;
    drawBoard(m, [{ k: 'Why' }, ...htmlBlocks(html)], 'why');
  }
  const on = !ST.why.visible; ST.why.visible = on; ST.main.visible = !on; FORM.style.visibility = on ? 'hidden' : '';
  return on;
}
const htmlBlocks = html => String(html).split(/<\/p>\s*/i).map(p => p.replace(/<p[^>]*>/i, '').trim()).filter(Boolean).flatMap(p => /^<ol>/i.test(p) ? [{ list: p.split(/<li>/i).slice(1).map(x => x.replace(/<\/li>|<\/ol>/gi, '')) }] : [{ p }]);

/* ---- keys, bottom buttons ---- */
const keyFns = [];
function addKeys(fn) { keyFns.push(fn); }
function bar(btns) {
  const el = $('l3-bar');
  el.innerHTML = btns.map((b, i) => b.own ? `<div class="l3-own">${b.own}</div>` : `<button class="l3b ${b.cls || ''}" data-i="${i}"${b.disabled ? ' disabled' : ''}>${b.label}${b.kbd && !T.coarse ? `<kbd>${b.kbd}</kbd>` : ''}</button>`).join('');
  el.querySelectorAll('button[data-i]').forEach(x => x.onclick = () => { if (x.disabled) return; T.audioInit(); btns[+x.dataset.i].fn(); });
  L3.btns = btns;
}
const mainBtn = () => $('l3-bar').querySelector('.l3b.main');
function hint(t) { const h = $('l3-hint'); h.textContent = t || ''; h.classList.toggle('on', !!t); }
/* events for the server, same kinds and shapes as drive.js log() so admin data looks the same */
function log(kind, data, screen) { L3.events.push({ kind, screen: screen || (L3.screens[L3.i] && L3.screens[L3.i].id) || ('s' + L3.i), data }); }
const dimOf = track => track === 'think' ? 'voice' : track === 'motivation' ? 'motivation' : 'strategy';
const DIM = s => s.dim || dimOf(L3.track);
const cid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
function addPts(n) { if (!n) return; L3.pts += n; $('l3-pts').textContent = L3.pts; }
function next() { sfx('tap'); Voice.stop(); L3.i++; render(); }
function kartHome() {
  if (!L3.kartOut) return; L3.kartOut = false;
  const h = L3.stationDay && L3.kartPark || L3.home, x0 = car.x, z0 = car.z, h0 = car.h;
  const tok = ++L3.kTok;
  tween(reduced ? 1 : 380, k => { if (tok !== L3.kTok) return; const e = easeInOut(k); car.x = lerp(x0, h.x, e); car.z = lerp(z0, h.z, e); car.h = h0 + Math.atan2(Math.sin(h.h - h0), Math.cos(h.h - h0)) * e; car.vf = -(1 - k) * 4; }, () => { car.vf = 0; });
}
/* drive the kart into the lane of the picked exit (lane x in board units, -1..1) */
function kartLane(f) {
  return;      // owner (Dec 2026): the kart no longer drives to the picked answer; the sign stamps ✓ / ✗ and Turbo reacts (turboReact)
  if (!ST) return;
  const tgt = ST.g.localToWorld(V(f * Math.min(2.6, ST.W * .38), 0, -1.8)), x0 = car.x, z0 = car.z, h0 = car.h, h1 = Math.atan2(tgt.x - x0, tgt.z - z0);
  L3.kartOut = true; T.audioInit(); const tok = ++L3.kTok;
  tween(reduced ? 1 : 720, k => { if (tok !== L3.kTok) return; const e = easeInOut(k); car.x = lerp(x0, tgt.x, e); car.z = lerp(z0, tgt.z, e); car.h = h0 + Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)) * Math.min(1, k * 2.2); car.steer = Math.sin(k * Math.PI) * clamp(f, -1, 1) * .8; car.vf = Math.sin(k * Math.PI) * 9; }, () => { if (tok === L3.kTok) { car.vf = 0; car.steer = 0; } });
}

/* the context every screen gets (like the `a` object in drive.js) */
function ctx(s) {
  const a = {
    s, get P() { return ST.P; }, data: L3.data, memo: L3.memo, header, panels, board, form, gauge, chat, say, addPts, next, bar, hint,
    done(o = {}) { if (o.noStrip) ST.noStrip = true; layoutStage(); if (!ST.noStrip && s.guide && !o.noGuide) say(s.guide, '', null, false); },
    cont(label, ready, before) { bar([{ label: label || 'Continue', cls: 'main', kbd: 'Enter', disabled: ready === false, fn: () => { if (before && before() === false) return; next(); } }]); },
    check(fn) { bar([{ label: 'Check', cls: 'main', kbd: 'Enter', disabled: true, fn }]); },
    ready(v) { const b = mainBtn(); if (b) b.disabled = v === false; },
    feedback(ok, msg, why, soft) {
      sfx(ok ? 'correct' : soft ? 'softbad' : 'wrong'); buzz(ok ? 20 : 40);
      say(msg, ok ? 'ok' : 'bad');
      let on = false;
      bar([{ label: 'Why?', cls: 'ghost', fn: () => { on = whyToggle(why); const b = $('l3-bar').querySelector('.ghost'); if (b) b.textContent = on ? 'Hide why' : 'Why?'; } }, { label: 'Continue', cls: 'main ok', kbd: 'Enter', fn: next }]);
    },
    tapAny(fn) { L3.tapAny = fn; }
  };
  return a;
}
const buzz = ms => { try { navigator.vibrate?.(ms); } catch {} };

/* ================= the screens ================= */
const R3 = {};
const laterBlocks = s => {
  const b = [];
  if (s.facts) b.push({ facts: s.facts });
  if (s.pairs) b.push({ pairs: s.pairs, mine: L3.data.rewrites || [], heads: [s.pairLabel || 'Stuck thought', s.pairRight || 'Growth version, with a next step'], mono: !!s.pairMono });
  if (s.note) b.push({ note: s.note });
  return b.length ? b : null;
};
function curveDraw(steps) {
  return { h: 6.2, hk: true, draw: (x, X, Y, Wd, Hd, FU, k) => {
    const sx = Wd / 320, sy = Hd / 150, P = (px, py) => [X + px * sx, Y + py * sy];
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 3; x.beginPath(); x.moveTo(...P(44, 125)); x.lineTo(...P(305, 125)); x.moveTo(...P(44, 15)); x.lineTo(...P(44, 125)); x.stroke();
    x.fillStyle = '#B9B3E8'; x.font = `800 ${FU * .62}px ${FONT}`; x.textAlign = 'right'; x.fillText('100%', ...P(40, 22)); x.fillText('time →', ...P(305, 142));
    const on = c => steps.includes(c);
    x.lineWidth = 5; x.lineCap = 'round';
    if (on('c1')) { x.strokeStyle = '#FF5C8A'; x.beginPath(); x.moveTo(...P(46, 18)); x.bezierCurveTo(...P(58, 70), ...P(70, 88), ...P(96, 96)); x.stroke(); }
    if (on('c2')) { x.strokeStyle = '#A99BFF'; x.beginPath(); x.moveTo(...P(96, 96)); x.bezierCurveTo(...P(150, 104), ...P(230, 108), ...P(302, 111)); x.stroke(); }
    x.textAlign = 'left'; x.font = `900 ${FU * .66}px ${FONT}`;
    if (on('c3')) { x.fillStyle = '#FF5C8A'; x.beginPath(); x.arc(...P(96, 96), 6, 0, 7); x.fill(); x.fillText('most of it gone in a day', ...P(104, 84)); }
    if (on('c4')) { x.fillStyle = '#A99BFF'; x.textAlign = 'right'; x.fillText('then slower', ...P(300, 98)); }
    if (on('c5')) { x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText('Ebbinghaus, 1885 🧪', ...P(170, 40)); }
    if (on('c6')) { x.textAlign = 'center'; x.font = `${FU * 1.2}px ${EMO}`; x.fillText('🧠↘️', ...P(210, 66)); }
  } };
}
R3.info = (s, a) => {
  const lines = (s.body || []).slice(); if (s.guide) lines.push(s.guide);
  const later = laterBlocks(s), label = s.cta || 'Continue';
  a.header(s.kicker, s.title || '');
  let vis = null;
  const laterAll = later && (s.pairs || !s.visual || s.visual === 'curve' ? later : [{ emoji: s.visual[s.visual.length - 1] }, ...later]);   // what the board shows at the end
  if (s.visual || later) vis = a.board(FU => Math.max(s.visual ? FU * (a.P ? 6.4 : 7.2) : 0, later ? measureBlocks(laterAll, ST.W, FU) : 0), 'screen');
  const ch = a.chat(lines);
  a.done({ noStrip: true });
  const curSteps = [['c1', 'c3'], ['c2', 'c4'], ['c5'], ['c6']];
  const visAt = i => {
    if (!vis || !s.visual) return;
    if (s.visual === 'curve') { vis.draw([curveDraw(curSteps.slice(0, Math.min(i, 3) + 1).flat())]); return; }
    let k = Math.min(i, s.visual.length - 1); while (k > 0 && s.visual[k] == null) k--;
    if (vis.k === k) return; vis.k = k; vis.draw([{ emoji: s.visual[k] }]); vis.pop();
  };
  if (vis && !s.visual && later) vis.draw([{ note: ' ' }]);
  const showLater = () => { if (later && vis) { vis.draw(laterAll); vis.pop(); } const b = mainBtn(); if (b) b.innerHTML = label + (T.coarse ? '' : '<kbd>Enter</kbd>'); };
  const t = ch.play(showLater, visAt);
  bar([{ label: lines.length > 1 ? 'Skip ▸▸' : label, cls: 'main', kbd: 'Enter', fn: () => { if (t.busy) { t.skipAll(); return; } next(); } }]);
  a.tapAny(() => t.tapSkip());
};
R3.wrap = (s, a) => {
  a.header(`Day ${L3.d} · ${COURSE_T(L3.d)}`, `Day ${L3.d} done`, {});
  const ch = a.chat(s.lines || []);
  a.done({ noStrip: true });
  turbo.userData.mood = 'happy';
  finish();
  setTimeout(() => { if (ST && ST.chatHd === ch) ch.play(); }, 700);
};
R3.quiz = (s, a) => {
  let pickI = -1; const t0 = Date.now();
  a.header(s.kicker, s.q);
  const pn = a.panels(s.opts.map(o => ({ text: o[0] })), { lanes: true, onTap: i => { if (L3.locked) return; if (pickI === i) { go(); return; } pickI = i; sfx('tap'); pn.all(''); pn.paint(i, 'pick'); a.ready(true); } });
  a.done();
  a.check(() => go());
  const go = () => {
    if (pickI < 0 || L3.locked) return; L3.locked = true;
    const o = s.opts[pickI], ok = !!o[1];
    s.opts.forEach((x, i) => pn.paint(i, x[1] ? 'right' : i === pickI ? 'wrong' : 'dim'));
    kartLane(s.opts.length > 1 ? lerp(-1, 1, pickI / (s.opts.length - 1)) : 0);
    L3.combo = ok ? (L3.combo || 0) + 1 : 0;
    if (ok) addPts(10 + (L3.combo >= 2 ? 5 : 0));
    log('attempt', { dim: DIM(s), pick: pickI, correct: ok, first: true, ms: Date.now() - t0, review: !!s.review, from: s.from || L3.d });
    const right = s.opts.find(x => x[1]);
    const praise = ['Exactly.', 'Nailed it.', 'Yes!', 'Spot on.'][Math.floor(Math.random() * 4)];
    a.feedback(ok, ok ? (L3.combo >= 2 ? '🔥 ' + L3.combo + ' in a row! +5 bonus.' : praise) : 'Not quite. Tap Why? to see it.',
      '<p><b>' + (ok ? 'Your answer' : 'Why not') + ':</b> ' + o[2] + '</p>' + (ok ? '' : '<p><b>Best answer:</b> ' + right[0] + '. ' + right[2] + '</p>') + '<p>' + s.why + '</p>');
  };
};
R3.bet = (s, a) => {
  let pickI = -1, b = 0; const t0 = Date.now();
  a.header(s.kicker || 'Bet on it', s.q);
  const pn = a.panels(s.opts.map(o => ({ text: o[0] })), { lanes: true, onTap: i => { if (L3.locked) return; pickI = i; sfx('tap'); pn.all(''); pn.paint(i, 'pick'); a.ready(b > 0); if (!b) say('How sure are you? Bet your points.', ''); } });
  const BETS = [[1, 'Not sure', '5'], [2, 'Pretty sure', '10'], [3, 'Certain', '15']];
  const bp = a.panels(BETS.map(x => ({ text: x[1], sub: 'bet ' + x[2], num: 'ABC'[x[0] - 1], center: false })), { cols: 3, keys: false, onTap: i => { if (L3.locked) return; b = i + 1; sfx('tap'); bp.all(''); bp.paint(i, 'pick'); a.ready(pickI >= 0); } });
  addKeys(k => { const i = 'abc'.indexOf(k.toLowerCase()); if (i >= 0) { bp.objs.length && !L3.locked && (b = i + 1, sfx('tap'), bp.all(''), bp.paint(i, 'pick'), a.ready(pickI >= 0)); return true; } });
  a.done();
  a.check(() => {
    if (pickI < 0 || !b || L3.locked) return; L3.locked = true;
    const o = s.opts[pickI], ok = !!o[1];
    s.opts.forEach((x, i) => pn.paint(i, x[1] ? 'right' : i === pickI ? 'wrong' : 'dim')); BETS.forEach((_, i) => bp.paint(i, i === b - 1 ? (ok ? 'right' : 'wrong') : 'dim'));
    kartLane(lerp(-1, 1, pickI / Math.max(1, s.opts.length - 1)));
    if (ok) addPts(b * 5);
    log('attempt', { dim: DIM(s), pick: pickI, correct: ok, bet: b, first: true, ms: Date.now() - t0, from: L3.d });
    const right = s.opts.find(x => x[1]);
    a.feedback(ok, ok ? (b === 3 ? 'Yes! Bold and right.' : 'Yes!') : 'Not quite. Tap Why? to see it.', '<p><b>' + (ok ? 'Your answer' : 'Why not') + ':</b> ' + o[2] + '</p>' + (ok ? '' : '<p><b>Best answer:</b> ' + right[0] + '. ' + right[2] + '</p>')
      + '<p>' + (ok ? (b === 1 ? 'You were right but unsure. Trust yourself a bit more.' : 'Your confidence matched your answer.') : (b === 3 ? 'You were certain and wrong. Feeling sure isn’t the same as being right.' : 'Low bet, so low loss. Knowing when you’re unsure is a skill.')) + '</p><p>' + s.why + '</p>');
  });
};
R3.poll = (s, a) => {
  let v = -1;
  a.header(s.kicker || 'Predict', s.q);
  const pn = a.panels(s.opts.map(o => ({ text: o })), { lanes: true, onTap: i => { v = i; sfx('tap'); pn.all(''); pn.paint(i, 'pick'); a.ready(true); } });
  a.done();
  a.cont(s.btn || 'Lock it in', false, () => { L3.data[s.key] = v; log('predict', { key: s.key, pick: v, text: s.opts[v] }); kartLane(lerp(-1, 1, v / Math.max(1, s.opts.length - 1))); });
};
R3.multi = (s, a) => {
  const on = new Set();
  a.header(s.kicker, s.q + (s.text ? '\n' + plain(s.text) : ''));
  const pn = a.panels(s.opts.map((o, i) => ({ text: o, sub: i === s.none ? 'Clears the others' : null })), { onTap: i => {
    sfx('tap'); const was = on.has(i);
    if (s.none != null && i === s.none) on.clear(); else if (s.none != null) on.delete(s.none);
    was ? on.delete(i) : on.add(i);
    s.opts.forEach((_, j) => pn.paint(j, on.has(j) ? 'on' : ''));
    a.ready(on.size >= (s.min || 1));
  } });
  a.done();
  a.cont(s.btn || 'Continue', false, () => { const picked = [...on].sort((x, y) => x - y).map(i => s.opts[i]); L3.data[s.key] = picked; if (s.memo) L3.memo[s.key] = picked; log(s.logKind || 'study', { key: s.key, picked }); });
};
R3.multiSelect = (s, a) => {
  const on = new Set(), t0 = Date.now();
  a.header(s.kicker || 'Pick all that apply', s.q);
  const pn = a.panels(s.opts.map(o => ({ text: o[0] })), { onTap: i => { if (L3.locked) return; sfx('tap'); on.has(i) ? on.delete(i) : on.add(i); pn.paint(i, on.has(i) ? 'on' : ''); a.ready(on.size > 0); } });
  a.done();
  a.check(() => {
    if (L3.locked) return; L3.locked = true;
    let good = 0, bad = 0;
    s.opts.forEach((o, i) => { if (o[1]) { pn.paint(i, on.has(i) ? 'right' : 'miss'); if (on.has(i)) good++; } else if (on.has(i)) { pn.paint(i, 'wrong'); bad++; } else pn.paint(i, 'dim'); });
    const need = s.opts.filter(o => o[1]).length, ok = good === need && bad === 0;
    addPts(Math.max(0, good * 4 - bad * 2));
    log('attempt', { dim: DIM(s), correct: ok, good, bad, need, first: true, ms: Date.now() - t0, from: L3.d });
    a.feedback(ok, ok ? 'All of them. Nailed it.' : good + ' of ' + need + ' found' + (bad ? ', ' + bad + ' extra.' : '.'), s.opts.map(o => '<p><b>' + (o[1] ? '✓' : '✗') + '</b> ' + o[0] + ': ' + o[2] + '</p>').join('') + (s.why ? '<p>' + s.why + '</p>' : ''), !ok);
  });
};
R3.commit = (s, a) => {
  let val = '';
  a.header(s.kicker || 'Commit', s.q);
  const pn = a.panels(s.opts.map(o => ({ text: o })), { onTap: i => { sfx('tap'); val = s.opts[i]; const own = $('l3-own'); if (own) own.value = ''; pn.all(''); pn.paint(i, 'pick'); upd(); } });
  a.done();
  const save = { label: 'Save my plan', cls: 'main', kbd: 'Enter', disabled: true, fn: () => { const own = $('l3-own'), text = own.value.trim() || val; L3.memo['plan_d' + L3.d] = text; log('plan', { key: s.key, text, own: !!own.value.trim(), words: words(text) }); addPts(10); sfx('select'); next(); } };
  bar([{ own: '<input id="l3-own" type="text" placeholder="Or write your own: If …, then I’ll …" autocomplete="off" aria-label="Or write your own plan">' }, save]);
  const own = $('l3-own');
  const upd = () => { const b = mainBtn(); if (b) b.disabled = !(words(own.value) >= 4 || (!!val && !own.value.trim())); };
  own.oninput = () => { if (own.value.trim()) { val = ''; pn.all(''); } upd(); };
};
/* two-sided cards one at a time (tf, swipe, sort, lightning): the card on the sign, the two sides are lanes left and right */
function sidesGame(a, cfg) {
  const hd = a.header(cfg.kicker, cfg.first, { texts: cfg.texts, kick: true });
  const pn = a.panels(cfg.labels.map(l => ({ text: l, center: true })), { lr: true, cols: 2, nums: false, onTap: i => cfg.pick(i) });
  return { hd, pn };
}
R3.tf = (s, a) => {
  const labs = s.labels || ['True', 'False'], n = s.items.length; let k = 0, right = 0, busy = false; const t0 = Date.now();
  const { hd, pn } = sidesGame(a, { kicker: (s.kicker || 'True or false?') + ' · 1 of ' + n, first: s.items[0][0], texts: s.items.map(x => x[0] + ' ' + x[2]), labels: labs, pick: i => decide(i) });
  a.done(); bar([]);
  const show = () => { busy = false; pn.all(''); hd.set((s.kicker || 'True or false?') + ' · ' + (k + 1) + ' of ' + n, s.items[k][0]); bar([]); kartHome(); };
  const decide = i => {
    if (busy) return; busy = true; const it = s.items[k], ok = (i === 0) === !!it[1];
    if (ok) { right++; sfx('softok'); } else sfx('softbad');
    pn.paint(it[1] ? 0 : 1, 'right'); if (!ok) pn.paint(i, 'wrong');
    kartLane(i ? 1 : -1);
    hd.set(ok ? 'Right.' : 'Nope.', it[0] + '\n' + plain(it[2]), ok ? 'ok' : 'bad');
    say(ok ? 'Yes!' : 'Not quite.', ok ? 'ok' : 'bad');
    bar([{ label: k < n - 1 ? 'Next' : 'Continue', cls: 'main', kbd: 'Enter', fn: () => { k++; if (k < n) { sfx('tap'); show(); return; } addPts(right * 4); log('attempt', { dim: DIM(s), correct: right >= n - 1, score: right, of: n, first: true, ms: Date.now() - t0, from: L3.d }); if (s.key) L3.data[s.key] = right; if (s.vs == null) return next(); result(); } }]);
  };
  const result = () => {
    const g = L3.data[s.vs], m = s.msgs || {};
    clearStage(); const st = stageNew(s), b = ctx(s);
    b.header(s.resultKicker || 'Your result', s.resultTitle || 'Your guess vs your score');
    b.board(FU => FU * 9, 'paper', { blocks: [{ facts: [[(g ?? '–') + ' / ' + n, 'your guess'], [right + ' / ' + n, 'your score']] }, { p: g == null ? '' : g > right ? (m.over || 'You guessed higher than you scored.') : g === right ? (m.same || 'Your guess was spot on.') : (m.under || 'You did better than you guessed.') }] });
    b.done({ noGuide: true }); say(s.resultGuide || '', ''); b.cont();
  };
};
R3.swipe = (s, a) => {
  const cards = s.cards, n = cards.length; let k = 0, right = 0, busy = false; const res = [];
  const { hd, pn } = sidesGame(a, { kicker: (s.kicker || 'Swipe it') + ' · 1 / ' + n, first: cards[0][0], texts: [s.title, ...cards.map(c => c[0] + ' ' + c[2])], labels: s.sides, pick: i => decide(i) });
  a.done(); bar([]); hint(T.coarse ? 'Tap a side, or swipe the sign' : 'Click a side');
  ST.swipe = dx => decide(dx > 0 ? 1 : 0);
  const decide = side => {
    if (busy) return; busy = true; const c = cards[k], ok = side === c[1];
    if (ok) { right++; sfx('softok'); } else sfx('softbad');
    res.push([c, side, ok]);
    pn.paint(c[1], 'right'); if (!ok) pn.paint(side, 'wrong'); kartLane(side ? 1 : -1);
    hd.set(ok ? '✓ ' + s.sides[c[1]] : '✗ It’s ' + s.sides[c[1]], c[0] + '\n' + plain(c[2]), ok ? 'ok' : 'bad');
    k++;
    L3.tmo = setTimeout(() => { if (!ST) return; if (k < n) { busy = false; pn.all(''); hd.set((s.kicker || 'Swipe it') + ' · ' + (k + 1) + ' / ' + n, cards[k][0]); kartHome(); } else done(); }, reduced ? 600 : 1700);
  };
  const done = () => {
    hint(''); addPts(right * 3);
    log('sort', { swipe: true, right, of: n, picks: res.map(r => r[1]) });
    log('attempt', { dim: DIM(s), correct: right >= n - 1, score: right, of: n, first: true, from: L3.d });
    hd.set('Sorted', right + ' / ' + n + ' sorted right', right >= n - 1 ? 'ok' : '');
    a.feedback(right >= n - 1, right === n ? 'All ' + n + ' right.' : right + ' of ' + n + ' right.', res.map(([c, side, ok]) => '<p>' + (ok ? '✓' : '✗') + ' <b>' + s.sides[c[1]] + ':</b> ' + c[0] + ' ' + c[2] + '</p>').join(''), true);
  };
};
R3.sort = (s, a) => {
  const items = s.fromPick ? (L3.data[s.fromPick] || []).map(t => [t]) : s.items;
  if (!items || !items.length) { L3.i++; return render(); }
  let k = 0; const picks = {};
  const labs = s.labels.map(l => l[1]);
  const { hd, pn } = sidesGame(a, { kicker: (s.kicker || 'Sort them') + ' · 1 of ' + items.length, first: items[0][0], texts: [s.title + ' ' + (s.text || ''), ...items.map(x => x[0] + ' ' + (x[2] || ''))], labels: labs, pick: i => decide(i) });
  a.done(); bar([]);
  say(plain(s.text || s.guide || ''), '', s.guide);
  let busy = false;
  const decide = i => {
    if (busy) return; busy = true; picks[k] = s.labels[i][0]; sfx('tap'); pn.paint(i, 'pick'); kartLane(i ? 1 : -1);
    if (s.judge !== false) { const ok = picks[k] === items[k][1]; pn.paint(s.labels.findIndex(l => l[0] === items[k][1]), 'right'); if (!ok) pn.paint(i, 'wrong'); hd.set(ok ? 'Right.' : 'Not quite.', items[k][0] + '\n' + plain(items[k][2] || ''), ok ? 'ok' : 'bad'); }
    k++;
    L3.tmo = setTimeout(() => {
      if (!ST) return;
      if (k < items.length) { busy = false; pn.all(''); hd.set((s.kicker || 'Sort them') + ' · ' + (k + 1) + ' of ' + items.length, items[k][0]); kartHome(); return; }
      const out = items.map((it, j) => ({ text: it[0], v: picks[j] }));
      if (s.judge === false) log('sort', { items: out }); else log('sort', { right: out.filter((o, j) => o.v === items[j][1]).length, of: items.length, picks });
      L3.data[s.key || 'sorted'] = out; addPts(s.judge === false ? (s.pts || 10) : out.filter((o, j) => o.v === items[j][1]).length * 2);
      hd.set('Done', s.judge === false ? 'All sorted. No score here.' : 'All sorted.', 'ok'); a.cont(s.btn || 'Done');
    }, s.judge === false ? 650 : 1600);
  };
};
R3.lightning = (s, a) => {
  const secs = s.secs || 30, items = shuffle(s.items), labs = s.labels || ['True', 'False'];
  let k = 0, right = 0, combo = 0, best = 0, left = secs, live = false; const miss = [];
  const { hd, pn } = sidesGame(a, { kicker: s.kicker || '⚡ Lightning round', first: s.title + '\n' + plain(s.text || secs + ' seconds. Go fast, go with your gut.'), texts: [s.title + ' ' + (s.text || ''), ...items.map(x => x[0])], labels: labs, pick: i => live && answer(i === 0) });
  a.done();
  bar([{ label: 'I’m ready', cls: 'main', kbd: 'Enter', fn: () => { sfx('go'); start(); } }]);
  const top = () => '⏱ ' + left + 's · ✓ ' + right + (combo >= 2 ? ' · 🔥 ×' + combo : '');
  const show = () => { pn.all(''); hd.set(top(), items[k % items.length][0]); };
  const start = () => { live = true; bar([]); show(); L3.timer = setInterval(() => { left--; if (!ST) return clearInterval(L3.timer); hd.set(top(), items[k % items.length][0], left <= 5 ? 'bad' : ''); if (left <= 5) sfx('tick'); if (left <= 0) end(); }, 1000); };
  const answer = v => {
    const it = items[k % items.length], ok = v === !!it[1];
    if (ok) { right++; combo++; best = Math.max(best, combo); sfx('softok'); } else { combo = 0; sfx('softbad'); miss.push(it); }
    pn.paint(v ? 0 : 1, ok ? 'right' : 'wrong'); k++;
    if (k >= items.length) return end();
    setTimeout(() => { if (live && ST) show(); }, 160);
  };
  const end = () => {
    if (!live) return; live = false; clearInterval(L3.timer);
    addPts(right * 3 + best * 2);
    log('game', { game: 'lightning', right, answered: k, of: items.length, best, secs });
    log('attempt', { dim: s.dim || 'strategy', correct: right >= Math.ceil(items.length * .75), score: right, of: items.length, first: true, from: L3.d });
    pn.all('dim');
    hd.set(s.kicker || '⚡ Lightning round', (k >= items.length ? 'Cleared! ⚡' : 'Time’s up!') + '\n' + right + ' / ' + k + ' right · 🔥 best streak ' + best, 'ok');
    say(best >= 4 ? '🔥 ' + Math.min(best, 15) + ' in a row! +5 bonus.' : right >= k - 1 ? 'Nailed it.' : 'Nice work!', 'ok');
    const why = miss.length ? '<p><b>Missed:</b></p>' + miss.map(it => '<p>' + (it[1] ? labs[0] : labs[1]) + ': ' + it[0] + ' ' + it[2] + '</p>').join('') : '<p>Zero mistakes. Big brain energy. 🧠</p>';
    let on = false;
    bar([{ label: miss.length ? 'See misses' : 'Why?', cls: 'ghost', fn: () => { on = whyToggle(why); } }, { label: 'Continue', cls: 'main ok', kbd: 'Enter', fn: next }]);
  };
};
R3.drill = (s, a) => {
  const its = s.items, n = its.length, t0 = Date.now(); let k = 0, right = 0, busy = false;
  const hd = a.header((s.kicker ? plain(s.kicker) + ' · ' : '') + '1 of ' + n, its[0][0], { texts: [s.title, ...its.map(x => x[0] + ' is ' + x[1])] });
  const pn = a.panels(s.opts.map(o => ({ text: o, mono: true, big: true, center: true })), { cols: Math.min(s.opts.length, a.P ? 2 : 4), onTap: i => pick(i) });
  a.done(); bar([]);
  say(plain(s.title) + (s.text ? ' ' + plain(s.text) : ''), '', s.guide);
  const show = () => { pn.all(''); hd.set((s.kicker ? plain(s.kicker) + ' · ' : '') + (k + 1) + ' of ' + n, its[k][0]); busy = false; };
  const pick = i => {
    if (busy) return; busy = true; const it = its[k], ok = s.opts[i] === it[1];
    if (ok) { right++; sfx('softok'); } else sfx('softbad');
    pn.paint(i, ok ? 'right' : 'wrong'); if (!ok) { pn.paint(s.opts.indexOf(it[1]), 'right'); hd.set('Not quite', plain(it[0]) + ' is ' + it[1] + '.', 'bad'); }
    setTimeout(() => { if (!ST) return; k++; if (k < n) show(); else end(); }, ok ? 350 : 1100);
  };
  const end = () => {
    const secs = Math.round((Date.now() - t0) / 1000);
    L3.data.drill = Object.assign({}, L3.data.drill, { [s.set]: { right, n, secs } }); addPts(right); log('practice', { key: 'drill', set: s.set, right, of: n, secs });
    pn.all('dim'); hd.set('Round done', right + ' / ' + n + ' right · ' + secs + 's' + (s.end ? '\n' + plain(s.end) : ''), 'ok');
    say('Nice work!', 'ok'); a.cont();
  };
};
R3.rank = (s, a) => {
  const order = shuffle(s.items.map((_, i) => i)); if (order.every((v, i) => v === i)) order.reverse();
  const picked = [];
  a.header(s.kicker || 'Rank it', s.q + '\n' + plain(s.ends ? '⬆ ' + s.ends[0] + ' first, ' + s.ends[1] + ' last.' : ''));
  const pn = a.panels(order.map(i => ({ text: s.items[i][0], num: '·' })), { onTap: j => { if (L3.locked) return; const i = order[j], p = picked.indexOf(i); sfx('tap'); if (p >= 0) picked.splice(p); else picked.push(i); draw(); } });
  a.done();
  const draw = () => { order.forEach((i, j) => { const p = picked.indexOf(i); pn.items[j].num = p < 0 ? '·' : String(p + 1); pn.paint(j, p < 0 ? '' : 'pick'); }); a.ready(picked.length === s.items.length); };
  hint(s.hint || 'Tap them from best to worst. Tap again to undo.');
  a.check(() => {
    if (L3.locked) return; L3.locked = true; hint('');
    const exact = picked.every((v, i) => v === i), close = picked.filter((v, i) => Math.abs(v - i) <= 1).length;
    order.forEach((i, j) => pn.paint(j, picked.indexOf(i) === i ? 'right' : 'wrong'));
    addPts(exact ? 20 : close * 2);
    log('attempt', { dim: DIM(s), correct: exact, picked, first: true, from: L3.d });
    a.feedback(exact, exact ? 'Perfect order.' : 'Close, but not quite.', '<p><b>Best order:</b></p><ol>' + s.items.map(x => '<li>' + x[0] + (x[1] ? ': ' + x[1] : '') + '</li>').join('') + '</ol>' + (s.why ? '<p>' + s.why + '</p>' : ''), true);
  });
};
R3.match = (s, a) => {
  const n = s.pairs.length, R2 = shuffle(s.pairs.map((_, i) => i)); let sel = null, done = 0, mistakes = 0; const used = new Set();
  a.header(s.kicker || 'Match them', s.title || 'Match each one to its partner');
  const items = []; s.pairs.forEach((p, i) => { items.push({ text: p[0], num: 'ABCDEFGH'[i] }); items.push({ text: s.pairs[R2[i]][1], num: String(i + 1) }); });
  const pn = a.panels(items, { cols: 2, keys: false, onTap: j => { const i = Math.floor(j / 2); j % 2 ? right(i) : left(i); } });
  addKeys(k => { const L = 'abcdefgh'.indexOf(k.toLowerCase()); if (L >= 0 && L < n) { left(L); return true; } const r = +k - 1; if (k >= '1' && k <= '9' && r < n) { right(r); return true; } });
  a.done(); bar([]); hint('Tap one on the left, then its match on the right.');
  const left = i => { if (used.has('l' + i)) return; sfx('tap'); if (sel != null && !used.has('l' + sel)) pn.paint(sel * 2, ''); sel = i; pn.paint(i * 2, 'pick'); };
  const right = r => {
    if (used.has('r' + r)) return; if (sel == null) { hint('Pick one on the left first.'); return; }
    if (R2[r] === sel) {
      sfx('softok'); used.add('l' + sel); used.add('r' + r); pn.paint(sel * 2, 'right'); pn.paint(r * 2 + 1, 'right'); done++; sel = null;
      if (done === n) { addPts(Math.max(4, n * 4 - mistakes * 2)); log('attempt', { dim: DIM(s), correct: mistakes <= 1, mistakes, of: n, first: true, from: L3.d }); hint(''); say(mistakes ? 'Yes!' : 'Spot on.', 'ok'); a.cont(); }
    } else { mistakes++; sfx('softbad'); pn.paint(r * 2 + 1, 'wrong'); setTimeout(() => { if (ST && !used.has('r' + r)) pn.paint(r * 2 + 1, ''); }, 450); hint('Not that one. Try again.'); }
  };
};
R3.blanks = (s, a) => {
  const w0 = shuffle(s.answers.concat(s.bank || [])), fv = s.answers.map(() => null);
  const sent = () => plain(s.text).replace(/\{(\d+)\}/g, (m, k) => fv[+k] == null ? '_____' : '[' + w0[fv[+k]] + ']');
  const hd = a.header(s.kicker || 'Fill the blanks', sent(), { texts: [plain(s.text).replace(/\{(\d+)\}/g, (m, k) => '[' + s.answers[+k] + ' → ' + s.answers[+k] + ']')] });
  const pn = a.panels(w0.map(w => ({ text: w, center: true })), { cols: a.P ? 2 : 4, onTap: j => { if (L3.locked || fv.includes(j)) return; const k = fv.indexOf(null); if (k < 0) return; sfx('tap'); fv[k] = j; draw(); } });
  a.done();
  const draw = () => { hd.set(s.kicker || 'Fill the blanks', sent()); w0.forEach((_, j) => pn.paint(j, fv.includes(j) ? 'dim' : '')); const b = mainBtn(); if (b) b.disabled = !fv.every(v => v != null); };
  bar([{ label: '↺ Undo', cls: 'ghost', fn: () => { if (L3.locked) return; const k = fv.map(v => v != null).lastIndexOf(true); if (k >= 0) { fv[k] = null; sfx('tap'); draw(); } } }, { label: 'Check', cls: 'main', kbd: 'Enter', disabled: true, fn: () => {
    if (L3.locked || !fv.every(v => v != null)) return; L3.locked = true;
    let n = 0; const out = plain(s.text).replace(/\{(\d+)\}/g, (m, k) => { const ok = w0[fv[+k]] === s.answers[+k]; if (ok) n++; return ok ? '[' + s.answers[+k] + ' ✓]' : '[' + w0[fv[+k]] + ' → ' + s.answers[+k] + ']'; });
    hd.set(n === s.answers.length ? 'Every blank right' : n + ' of ' + s.answers.length + ' right', out, n === s.answers.length ? 'ok' : 'bad');
    addPts(n * 4); log('attempt', { dim: DIM(s), correct: n === s.answers.length, score: n, of: s.answers.length, first: true, from: L3.d }); a.feedback(n === s.answers.length, n === s.answers.length ? 'Every blank right.' : n + ' of ' + s.answers.length + ' right.', '<p>' + s.why + '</p>', true);
  } }]);
  hint('Tap a word to fill the next blank.');
};
R3.slider = (s, a) => {
  const v0 = s.value != null ? s.value : Math.round((s.min + s.max) / 2);
  a.header(s.kicker || 'Predict', s.q);
  const g = { min: s.min, max: s.max, v: v0, unit: s.unit || '', minLabel: s.minLabel, maxLabel: s.maxLabel };
  a.gauge(g, { onChange: () => a.ready(true) });
  a.done();
  a.cont(s.btn || 'Lock in my guess', !s.mustMove, () => { L3.data[s.key] = g.v; log(s.logKind || 'predict', { key: s.key, value: g.v }); if (s.memo) L3.memo[s.key] = g.v; });
};
R3.predict = (s, a) => R3.slider(Object.assign({ min: 0, max: 12, value: 6, key: 'predict', memo: true }, s), a);
R3.estimate = (s, a) => {
  const v0 = s.value != null ? s.value : Math.round((s.min + s.max) / 2);
  const hd = a.header(s.kicker || 'Guess the number', s.q, { texts: [s.q, s.why] });
  const g = { min: s.min, max: s.max, v: v0, unit: s.unit || '', minLabel: s.min + (s.unit || ''), maxLabel: s.max + (s.unit || '') };
  const gg = a.gauge(g, { onChange: () => a.ready(true) });
  a.done();
  a.check(() => {
    if (g.locked) return; g.locked = true;
    const off = Math.abs(g.v - s.answer), span = s.max - s.min, ok = off <= span * .1;
    addPts(Math.max(0, Math.round(15 * (1 - off / (span * .5)))));
    log('attempt', { dim: DIM(s), correct: ok, guess: g.v, answer: s.answer, first: true, from: L3.d });
    g.ans = s.answer; gg.redraw();
    hd.set('Your guess ' + g.v + (s.unit || '') + ' · real answer ' + s.answer + (s.unit || ''), s.why, ok ? 'ok' : 'bad');
    a.feedback(ok, ok ? 'Spot on.' : 'Not quite. Tap Why? to see it.', '<p>Your guess: ' + g.v + (s.unit || '') + '. The real answer: ' + s.answer + (s.unit || '') + '.</p><p>' + s.why + '</p>', true);
  });
};
R3.scenarioSlider = (s, a) => {
  const n = s.count || 16, max = s.max || 24, order = s.order || [5, 12, 0, 9, 3, 14, 7, 1, 10, 15, 4, 8, 13, 2, 11, 6];
  a.header(s.kicker || 'The puzzle', s.title + '\n' + (s.body || []).map(plain).join(' '));
  let k = 0;
  const files = a.board(FU => FU * (a.P ? 6 : 6.4), 'paper', { blocks: [] });
  const drawFiles = () => files.draw([{ fill: .78, draw: (x, X, Y, Wd, Hd, FU) => {
    const ship = s.shape === 'planks', cols = ship ? n : 8, rows = ship ? 1 : Math.ceil(n / 8), gap = FU * .18, w = (Wd - gap * (cols - 1)) / cols, h = ship ? Hd * .42 : (Hd - FU * 1.6 - gap) / rows;
    if (ship) {          // a hull shape (wide deck, narrow keel) with the planks inside it; the count sits below, clear of the hull
      const hh = Hd - FU * 1.5, top = Y + hh * .06, bot = Y + hh, inset = Math.min(Wd * .08, hh * .45);
      x.save(); x.beginPath(); x.moveTo(X, top); x.lineTo(X + Wd, top); x.lineTo(X + Wd - inset, bot); x.lineTo(X + inset, bot); x.closePath();
      x.fillStyle = '#3E2612'; x.fill(); x.clip();
      for (let i = 0; i < n; i++) { const nu = order.indexOf(i) < k; x.fillStyle = nu ? '#F2D7A6' : '#7A4A22'; x.fillRect(X + i * (w + gap), top, w, bot - top); }
      x.restore();
    } else for (let i = 0; i < n; i++) { const r = Math.floor(i / cols), c = i % cols, nu = order.indexOf(i) < k; x.fillStyle = nu ? '#F2D7A6' : '#7A4A22'; x.beginPath(); x.roundRect(X + c * (w + gap), Y + r * (h + gap), w, h, FU * .12); x.fill(); }
    x.fillStyle = '#17142B'; x.font = `800 ${FU * .9}px ${FONT}`; x.textAlign = 'center'; x.fillText(fill(s.unit, { k, n }), X + Wd / 2, Y + Hd - FU * .55);
  } }, { note: s.note || '' }]);
  const g = { min: 0, max, v: 0, unit: '', minLabel: s.left || 'Launch', maxLabel: s.right || '2 years', label: '0' };
  a.gauge(g, { h: FU => FU * (a.P ? 8.5 : 9), onChange: v => { k = Math.round(n * v / max); g.label = fill(s.unit, { k, n }).split(' ')[0] + ' / ' + n; drawFiles(); if (k === n && !ST.sliderDone) { ST.sliderDone = true; say(s.end, 'ok', s.endGuide); a.ready(true); } } });
  a.done(); drawFiles();
  a.cont('Continue', false);
};
R3.theseus = R3.scenarioSlider;
R3.scale = (s, a) => {
  const ans = {}; let k = 0;
  const hd = a.header((s.kicker || 'About you') + ' · 1 of ' + s.items.length, s.items[0][0], { texts: s.items.map(x => x[0]) });
  const pn = a.panels(s.options.map(o => ({ text: o, center: true })), { cols: a.P ? 1 : s.options.length, onTap: i => { if (busy) return; busy = true; ans[k] = i + 1; sfx('tap'); pn.all(''); pn.paint(i, 'pick'); kartLane(lerp(-1, 1, i / (s.options.length - 1))); setTimeout(() => { if (!ST) return; k++; if (k < s.items.length) { busy = false; pn.all(''); hd.set((s.kicker || 'About you') + ' · ' + (k + 1) + ' of ' + s.items.length, s.items[k][0]); kartHome(); } else { a.ready(true); hd.set(s.kicker || 'About you', 'All ' + s.items.length + ' answered. Thanks!', 'ok'); } }, reduced ? 100 : 520); } });
  let busy = false;
  a.done();
  say(plain(s.title) + ' ' + plain(s.text), '', s.text);
  a.cont('Continue', false, () => { log('scale', { scale: s.scale, raw: s.items.map((_, i) => ans[i]), reverse: s.items.map(it => !!it[1]), points: s.options.length }); L3.memo.scales = Object.assign({}, L3.memo.scales, { [s.scale]: true }); });
};
R3.memorize = (s, a) => {
  const secs = s.secs || 30, min = s.minSecs || 15; let t = secs;
  const hd = a.header('⏱ ' + secs + ' seconds left', s.title);
  const bd = a.board(FU => FU * (a.P ? 11 : 8.5), 'paper', { blocks: [] });
  const draw = blur => bd.draw([{ chips: s.words.map(w => [blur ? '•••' : w, blur ? '' : 'on']), size: 1.5 }, { note: s.text || 'You have ' + secs + ' seconds. You can continue after ' + (secs - min) + '.' }]);
  a.done(); draw(false);
  a.cont(s.btn || 'I’ve got them', false, () => { clearInterval(L3.timer); L3.data[s.key || 'memAt'] = Date.now(); });
  L3.timer = setInterval(() => { t--; if (!ST) return clearInterval(L3.timer); hd.set(t > 0 ? '⏱ ' + t + ' seconds left' : 'Time’s up', s.title, t <= 5 ? 'bad' : ''); if (t <= secs - min) a.ready(true); if (t <= 0) { clearInterval(L3.timer); draw(true); } }, 1000);
};
R3.recall = (s, a) => {
  a.header(s.kicker || 'Memory test', s.title);
  const f = a.form(FU => FU * (a.P ? 12 : 9.5), `<div class="lab">${esc(plain(s.text || 'Press Enter after each one. Order doesn’t matter.'))}</div>
    <div class="row"><input id="l3-ri" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Keyword"><button class="addb" id="l3-radd">Add</button></div><div class="chips" id="l3-found" aria-live="polite"></div>`);
  a.done();
  const ri = $('l3-ri'), got = new Set(), tried = new Set();
  const add = () => { const w = ri.value.trim().toLowerCase(); ri.value = ''; if (!w || tried.has(w)) return; tried.add(w); const hit = s.words.includes(w); if (hit) { got.add(w); sfx('softok'); } else sfx('softbad');
    $('l3-found').insertAdjacentHTML('beforeend', `<span class="${hit ? 'hit' : 'miss'}">${esc(w)}</span>`); a.ready(tried.size > 0); ri.focus(); };
  ri.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (ri.value.trim()) add(); else if (tried.size) mainBtn()?.click(); } };
  $('l3-radd').onclick = add;
  a.cont(s.btn || 'That’s all I remember', false, () => { L3.data.got = [...got]; const mins = L3.data.memAt ? Math.max(1, Math.round((Date.now() - L3.data.memAt) / 60000)) : null; const d1 = T.doneAt ? T.doneAt(1) : null;
    log('recall', { key: s.key, got: L3.data.got, n: got.size, tried: tried.size, mins, sinceDay1: s.key === 'd7' && d1 ? Math.round((Date.now() - d1) / 60000) : null }); if (s.key === 'd1') L3.memo.recall = { n: got.size, mins: mins || 5 }; });
  focusSoon(ri);
};
const focusSoon = el => { if (matchMedia('(hover:hover)').matches) setTimeout(() => el && el.focus({ preventScroll: true }), 500); };
R3.recallResult = (s, a) => {
  const got = L3.data.got || [], n = got.length, total = s.words.length, missed = s.words.filter(w => !got.includes(w));
  addPts(n * 2);
  let blocks;
  if (s.compare) {
    const m = memoGet(), before = m.recall ? m.recall.n : null, guess = m.predict;
    blocks = [{ big: n + ' / ' + total }, { p: 'remembered today, with no review since Day 1', center: true }, { facts: [[before ?? '–', 'on Day 1, minutes after learning'], [guess ?? '–', 'your guess for today'], [n, 'today, with no review']] },
      { p: guess == null ? '' : n > guess ? 'You beat your own guess.' : n === guess ? 'Your guess was spot on.' : 'You remembered fewer than you guessed. Most people overestimate. That’s why a review plan beats a feeling.' }, missed.length ? { note: 'You missed: ' + missed.join(', ') } : null];
  } else {
    const mins = L3.data.memAt ? Math.max(1, Math.round((Date.now() - L3.data.memAt) / 60000)) : 5;
    blocks = [{ big: n + ' / ' + total }, { p: 'remembered after about ' + plural(mins, 'minute'), center: true },
      { p: n >= 10 ? 'Strong start. The curve says most of these will still fade without a review.' : n >= 6 ? 'You’ve already lost some, just minutes later. That’s the curve at work.' : 'Most are already gone, just minutes later. That’s exactly what Ebbinghaus found.' },
      missed.length ? { note: 'You missed: ' + missed.join(', ') } : null, { p: 'Your guess for Day 7: ' + (L3.data.predict ?? '–') + ' of ' + total + '. We’ll test you then.', bold: true }];
  }
  a.header('Your result', 'Memory check');
  a.board(FU => measureBlocks(blocks, ST.W, FU), 'paper', { blocks });
  a.done({ noGuide: true });
  say('+' + n * 2 + ' points for recall.', 'ok', 'Nice recall!');
  a.cont();
};
R3.curve = (s, a) => {
  const pts = [[0, '0', 100], [1, '20 min', 58], [2, '1 hr', 44], [3, '9 hr', 36], [4, '1 day', 34], [5, '2 days', 28], [6, '6 days', 25], [7, '31 days', 21]];
  const sp = [[0, 100], [1, 62], [2, 52], [3, 46], [4, 44], [4, 95], [5, 82], [5, 97], [6, 88], [6, 98], [7, 90]];
  let on = false, grow = 0;
  a.header('See it', 'How much of a list was still remembered');
  const bd = a.board(FU => FU * (a.P ? 13 : 12), 'screen', { blocks: [] });
  const draw = () => bd.draw([{ fill: .74, draw: (x, X, Y, Wd, Hd, FU) => {
    const H2 = Hd, px = i => X + FU * 2 + i * (Wd - FU * 2.6) / 7, py = v => Y + H2 * .86 - v / 100 * H2 * .78;
    x.font = `700 ${FU * .6}px ${FONT}`; x.fillStyle = '#B9B3E8'; x.textAlign = 'right'; x.textBaseline = 'middle';
    [0, 25, 50, 75, 100].forEach(v => { x.fillText(v + '%', X + FU * 1.6, py(v)); x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(X + FU * 1.9, py(v), Wd - FU * 2, 2); x.fillStyle = '#B9B3E8'; });
    x.textAlign = 'center'; pts.forEach(p => x.fillText(p[1], px(p[0]), Y + H2 * .95));
    if (grow > 0) { x.strokeStyle = '#3BEA6A'; x.lineWidth = FU * .2; x.lineJoin = 'round'; x.beginPath(); const nUse = Math.max(2, Math.ceil(sp.length * grow)); sp.slice(0, nUse).forEach((p, i) => i ? x.lineTo(px(p[0]), py(p[1])) : x.moveTo(px(p[0]), py(p[1]))); x.stroke();
      [[4, 95, 'Review 1'], [5, 97, 'Review 2'], [6, 98, 'Review 3']].forEach(([i, v, t2], j) => { if (grow < .4 + j * .2) return; x.fillStyle = '#3BEA6A'; x.beginPath(); x.arc(px(i), py(v), FU * .3, 0, 7); x.fill(); x.font = `900 ${FU * .6}px ${FONT}`; x.fillText(t2, px(i), py(v) - FU * .7); }); }
    x.strokeStyle = '#A99BFF'; x.lineWidth = FU * .2; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(px(p[0]), py(p[2])) : x.moveTo(px(p[0]), py(p[2]))); x.stroke();
    pts.forEach(p => { x.fillStyle = '#fff'; x.beginPath(); x.arc(px(p[0]), py(p[2]), FU * .28, 0, 7); x.fill(); x.fillStyle = '#A99BFF'; x.beginPath(); x.arc(px(p[0]), py(p[2]), FU * .16, 0, 7); x.fill(); });
  } }, { note: on ? 'Green dots: a quick review on day 1, day 2 and day 6. Each one pushes memory back up, and it falls slower every time. (An illustration, not Ebbinghaus’ data.)' : 'Purple: Ebbinghaus’ 1885 results. After 1 day, about 34% is left. Of your 12 keywords, that’s about 4.' }]);
  a.done(); draw();
  const toggle = () => { on = !on; sfx('tap'); say(on ? 'Each review resets the curve and slows the next drop.' : s.guide, on ? 'ok' : ''); const g0 = grow; tween(reduced ? 1 : 1400, k => { grow = on ? lerp(g0, 1, k) : lerp(g0, 0, k); draw(); }); setBar(true); };
  const setBar = ready => bar([{ label: on ? 'Hide reviews' : 'Add 3 reviews', cls: 'ghost', fn: toggle }, { label: 'Continue', cls: 'main', kbd: 'Enter', disabled: !ready, fn: next }]);
  setBar(false); addKeys(k => { if (k.toLowerCase() === 'r') { toggle(); return true; } });
};
function fieldHtml(id, label, rows, ph, meta) { return `<div><label for="${id}">${label}</label>${rows > 1 ? `<textarea id="${id}" rows="${rows}" placeholder="${esc(ph || '')}"></textarea>` : `<input id="${id}" type="text" autocomplete="off" placeholder="${esc(ph || '')}">`}${meta != null ? `<div class="meta"><span>${meta}</span><span id="${id}-c">0 words</span></div>` : ''}</div>`; }
R3.rewrite = (s, a) => {
  a.header(s.kicker || 'Commit', s.title);
  a.form(FU => FU * (a.P ? 4.2 : 3.6) * s.lines.length + FU * 2.2, `<div class="note">${esc(plain(s.text || 'Say it the way you’d actually say it. At least 4 words each.'))}</div>` + s.lines.map((l, i) => fieldHtml('l3-rw' + i, '“' + esc(plain(l)) + '”', 2, '', 'Your version')).join(''));
  a.done();
  const tas = s.lines.map((_, i) => $('l3-rw' + i)), strip = t => t.toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
  const upd = () => { let ok = true; tas.forEach((t, i) => { const n = words(t.value), same = strip(t.value) === strip(plain(s.lines[i])), good = n >= 4 && !same, el = $('l3-rw' + i + '-c'); el.textContent = same ? 'Change it a little' : plural(n, 'word'); el.className = good ? 'good' : ''; if (!good) ok = false; }); a.ready(ok); };
  tas.forEach(t => t.oninput = upd);
  a.cont('Done', false, () => { L3.data.rewrites = tas.map(t => t.value.trim()); log('rewrite', { lines: L3.data.rewrites, words: L3.data.rewrites.map(words) }); addPts(15); });
  focusSoon(tas[0]);
};
R3.reflect = (s, a) => {
  const min = s.minWords || 10;
  a.header(s.kicker || 'Reflect', s.q);
  a.form(FU => FU * (a.P ? 9 : 7.6) + (s.text ? FU * 2 : 0), (s.text ? `<div class="note">${esc(plain(s.text))}</div>` : '') + `<div><textarea id="l3-rf" rows="4" placeholder="${esc(s.ph || '')}" aria-label="${esc(s.label || 'Your answer')}"></textarea><div class="meta"><span>Not marked. At least ${min} words.</span><span id="l3-rf-c">0 words</span></div></div>`);
  a.done();
  const ta = $('l3-rf');
  ta.oninput = () => { const n = words(ta.value), el = $('l3-rf-c'); el.textContent = plural(n, 'word'); el.className = n >= min ? 'good' : ''; a.ready(n >= min); };
  a.cont(s.btn || 'Save', false, () => { const text = ta.value.trim(); log('reflect', { key: s.key, track: s.track || L3.track, text, words: words(text) }); if (s.key) L3.memo[s.key] = text; addPts(s.pts || 10); });
  focusSoon(ta);
};
R3.ifthen = (s, a) => {
  const ex = s.examples || [];
  a.header(s.kicker || 'Your plan', s.q + (s.text ? '\n' + plain(s.text) : ''));
  const old = s.old && L3.data.oldPlan ? `<div class="quote">${esc(L3.data.oldPlan)}</div><div class="note">${esc(plain(s.oldNote || 'Your old plan. Make the new one better.'))}</div>` : '';
  a.form(FU => FU * (a.P ? 11.5 : 8.6) + (old ? FU * 3.4 : 0) + (ex.length ? FU * (a.P ? 6 : 3) : 0), old
    + (ex.length ? `<div class="note">Stuck? Tap an example, then change it to fit your week.</div><div class="ex">${ex.map((e, i) => `<button data-i="${i}">If ${esc(e[0])}, then I’ll ${esc(e[1])}</button>`).join('')}</div>` : '')
    + fieldHtml('l3-if', 'If…', 1, s.ifPh || 'a time, a place or a feeling') + fieldHtml('l3-then', 'then I’ll…', 1, s.thenPh || 'one small, clear action') + '<div class="note" id="l3-itm">At least 3 words in each box.</div>');
  a.done();
  const fi = $('l3-if'), ft = $('l3-then');
  const clean = () => [fi.value.trim().replace(/^if\s+/i, '').replace(/[,.]$/, ''), ft.value.trim().replace(/^then\s+/i, '').replace(/^i(’|')?ll\s+|^i will\s+/i, '').replace(/\.$/, '')];
  let used = -1;
  const upd = () => { const [x, y] = clean(), copy = used >= 0 && norm(x) === norm(ex[used][0]) && norm(y) === norm(ex[used][1]); $('l3-itm').textContent = copy ? 'Change it a little so it fits your week.' : 'At least 3 words in each box.'; a.ready(words(x) >= 3 && words(y) >= 3 && !copy); };
  FORM.querySelectorAll('.ex button').forEach(b => b.onclick = () => { sfx('tap'); used = +b.dataset.i; fi.value = ex[used][0]; ft.value = ex[used][1]; upd(); ft.focus(); });
  fi.oninput = upd; ft.oninput = upd;
  a.cont(s.btn || 'Save my plan', false, () => { const [x, y] = clean(), text = 'If ' + x + ', then I’ll ' + y + '.', k = 'plan_d' + L3.d; L3.memo[k] = (Array.isArray(L3.memo[k]) ? L3.memo[k] : []).concat(text);
    log('plan', { key: s.key, text, cue: x, action: y, fromExample: used >= 0, words: words(text), old: s.old ? L3.data.oldPlan || null : undefined }); addPts(10); sfx('select'); });
  focusSoon(fi);
};
/* ---- Take a Stand: pick -> template -> counter -> selfcheck -> standWrap. Never judged, never scored for quality. ---- */
R3.pick = (s, a) => {
  a.header(s.kicker || 'Pick a side', s.q);
  const pn = a.panels(s.sides.map(x => ({ text: x[0], sub: x[1] })), { lr: true, cols: a.P ? 1 : 2, onTap: i => {
    sfx('tap'); L3.data.side = i; L3.data.sideName = s.sides[i][0]; L3.data.sides = s.sides.map(x => x[0]); L3.data.claim = (s.claims || [])[i];
    pn.paint(i, 'side' + (i % 2)); pn.paint(1 - i, ''); a.ready(true); kartLane(i ? 1 : -1);
  } });
  const nb = [{ note: 'No right or wrong side. Your batch’s split shows after you save your stand, once 20 students have picked.' }];
  a.board(FU => measureBlocks(nb, ST.W, FU), 'paper', { blocks: nb });
  a.done();
  a.cont('This is my side', false);
};
R3.template = (s, a) => {
  const f = s.parts || [['because', 'Because', 'One reason you believe this.'], ['example', 'For example', 'One example, from life, tech or college.'], ['other', 'Someone who disagrees would say', 'Their best point, not a weak one.'], ['reply', 'My reply', 'One line answering them.']];
  const claim = L3.data.claim || fill(s.claim || 'I think {side}.', { side: (L3.data.sideName || '').toLowerCase() });
  a.header('Your stand', claim);
  a.form(FU => FU * (a.P ? 4 : 3.4) * f.length + FU * 1.8, '<div class="note">Fill all four parts in your own words. At least 5 words each.</div>' + f.map(x => fieldHtml('l3-f_' + x[0], esc(x[1]), 2, x[2], '')).join(''));
  a.done();
  const upd = () => { let ok = true; const vals = f.map(x => norm($('l3-f_' + x[0]).value)); f.forEach((x, i) => { const n = words($('l3-f_' + x[0]).value), dup = n > 0 && vals.indexOf(vals[i]) !== i, el = $('l3-f_' + x[0] + '-c'); el.textContent = dup ? 'Same as another box. Write something new.' : plural(n, 'word'); el.className = n >= 5 && !dup ? 'good' : ''; if (n < 5 || dup) ok = false; }); a.ready(ok); };
  const t0 = Date.now(); let typing = 0, last = 0;
  f.forEach(x => $('l3-f_' + x[0]).oninput = () => { const now = Date.now(); if (last && now - last < 5000) typing += now - last; last = now; upd(); });
  a.cont('Save my stand', false, () => { L3.data.claimText = claim; L3.data.stand = {}; f.forEach(x => L3.data.stand[x[0]] = $('l3-f_' + x[0]).value.trim()); L3.data.partLabels = f.map(x => [x[0], x[1]]); L3.data.typingSec = Math.round(typing / 1000); L3.data.totalSec = Math.round((Date.now() - t0) / 1000); addPts(20); });
  focusSoon($('l3-f_' + f[0][0]));
};
R3.counter = (s, a) => {
  a.header('The other side', 'The strongest case against your view');
  const blocks = [{ quote: s.texts[L3.data.side ?? 0] }, { gap: .5 }, { note: 'You said: “' + ((L3.data.stand || {}).because || '') + '”' }];
  a.board(FU => measureBlocks(blocks, ST.W, FU), 'paper', { blocks });
  a.done(); a.cont();
};
R3.selfcheck = (s, a) => {
  let v = '';
  a.header('Self-check', 'Does your reason still hold?');
  const pn = a.panels([{ text: 'I hold my stand', sub: 'My reason still works.' }, { text: 'I’ll revise it', sub: 'Their point changed my thinking.' }], { cols: 2, onTap: i => { sfx('tap'); v = i ? 'revise' : 'hold'; pn.paint(i, 'pick'); pn.paint(1 - i, ''); $('l3-revw').hidden = v !== 'revise'; upd(); } });
  a.form(FU => FU * (a.P ? 9.5 : 7.4), `<div id="l3-revw" hidden>${fieldHtml('l3-rev', 'Your revised reason', 2, '')}</div>${fieldHtml('l3-whyl', 'In one line, why?', 1, 'At least 4 words')}`);
  a.done();
  const rev = $('l3-rev'), wl = $('l3-whyl'); rev.value = (L3.data.stand || {}).because || '';
  const upd = () => a.ready(!!v && words(wl.value) >= 4 && (v === 'hold' || words(rev.value) >= 5));
  rev.oninput = upd; wl.oninput = upd;
  a.cont('Finish', false, () => { L3.data.self = { choice: v, why: wl.value.trim() }; L3.data.originalBecause = (L3.data.stand || {}).because; if (v === 'revise') L3.data.stand.because = rev.value.trim(); addPts(10); });
};
R3.standWrap = (s, a) => {
  const d = L3.data, st0 = d.stand || {}, self = d.self || { choice: 'hold', why: '' };
  log('stand', { side: d.side, sideName: d.sideName, parts: st0, original: d.originalBecause, counterShown: true, self, typingSec: d.typingSec, totalSec: d.totalSec, words: Object.fromEntries(Object.entries(st0).map(([k, v]) => [k, words(v)])) });
  L3.memo['stand_d' + L3.d] = { side: d.sideName, claim: d.claimText, because: st0.because };
  const rows = [['I think', (d.claimText || '').replace(/^I think\s*/i, '').replace(/^(.)/, c => c.toUpperCase())], ...(d.partLabels || []).map(([k, lab]) => [lab, st0[k] || '']), ['After hearing the other side', (self.choice === 'hold' ? 'I held my stand' : 'I revised my reason') + ': ' + self.why]];
  const splitNote = t => [{ rows }, { gap: .4 }, { note: t }, { note: s.note || 'Stands aren’t marked. On Day 55 you’ll reread one and see how your thinking has changed.' }];
  const blocks = splitNote(T.split ? 'Checking how your batch split…' : 'You’re among the first to answer. Your batch’s split shows here once 20 students have picked. No side is right.');
  a.header('Saved', 'Your stand');
  const bd = a.board(FU => measureBlocks(blocks, ST.W, FU), 'paper', { blocks });
  a.done({ noGuide: true });
  const day = L3.d, sides = d.sides || [], stg = ST;
  // live: the batch split, only once 20+ students have picked (the server sends no split before that)
  finish().then(ok => ok && T.split && T.split(day)).then(j => {
    if (!T.split || ST !== stg || !L3.on) return;
    bd.draw(splitNote(!j ? 'Your batch’s split will show here once 20 students have answered.'
      : !j.split ? 'You’re among the first to answer. Your batch’s split shows here once 20 students have picked' + (j.n ? ' (' + j.n + ' so far)' : '') + '. No side is right.'
      : 'How your batch split (' + j.n + ' students): ' + sides.map((sd, i) => sd + ' ' + (j.split[i] || 0) + '%').join(' · ') + '. No side is right.'));
  });
};
R3.pairStudy = (s, a) => {
  let t = s.secs;
  const hd = a.header('⏱ ' + s.secs + ' seconds', s.title + '\n' + plain(s.text));
  const blocks = [{ rows: s.pairs.map(p => [p[0], p[1]]), split: .42 }];
  a.board(FU => measureBlocks(blocks, ST.W, FU), 'paper', { blocks });
  a.done();
  a.cont(s.btn || 'Continue', false);
  L3.timer = setInterval(() => { t--; if (!ST) return clearInterval(L3.timer); hd.set(t > 0 ? '⏱ ' + t + ' seconds' : 'Time’s up', s.title + '\n' + plain(s.text), t <= 5 && t > 0 ? 'bad' : ''); if (t <= 0) { clearInterval(L3.timer); a.ready(true); } }, 1000);
};
R3.pairQuiz = (s, a) => {
  const order = shuffle(s.pairs.map((_, i) => i)); let k = 0, right = 0;
  const hd = a.header(s.kicker + ' · 1 of ' + s.pairs.length, s.title);
  a.form(FU => FU * (a.P ? 7.5 : 6), `<div class="lab" id="l3-pqq"></div><input id="l3-pq" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Meaning"><div class="fb" id="l3-pqf" aria-live="polite"></div>`);
  a.done();
  const inp = $('l3-pq');
  const show = () => { const p = s.pairs[order[k]]; hd.set(s.kicker + ' · ' + (k + 1) + ' of ' + s.pairs.length, s.title); $('l3-pqq').innerHTML = 'What does <b style="font-family:ui-monospace,Consolas,monospace">' + esc(p[0]) + '</b> mean?'; $('l3-pqf').innerHTML = ''; inp.disabled = false; inp.value = ''; checked = false; bar([{ label: 'Check', cls: 'main', kbd: 'Enter', disabled: true, fn: go }]); focusSoon(inp); };
  let checked = false;
  const go = () => {
    const p = s.pairs[order[k]];
    if (!checked) { if (!inp.value.trim()) return; checked = true; inp.disabled = true; const ok = norm(inp.value) === p[1]; if (ok) { right++; sfx('softok'); say('Yes!', 'ok'); } else { sfx('softbad'); say('Not quite.', 'bad'); }
      $('l3-pqf').innerHTML = ok ? '<b class="ok">Right.</b> ' + esc(p[0]) + ' = ' + esc(p[1]) : '<b class="bad">It’s “' + esc(p[1]) + '”.</b> Checking the answer is part of the practice.';
      bar([{ label: k < s.pairs.length - 1 ? 'Next word' : 'Continue', cls: 'main', kbd: 'Enter', fn: go }]); return; }
    k++; if (k < s.pairs.length) show(); else { log('pairs', { set: s.set, mode: 'quiz', right, of: s.pairs.length }); addPts(right * 2); next(); }
  };
  inp.onkeydown = e => { if (e.key === 'Enter' && inp.value.trim()) { e.preventDefault(); go(); } };
  inp.oninput = () => a.ready(!!inp.value.trim());
  show();
  addKeys(k2 => { if (k2 === 'Enter' && checked) { go(); return true; } });
};
R3.pairTest = (s, a) => {
  const all = []; s.sets.forEach(set => set.pairs.forEach(p => all.push({ set: set.id, w: p[0], m: p[1] }))); all.sort((x, y) => (x.w > y.w ? 1 : -1));
  a.header(s.kicker || 'Test', s.title + '\n' + plain(s.text));
  a.form(FU => FU * Math.min(a.P ? 22 : 14, (a.P ? 1.9 : 1.15) * all.length + 1.5), `<div class="pt">${all.map((x, i) => `<b>${esc(x.w)}</b><input type="text" id="l3-pt${i}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Meaning of ${esc(x.w)}">`).join('')}</div>`);
  a.done();
  a.cont('Check my answers', true, () => { const score = {}; all.forEach((x, i) => { score[x.set] = (score[x.set] || 0) + (norm($('l3-pt' + i).value) === x.m ? 1 : 0); }); L3.data.pairScore = score; log('pairs', { key: s.key, score, of: s.sets[0].pairs.length }); L3.memo.pairs = Object.assign({}, memoGet().pairs, L3.memo.pairs, { [s.key]: score }); addPts(Object.values(score).reduce((x, y) => x + y, 0) * 2); });
  focusSoon($('l3-pt0'));
};
R3.pairResult = (s, a) => {
  const sc = L3.data.pairScore || {}, m = Object.assign({}, memoGet().pairs, L3.memo.pairs), n = s.of || 6, was = s.compare && m.now ? m.now : null, diff = (sc.B || 0) - (sc.A || 0);
  const msg = s.compare ? (diff > 0 ? 'Your quizzed set held up better. That’s the testing effect, in your own data.' : diff === 0 ? 'A tie this time. In big studies, the quizzed set usually wins after a few days. One small test can go either way.' : 'Your reread set did better this time. In big studies, the quizzed set usually wins after a few days, but one person’s 12 words can go either way.')
    : (Math.abs(diff) <= 1 ? 'About the same right now. That’s normal. The difference usually shows up days later.' : diff > 0 ? 'Your quizzed set is ahead already.' : 'Your reread set is ahead right now. That’s common straight after studying. Watch what happens on Day 7.');
  const blocks = [{ facts: [[(sc.A ?? 0) + ' / ' + n, 'Set A: you reread it' + (was ? ' (Day 4: ' + (was.A ?? '–') + ')' : '')], [(sc.B ?? 0) + ' / ' + n, 'Set B: you quizzed yourself' + (was ? ' (Day 4: ' + (was.B ?? '–') + ')' : '')]] }, { p: msg }, s.note ? { note: s.note } : null];
  a.header('Your result', s.title);
  a.board(FU => measureBlocks(blocks, ST.W, FU), 'paper', { blocks });
  a.done(); a.cont();
};
/* repeated rounds against a bot (Day 6, 27): scoreboard on the board, two moves as exits */
R3.gameTheory = (s, a) => {
  const PAY = s.payoff, me = [], them = []; let r = 0, mine = 0, theirs = 0;
  const lab = k => s.moves[k], botMove = () => s.bot === 'copycat' ? (me.length ? me[me.length - 1] : s.start || 'c') : s.bot === 'always-c' ? 'c' : 'd';
  const hd = a.header(s.kicker || 'Play it', s.title);
  const bd = a.board(FU => FU * (a.P ? 13 : 9.5), 'paper', { blocks: [] });
  const pn = a.panels(['c', 'd'].map(k => ({ text: lab(k), sub: s.hint[k] })), { lanes: true, cols: 2, onTap: i => play(i ? 'd' : 'c') });
  const draw = msg => bd.draw([{ p: s.text }, { rows: ['c', 'd'].map(x => ['You ' + lab(x).toLowerCase(), ['c', 'd'].map(y => s.botName + ' ' + lab(y).toLowerCase() + 's: you ' + PAY[x + y][0] + ', ' + s.botName + ' ' + PAY[x + y][1]).join(' · ')]), split: .3 },
    { facts: [['R ' + Math.min(r + 1, s.rounds) + '/' + s.rounds, 'round'], [mine, 'you'], [theirs, s.botName]] }, msg ? { note: msg } : null]);
  a.done(); draw(''); bar([]);
  const play = m => {
    if (r >= s.rounds) return; const t = botMove(); sfx('tap');
    me.push(m); them.push(t); mine += PAY[m + t][0]; theirs += PAY[m + t][1]; r++;
    pn.paint(m === 'c' ? 0 : 1, 'pick'); pn.paint(m === 'c' ? 1 : 0, ''); setTimeout(() => ST && r < s.rounds && pn.all(''), 500);
    const msg = 'Round ' + r + ': you ' + lab(m).toLowerCase() + ', ' + s.botName + ' ' + lab(t).toLowerCase() + 's. You get ' + PAY[m + t][0] + ', ' + s.botName + ' gets ' + PAY[m + t][1] + '.';
    draw(msg); say(msg, '', null, true);
    if (r >= s.rounds) { log('theory', { bot: s.bot, moves: me.join(''), botMoves: them.join(''), total: mine, botTotal: theirs }); L3.data.theory = { mine, theirs, moves: me.join('') }; addPts(10); pn.all('dim'); say(s.doneGuide || 'Let’s see what Sam was doing.', 'ok'); a.cont('See what happened'); }
  };
};
R3.commons = (s, a) => {
  const LV = ['Fast', 'OK', 'Slow', 'Crawl'], lvOf = H => H === 0 ? 0 : H <= 2 ? 1 : H === 3 ? 2 : 3;
  const PAY = s.payoff || { l: [3, 2, 1, 0], h: [5, 4, 3, 2] }, M = (s.mates || ['Riya', 'Kabir', 'Dev', 'Asha']).length, R = s.rounds || 5;
  const hist = []; let m = s.start || 0, mine = 0, hostel = 0;
  a.header(s.kicker || 'Play it', s.title);
  const bd = a.board(FU => FU * (a.P ? 14 : 10.5), 'paper', { blocks: [] });
  const pn = a.panels([{ text: 'Light', sub: s.hint ? s.hint.l : 'Chats, notes, one video in low quality.' }, { text: 'Heavy', sub: s.hint ? s.hint.h : 'HD streaming and big downloads all night.' }], { lanes: true, cols: 2, onTap: i => play(i ? 'h' : 'l') });
  const draw = msg => bd.draw([{ p: s.text }, { rows: [['Light', LV.map((l, i) => l + ' ' + PAY.l[i]).join(' · ')], ['Heavy', LV.map((l, i) => l + ' ' + PAY.h[i]).join(' · ')]], split: .24 },
    { note: 'Speed: Fast if nobody goes heavy, OK with 1–2 heavy, Slow with 3, Crawl with 4–5.' }, { facts: [['N ' + Math.min(hist.length + 1, R) + '/' + R, 'night'], [mine, 'you'], [hostel, 'hostel']] }, msg ? { note: msg } : null]);
  a.done(); draw(''); bar([]);
  const play = me => {
    if (hist.length >= R) return; sfx('tap');
    const H = m + (me === 'h' ? 1 : 0), lv = lvOf(H), you = PAY[me][lv], all = you + m * PAY.h[lv] + (M - m) * PAY.l[lv];
    hist.push({ me, m, lv }); mine += you; hostel += all;
    const txt = 'Night ' + hist.length + ': ' + m + ' of ' + M + ' mates went heavy, and you went ' + (me === 'h' ? 'heavy' : 'light') + '. Wi-Fi: ' + LV[lv] + '. You get ' + you + '.';
    m = Math.max(0, Math.min(M, m + (me === 'h' ? 1 : 0) + (lv === 0 ? 1 : 0) - (lv >= 2 ? 1 : 0)));
    draw(txt); say(txt, '', null, true);
    if (hist.length >= R) {
      log('theory', { game: 'commons', moves: hist.map(h => h.me).join(''), mates: hist.map(h => h.m), total: mine, hostel });
      L3.data.commons = { mine, hostel, heavy: hist.filter(h => h.me === 'h').length }; addPts(10); pn.all('dim');
      bd.draw([{ facts: [[mine, 'your points'], [hostel, 'the whole hostel’s points'], [(R * 3) + ' / ' + (R * 3 * (M + 1)), 'you / the hostel, if all 5 stayed light every night']] }, { note: txt }]);
      say(s.doneGuide || '', 'ok'); a.cont('See what happened');
    }
  };
};
R3.story = (s, a) => {
  const path = [];
  const go = id => {
    const nd = s.nodes[id]; path.push(id);
    const st = stageNew(s), b = ctx(s);
    const hd = b.header(s.kicker || 'Your call', path.length === 1 ? s.title : '…');
    let vis = null; if (nd.scene) vis = b.board(FU => FU * (b.P ? 4.6 : 4.4), 'screen', { blocks: [{ emoji: nd.scene }] });
    const txt = b.board(FU => measureBlocks([{ p: nd.text }], ST.W, FU), 'paper', { blocks: [{ p: nd.text }] });
    let pn = null; if (!nd.end) pn = b.panels(nd.choices.map(c => ({ text: c[0] })), { lanes: true, onTap: i => { sfx('select'); kartLane(lerp(-1, 1, i / Math.max(1, nd.choices.length - 1))); setTimeout(() => ST && go(nd.choices[i][1]), reduced ? 50 : 650); } });
    b.done({ noGuide: true });
    if (nd.end) { log('story', { key: s.key, path, ending: id }); addPts(10); say(nd.guide || '', 'ok'); b.cont(); }
    else { say(path.length === 1 ? s.guide || '' : '', ''); bar([]); }
    if (L3.kartOut) kartHome();
  };
  go(s.start || 'start');
};
R3.calendar = (s, a) => {
  const N = (s.weeks || 4) * 7, need = s.sessions || 6, on = new Set();
  const hd = a.header((s.kicker || 'Plan it') + ' · 0 of ' + need + ' placed', s.title + (s.text ? '\n' + plain(s.text) : ''));
  const bd = a.board(FU => FU * (a.P ? 15 : 11), 'paper', { blocks: [], onTap: () => {} });
  const draw = () => { bd.draw([{ fill: 1, draw: (x, X, Y, Wd, Hd, FU) => calDraw(x, X, Y, Wd, Hd, FU, on, N) }]); };
  a.done(); draw();
  ST.taps.find(t => t.obj === bd.m).fn = null;
  ST.taps = ST.taps.filter(t => t.obj !== bd.m);
  ST.uvTaps = [{ obj: bd.m, fn: uv => {
    const k = bd.m.userData.k, pad = .26 * k, Wpx = bd.m.userData.cv.width - pad * 2, Hpx = bd.m.userData.cv.height - pad * 2, px = uv.x * bd.m.userData.cv.width - pad, py = (1 - uv.y) * bd.m.userData.cv.height - pad;
    const head = Hpx / ((N / 7) + 1) * .7, cw = Wpx / 7, ch = (Hpx - head) / (N / 7), c = Math.floor(px / cw), r = Math.floor((py - head) / ch);
    if (c < 0 || c > 6 || r < 0 || r >= N / 7) return; const d = r * 7 + c + 1; if (d >= N) return;
    if (on.has(d)) on.delete(d); else if (on.size < need) on.add(d); else { hint('That’s all ' + need + '. Tap a day again to move it.'); return; }
    sfx('tap'); draw(); hd.set((s.kicker || 'Plan it') + ' · ' + on.size + ' of ' + need + ' placed', s.title + (s.text ? '\n' + plain(s.text) : '')); a.ready(on.size === need);
  } }];
  a.cont(s.btn || 'Lock my plan', false, () => { const days = [...on].sort((x, y) => x - y), weeks = new Set(days.map(d => Math.ceil(d / 7))).size, late = days.filter(d => d > N - 4).length; L3.data.cal = { days, weeks, late, N }; log('practice', { key: 'calendar', days, weeks, last3: late, first: days[0] }); addPts(10); });
};
function calDraw(x, X, Y, Wd, Hd, FU, set, N, good) {
  const rows = N / 7, head = Hd / (rows + 1) * .7, cw = Wd / 7, ch = (Hd - head) / rows;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${Math.min(FU * .7, ch * .4)}px ${FONT}`; x.fillStyle = '#6B6785';
  ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach((d, i) => x.fillText(d, X + cw * (i + .5), Y + head / 2));
  for (let i = 0; i < N; i++) {
    const d = i + 1, r = Math.floor(i / 7), c = i % 7, cx = X + c * cw + cw * .08, cy = Y + head + r * ch + ch * .08, w = cw * .84, h = ch * .84;
    const isOn = set.has(d);
    x.fillStyle = d === N ? '#FFB020' : isOn ? (good ? '#13A58A' : '#5B4BFF') : '#F1EFF9'; x.beginPath(); x.roundRect(cx, cy, w, h, Math.min(w, h) * .2); x.fill();
    x.fillStyle = d === N || isOn ? '#FFFFFF' : '#6B6785'; x.font = d === N ? `${Math.min(w, h) * .55}px ${EMO}` : `800 ${Math.min(w, h) * .42}px ${FONT}`; x.fillText(d === N ? '🎯' : String(d), cx + w / 2, cy + h / 2 + 1);
  }
}
R3.calendarCompare = (s, a) => {
  const c = L3.data.cal || { days: [], weeks: 0, late: 0, N: 28 };
  const msg = c.late >= Math.ceil(c.days.length / 2) && c.days.length ? (c.late === c.days.length ? 'All' : 'Half or more') + ' of your sessions are in the last 3 days. That’s cramming: it feels productive, but most of it fades soon after the exam.'
    : c.weeks >= 3 ? 'Nicely spread over ' + c.weeks + ' weeks. That’s spacing, the same idea the research backs.' : 'Some spacing, but your sessions bunch up in ' + plural(c.weeks, 'week') + '. Starting earlier gives every review a gap to work with.';
  a.header(s.kicker || 'Compare', s.title);
  const bd = a.board(FU => FU * (a.P ? 17 : 11), 'paper', { blocks: [] });
  a.done();
  const P = a.P;
  bd.draw([{ h: P ? 12 : 7, hk: true, draw: (x, X, Y, Wd, Hd, FU) => {
    const gap = FU * .6;
    if (P) { const h2 = (Hd - gap) / 2 - FU; x.fillStyle = '#17142B'; x.font = `800 ${FU * .8}px ${FONT}`; x.textAlign = 'left'; x.fillText('Your plan', X, Y + FU * .5); calDraw(x, X, Y + FU, Wd, h2, FU * .8, new Set(c.days), c.N); x.fillStyle = '#17142B'; x.fillText('A spaced plan', X, Y + h2 + FU * 1.5 + gap * .5); calDraw(x, X, Y + h2 + FU * 2 + gap * .5, Wd, h2, FU * .8, new Set(s.good), c.N, true); }
    else { const w2 = (Wd - gap) / 2; x.fillStyle = '#17142B'; x.font = `800 ${FU * .8}px ${FONT}`; x.textAlign = 'left'; x.fillText('Your plan', X, Y + FU * .5); x.fillText('A spaced plan', X + w2 + gap, Y + FU * .5); calDraw(x, X, Y + FU, w2, Hd - FU, FU * .8, new Set(c.days), c.N); calDraw(x, X + w2 + gap, Y + FU, w2, Hd - FU, FU * .8, new Set(s.good), c.N, true); }
  } }, { p: msg }, s.note ? { note: s.note } : null]);
  a.cont();
};
R3.drillResult = (s, a) => {
  const d = L3.data.drill || {};
  const blocks = [{ facts: s.sets.map(x => { const r = d[x[0]] || {}; return [(r.right ?? '–') + ' / ' + (r.n ?? '–'), x[1] + (r.secs != null ? ', ' + r.secs + 's' : '')]; }) }, ...(s.body || []).map(p => ({ p }))];
  a.header('Your result', s.title); a.board(FU => measureBlocks(blocks, ST.W, FU), 'paper', { blocks }); a.done(); a.cont();
};
R3.pollResult = (s, a) => {
  const n = s.labels.map(() => 0); s.keys.forEach(k => { const v = L3.data[k]; if (v >= 0 && v < n.length) n[v]++; });
  const top = Math.max(...n), win = n.map((c, i) => c === top ? i : -1).filter(i => i >= 0), label = !top ? (s.none || 'Not sure') : win.length > 1 ? (s.mix || 'A mix') : s.labels[win[0]];
  L3.data[s.key || 'pollResult'] = label;
  log('predict', { key: s.key || 'pollResult', result: label, counts: n });
  const blocks = [{ big: label, size: 2.4 }, ...(s.body || []).map(p => ({ p }))];
  a.header(s.kicker || 'Your result', s.title || 'Your result'); a.board(FU => measureBlocks(blocks, ST.W, FU), 'screen', { blocks }); a.done(); a.cont(s.btn);
};
R3.auditCompare = (s, a) => {
  const memo = memoGet(), src = L3.screens.find(x => x.type === 'multi' && x.key === s.now.habits) || {}, opts = src.opts || [];
  const was = Array.isArray(memo[s.then.habits]) ? memo[s.then.habits] : null, now = L3.data[s.now.habits] || [], hThen = memo[s.then.hours], hNow = L3.data[s.now.hours];
  const strong = (s.strong || []).map(i => opts[i]), weak = (s.weak || []).map(i => opts[i]), cnt = list => (list || []).filter(x => strong.includes(x)).length;
  const tagged = list => (list && list.length ? list : ['Nothing picked']).map(x => (strong.includes(x) ? '💪 ' : weak.includes(x) ? '🫠 ' : '') + x);
  let blocks;
  if (!was) blocks = (s.body || []).map(p => ({ p }));
  else { const up = cnt(now) - cnt(was);
    blocks = [{ facts: [[(hThen == null ? '–' : hThen + ' h') + ' → ' + (hNow == null ? '–' : hNow + ' h'), 'hours a week, Day 0 → now'], [cnt(was) + ' → ' + cnt(now), 'strong habits (💪), Day 0 → now']] },
      { rows: [['Day 0', tagged(was).join(' · ')], ['Now', tagged(now).join(' · ')]], split: .22 },
      { p: up > 0 ? 'More 💪 habits than on Day 0. That’s real change.' : up < 0 ? 'Fewer 💪 habits than on Day 0. No stress. Pick one to bring back.' : 'Same number of 💪 habits as Day 0. One small swap is enough to start.' },
      { note: '💪 Testing yourself and practice questions stick. 🫠 Rereading, highlighting and the night before feel good but fade fast.' }]; }
  log('review', { key: 'audit28', missing: !was, strongThen: was ? cnt(was) : null, strongNow: cnt(now), hoursThen: hThen ?? null, hoursNow: hNow ?? null });
  a.header(s.kicker, s.title || ''); a.board(FU => measureBlocks(blocks, ST.W, FU), 'paper', { blocks }); a.done(); a.cont(s.btn || 'Continue', true);
};
R3.planCheck = (s, a) => {
  const raw = memoGet()['plan_d' + s.from];
  let plans = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter(p => typeof p === 'string' && p.trim()).slice(0, 4);
  const missing = !plans.length; if (missing) plans = s.fallback || [];
  const res = plans.map(() => -1); let k = 0, busy = false;
  const q = missing ? s.emptyQ || s.q : s.q, tx = missing ? s.emptyText : s.text;
  const hd = a.header((s.kicker || 'Look back') + ' · plan 1 of ' + plans.length, '“' + plans[0] + '”', { texts: plans.map(p => '“' + p + '”') });
  const pn = a.panels(s.opts.map(o => ({ text: o })), { lanes: true, onTap: i => { if (busy) return; busy = true; res[k] = i; sfx('tap'); pn.all(''); pn.paint(i, 'pick'); kartLane(lerp(-1, 1, i / (s.opts.length - 1)));
    setTimeout(() => { if (!ST) return; k++; if (k < plans.length) { busy = false; pn.all(''); kartHome(); hd.set((s.kicker || 'Look back') + ' · plan ' + (k + 1) + ' of ' + plans.length, '“' + plans[k] + '”'); } else { a.ready(true); hd.set(s.kicker || 'Look back', 'All ' + plans.length + ' plans checked.', 'ok'); } }, reduced ? 100 : 600); } });
  a.done({ noGuide: true });
  say(plain(q) + (tx ? ' ' + plain(tx) : ''), '', s.guide);
  a.cont(s.btn || 'Continue', !plans.length, () => { L3.data.oldPlan = plans.length ? plans[res.indexOf(Math.max(...res))] : ''; log('review', { key: s.key || 'planCheck', from: s.from, missing, plans: plans.map((p, i) => ({ text: p, result: s.opts[res[i]], v: res[i] })) }); addPts(10); });
};
R3.gameRound = (s, a) => (G3[s.game] || G3.bounceBack)(s, a);

/* ================= review-day games, played in front of their stations ================= */
const G3 = {};
G3.bounceBack = (s, a) => {
  const pz = s.puzzles; let k = 0, tries = 0, solved = 0, fails = 0, retries = 0, skips = 0, chances = 0;
  const draw = (msg, missed) => {
    const p = pz[k], st = stageNew(s), b = ctx(s);
    b.header((s.kicker || 'Game · Bounce Back') + ' · ' + (k + 1) + ' of ' + pz.length, s.title + '\n' + p.q);
    b.form(FU => FU * (b.P ? 7.5 : 6) + (msg ? FU * (b.P ? 4.5 : 2.6) : 0) + (tries > 0 && p.hint ? FU * (b.P ? 3.5 : 2.2) : 0), (tries > 0 && p.hint ? `<div class="note"><b>Hint:</b> ${esc(plain(p.hint))}</div>` : '') + `<input id="l3-bb" type="text" inputmode="numeric" autocomplete="off" aria-label="Your answer"${missed ? ' disabled' : ''}>` + (msg ? `<div class="fb">${esc(msg)}</div>` : ''));
    b.done({ noGuide: true });
    if (k === 0 && !msg && tries === 0) say(s.guide || 'Miss one? Your call: try again or skip.', '', s.guide);
    const inp = $('l3-bb');
    if (missed) { chances++; bar([{ label: 'Skip it', cls: 'ghost', fn: () => { skips++; advance('Skipped. The answer was ' + p.a + '.'); } }, { label: 'Try again', cls: 'main', kbd: 'Enter', fn: () => { retries++; sfx('select'); draw(''); } }]); say('Not this time. Your call: try again or skip.', 'bad'); return; }
    focusSoon(inp);
    const check = () => {
      if (!inp.value.trim()) return; tries++;
      if (inp.value.trim().replace(/\s/g, '') === String(p.a)) { solved++; sfx('correct'); addPts(10); stunt('ramp'); say(tries > 1 ? 'You came back and got it.' : 'First try!', 'ok'); setTimeout(() => advance('Right: ' + p.a + '. ' + plain(p.why || '')), reduced ? 300 : 2300); bar([]); }
      else { fails++; sfx('softbad'); if (tries >= 3) { skips++; advance('That’s 3 tries. The answer was ' + p.a + '. ' + plain(p.why || '')); } else draw('Not quite.', true); }
    };
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); check(); } };
    bar([{ label: 'Check', cls: 'main', kbd: 'Enter', fn: check }]);
  };
  const advance = msg => {
    k++; tries = 0;
    if (k < pz.length) { draw(msg); return; }
    log('game', { game: 'bounceBack', level: s.level || 1, fails, chances, retries, skips, solved, of: pz.length });
    L3.memo.bounce = { level: s.level || 1, fails, retries };
    const st = stageNew(s), b = ctx(s);
    const blocks = [{ p: msg }, { facts: [[solved + ' / ' + pz.length, 'solved']] }, { p: s.end || 'What counts here isn’t the score. It’s what you did right after a miss.' }];
    b.header(s.kicker || 'Game · Bounce Back', 'Round done'); b.board(FU => measureBlocks(blocks, ST.W, FU), 'paper', { blocks }); b.done({ noGuide: true }); say('Nice work!', 'ok'); b.cont();
  };
  draw('');
};
G3.safeStretch = (s, a) => {
  const rs = s.rounds, PT = s.points || { safe: 5, stretch: 15, tried: 2 };
  let k = 0, picks = '', right = 0, stretchRight = 0, safeRight = 0, chances = 0, retries = 0, missed = false;
  const pickRound = msg => {
    const st = stageNew(s), b = ctx(s);
    b.header((s.kicker || 'Game · Safe or Stretch') + ' · ' + (k + 1) + ' of ' + rs.length, s.title);
    if (msg) b.board(FU => measureBlocks([{ note: msg }], ST.W, FU), 'paper', { blocks: [{ note: msg }] });
    const pn = b.panels([{ text: '🛟 Safe · ' + PT.safe, sub: rs[k].safe.tag || 'An easy one. Very likely right.' }, { text: '🧗 Stretch · ' + PT.stretch, sub: rs[k].stretch.tag || 'A hard one. A miss still gets ' + PT.tried + '.' }], { lr: true, cols: 2, onTap: i => { sfx('select'); picks += i ? 't' : 's'; if (missed) { chances++; if (i) retries++; } pn.paint(i, 'pick'); kartLane(i ? 1 : -1); setTimeout(() => ST && ask(i ? 't' : 's'), reduced ? 50 : 600); } });
    b.done({ noGuide: true }); if (k === 0) say(s.guide || 'Pick one. Stretch pays more.', '', s.guide); bar([]);
  };
  const ask = p => {
    const q = p === 't' ? rs[k].stretch : rs[k].safe, st = stageNew(s), b = ctx(s);
    b.header(p === 't' ? '🧗 Stretch' : '🛟 Safe', q.q);
    b.form(FU => FU * (b.P ? 6.5 : 5.2) + (q.code ? FU * 3.2 : 0), (q.code ? `<pre>${esc(plain(q.code))}</pre>` : '') + '<input id="l3-ss" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Your answer"><div class="fb" id="l3-ssf" aria-live="polite"></div>');
    b.done({ noGuide: true });
    const inp = $('l3-ss'); focusSoon(inp);
    const check = () => {
      if (!inp.value.trim() || inp.disabled) return; inp.disabled = true;
      const ok = [].concat(q.a).map(x => norm(String(x)).replace(/\s/g, '')).includes(norm(inp.value).replace(/\s/g, ''));
      addPts(ok ? (p === 't' ? PT.stretch : PT.safe) : (p === 't' ? PT.tried : 0)); if (ok) { right++; if (p === 't') stretchRight++; else safeRight++; } missed = !ok;
      sfx(ok ? 'correct' : 'softbad');
      say(ok ? (p === 't' ? 'Stretch landed! +15.' : 'Yes!') : (p === 't' ? 'Missed, but you stretched. That’s how you grow.' : 'Not quite.'), ok ? 'ok' : 'bad');
      if (ok && p === 't') stunt('slalom');
      $('l3-ssf').innerHTML = (ok ? '<b class="ok">Right.</b> ' : '<b class="bad">The answer is ' + esc([].concat(q.a)[0]) + '.</b> ') + esc(plain(q.why || ''));
      k++; const last = k >= rs.length;
      bar([{ label: last ? 'See my round' : 'Next round', cls: 'main', kbd: 'Enter', fn: () => { sfx('tap'); last ? end() : pickRound(''); } }]);
    };
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); check(); } };
    inp.oninput = () => { const bt = mainBtn(); if (bt && !inp.disabled) bt.disabled = !inp.value.trim(); };
    bar([{ label: 'Check', cls: 'main', kbd: 'Enter', disabled: true, fn: check }]);
  };
  const end = () => {
    const stn = [...picks].filter(p => p === 't').length;
    log('game', { game: 'safeStretch', level: s.level || 1, picks, stretches: stn, stretchRight, safeRight, of: rs.length, chances, retries });
    const st = stageNew(s), b = ctx(s);
    const blocks = [{ facts: [[stn + ' / ' + rs.length, 'times you picked Stretch'], [right + ' / ' + rs.length, 'answers right']] }, { p: s.end || '' }];
    b.header(s.kicker || 'Game · Safe or Stretch', 'Round done'); b.board(FU => measureBlocks(blocks, ST.W, FU), 'paper', { blocks }); b.done({ noGuide: true }); say('Nice work!', 'ok'); b.cont();
  };
  pickRound('');
};
G3.waitForIt = (s, a) => {
  const rs = s.rounds, PT = Object.assign({ now: 5, later: 15, miss: 0 }, s.points);
  let k = 0, waits = 0, switched = 0, earned = 0, paid = 0;
  const pv = r => ({ now: r.now ?? PT.now, later: r.later ?? PT.later });
  const kick = () => (s.kicker || 'Game · Wait for It') + ' · ' + (k + 1) + ' of ' + rs.length;
  const choose = msg => {
    const r = rs[k], v = pv(r), st = stageNew(s), b = ctx(s); light('red');
    b.header(kick(), (s.title || 'Now or later?') + (k === 0 && s.intro ? '\n' + plain(s.intro) : ''));
    if (msg) b.board(FU => measureBlocks([{ note: msg }], ST.W, FU), 'paper', { blocks: [{ note: msg }] });
    b.panels([{ text: '🍬 Take +' + v.now + ' now', sub: 'Yours right away. No risk.' }, { text: '⏳ Wait for +' + v.later, sub: r.tag || (r.q ? 'Answer one more question first. Miss it and you get ' + PT.miss + '.' : 'Wait ' + (r.secs || 5) + ' seconds first.') }], { lr: true, cols: 2, onTap: i => { sfx('select'); if (i) { waits++; wait(); } else take('You took +' + v.now + '.'); } });
    b.done({ noGuide: true }); if (k === 0) say(s.guide || 'Your call. Watch the light.', '', s.guide); bar([]);
  };
  const take = (msg, gaveIn) => { const v = pv(rs[k]); clearInterval(L3.timer); if (gaveIn) switched++; earned += v.now; addPts(v.now); sfx('softok'); step(msg); };
  const win = v => { paid++; earned += v.later; addPts(v.later); sfx('correct'); light('green'); say('Worth the wait. +' + v.later + '.', 'ok'); };
  const step = msg => { k++; if (k < rs.length) choose(msg); else end(msg); };
  const giveBtn = v => bar([{ label: '🍬 Take +' + v.now + ' now instead', cls: 'ghost', fn: () => { say('You took the sure thing. That’s allowed.', ''); take('You took +' + v.now + ' instead of waiting.', true); } }]);
  const wait = () => {
    const r = rs[k], v = pv(r), st = stageNew(s), b = ctx(s);
    if (!r.q) {
      let t = r.secs || 5; light('red');
      const hd = b.header(kick(), 'Hold on for +' + v.later + '…');
      const bd = b.board(FU => FU * (b.P ? 7 : 6.5), 'screen', { blocks: [{ big: t, size: 4 }, { p: 'seconds left. The light turns green when it pays.', center: true }] });
      b.done({ noGuide: true }); giveBtn(v);
      L3.timer = setInterval(() => { t--; if (!ST) return clearInterval(L3.timer); bd.draw([{ big: Math.max(0, t), size: 4 }, { p: 'seconds left. The light turns green when it pays.', center: true }]); sfx('tick'); if (t === 1) light('amber');
        if (t <= 0) { clearInterval(L3.timer); win(v); bar([]); setTimeout(() => ST && step('You waited and got +' + v.later + '.'), reduced ? 200 : 1400); } }, 1000);
      return;
    }
    light('amber');
    b.header(kick(), r.q);
    if (r.code) b.board(FU => measureBlocks([{ code: r.code }], ST.W, FU), 'paper', { blocks: [{ code: r.code }] });
    const pn = b.panels(r.opts.map(o => ({ text: o[0], mono: !!r.code })), { lanes: true, onTap: i => {
      if (L3.locked) return; L3.locked = true;
      const ok = !!r.opts[i][1], best = r.opts.find(o => o[1]);
      r.opts.forEach((o, j) => pn.paint(j, o[1] ? 'right' : j === i ? 'wrong' : 'dim')); kartLane(lerp(-1, 1, i / Math.max(1, r.opts.length - 1)));
      if (ok) win(v); else { if (PT.miss) { earned += PT.miss; addPts(PT.miss); } sfx('softbad'); light('red'); say('Missed this one. Waiting is a bet.', 'bad'); }
      hint((ok ? 'Right. ' : 'The answer is ' + plain(best[0]) + '. ') + plain(r.why || ''));
      bar([{ label: k < rs.length - 1 ? 'Next round' : 'See my round', cls: 'main', kbd: 'Enter', fn: () => { sfx('tap'); step(''); } }]);
    } });
    b.done({ noGuide: true }); giveBtn(v);
  };
  const end = msg => {
    const nowTotal = rs.reduce((t, r) => t + pv(r).now, 0), best = rs.reduce((t, r) => t + pv(r).later, 0), held = waits - switched;
    log('game', { game: 'waitForIt', level: s.level || 1, waits, held, of: rs.length, paid, switched, earned, nowTotal, best, chances: rs.length, retries: held }); L3.memo.wait = { level: s.level || 1, waits, held, of: rs.length };
    const st = stageNew(s), b = ctx(s); light('green');
    const blocks = [msg ? { note: msg } : null, { facts: [[held + ' / ' + rs.length, 'times you waited it out'], [earned, 'your points (taking every “now”: ' + nowTotal + ')'], ...(switched ? [[switched, 'times you gave up mid-wait']] : [])] }, { p: s.end || '' }];
    b.header(s.kicker || 'Game · Wait for It', 'Round done'); b.board(FU => measureBlocks(blocks, ST.W, FU), 'paper', { blocks }); b.done({ noGuide: true }); say('Nice work!', 'ok'); b.cont();
  };
  choose('');
};
G3.errorReplay = (s, a) => {
  const PT = Object.assign({ right: 10, twin: 10 }, s.points), q = s.items.map(it => ({ it, twin: false }));
  let k = 0, right = 0, misses = 0, opened = 0, skipped = 0; const TW = { seen: [0, 0], skip: [0, 0] };
  const draw = () => {
    const c = q[k], it = c.twin ? c.it.twin : c.it, st = stageNew(s), b = ctx(s);
    rewind(c.twin ? 'back' : 'q');
    b.header(c.twin ? '🔁 It’s back · one like the one you missed' : (s.kicker || 'Game · Error Replay') + ' · ' + (k + 1) + ' of ' + q.length, it.q + (k === 0 && s.intro && !c.twin ? '' : ''));
    if (it.code) b.board(FU => measureBlocks([{ code: it.code }], ST.W, FU), 'paper', { blocks: [{ code: it.code }] });
    const pn = b.panels(it.opts.map(o => ({ text: o[0], mono: !!it.code })), { lanes: true, onTap: i => answer(c, it, i, pn) });
    b.done({ noGuide: true }); bar([]);
    if (k === 0 && s.intro) say(plain(s.intro), '', s.intro);
  };
  const mark = (pn, it, i, showRight) => it.opts.forEach((o, j) => pn.paint(j, o[1] ? (showRight ? 'right' : 'dim') : j === i ? 'wrong' : 'dim'));
  const why = (it, i) => { const r = it.opts.find(o => o[1]); return '<p><b>' + (it.opts[i][1] ? 'Your answer' : 'Why not') + ':</b> ' + (it.opts[i][2] || '') + '</p>' + (it.opts[i][1] ? '' : '<p><b>Right answer:</b> ' + r[0] + '. ' + (r[2] || '') + '</p>') + (it.why ? '<p>' + it.why + '</p>' : ''); };
  const nextBtn = extra => bar([...(extra || []), { label: k < q.length - 1 ? 'Next' : 'See my round', cls: 'main', kbd: 'Enter', fn: () => { sfx('tap'); k++; k < q.length ? draw() : end(); } }]);
  const answer = (c, it, i, pn) => {
    if (L3.locked) return; L3.locked = true; const ok = !!it.opts[i][1];
    kartLane(lerp(-1, 1, i / Math.max(1, it.opts.length - 1)));
    if (c.twin) { const t = c.seen ? TW.seen : TW.skip; t[0]++; mark(pn, it, i, true); if (ok) { t[1]++; addPts(PT.twin); } sfx(ok ? 'correct' : 'softbad'); say(ok ? 'Got it the second time.' : 'Still tricky. Read this one.', ok ? 'ok' : 'bad'); whyToggle(why(it, i)); nextBtn(); return; }
    if (ok) { right++; addPts(PT.right); mark(pn, it, i, true); sfx('correct'); say('Yes!', 'ok'); hint(plain(it.opts[i][2] || '')); nextBtn(); return; }
    misses++; mark(pn, it, i, false); sfx('softbad'); say('Missed it. See why, or skip?', 'bad'); rewind('miss');
    const later = seen => { if (c.it.twin) q.splice(Math.min(q.length, k + 3), 0, { it: c.it, twin: true, seen }); };
    bar([{ label: 'Skip', cls: 'ghost', fn: () => { skipped++; sfx('tap'); later(false); mark(pn, it, i, true); hint('Skipped. A look-alike may come back later.'); say(''); nextBtn(); } },
      { label: 'See why', cls: 'main', kbd: 'Enter', fn: () => { opened++; sfx('select'); later(true); mark(pn, it, i, true); whyToggle(why(it, i)); say(''); nextBtn(); } }]);
  };
  const end = () => {
    const twins = TW.seen[0] + TW.skip[0], twinRight = TW.seen[1] + TW.skip[1];
    log('game', { game: 'errorReplay', level: s.level || 1, of: s.items.length, right, misses, opened, skipped, twins, twinRight,
      twinsSeen: TW.seen[0], twinRightSeen: TW.seen[1], twinsSkipped: TW.skip[0], twinRightSkipped: TW.skip[1], chances: misses, retries: opened });
    L3.memo.replay = { level: s.level || 1, misses, opened, twinRight, twins };
    const st = stageNew(s), b = ctx(s); rewind('done');
    const f = (x, y) => [x, y];
    const blocks = [{ facts: [f(right + ' / ' + s.items.length, 'right the first time'), ...(misses ? [f(opened + ' / ' + misses, 'misses where you tapped See why')] : []), ...(TW.seen[0] + TW.skip[0] ? [f((TW.seen[1] + TW.skip[1]) + ' / ' + (TW.seen[0] + TW.skip[0]), 'look-alikes right')] : [])] }, { p: s.end || '' }];
    b.header(s.kicker || 'Game · Error Replay', 'Round done'); b.board(FU => measureBlocks(blocks, ST.W, FU), 'paper', { blocks }); b.done({ noGuide: true }); say('Nice work!', 'ok'); b.cont();
  };
  draw();
};
/* station life: the traffic light is the wait, the rewind screen shows the replay state, the kart uses the ramp and the cones */
function light(c) { L3.light = c; if (!lightLit) return; const U = lightLit.userData, i = c === 'red' ? 0 : c === 'amber' ? 1 : 2; lightLit.position.set(0, U.ys[i], .5).applyMatrix4(U.m); lightLit.material.color.set(U.cs[i]); }
function rewind(state) { if (T.drawRewindMsg) T.drawRewindMsg(state); }
function stunt(kind) {
  const d = L3.stationDay; if (!d || reduced) return;
  const m = stations[d].m, Wp = (x, y, z) => V(x, y, z).applyMatrix4(m);
  const pts = kind === 'ramp' ? [Wp(0, 0, 9), Wp(0, 0, 3.2), Wp(0, 2.2, -3), Wp(0, 3.1, -5), Wp(0, 0, -8.5), Wp(0, 0, -11)]
    : Array.from({ length: 10 }, (_, i) => { const z = 9 - i * 2.1; return Wp(i === 0 || i === 9 ? 0 : (i % 2 ? -1.1 : 1.1), 0, z); });
  const home = L3.home, st0 = Wp(0, 0, 12), path = new THREE.CatmullRomCurve3([st0, ...pts]);     // the cut starts with the kart lined up at the station
  const cam = kind === 'ramp' ? { pos: Wp(9.5, 4.2, -1.5), look: Wp(0, 1.6, -3) } : { pos: Wp(8.5, 7, 1), look: Wp(0, 0, -1) };
  LC.override = cam; T.audioInit(); T.kartY = 0; ++L3.kTok;
  tween(2000, k => { const e = easeInOut(k), p = path.getPointAt(e), p2 = path.getPointAt(Math.min(1, e + .01)); car.x = p.x; car.z = p.z; T.kartY = p.y; car.h = Math.atan2(p2.x - p.x, p2.z - p.z); car.vf = 14 * Math.sin(k * Math.PI) + 4; }, () => {
    car.vf = 0; T.kartY = 0; const hm = L3.kartPark || home; car.x = hm.x; car.z = hm.z; car.h = hm.h; LC.override = null; L3.kartOut = false;
  });
  if (kind === 'ramp') setTimeout(() => T.SFX.up(), 900);
}

/* ================= lesson flow ================= */
const COURSE_T = d => (T.COURSE[d] || {}).title || '';
function prepare(lesson) {
  const out = [];
  for (const s of lesson.screens) {
    if (s.flag) continue;
    if (s.type === 'reviewSet') { s.items.forEach((q, i) => out.push(Object.assign({ type: 'quiz', kicker: 'Review · from Day ' + q.from + ' (' + (i + 1) + ' of ' + s.items.length + ')', review: true, id: 'rv' + q.from + '-' + i }, q))); continue; }
    out.push(s);
  }
  return out;
}
function render() {
  const sc = L3.screens, s = sc[L3.i];
  if (!s) return;
  L3.locked = false; keyFns.length = 0; hint('');
  const f = L3.i / Math.max(1, sc.length - 1);
  $('l3-fill').style.width = f * 100 + '%'; $('l3-car').style.left = f * 100 + '%'; $('l3-pts').textContent = L3.pts;
  // review games play at their station, everything else at today's post
  const stn = s.type === 'gameRound' && stations[L3.d] ? L3.d : 0;
  if (stn !== (L3.stationDay || 0)) { L3.stationDay = stn; L3.kartPark = null; if (stn) setAnchorStation(stn); else { setAnchorRoad(L3.d); car.x = L3.home.x; car.z = L3.home.z; car.h = L3.home.h; L3.kartOut = false; } }
  kartHome();
  turbo.userData.mood = null;
  stageNew(s);
  const a = ctx(s);
  try { (R3[s.type] || fallback)(s, a); }
  catch (e) { console.error('Drive 3D screen failed', s.type, e); stageNew(s); fallback(s, ctx(s)); }
}
/* any screen type with no 3D form: the old stand-in (title + a note), so the lesson still goes on */
function fallback(s, a) {
  const blocks = [{ k: s.kicker || s.type }, { h: plain(s.title || s.q || 'This part') }, { note: 'This screen type (' + s.type + ') has no 3D version yet. The real app shows it in 2D here.' }];
  a.header('Day ' + L3.d, COURSE_T(L3.d)); a.board(FU => measureBlocks(blocks, ST.W, FU), 'paper', { blocks }); a.done({ noGuide: true }); a.cont();
}
/* the lesson is done: live, the finish goes to the server first (same body as drive.js), and the way on shows once it is saved.
   Resolves true once saved (always true in the prototype). */
function finish() {
  if (L3.finished) return Promise.resolve(L3.saved);
  L3.finished = true;
  const first = !L3.replay;
  if (first) addPts(30);
  sfx('fanfare'); confetti();
  say(first ? '+' + L3.pts + ' points. Nice work.' : 'Replay done. Points count only the first time.', 'ok', first ? 'Nice work! Lesson done.' : null);
  const body = { day: L3.d, cid: cid(), at: Date.now(), pts: first ? L3.pts : 0, secs: Math.round((Date.now() - L3.t0) / 1000), events: L3.events, memo: first ? L3.memo : {} };
  L3.secs = body.secs;
  const on = () => { L3.saved = true; bar([{ label: L3.replay ? 'Back to the track' : 'Rate today’s lesson', cls: 'main ok', kbd: 'Enter', fn: () => close(true) }]); return true; };
  if (!T.save) return Promise.resolve(on());
  const send = () => {
    bar([{ label: 'Saving…', cls: 'main', disabled: true, fn: () => {} }]);
    return T.save(body).then(ok => {
      if (!L3.on || L3.d !== body.day) return false;
      if (ok) return on();
      say('Couldn’t save your lesson. Check your internet and try again.', 'bad');
      bar([{ label: 'Try again', cls: 'main', kbd: 'Enter', fn: send }]);
      return false;
    });
  };
  return send();
}
/* can every screen of this day play in 3D? (the track sends the day to the 2D lesson if not) */
function supported(d) { const l = DAYS()[d]; return !!l && prepare(l).every(s => R3[s.type] && (s.type !== 'gameRound' || G3[s.game])); }
function open(d, replay, at) {
  const lesson = DAYS()[d];
  if (!lesson) { toast('Couldn’t load this lesson.'); return false; }
  T.audioInit();
  Object.assign(L3, { on: true, d, replay: !!replay, i: 0, pts: 0, data: {}, memo: {}, finished: false, saved: false, combo: 0, events: [], t0: Date.now(), track: (T.COURSE[d] || {}).track, screens: prepare(lesson), c: T.TRACKS[T.COURSE[d].track].c, stationDay: 0, kartOut: false, typers: [], kTok: 0 });
  { const pk = place(sPost(d) - 3.6, 1.4); car.x = pk.x; car.z = pk.z; car.h = pk.h; car.vf = 0; }     // the kart waits at today's post (as after the race)
  L3.home = { x: car.x, z: car.z, h: car.h };
  $('l3').classList.add('on'); $('l3').style.setProperty('--c', L3.c); $('l3-pts').textContent = '0'; $('l3-ask').hidden = true;
  setAnchorRoad(d);
  T.setLesson(true);
  if (T.opened) T.opened(d);
  sfx('go');
  if (at) L3.i = Math.min(at, L3.screens.length - 1);
  render();
  return true;
}
function close(finished) {
  if (!L3.on) return;
  clearStage(); Voice.stop();
  L3.on = false; LC.override = null;
  $('l3').classList.remove('on'); $('l3-bar').innerHTML = ''; $('l3-ask').hidden = true;
  car.x = L3.home.x; car.z = L3.home.z; car.h = L3.home.h; car.vf = 0; T.kartY = 0;
  turbo.scale.setScalar(T.TS); turbo.userData.mood = null; turbo.userData.lessonScale = 0;
  light('red');
  rewind(null);
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  T.setLesson(false);
  if (finished && !L3.replay && !T.memo) { const m = memoGet(); Object.assign(m, L3.memo); try { localStorage.setItem(MEMO_KEY, JSON.stringify(m)); } catch {} }
  T.onClose(L3.d, !!finished, L3.replay, L3.secs);
}
function askClose() {
  if (L3.finished) { if (L3.saved) close(true); else { $('l3-ask').hidden = false; $('l3-stay').focus(); } return; }     // a finish that isn't saved yet: ask before leaving
  if (L3.i === 0) { close(false); return; }
  $('l3-ask').hidden = false; $('l3-stay').focus();
}
$('l3-x').onclick = askClose;
$('l3-stay').onclick = () => { $('l3-ask').hidden = true; };
$('l3-go').onclick = () => close(false);

/* ---- input ---- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function hitList(e, objs) { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.intersectObjects(objs, false); }
let drag = null, swipe0 = null;
canvas.addEventListener('pointerdown', e => {
  if (!L3.on || !ST) return;
  const dl = ST.drags.length && hitList(e, ST.drags.map(d => d.obj));
  if (dl && dl.length) { const d = ST.drags.find(x => x.obj === dl[0].object); drag = { d, id: e.pointerId }; try { canvas.setPointerCapture(e.pointerId); } catch {} d.fn(dl[0].uv); return; }
  if (ST.swipe) swipe0 = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointermove', e => {
  if (!L3.on || !ST) return;
  if (drag && drag.id === e.pointerId) { const h = hitList(e, [drag.d.obj]); if (h.length) drag.d.fn(h[0].uv); return; }
  const over = (ST.taps.length && hitList(e, ST.taps.map(t => t.obj)).length) || (ST.drags.length && hitList(e, ST.drags.map(t => t.obj)).length) || (ST.uvTaps && hitList(e, ST.uvTaps.map(t => t.obj)).length);
  canvas.style.cursor = over ? 'pointer' : '';
});
canvas.addEventListener('pointerup', e => {
  if (drag && drag.id === e.pointerId) { drag = null; return; }
  if (swipe0 && ST && ST.swipe) { const dx = e.clientX - swipe0.x; swipe0 = null; if (Math.abs(dx) > 70) { ST.swipe(dx); return; } }
});
function tapAt(e) {      // called by the track's canvas tap handler while a lesson is open
  if (!ST || !$('l3-ask').hidden) return;
  if (ST.uvTaps) { const h = hitList(e, ST.uvTaps.map(t => t.obj)); if (h.length) { ST.uvTaps[0].fn(h[0].uv); return; } }
  const h = ST.taps.length ? hitList(e, ST.taps.map(t => t.obj)) : [];
  if (h.length) { const t = ST.taps.find(x => x.obj === h[0].object); if (t && t.fn) { T.audioInit(); t.fn(); return; } }
  if (L3.tapAny) { L3.tapAny(); return; }
  for (const ty of L3.typers) ty.skip();
}
function key(e) {
  if (!$('l3-ask').hidden) { if (e.key === 'Escape') $('l3-ask').hidden = true; return; }
  const tg = e.target, typing = tg && (tg.tagName === 'TEXTAREA' || (tg.tagName === 'INPUT' && tg.type !== 'range'));
  if (e.key === 'Escape') { e.preventDefault(); askClose(); return; }
  if (e.defaultPrevented) return;
  if (typing) { if (e.key === 'Enter' && tg.tagName === 'INPUT') { const b = mainBtn(); if (b && !b.disabled) { e.preventDefault(); b.click(); } } return; }
  for (const fn of keyFns) if (fn(e.key, e)) { e.preventDefault(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
    if (document.activeElement && document.activeElement.tagName === 'BUTTON' && document.activeElement.closest('#l3') && e.key === ' ') return;
    e.preventDefault();
    const b = mainBtn(); if (b && !b.disabled) { b.click(); return; }
    for (const ty of L3.typers) ty.skip();
  }
}
function tick(dt, t) {
  if (!L3.on) return;
  for (const ty of L3.typers) ty.tick();
  L3.typers = L3.typers.filter(ty => !ty.fin);
  FORM.style.opacity = LC.override ? '0' : '';
  if (ST && ST.form && !FORM.hidden) {         // keep the text fields on the notice board's paper
    const f = ST.form, a = ST.g.localToWorld(V(f.x0, f.y1, .05)).project(camera), b = ST.g.localToWorld(V(f.x1, f.y0, .05)).project(camera);
    const L = (a.x + 1) / 2 * innerWidth, Tp = (1 - a.y) / 2 * innerHeight, R = (b.x + 1) / 2 * innerWidth, B = (1 - b.y) / 2 * innerHeight;
    FORM.style.left = L + 'px'; FORM.style.top = Tp + 'px'; FORM.style.width = Math.max(120, R - L) + 'px'; FORM.style.height = Math.max(60, B - Tp) + 'px';
  }
}
let rz = 0;
addEventListener('resize', () => { if (!L3.on) return; clearTimeout(rz); rz = setTimeout(() => { if (!L3.on || !ST) return; if (portrait() !== ST.P && !L3.finished) render(); else if (ST.bounds) frameCam(ST.bounds); }, 250); });   // only a phone turning round rebuilds the screen
window.__l3 = { open: (d, at) => open(d, false, at), supported, get L3() { return L3; }, get ST() { return ST; }, R3, close };
return { open, close, supported, tick, tap: tapAt, key, get on() { return L3.on; } };
}
