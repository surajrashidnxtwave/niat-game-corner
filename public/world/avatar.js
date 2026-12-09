// Shared student avatar: one builder for the avatar page, the hall and later corners.
// Saved in localStorage 'gc_avatar_v1' (this browser only; prototype).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const BODIES = [{ id: 'boy', name: 'Boy' }, { id: 'girl', name: 'Girl' }];
export const HAIRS = {
  boy:  [{ id: 'short', name: 'Short' }, { id: 'spiky', name: 'Spiky' }, { id: 'curly', name: 'Curly' }],
  girl: [{ id: 'pony', name: 'Ponytail' }, { id: 'long', name: 'Long' }, { id: 'bun', name: 'Bun' }],
};
export const SKINS = ['#E8B98F', '#D19A6E', '#B07A50', '#8A5A38', '#64402A'];
export const HAIR_COLS = ['#17110D', '#3B2416', '#6B4426', '#8C2F3A'];
export const HOODIES = ['#6C5CFF', '#FF4D8D', '#1FB98A', '#FFB020', '#3FD0FF', '#F3F1FF', '#26213F'];
export const DEFAULT = { body: 'boy', hair: 'short', skin: 1, hairCol: 0, hoodie: 0, glasses: false, name: '' };

const KEY = 'gc_avatar_v1';
export function loadAvatar() { try { const a = JSON.parse(localStorage.getItem(KEY)); return a ? { ...DEFAULT, ...a } : null; } catch { return null; } }
export function saveAvatar(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch {} }

const rb = (w, h, d, s = 2, r = .05) => new RoundedBoxGeometry(w, h, d, s, r);
let blobTex = null;
function blob() {
  if (blobTex) return blobTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return (blobTex = new THREE.CanvasTexture(c));
}

