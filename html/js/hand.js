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
const item = (v, u = .05) => ({ body: v.geometry(u), glow: null, limbs: [] });
export function boneModel() {
  const v = new Vox(), c = hsl(45, .35, .88), shade = hsl(40, .25, .72), tint = (x, y, z) => (x * 3 + y + z * 5 + 90) % 11 < 1 ? shade : c;
  v.line([-9, -7, 0], [9, 7, 0], 2, 2, tint);
  for (const s of [-1, 1]) v.ball(s * 9, s * 11, 0, 3.2, 3.2, 2.8, tint).ball(s * 13, s * 6, 0, 3.2, 3.2, 2.8, tint);
  return item(v);
}
export function leatherModel() {
  const v = new Vox(), c = hsl(26, .5, .4), rim = hsl(24, .5, .27), spot = hsl(28, .45, .5);
  // 四すみに足の形が残る、広げた一枚革
  const wide = y => 8 + (Math.abs(y) > 6 ? 4 : 0) - (Math.abs(y) > 9 ? 2 : 0) - (Math.abs(y) < 3 ? 1 : 0), inside = (x, y) => Math.abs(y) <= 11 && Math.abs(x) <= wide(y) && !(Math.abs(y) > 8 && Math.abs(x) < 4);
  for (let x = -12; x <= 12; x++) for (let y = -11; y <= 11; y++) if (inside(x, y)) {
    const edge = !inside(x + 1, y) || !inside(x - 1, y) || !inside(x, y + 1) || !inside(x, y - 1);
    v.set(x, y, Math.round(Math.sin(x * .4) * 1.2), edge ? rim : Math.hypot(x + 3, y - 3) < 2.6 || Math.hypot(x - 4, y + 3) < 2 ? spot : c);
  }
  return item(v);
}
export function sashimiModel() {
  const v = new Vox(), c = hsl(10, .8, .62), line = hsl(20, .7, .88), leaf = hsl(125, .5, .4);
  v.ball(0, -2, 0, 14, 1.2, 8, leaf);
  // 斜めに重ねた3切れ
  for (const o of [-8, 0, 8]) for (let y = 0; y <= 8; y++) for (let z = -5; z <= 5; z++) for (let x = 0; x < 3; x++) v.set(o + x + y * .6 - 3, y, z, (z + y + 20) % 4 === 0 ? line : c);
  return item(v);
}
export function gutsModel() {
  const v = new Vox(), c = hsl(350, .55, .62), deep = hsl(4, .6, .36);
  v.ball(-5, 4, -1, 6, 4.4, 4, deep);
  v.line([-9, -4, 0], [10, -2, 0], 2.6, 2.6, c, k => [0, Math.sin(k * 13) * 4, Math.cos(k * 13) * 3]).line([10, -2, 0], [3, 7, 1], 2.4, 2, c, k => [Math.sin(k * 6) * 2, 0, 0]);
  return item(v);
}
export function powderModel() {
  const v = new Vox(), g = new Vox(), wood = hsl(24, .4, .3), band = hsl(210, .1, .2), fire = hsl(46, 1, .62);
  // 小さなたる。暗い洞窟でも見つけられるよう、帯と導火線の先が光る
  for (let y = 0; y <= 15; y++) { const r = 5 + Math.sin(y / 15 * Math.PI) * 1.6; v.ball(0, y, 0, r, .5, r, (x, yy, z) => y === 2 || y === 13 ? band : (x + z + 40) % 3 ? wood : hsl(24, .4, .36)); }
  for (let a = 0; a < 40; a++) g.set(Math.cos(a * .157) * 7.2, 7.5, Math.sin(a * .157) * 7.2, fire);
  v.line([0, 15, 0], [3, 20, 0], .6, .6, hsl(40, .3, .7));
  g.ball(3, 21, 0, 1.5, 1.5, 1.5, fire);
  return { body: v.geometry(.045), glow: g.geometry(.045, [0, 0, 0], 1.4), limbs: [] };
}
export function flagItemModel() {
  const v = new Vox(), g = new Vox(), cloth = hsl(14, .85, .56), light = hsl(30, .9, .7), pole = hsl(35, .3, .75);
  // たたんで置かれた旗。先の玉が光る
  v.line([0, 0, 0], [0, 22, 0], .7, .7, pole).ball(0, 0, 0, 3, 1.4, 3, hsl(30, .1, .4), (x, y) => y >= 0);
  for (let x = 1; x < 12; x++) for (let y = 0; y < 8; y++) if (x < 10 || Math.abs(y - 3.5) > x - 10) v.set(x, 13 + y, Math.sin(x * .8) * 1.2, y === 3 || y === 4 ? light : cloth);
  g.ball(0, 23.5, 0, 1.7, 1.7, 1.7, hsl(46, 1, .62));
  return { body: v.geometry(.045), glow: g.geometry(.045, [0, 0, 0], 1.4), limbs: [] };
}
// 星の特産品。地上に落ちていて、遠くからでも分かるよう一部が光る
const lit = (v, g) => ({ body: v.geometry(.045), glow: g.geometry(.045, [0, 0, 0], 1.4), limbs: [] });
export function honeyModel() {
  const v = new Vox(), g = new Vox(), amber = hsl(38, .9, .5), deep = hsl(30, .85, .4), lid = hsl(28, .35, .3);
  // ハチミツのつぼ
  for (let y = 0; y <= 13; y++) { const r = 4.4 + Math.sin(y / 13 * Math.PI) * 2.6; v.ball(0, y, 0, r, .5, r, y > 8 ? amber : deep); }
  v.ball(0, 14, 0, 4.6, 1, 4.6, lid).ball(0, 16, 0, 1.6, 1.4, 1.6, lid);
  g.ball(-2, 9, 6.2, 1.6, 3, .6, hsl(46, 1, .7)).ball(3, 19.5, 0, 1.4, 1.4, 1.4, hsl(46, 1, .62));
  return lit(v, g);
}
export function saltModel() {
  const v = new Vox(), g = new Vox(), pink = hsl(12, .55, .8), white = hsl(20, .3, .93), shade = hsl(10, .4, .66);
  // うす桃色の岩塩のかたまり
  for (const [cx, cz, w, h] of [[0, 0, 5, 12], [-6, 2, 3, 7], [5, -3, 3, 8], [3, 5, 2, 5]]) for (let x = -w; x <= w; x++) for (let z = -w; z <= w; z++) for (let y = 0; y <= h - Math.max(0, Math.abs(x) + Math.abs(z) - w); y++) v.set(cx + x, y, cz + z, y === h ? white : (x + z + y + 60) % 5 === 0 ? shade : pink);
  g.ball(0, 14.5, 0, 1.6, 1.6, 1.6, hsl(10, 1, .8));
  return lit(v, g);
}
export function iceModel() {
  const v = new Vox(), g = new Vox(), blue = hsl(195, .7, .78), pale = hsl(190, .6, .92), deep = hsl(205, .7, .6);
  // すきとおった氷の柱
  for (const [cx, cz, w, h] of [[0, 0, 3, 18], [-5, 3, 2, 10], [5, -2, 2, 12], [2, 5, 2, 7]]) for (let y = 0; y <= h; y++) { const r = y > h - 4 ? Math.max(0, w - (y - h + 4)) : w; for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) v.set(cx + x, y, cz + z, x === -r || z === r ? pale : y < 3 ? deep : blue); }
  g.ball(0, 19.5, 0, 1.5, 1.5, 1.5, hsl(190, 1, .85)).ball(5, 13.5, -2, 1, 1, 1, hsl(190, 1, .85));
  return lit(v, g);
}
export function chiliModel() {
  const v = new Vox(), g = new Vox(), hot = hsl(6, .9, .5), tip = hsl(24, 1, .55), stem = hsl(110, .5, .36);
  // 赤くそり返ったトウガラシ。先が熱で光る
  for (const [ox, rot] of [[-4, 0], [4, 1.9]]) {
    const c = Math.cos(rot), s = Math.sin(rot);
    v.line([ox, 15, 0], [ox + c * 9, 3, s * 9], 3, 1, hot, k => [0, Math.sin(k * Math.PI) * -3, 0]).line([ox, 15, 0], [ox - c * 2, 20, -s * 2], 1, .8, stem);
    g.ball(ox + c * 9.6, 2, s * 9.6, 1.5, 1.5, 1.5, tip);
  }
  return lit(v, g);
}
export function sugarModel() {
  const v = new Vox(), g = new Vox(), white = hsl(285, .35, .92), violet = hsl(280, .55, .76);
  // 花のように開いた、結晶ざとう
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, r = i % 2 ? 7 : 5; v.line([0, 0, 0], [Math.cos(a) * r, i % 2 ? 9 : 14, Math.sin(a) * r], 2.4, .8, (x, y) => y % 4 === 0 ? violet : white); }
  v.line([0, 0, 0], [0, 19, 0], 2.8, 1, (x, y) => y % 4 === 0 ? violet : white);
  g.ball(0, 20.5, 0, 1.6, 1.6, 1.6, hsl(290, 1, .85));
  return lit(v, g);
}
export function truffleModel() {
  const v = new Vox(), g = new Vox(), dark = hsl(265, .25, .2), mid = hsl(270, .25, .3), star = hsl(52, 1, .7);
  // 黒くごつごつしたかたまりに、星のような粒が光る
  v.ball(0, 6, 0, 7, 6, 7, (x, y, z) => (x * 7 + y * 3 + z * 5 + 90) % 4 ? dark : mid).ball(5, 8, 3, 4, 4, 4, dark).ball(-5, 5, -3, 4, 4, 4, mid).ball(-2, 11, 3, 3.4, 3, 3.4, dark);
  for (const [x, y, z] of [[0, 12.4, 0], [7.4, 6, 0], [-7.4, 7, 1], [2, 8, 7.4], [-3, 5, -7.4], [6, 11.4, 4], [-4, 13.6, 4]]) g.set(x, y, z, star).set(x + 1, y, z, star).set(x, y, z + 1, star).set(x, y + 1, z, star);
  return lit(v, g);
}
// 落ちているものの形
export const PICKUP = { powder: powderModel, flag: flagItemModel, honey: honeyModel, salt: saltModel, ice: iceModel, chili: chiliModel, sugar: sugarModel, truffle: truffleModel };
export function spiceModel() {
  const v = new Vox(), bag = hsl(34, .4, .6), tie = hsl(12, .7, .45), red = hsl(14, .85, .5), gold = hsl(40, .9, .55);
  // 口をしばった小袋と、こぼれた粒
  v.ball(0, -3, 0, 8, 8, 6, (x, y) => (x + y + 40) % 6 === 0 ? hsl(34, .35, .5) : bag).ball(0, 5, 0, 3, 1.4, 2.6, tie).ball(0, 8, 0, 4.4, 2.4, 3, bag);
  for (const [x, y, z, c] of [[-10, -10, 3, red], [-7, -11, 5, gold], [9, -10, 4, red], [11, -11, 2, gold], [6, -11, 6, red], [-12, -11, 1, gold]]) v.ball(x, y, z, 1.2, 1.2, 1.2, c);
  return item(v);
}
export function leafModel() {
  const v = new Vox(), c = hsl(115, .5, .4), pale = hsl(85, .5, .68);
  for (let y = -9; y <= 13; y++) {
    const w = Math.sin((y + 10) / 24 * Math.PI) ** .8 * 8;
    for (let x = -Math.floor(w); x <= w; x++) v.set(x, y, Math.round(Math.abs(x) * .3), x === 0 || (y - Math.abs(x) + 40) % 5 === 0 ? pale : c);
  }
  v.line([0, -15, 0], [0, -9, 0], .9, .9, pale);
  return item(v);
}
export function fruitModel() {
  const v = new Vox(), c = hsl(8, .75, .5), light = hsl(24, .85, .62), leaf = hsl(115, .5, .42);
  v.ball(-3, 0, 0, 7, 8, 7, (x, y) => y > 4 ? light : c).ball(3, 0, 0, 7, 8, 7, (x, y) => y > 4 ? light : c);
  v.line([0, 7, 0], [1, 13, 0], .9, .9, wood).ball(6, 12, 0, 4.4, 1.8, 2, leaf);
  return item(v);
}
export function seedModel() {
  const v = new Vox(), c = hsl(32, .5, .42), line = hsl(42, .5, .72);
  for (const [cx, cy, cz] of [[-6, -3, 0], [6, -4, 1], [0, 5, -1]]) v.ball(cx, cy, cz, 3.8, 5.6, 2.8, x => Math.abs(x - cx) % 3 === 1 ? line : c).ball(cx, cy + 5, cz, 1.2, 2, 1.2, line);
  return item(v, .06);
}
export function flowerModel() {
  const v = new Vox(), petal = hsl(335, .75, .68), deep = hsl(335, .7, .55), leaf = hsl(115, .5, .42);
  v.line([0, -14, -1], [0, 4, -1], .9, .9, leaf).ball(4, -8, -1, 4, 1.8, 1.4, leaf).ball(-4, -5, -1, 4, 1.8, 1.4, leaf);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; v.ball(Math.cos(a) * 5.6, 5 + Math.sin(a) * 5.6, 0, 3.4, 3.4, 1.4, (x, y) => Math.hypot(x, y - 5) < 5 ? deep : petal); }
  v.ball(0, 5, 1, 2.8, 2.8, 2, gold);
  return item(v);
}
