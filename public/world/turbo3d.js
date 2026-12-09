// Turbo, the Drive School mascot, in 3D. Built straight from the 2D art (public/assets/turbo/turbo-*.svg):
// a pink racing helmet with a navy visor face (two white pill eyes + smile), white top stripe, little top fin,
// ear bolts, three chin vents and a chin strap. No body: in the art he is only the helmet.
// Shared by track.html and drive.html so both always match.
//
// Units: 100 SVG px = 1 unit. Origin = bottom centre of the helmet, front = +z. Height ~1.74.
// Every face feature is placed by projecting its SVG (x, y) straight onto the helmet, so the front view
// lines up with the drawing.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const TURBO_COL = { pink: '#EE4C8E', dark: '#C2346F', visor: '#161A33', white: '#FFFFFF' };
export const TURBO_H = 1.74;

/* ---- the helmet outline (right half of the SVG path), as radius r at height h ---- */
const bez = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
const PROF = (() => {
  const P = [[0, 0], [.24, 0], [.44, .08]];
  // C174,158 162,172 144,178 (reversed: from 144,178 up to 174,138)
  for (let i = 1; i <= 8; i++) { const t = i / 8; P.push([(bez(144, 162, 174, 174, t) - 100) / 100, (186 - bez(178, 172, 158, 138, t)) / 100]); }
  P.push([.74, .80]);
  // dome: 174,106 C174,52 140,22 100,22
  for (let i = 1; i <= 14; i++) { const t = i / 14; P.push([(bez(174, 174, 140, 100, t) - 100) / 100, (186 - bez(106, 52, 22, 22, t)) / 100]); }
  return P;
})();
function R(h) {                              // helmet radius at height h
  if (h <= 0) return PROF[1][0];
  for (let i = 1; i < PROF.length; i++) { const [r1, h1] = PROF[i], [r0, h0] = PROF[i - 1]; if (h <= h1) return h1 === h0 ? Math.max(r0, r1) : r0 + (r1 - r0) * (h - h0) / (h1 - h0); }
  return 0;
}
// SVG point (x px, y px) -> a point on the front of the helmet, pushed out by `off`
function onFront(xp, yp, off = .012, out = new THREE.Vector3()) {
  const x = (xp - 100) / 100, h = (186 - yp) / 100, r = R(h);
  const z = Math.sqrt(Math.max(0, r * r - x * x));
  const n = new THREE.Vector3(x, 0, z).normalize();         // good-enough normal for an offset
  return out.set(x + n.x * off, h, z + n.z * off);
}
// a grid surface from fn(u, v) -> [xp, yp] (SVG px), coloured by col(u, v, xp, yp)
function patch(nu, nv, fn, col, off = .012) {
  const pos = [], cl = [], idx = [], c = new THREE.Color(), v3 = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, [xp, yp] = fn(u, v); onFront(xp, yp, off, v3); pos.push(v3.x, v3.y, v3.z);
    c.set(col(u, v, xp, yp)); cl.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g.toNonIndexed();
}
function paint(geo, color) {              // solid vertex colour, keep only position/normal/color
  geo = geo.index ? geo.toNonIndexed() : geo; const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'color'].includes(k)) geo.deleteAttribute(k);
  return geo;
}
// a white stroke drawn on the visor: quadratic curve in SVG px, as a thin tube
function stroke(p0, p1, p2, w, off = .03) {
  const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12, u = 1 - t; pts.push(onFront(u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1], off)); }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, w / 200, 6, false);
  // round caps
  const caps = [pts[0], pts.at(-1)].map(p => new THREE.SphereGeometry(w / 200, 8, 6).translate(p.x, p.y, p.z));
  return mergeGeometries([g, ...caps].map(x => paint(x, '#fff')));
}
function pill(xp, yp, wpx, hpx, off = .026) {       // a rounded eye, flattened onto the visor
  const r = wpx / 200, len = Math.max(0, hpx / 100 - 2 * r);
  const g = new THREE.CapsuleGeometry(r, len, 4, 10).scale(1, 1, .35);
  const p = onFront(xp, yp, off); g.rotateY(Math.atan2(p.x, p.z)); g.translate(p.x, p.y, p.z); return paint(g, '#fff');
}