// Returns { g, legs, arms, head, torso } with the same joints the hall animates.
export function buildAvatar(a = DEFAULT, opts = {}) {
  const girl = a.body === 'girl';
  const skin = SKINS[a.skin % SKINS.length], hairC = HAIR_COLS[a.hairCol % HAIR_COLS.length], hood = HOODIES[a.hoodie % HOODIES.length];
  const mats = {}, L = c => mats[c] || (mats[c] = new THREE.MeshStandardMaterial({ color: c, roughness: .7 }));
  const g = new THREE.Group();
  const mk = (geo, c, x, y, z, p = g, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, L(c)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = !!opts.shadow; p.add(m); return m; };

  const legC = girl ? '#2E2A52' : '#252A44';
  const legs = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * (girl ? .11 : .13), .78, 0); g.add(p);
    mk(new THREE.CapsuleGeometry(girl ? .09 : .1, .5, 4, 8), legC, 0, -.36, 0, p); mk(rb(.2, .14, .32), girl ? '#FFFFFF' : '#F4F4F8', 0, -.72, .05, p); if (girl) mk(rb(.205, .04, .325, 1, .015), '#FF4D8D', 0, -.67, .05, p); return p; });
  const torso = mk(rb(girl ? .48 : .54, .62, girl ? .3 : .32, 3, .11), hood, 0, 1.08, 0);
  mk(rb(.16, .2, .04, 1, .02), shade(hood, -.12), 0, 1.0, (girl ? .15 : .16));   // hoodie pocket
  mk(new THREE.CylinderGeometry(.012, .012, .18, 5), '#F3F1FF', -.07, 1.28, girl ? .155 : .165); mk(new THREE.CylinderGeometry(.012, .012, .18, 5), '#F3F1FF', .07, 1.28, girl ? .155 : .165);   // strings
  const arms = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * (girl ? .31 : .35), 1.32, 0); g.add(p);
    mk(new THREE.CapsuleGeometry(girl ? .072 : .08, .44, 4, 8), hood, 0, -.26, 0, p); mk(new THREE.SphereGeometry(.072, 10, 8), skin, 0, -.55, 0, p); return p; });
  const head = new THREE.Group(); head.position.set(0, 1.66, 0); g.add(head);
  mk(rb(.44, .46, .42, 3, .15), skin, 0, 0, 0, head);
  mk(new THREE.SphereGeometry(.05, 8, 6), skin, -.225, -.01, 0, head); mk(new THREE.SphereGeometry(.05, 8, 6), skin, .225, -.01, 0, head);   // ears
  for (const s of [-1, 1]) { mk(new THREE.SphereGeometry(.036, 8, 6), '#0D0B1A', s * .1, .02, .21, head); mk(rb(.09, .02, .02, 1, .008), hairC, s * .1, .1, .212, head, 0, 0, s * (girl ? .12 : -.06)); }
  mk(rb(.1, .025, .02, 1, .01), '#B5546A', 0, -.11, .212, head);   // smile
  if (girl) { mk(new THREE.SphereGeometry(.028, 8, 6), '#FFD36B', -.23, -.07, .02, head); mk(new THREE.SphereGeometry(.028, 8, 6), '#FFD36B', .23, -.07, .02, head); }

  const H = a.hair;
  if (H === 'short' || H === 'spiky' || H === 'curly') {
    mk(rb(.48, .18, .46, 3, .08), hairC, 0, .2, -.02, head); mk(rb(.48, .3, .12, 2, .05), hairC, 0, .07, -.2, head);
    if (H === 'spiky') for (let i = 0; i < 5; i++) mk(new THREE.ConeGeometry(.07, .2, 5), hairC, -.16 + i * .08, .33, .02 - (i % 2) * .08, head, -.35, 0, (i - 2) * .12);
    if (H === 'curly') for (let i = 0; i < 9; i++) mk(new THREE.SphereGeometry(.1, 8, 6), hairC, -.17 + (i % 3) * .17, .27, .12 - Math.floor(i / 3) * .14, head);
    if (H === 'short') mk(rb(.3, .08, .12, 2, .03), hairC, -.06, .27, .16, head, .3, 0, .1);
  } else {
    mk(rb(.5, .2, .47, 3, .09), hairC, 0, .2, -.015, head);                     // top
    mk(rb(.5, .2, .1, 2, .04), hairC, 0, .18, .19, head, .2, 0, 0);                // fringe
    if (H === 'long') { mk(rb(.5, .62, .12, 2, .05), hairC, 0, -.08, -.2, head); mk(rb(.08, .5, .2, 2, .04), hairC, -.24, -.08, -.04, head); mk(rb(.08, .5, .2, 2, .04), hairC, .24, -.08, -.04, head); }
    else mk(rb(.5, .32, .12, 2, .05), hairC, 0, .06, -.2, head);
    if (H === 'pony') { mk(new THREE.SphereGeometry(.07, 8, 6), '#FF4D8D', 0, .2, -.27, head); mk(new THREE.CapsuleGeometry(.08, .34, 4, 8), hairC, 0, -.03, -.33, head, .35, 0, 0); }
    if (H === 'bun') { mk(new THREE.SphereGeometry(.15, 12, 10), hairC, 0, .36, -.1, head); mk(new THREE.TorusGeometry(.12, .025, 6, 16), '#FF4D8D', 0, .3, -.1, head, Math.PI / 2, 0, 0); }
  }
  if (a.glasses) {
    for (const s of [-1, 1]) mk(new THREE.TorusGeometry(.065, .014, 6, 18), '#141225', s * .1, .02, .225, head);
    mk(rb(.06, .014, .014, 1, .005), '#141225', 0, .03, .225, head);
  }
  if (opts.backpack !== false) mk(rb(girl ? .34 : .38, .42, .16, 2, .05), girl ? '#2B2349' : '#141225', 0, 1.1, -(girl ? .23 : .24));
  if (opts.blob !== false) { const sh = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false })); sh.position.y = .015; g.add(sh); }
  return { g, legs, arms, head, torso };
}

function shade(hex, k) { const c = new THREE.Color(hex); const h = {}; c.getHSL(h); c.setHSL(h.h, h.s, Math.max(0, Math.min(1, h.l + k))); return '#' + c.getHexString(); }
