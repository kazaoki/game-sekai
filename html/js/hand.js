// 手に持つもの：転送カメラ、剣（地上）、ヤリ（水中）
import * as THREE from '../vendor/three.module.js';
import { hsl } from './boxes.js';
import { Vox } from './sculpt.js';

const steel = hsl(205, .2, .78), edge = hsl(200, .3, .92), dark = hsl(210, .25, .2), wood = hsl(26, .45, .36), gold = hsl(44, .75, .55), teal = hsl(172, .7, .5), body = hsl(205, .18, .3), red = hsl(14, .8, .55);
const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), glow = new THREE.MeshBasicMaterial({ vertexColors: true });

export function cameraModel() {
  const v = new Vox(), g = new Vox();
  for (let x = -7; x <= 7; x++) for (let y = 0; y <= 8; y++) for (let z = -2; z <= 2; z++) v.set(x, y, z, y > 6 ? steel : x === -7 || x === 7 ? dark : body);
  for (let x = -3; x <= 3; x++) for (let y = 9; y <= 11; y++) for (let z = -1; z <= 1; z++) v.set(x, y, z, steel);
  v.ball(0, 4, -4, 3.6, 3.6, 2.4, dark).ball(-5, 9, 0, 1, 1, 1, red);
  g.ball(0, 4, -6, 2.4, 2.4, .8, teal).ball(5, 10, 0, 1, 1, 1, teal).line([5, 9, 0], [5, 15, 0], .4, .4, steel).ball(5, 16, 0, 1.3, 1.3, 1.3, teal);
  for (const y of [2, 4, 6]) g.set(5, y, 3, y === 4 ? gold : teal);
  return { body: v.geometry(.02), glow: g.geometry(.02, [0, 0, 0], 1.3), limbs: [] };
}
function swordModel() {
  const v = new Vox();
  v.line([0, -7, 0], [0, 0, 0], 1, 1, (x, y) => y % 2 ? wood : dark).ball(0, -8, 0, 1.4, 1.4, 1.4, gold);
  for (let x = -5; x <= 5; x++) v.set(x, 1, 0, gold).set(x, 2, 0, gold);
  for (let y = 3; y < 33; y++) { const w = y > 28 ? Math.max(0, (33 - y) / 2) : 2; for (let x = -Math.floor(w); x <= w; x++) v.set(x, y, 0, Math.abs(x) >= Math.floor(w) ? edge : steel); }
  return { body: v.geometry(.022), glow: null, limbs: [] };
}
function spearModel() {
  const v = new Vox();
  v.line([0, -26, 0], [0, 24, 0], .8, .8, (x, y) => y % 9 === 0 ? gold : wood).ball(0, 24, 0, 1.6, 1.4, 1.6, gold);
  for (let y = 25; y < 38; y++) { const w = y < 29 ? y - 25 : (38 - y) / 2.4; for (let x = -Math.round(w); x <= w; x++) v.set(x, y, 0, Math.abs(x) > w - 1 ? edge : steel); }
  return { body: v.geometry(.022), glow: null, limbs: [] };
}

export class Hand {
  constructor(camera) {
    this.root = new THREE.Group();
    camera.add(this.root);
    this.items = {};
    for (const [name, make] of [['camera', cameraModel], ['sword', swordModel], ['spear', spearModel]]) {
      const m = make(), g = new THREE.Group();
      g.add(new THREE.Mesh(m.body, mat));
      if (m.glow) g.add(new THREE.Mesh(m.glow, glow));
      this.items[name] = g;
      this.root.add(g);
    }
    this.swingAt = 1; this.raise = 0; this.now = '';
  }
  // 縦長の画面では、手に持つものを内側の下へ寄せる
  fit(wide, tall) { this.root.position.set(Math.min(0, (wide - .8) * .7), -Math.max(0, tall - .73) * .55, 0); }
  swing() { this.swingAt = 0; }
  update(dt, name, step, hidden) {
    if (name !== this.now) { this.now = name; this.raise = 0; }
    this.raise = Math.min(1, this.raise + dt * 4);
    this.swingAt = Math.min(1, this.swingAt + dt / .34);
    this.root.visible = !hidden;
    for (const k in this.items) this.items[k].visible = k === name;
    const g = this.items[name], s = Math.sin(this.swingAt * Math.PI), sway = Math.sin(step * 1.6) * .012, low = (1 - this.raise) ** 2 * .5;
    if (name === 'camera') { g.position.set(.42 + sway, -.4 - low, -.72); g.rotation.set(.1, .3, -.05); g.scale.setScalar(.62); }
    if (name === 'sword') { g.scale.setScalar(.72); g.position.set(.44 + sway - s * .36, -.34 - low + s * .06, -.62 - s * .18); g.rotation.set(-.35 - s * 1.25, .25 + s * .5, -.12 + s * .95); }
    if (name === 'spear') { g.position.set(.34 + sway - s * .1, -.3 - low, -.55 - s * .55); g.rotation.set(-1.32, .1, .06); }
  }
}

// 持ち物の絵
export function meatModel() {
  const v = new Vox(), flesh = hsl(8, .6, .46), fat = hsl(22, .6, .8), bone = hsl(45, .3, .9);
  v.line([-9, -7, 0], [9, 7, 0], 1.2, 1.2, bone).ball(-10, -9, 0, 1.8, 1.8, 1.8, bone).ball(-11, -6.6, 0, 1.8, 1.8, 1.8, bone).ball(10, 9, 0, 1.8, 1.8, 1.8, bone).ball(11, 6.6, 0, 1.8, 1.8, 1.8, bone);
  v.ball(0, 0, 0, 9, 7.6, 7, (x, y, z) => (x + y * 2 + z + 60) % 7 < 1 ? fat : flesh);
  return { body: v.geometry(.05), glow: null, limbs: [] };
}
export function herbModel() {
  const v = new Vox(), a = hsl(130, .5, .42), b = hsl(105, .55, .52), pale = hsl(80, .5, .75);
  for (const [dx, h, c] of [[-7, 9, a], [7, 10, b], [-3, 14, b], [4, 15, a], [0, 17, b]]) { v.line([0, 0, 0], [dx, h, 0], .6, .5, pale); for (let i = 3; i < h; i += 3) for (const s of [-1, 1]) v.line([dx * i / h, i, 0], [dx * i / h + s * 3.6, i + 2, s], 1.1, .6, c); v.ball(dx, h, 0, 1.6, 2, 1.2, c); }
  v.ball(0, 2, 0, 2, 1, 2, hsl(18, .6, .5));
  return { body: v.geometry(.05), glow: null, limbs: [] };
}