/* ---- build ---- */
let cache = null;
function geos() {
  if (cache) return cache;
  const C = TURBO_COL, L = [];
  // shell
  L.push(paint(new THREE.LatheGeometry(PROF.map(([r, h]) => new THREE.Vector2(r, h)), 40), C.pink));
  // glossy highlight, top-left (ellipse 58,58 rx16 ry9 rot -38)
  const ca = Math.cos(-38 * Math.PI / 180), sa = Math.sin(-38 * Math.PI / 180);
  L.push(patch(12, 4, (u, v) => { const a = u * Math.PI * 2, rr = v; const ex = Math.cos(a) * 16 * rr, ey = Math.sin(a) * 9 * rr; return [58 + ex * ca - ey * sa, 58 + ex * sa + ey * ca]; }, () => '#F7A3C6', .016));
  // white stripe from the visor up over the top and down the back
  { const pos = [], w = .11;
    const band = (h0, h1, back) => { const g = [], N = 24; for (let j = 0; j < N; j++) { const ha = h0 + (h1 - h0) * j / N, hb = h0 + (h1 - h0) * (j + 1) / N;
        const q = (h, s) => { const r = R(h) + .022, ang = Math.asin(Math.min(1, w / Math.max(r, 1e-3))) * s + (back ? Math.PI : 0); return [r * Math.sin(ang), h, r * Math.cos(ang)]; };
        const a = q(ha, -1), b = q(ha, 1), c = q(hb, -1), d = q(hb, 1); g.push(...a, ...b, ...c, ...b, ...d, ...c); } return g; };
    pos.push(...band(1.12, 1.645, false), ...band(.7, 1.645, true));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    // the back band runs the other way round: make it double sided by adding a flipped copy
    const f = g.clone(); const p = f.attributes.position; for (let i = 0; i < p.count; i += 3) { const t = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)]; p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, ...t); } f.computeVertexNormals();
    L.push(paint(g, '#F7F3FA'), paint(f, '#F7F3FA')); }
  // top fin (rect 80,12 40x12)
  L.push(paint(new RoundedBoxGeometry(.4, .16, .62, 2, .06).translate(0, 1.66, -.02), C.dark));
  // ear bolts (circle r9 at 27,108 / 173,108)
  for (const s of [-1, 1]) {
    L.push(paint(new THREE.CylinderGeometry(.1, .1, .09, 16).rotateZ(Math.PI / 2).translate(s * .75, .78, 0), C.dark));
    L.push(paint(new THREE.CylinderGeometry(.04, .04, .02, 12).rotateZ(Math.PI / 2).translate(s * .8, .78, 0), '#F3C2D6'));
  }
  // visor: superellipse centred (100,106), half width 68, 33 up / 35 down; slanted glare on the left
  const n = 3.6;
  L.push(patch(34, 10, (u, v) => { const ux = u * 2 - 1, yh = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(ux), n)), 1 / n), vv = v * 2 - 1; return [100 + ux * 68, 106 + vv * (vv < 0 ? 33 : 35) * yh]; },
    (u, v, xp, yp) => { const l = 50 - (yp - 90) * .12, r = 72 - (yp - 82) * .26; return xp > l && xp < r && yp > 84 && yp < 127 ? '#2B3156' : C.visor; }, .014));
  // chin vents (3 bars) + chin strap
  for (const [y, w] of [[155, 36], [165, 28], [175, 20]]) L.push(patch(6, 1, (u, v) => [100 - w / 2 + u * w, y - 3 + v * 6], () => C.dark, .01));
  { const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14, u = 1 - t, xp = u * u * 66 + 2 * u * t * 100 + t * t * 134, yp = u * u * 184 + 2 * u * t * 196 + t * t * 184, x = (xp - 100) / 100; pts.push(new THREE.Vector3(x, (186 - yp) / 100 + .02, Math.sqrt(Math.max(0, .42 * .42 - x * x)) * .75 + .04)); }
    L.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, .03, 6, false), C.visor)); }
  const shell = mergeGeometries(L);
  // faces (white, unlit). Eye geometry is centred on the eye line so it can blink by scaling y.
  const EY = .84;
  const idleEyes = mergeGeometries([pill(78, 102, 10, 22), pill(122, 102, 10, 22)]).translate(0, -EY, 0);
  const idleMouth = stroke([88, 120], [100, 131], [112, 120], 5);
  const happyEyes = mergeGeometries([stroke([69, 106], [78, 93], [87, 106], 5), stroke([113, 106], [122, 93], [131, 106], 5)]).translate(0, -EY, 0);
  const happyMouth = (() => { const g = patch(10, 3, (u, v) => { const x = 88 + u * 24, t = u, top = 117, bot = (1 - t) * (1 - t) * 117 + 2 * (1 - t) * t * 137 + t * t * 117; return [x, top + (bot - top) * v]; }, () => '#fff', .026); return paint(g, '#fff'); })();
  const oopsMouth = stroke([88, 128], [100, 117], [112, 128], 5);
  cache = { shell, idleEyes, idleMouth, happyEyes, happyMouth, oopsMouth, EY };
  return cache;
}

let shellMat = null, faceMat = null;
// Returns { g, setFace(name), update(t) }. Faces: 'idle' | 'happy' | 'oops'. update() blinks now and then.
export function buildTurbo(opts = {}) {
  const G = geos();
  shellMat ||= new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 38, specular: new THREE.Color('#3a3a46') });
  faceMat ||= new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
  const g = new THREE.Group();
  const shell = new THREE.Mesh(G.shell, shellMat); g.add(shell);
  const mk = (geo, eye) => { const m = new THREE.Mesh(geo, faceMat); if (eye) m.position.y = G.EY; m.visible = false; g.add(m); return m; };
  const F = { idle: [mk(G.idleEyes, 1), mk(G.idleMouth)], happy: [mk(G.happyEyes, 1), mk(G.happyMouth)], oops: [mk(G.idleEyes, 1), mk(G.oopsMouth)] };
  let face = 'idle', nextBlink = 2 + Math.random() * 3, blinkT = -1;
  const setFace = f => { face = F[f] ? f : 'idle'; for (const k in F) for (const m of F[k]) m.visible = k === face; };
  setFace(opts.face || 'idle');
  const update = (t) => {
    const eyes = F[face][0]; if (face === 'happy') { eyes.scale.y = 1; return; }
    if (blinkT < 0 && t > nextBlink) blinkT = t;
    if (blinkT >= 0) { const k = (t - blinkT) / .14; eyes.scale.y = k < 1 ? Math.max(.12, Math.abs(1 - 2 * k)) : 1; if (k >= 1) { blinkT = -1; nextBlink = t + 2.5 + Math.random() * 3.5; } }
  };
  return { g, shell, setFace, update, get face() { return face; } };
}
