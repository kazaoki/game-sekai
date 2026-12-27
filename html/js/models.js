// 生き物・植物の立体モデル。体の型（plan / form）ごとに彫刻する
import { Rng, hash } from './rng.js';
import { hsl } from './boxes.js';
import { Vox } from './sculpt.js';
import { ANIMALS, PLANTS } from './models-more.js';

const TAU = Math.PI * 2, SIDES = [-1, 1];
// variant：同じ種の中の個体差。色合いと模様、植物は枝ぶりが少し変わる
export function buildModel(def, variant = 0) {
  const t = variant ? { ...def.t, hue: def.t.hue + [0, 9, -9][variant], seed: hash(def.t.seed || 0, variant) } : def.t;
  return def.animal ? animalModel(t, variant) : plantModel(t);
}

// ======== 生き物 ========
// 正面は +z、足もとが y=0。limbs の kind が動き方を決める：leg / wing / sway / tent / seg
function animalModel(t, variant) {
  const plan = t.plan;
  const main = hsl(t.hue, .52, t.light), dark = hsl(t.hue, .5, t.light * .6), alt = hsl(t.hue2, .62, .6), pale = hsl(t.hue, .35, .86);
  const black = hsl(230, .3, .07), white = hsl(0, 0, 1), beak = hsl(38, .75, .55), sd = Math.round(t.hue * 10) + variant * 77;
  const v = new Vox(), glow = new Vox(), limbs = [];
  let u = .085 * t.size, pulse = 0;
  // 模様つきの肌。cy より下は腹
  const skin = cy => (x, y, z) => {
    switch (t.pattern) {
      case 'stripes': return ((z + 60 + Math.abs(x) * .3) / 2.4 | 0) % 2 ? main : alt;
      case 'spots': return hash(sd, x >> 1, y >> 1, z >> 1) % 6 === 0 ? alt : main;
      case 'belly': return y < cy - 1 ? pale : main;
      case 'fade': return main.clone().lerp(alt, Math.min(1, Math.max(0, (y - cy) / 7 + .4)));
      case 'patch': return hash(sd, (x + 40) / 4 | 0, y / 4 | 0, (z + 40) / 5 | 0) % 3 === 0 ? dark : main;
      default: return main;
    }
  };
  const limb = (kind, vox, pivot, extra = {}) => limbs.push({ kind, geo: vox.geometry(u, pivot, extra.lit ? 1.5 : 1), x: pivot[0] * u, y: pivot[1] * u, z: pivot[2] * u, phase: 0, side: 1, ...extra });
  const eyes = (w, y, z, big = 1) => { for (const s of SIDES) { for (let i = 0; i <= big; i++) for (let j = 0; j <= big; j++) v.set(s * w, y + i, z - j, black); v.set(s * w, y + big, z, white); } };
  const legs = (rows, w, len, front, back, r = 1.1, splay = 0) => {
    for (let i = 0; i < rows; i++) for (const s of SIDES) {
      const z = Math.round(rows === 1 ? (front + back) / 2 : front + (back - front) * i / (rows - 1)), g = new Vox(), foot = t.pattern === 'socks' ? pale : dark;
      g.line([s * w, len, z], [s * (w + splay * .5), len * .5, z - .6], r + .5, r, main).line([s * (w + splay * .5), len * .5, z - .6], [s * (w + splay), 1, z], r, r * .8, t.pattern === 'socks' ? pale : main);
      g.ball(s * (w + splay), .4, z + .7, r + .3, .9, r + 1, foot);
      limb('leg', g, [s * w, len, z], { phase: (i + (s > 0 ? 1 : 0)) % 2 * Math.PI });
    }
  };
  const ears = (w, top, z) => {
    for (const s of SIDES) {
      if (t.ears === 'long') v.line([s * w * .5, top, z], [s * (w * .5 + 1), top + 6, z - 1], 1, .6, main).line([s * w * .5, top + 1, z + 1], [s * (w * .5 + 1), top + 4, z], .5, .5, alt);
      if (t.ears === 'round') v.ball(s * w, top, z - 1, 1.9, 2, 1, dark).ball(s * w, top, z, 1, 1.2, .6, pale);
      if (t.ears === 'floppy') v.line([s * w, top - 1, z - 1], [s * (w + 2), top - 6, z - 1], 1.2, 1.4, dark);
      if (t.ears === 'horn') v.line([s * w * .6, top, z], [s * (w + 1), top + 5, z + 2], 1, .5, pale, k => [Math.sin(k * 3.1) * s * 1.2, 0, 0]);
      if (t.ears === 'antler') {
        v.line([s * w * .5, top, z - 1], [s * (w + 3), top + 7, z - 2], .6, .5, pale);
        for (const k of [.4, .7]) v.line([s * (w * .5 + (w * .5 + 3) * k), top + 7 * k, z - 1.5], [s * (w * .5 + (w * .5 + 3) * k + 1), top + 7 * k + 3, z + 1], .5, .5, pale);
      }
      if (t.ears === 'antenna') { v.line([s * w * .5, top, z], [s * (w + 1), top + 5, z + 2], .5, .5, dark); glow.ball(s * (w + 1), top + 6, z + 2, 1, 1, 1, alt); }
    }
    if (t.ears === 'crest') for (let i = 0; i < 6; i++) v.line([0, top - 1, z + 2 - i], [0, top + 1 + Math.sin((i + 1) / 7 * 3.1) * 3, z + 1 - i], .5, .5, i % 2 ? alt : dark);
  };
  const tail = (y, z) => {
    if (t.tail === 'none') return;
    const g = new Vox();
    if (t.tail === 'short') g.ball(0, y, z - 1, 1.6, 1.6, 1.8, pale);
    if (t.tail === 'long') g.line([0, y, z], [0, y + 3, z - 11], 1.5, .6, (x, yy, zz) => zz < z - 8 ? alt : main, k => [0, -Math.sin(k * 3.1) * 2, 0]);
    if (t.tail === 'ball') g.line([0, y, z], [0, y + 2, z - 6], .6, .6, dark).ball(0, y + 2, z - 7, 1.9, 1.9, 1.9, alt);
    if (t.tail === 'bushy') g.line([0, y, z], [0, y + 6, z - 6], 1.4, 2.8, (x, yy) => yy > y + 6 ? pale : dark, k => [0, 0, -Math.sin(k * 3.1) * 2]);
    if (t.tail === 'fan') for (let i = -3; i <= 3; i++) g.line([0, y, z], [i * 1.9, y + 7 - Math.abs(i), z - 3], .6, 1, i % 2 ? alt : dark);
    limb('sway', g, [0, y, z], { amp: .3, speed: 2.5 });
  };
  const back = (top, z0, z1, w) => {
    const n = z1 - z0;
    if (t.back === 'spikes') for (let z = z0; z <= z1; z += 2) v.line([0, top - 1, z], [0, top + 1 + Math.sin((z - z0 + 1) / (n + 2) * 3.1) * 3, z - 1], .9, .4, alt);
    if (t.back === 'sail') for (let z = z0; z <= z1; z++) v.line([0, top - 1, z], [0, top + 1 + Math.sin((z - z0 + 1) / (n + 2) * 3.1) * 5, z], .4, .4, z % 2 ? alt : dark);
    if (t.back === 'shell') v.ball(0, top - 2.5, (z0 + z1) / 2, w + 1, 4.4, n / 2 + .8, (x, y, z) => (Math.abs(x) + (z + 60)) % 4 < 1 ? alt : dark, (x, y) => y > top - 3);
    if (t.back === 'moss') for (let z = z0; z <= z1; z++) for (let x = -2; x <= 2; x++) if (hash(sd, x, z) % 3) v.line([x, top - 2, z], [x, top + hash(sd, z, x) % 3 - (Math.abs(x) > 1), z], .4, .4, hash(z, x) % 2 ? alt : hsl(120, .4, .45));
  };
  const wings = (y, z, w, len, chord, c1, c2, speed, row = 0) => {
    for (const s of SIDES) {
      const g = new Vox();
      for (let i = 0; i <= len; i++) { const k = i / len, d = chord * Math.sin(.6 + k * 2.2); for (let j = -d; j <= d * .45; j++) g.set(s * (w + i), y + (i > len * .6 ? 0 : 1), z + j - k * 2, j < -d + 1.6 || i > len - 2 ? c2 : c1); }
      limb('wing', g, [s * w, y, z], { side: s, speed, phase: row });
    }
  };

  if (ANIMALS[plan]) {
    ANIMALS[plan]({ t, v, glow, limb, eyes, legs, ears, tail, back, wings, skin, sd, main, dark, alt, pale, black, white, beak, u: () => u, scale: n => { u *= n; }, pulse: n => { pulse = n; } });
  } else if (plan === 'beast') {
    const [w, h, l] = { long: [3.4, 3.6, 7], round: [5, 5, 5.6], tall: [3.7, 5.2, 4.6] }[t.body], L = t.body === 'tall' ? 7 : 5, cy = L + h - 1;
    v.ball(0, cy, 0, w, h, l, skin(cy)).ball(0, cy + .6, l * .5, w * .92, h * .9, w, skin(cy));
    const hy = cy + h * (t.body === 'tall' ? 1.6 : .85), hz = l + 1.5;
    v.line([0, cy + 1, l * .55], [0, hy, hz - 1], w * .75, 2.4, skin(cy));
    v.ball(0, hy, hz, 3.3, 3.1, 3.2, main).ball(0, hy - 1.1, hz + 2.8, 2, 1.5, 1.7, pale).set(0, hy - .4, hz + 4.6, black);
    eyes(3, hy + .4, hz + 1.6); ears(2.8, hy + 3, hz - .5); tail(cy + h * .4, -l + .5); back(Math.round(cy + h), -Math.round(l * .6), Math.round(l * .4), w);
    legs(Math.max(1, t.legs / 2), w * .62, L, l * .55, -l * .55);
  } else if (plan === 'strider') {
    const L = 17;
    v.ball(0, L + 2, 0, 3.6, 3.2, 5.6, skin(L + 2)).line([0, L + 3, 4], [0, L + 9, 9], 1.7, 1.2, skin(L + 2)).ball(0, L + 10, 10, 2.3, 2.1, 3.1, main);
    v.line([0, L + 9, 12], [0, L + 6, 16], 1.1, .8, dark);
    eyes(2, L + 10, 11); ears(1.8, L + 12, 9); tail(L + 3, -5); back(L + 5, -4, 3, 3.6);
    legs(2, 2.6, L, 4, -4, .7, 2);
  } else if (plan === 'runner') {
    const L = 9;
    v.ball(0, L + 3, 0, 3.8, 4, 5.2, skin(L + 3)).line([0, L + 5, 3], [0, L + 13, 6], 1.7, 1.2, skin(L + 3), k => [0, 0, Math.sin(k * 3.1) * 1.6]).ball(0, L + 14, 6.5, 2.3, 2.2, 2.4, main);
    v.line([0, L + 13.6, 8], [0, L + 13, 13], 1.1, .5, beak);
    for (const s of SIDES) v.ball(s * 3.7, L + 3.6, -1, 1, 2.6, 4, (x, y, z) => z % 2 ? dark : alt);
    for (let i = -2; i <= 2; i++) v.line([0, L + 4, -4], [i * 1.6, L + 8 - Math.abs(i), -9], .8, .9, i % 2 ? alt : dark);
    eyes(2, L + 14, 7.4); ears(1.6, L + 16, 6);
    legs(1, 1.9, L, 0, 0, .8);
  } else if (plan === 'saurian') {
    u *= 1.25;
    v.ball(0, 11, 0, 5, 5, 8, skin(11)).line([0, 13, 6], [0, 27, 13], 2.9, 1.6, skin(11), k => [0, 0, Math.sin(k * 3.1) * 3]).ball(0, 28, 15, 2.1, 1.9, 3.3, main).ball(0, 27, 18, 1.5, 1.1, 1.2, pale);
    const g = new Vox().line([0, 11, -6], [0, 5, -21], 3.2, .7, skin(11), k => [0, -Math.sin(k * 3.1) * 1.5, 0]);
    limb('sway', g, [0, 11, -6], { amp: .22, speed: 1.4 });
    eyes(2, 28, 16); ears(1.6, 30, 14); back(16, -6, 5, 5); legs(2, 3.2, 8, 5, -5, 1.7);
  } else if (plan === 'crab') {
    v.ball(0, 5, 0, 7, 3, 4.6, skin(5)).ball(0, 6.4, -.4, 5, 2.4, 3.4, (x, y, z) => (x + z + 40) % 3 ? dark : alt);
    for (const s of SIDES) {
      v.line([s * 2, 7, 3], [s * 2.4, 11, 4], .5, .5, main).ball(s * 2.4, 12, 4, 1.3, 1.3, 1.3, black).set(s * 2.4 + s * .6, 13, 5, white);
      const g = new Vox().line([s * 6, 5, 3], [s * 10, 6, 7], 1, 1.1, main).ball(s * 9.6, 7, 10, 2.3, 2.6, 3.4, alt, (x, y, z) => !(y > 6 && y < 8 && z > 10));
      limb('tent', g, [s * 6, 5, 3], { amp: .16, speed: 2, phase: s });
      for (let i = 0; i < 3; i++) {
        const z = 2 - i * 2.4, l = new Vox().line([s * 5.5, 5, z], [s * 10, 7 - i * .3, z - i], .8, .7, main).line([s * 10, 7, z - i], [s * 12.5, 0, z - i * 1.6], .7, .5, dark);
        limb('leg', l, [s * 5.5, 5, z], { phase: i * 2 + (s > 0 ? 1.6 : 0), amp: .28 });
      }
    }
  } else if (plan === 'snail') {
    v.ball(0, 1, 0, 3, 1.8, 9, pale, (x, y) => y >= 0).line([0, 2, 5], [0, 7, 9], 2.3, 1.9, main);
    const sx = (x, y, z) => { const a = Math.atan2(y - 9, z + 2), r = Math.hypot(y - 9, z + 2); return (r * .9 + a / TAU * 4 + 20) % 4 < 1.6 ? alt : Math.abs(x) > 2.6 ? main : dark; };
    v.ball(0, 9, -2, 4.2, 7, 7, sx).ball(0, 9, -2, 5, 3, 3, sx);
    for (const s of SIDES) v.line([s, 8, 10], [s * 2.4, 13, 12], .5, .5, main).ball(s * 2.4, 13.6, 12, 1, 1, 1, black).set(s * 2.4, 14.6, 12.6, white);
    if (t.back === 'spikes') for (let i = 0; i < 6; i++) { const a = i / 5 * 2.6 + .3; v.line([0, 9 + Math.sin(a) * 6, -2 + Math.cos(a) * 6], [0, 9 + Math.sin(a) * 9.5, -2 + Math.cos(a) * 9.5], .8, .4, pale); }
  } else if (plan === 'worm') {
    v.ball(0, 3, 9, 3.4, 3.2, 3.2, main).ball(0, 2.2, 11.6, 1.8, 1.2, 1.2, pale); eyes(3, 4, 10.6); ears(2.2, 6, 9);
    for (let i = 0; i < 8; i++) {
      const g = new Vox(), z = 5.4 - i * 3.5, r = 3.1 - i * .26;
      g.ball(0, r - .2, z, r, r, 2.4, i % 2 ? alt : main);
      if (t.back !== 'none') g.line([0, r * 2 - 1, z], [0, r * 2 + 1.6, z - .8], .8, .4, dark);
      for (const s of SIDES) g.set(s * r, 0, z, dark).set(s * (r + 1), 0, z, dark);
      limb('seg', g, [0, 0, z], { phase: i * .75, amp: 1.7 * u });
    }
  } else if (plan === 'beetle') {
    v.ball(0, 5, -1, 5.6, 5, 7, (x, y, z) => x === 0 || z === 3 ? black : skin(5)(x, y, z), (x, y) => y >= 3).ball(0, 3.4, -1, 5, 1.6, 6.4, dark).ball(0, 4.6, 7, 3.2, 2.6, 2.6, dark);
    eyes(3, 5, 8);
    if (t.ears === 'antenna' || t.ears === 'long') ears(2, 6, 8); else v.line([0, 6, 8], [0, 12, 13], 1.3, .6, alt, k => [0, 0, Math.sin(k * 3.1) * 2]).set(-1, 12, 13, alt).set(1, 12, 13, alt).set(-2, 13, 13, alt).set(2, 13, 13, alt);
    for (const s of SIDES) for (let i = 0; i < 3; i++) limb('leg', new Vox().line([s * 4, 3, 4 - i * 4], [s * 8, 3.6, 4.5 - i * 4.8], .8, .6, black).line([s * 8, 3.6, 4.5 - i * 4.8], [s * 9.6, 0, 4.5 - i * 5], .6, .5, black), [s * 4, 3, 4 - i * 4], { phase: i * Math.PI + (s > 0 ? Math.PI : 0), amp: .3 });
  } else if (plan === 'capling') {
    v.ball(0, 7, 0, 3.4, 5, 3.2, pale).ball(0, 11, 0, 7.6, 6, 7.6, (x, y, z) => hash(sd, x >> 1, y >> 1, z >> 1) % 7 === 0 ? alt : main, (x, y) => y >= 11).ball(0, 10.4, 0, 6.6, 1, 6.6, dark);
    for (const s of SIDES) { v.set(s * 1.4, 7, 3, black).set(s * 1.4, 8, 3, black).set(s * 2, 6, 3, alt); limb('tent', new Vox().line([s * 3, 7, 0], [s * 6, 4, 1], .9, .9, pale), [s * 3, 7, 0], { amp: .5, speed: 5, phase: s }); }
    legs(1, 1.6, 3, 0, 0, 1);
  } else if (plan === 'bird') {
    v.ball(0, 5, 0, 3.2, 3.2, 5.4, skin(5)).ball(0, 7.6, 5, 2.7, 2.6, 2.7, main).line([0, 7, 7.4], [0, 6.4, 10.5], 1.1, .5, beak);
    eyes(2.4, 7.6, 6.2, 0); ears(2, 10, 4.6); tail(5.4, -4.6);
    wings(6, 0, 3, 11, 4, main, alt, 8); 
    for (const s of SIDES) v.line([s * 1.4, 2, -1], [s * 1.4, 0, -2], .5, .5, beak);
  } else if (plan === 'flutter') {
    u *= .8;
    v.line([0, 6, 5], [0, 5, -7], 1.5, .8, (x, y, z) => (z + 40) % 3 ? dark : alt).ball(0, 6.6, 6, 1.9, 1.9, 1.9, main); eyes(1.6, 7, 7, 0);
    for (const s of SIDES) { v.line([s, 8, 7], [s * 4, 14, 10], .4, .4, dark); glow.set(s * 4, 15, 10, alt); }
    for (const s of SIDES) for (const [r, z, k] of [[7.5, 3, 0], [5.4, -5, .4]]) {
      const g = new Vox();
      g.ball(s * (r + .8), 6, z + 1, r, .6, r * .85, (x, y, zz) => { const d = Math.hypot((x - s * (r + .8)) / r, (zz - z - 1) / (r * .85)); return d > .82 ? dark : d < .34 ? pale : d < .5 ? dark : k ? alt : main; });
      limb('wing', g, [s, 6, z], { side: s, speed: 7, phase: k, amp: .95 });
    }
  } else if (plan === 'dragonfly') {
    u *= .8;
    v.ball(0, 5, 4, 2.3, 2.3, 3, main).line([0, 5, 1], [0, 5, -15], 1.2, .7, (x, y, z) => (z + 40) % 4 < 2 ? alt : main).ball(0, 5.4, 8, 2, 1.8, 1.6, dark);
    for (const s of SIDES) v.ball(s * 2, 6, 8.6, 1.6, 1.6, 1.5, alt);
    glow.set(0, 5, -16, alt).set(0, 6, -16, alt);
    wings(6, 4, 1, 13, 1.9, pale, alt, 22); wings(6, 0, 1, 12, 1.9, pale, alt, 22, 1.6);
    for (const s of SIDES) for (let i = 0; i < 3; i++) v.line([s, 3, 5 - i], [s * 2.4, 1, 6 - i * 2], .4, .4, black);
  } else if (plan === 'balloon' || plan === 'jelly') {
    const sky = plan === 'balloon', T = 11; pulse = .07;
    v.ball(0, T + 1, 0, 6.6, sky ? 7.4 : 6, 6.6, (x, y, z) => ((Math.atan2(z, x) + Math.PI) / TAU * 12 | 0) % 2 ? main : t.pattern === 'plain' ? pale : alt, (x, y) => y >= T);
    v.ball(0, T, 0, 5.4, 1, 5.4, dark); glow.ball(0, T - 1.4, 0, 2.4, 1.6, 2.4, alt);
    if (sky) { eyes(6, T + 3, 2); v.line([0, T + 8, 0], [0, T + 11, 0], 1, .5, alt); }
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU, x = Math.cos(a) * 4.6, z = Math.sin(a) * 4.6, len = i % 2 ? 10 : 7, g = new Vox();
      g.line([x, T, z], [x * 1.15, T - len, z * 1.15], .7, .5, (q, y) => y % 3 ? pale : alt, k => [Math.sin(k * 7 + i) * 1.1, 0, Math.cos(k * 7 + i) * 1.1]);
      limb('tent', g, [x, T, z], { amp: .2, speed: 1.8, phase: a });
    }
  } else if (plan === 'ray') {
    v.ball(0, 3, 0, 4, 2.2, 7, (x, y, z) => y < 2 ? pale : skin(3)(x, y, z)); eyes(2.6, 4, 5, 0);
    for (const s of SIDES) { v.line([s * 1.8, 3, 6], [s * 2.6, 3, 10], .9, .5, dark); const g = new Vox(); for (let i = 0; i <= 11; i++) for (let j = -(6 - i * .45); j <= 6 - i * .75; j++) g.set(s * (3 + i), 3, j - i * .35, i > 9 ? alt : skin(3)(s * i, 9, Math.round(j))); limb('wing', g, [s * 3, 3, 0], { side: s, speed: 2.6, amp: .42 }); }
    limb('sway', new Vox().line([0, 3, -6], [0, 4, -20], .9, .4, dark), [0, 3, -6], { amp: .22, speed: 2 });
  } else if (plan === 'fish' || plan === 'angler' || plan === 'puffer') {
    const [w, h, l] = plan === 'angler' ? [4, 5.4, 6.4] : plan === 'puffer' ? [5.4, 5.4, 5.6] : { long: [2.2, 2.8, 8], round: [2.4, 6, 6], tall: [2, 7.4, 4.6] }[t.body], cy = h + 1;
    v.ball(0, cy, 0, w, h, l, skin(cy)); eyes(Math.max(1, w * .78), cy + h * .2, l * .58);
    if (plan === 'angler') { v.ball(0, cy - 1.6, l - 1, 2.8, 1.5, 1.6, black); for (const x of [-2, 0, 2]) v.set(x, cy - 1, l + .6, white).set(x + 1, cy - 3, l, white); v.line([0, cy + h - 1, 2], [0, cy + h + 3, l + 3], .5, .5, dark, k => [0, Math.sin(k * 3.1) * 3, 0]); glow.ball(0, cy + h + 2, l + 4, 1.4, 1.4, 1.4, alt); }
    if (plan === 'puffer') for (let i = 0; i < 26; i++) { const y = 1 - (i + .5) / 13, r = Math.sqrt(1 - y * y), a = i * 2.4, d = [Math.cos(a) * r, y, Math.sin(a) * r]; if (d[2] < .75) v.line(d.map((q, j) => q * 5 + (j === 1 ? cy : 0)), d.map((q, j) => q * 7.6 + (j === 1 ? cy : 0)), .5, .4, pale); }
    if (plan === 'fish') v.set(0, cy - .6, l + 1, pale);
    for (let z = -Math.round(l * .55); z <= l * .4; z++) { const f = Math.sin((z + l * .55) / l * 3.1), e = h * Math.sqrt(Math.max(0, 1 - (z / l) ** 2)); v.line([0, cy + e - 1, z], [0, cy + e + f * (t.back === 'sail' ? 5 : 2.4), z - 1.4], .4, .4, z % 2 ? alt : dark); if (z < 0) v.line([0, cy - e + 1, z], [0, cy - e - f * 1.6, z - 1], .4, .4, alt); }
    const g = new Vox();
    for (let i = 0; i <= 7; i++) { const e = 1 + i * .75; for (let y = -e; y <= e; y++) if (i < 5 || Math.abs(y) > (i - 4) * 1.5) g.set(0, cy + y, -l + 1 - i, i > 4 ? alt : i % 2 ? dark : main); }
    limb('sway', g, [0, cy, -l + 1], { amp: .5, speed: 6 });
    for (const s of SIDES) { const f = new Vox(); for (let i = 0; i < 5; i++) for (let j = 0; j <= i * .7 + 1; j++) f.set(s * (w - .6 + i), cy - 1 - i * .4, 1 - j - i * .4, alt); limb('wing', f, [s * (w - .6), cy - 1, 1], { side: s, speed: 4, amp: .4 }); }
  } else if (plan === 'squid') {
    v.line([0, 5, 2], [0, 5, -11], 3.4, .8, skin(5)).ball(0, 5, 4, 3, 2.9, 2.6, main); eyes(2.8, 5, 5);
    for (const s of SIDES) { const g = new Vox(); for (let i = 0; i < 5; i++) for (let j = 0; j < 7 - i * 1.3; j++) g.set(s * (1 + i), 5, -11 + j + i * .4, alt); limb('wing', g, [s, 5, -8], { side: s, speed: 4, amp: .5 }); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, x = Math.cos(a) * 1.9, y = 5 + Math.sin(a) * 1.9, len = i % 4 ? 8 : 13; limb('tent', new Vox().line([x, y, 6], [x * 1.8, 5 + (y - 5) * 1.8, 6 + len], .8, .5, (q, w, z) => z % 3 ? main : pale), [x, y, 6], { amp: .16, speed: 3, phase: a }); }
  } else if (plan === 'eel') {
    v.ball(0, 4, 10, 2.4, 2.4, 3.6, main).ball(0, 3.2, 13, 1.5, 1.2, 1.4, pale); eyes(2, 5, 11.4, 0); ears(1.6, 6, 9);
    for (let i = 0; i < 9; i++) { const g = new Vox(), z = 6 - i * 3.4, r = 2.4 - i * .17; g.ball(0, 4, z, r, r, 2.4, i % 2 ? alt : main).line([0, 5, z + 1], [0, 7.4 - i * .12, z - 1], .4, .4, dark).line([0, 5, z], [0, 7 - i * .12, z - 2], .4, .4, dark); limb('seg', g, [0, 4, z], { phase: i * .7, amp: 1.9 * u }); }
  } else if (plan === 'turtle') {
    v.ball(0, 4, 0, 6, 4.4, 7, (x, y, z) => (((x + 40) % 4 === 0) || ((z + 40) % 4 === 0) ? dark : alt), (x, y) => y >= 4).ball(0, 3.4, 0, 5.6, 1.6, 6.6, pale).line([0, 4, 6], [0, 5, 9], 1.7, 1.7, main).ball(0, 5.4, 10.4, 2.2, 2, 2.5, main); eyes(2, 6, 11.4, 0);
    for (const s of SIDES) for (const [z, len] of [[4, 8], [-5, 5]]) { const g = new Vox(); for (let i = 0; i <= len; i++) for (let j = 0; j < 4 - i * .25; j++) g.set(s * (4.6 + i), 3, z - j - i * .5, (i + j) % 3 ? main : dark); limb('wing', g, [s * 4.6, 3, z], { side: s, speed: 2.6, amp: .5, phase: z > 0 ? 0 : 1.5 }); }
  } else { // seahorse：立ち泳ぎ
    v.line([0, 6, 0], [0, 15, 1], 2, 2.8, (x, y) => y % 2 ? main : alt, k => [0, 0, Math.sin(k * 3.1) * -1.6]).ball(0, 18, 2.4, 2.3, 2.4, 2.8, main).line([0, 17.4, 4.6], [0, 16.8, 9.4], 1, .8, pale); eyes(2, 18, 3.6); ears(1.4, 20, 1.6);
    for (let y = 9; y < 17; y++) v.line([0, y, -2], [0, y + 1, -4 - Math.sin((y - 9) / 8 * 3.1) * 2], .4, .4, y % 2 ? alt : dark);
    const g = new Vox(); for (let i = 0; i < 26; i++) { const a = i / 26 * 7.4, r = 3.6 * (1 - i / 30); g.ball(0, 3 + Math.cos(a) * r - .2, 3.2 - Math.sin(a + .3) * r - 2.4, 1.2 - i * .02, 1, 1, i % 4 < 2 ? main : alt); }
    limb('sway', g, [0, 6, 0], { amp: .15, speed: 2 });
  }

  // 全体の大きさを測る
  const lo = [0, 0, 0], hi = [0, 0, 0], body = v.geometry(u);
  for (const [g, o] of [[body, [0, 0, 0]], ...limbs.map(l => [l.geo, [l.x, l.y, l.z]])]) {
    g.computeBoundingBox();
    ['x', 'y', 'z'].forEach((k, i) => { lo[i] = Math.min(lo[i], g.boundingBox.min[k] + o[i]); hi[i] = Math.max(hi[i], g.boundingBox.max[k] + o[i]); });
  }
  return { body, glow: glow.empty ? null : glow.geometry(u, [0, 0, 0], 1.5), limbs, pulse, height: hi[1], radius: Math.max(hi[0], hi[2], -lo[2] * .7) * .8, trunk: 0 };
}

// ======== 植物 ========
function plantModel(t) {
  const rng = new Rng(t.seed), v = new Vox(), glow = new Vox();
  const leaf = hsl(t.hue, .45, .44), leaf2 = hsl(t.hue + 14, .5, .55), leaf3 = hsl(t.hue - 12, .45, .36), bark = hsl(24, .3, .3), bark2 = hsl(28, .32, .38);
  const acc = hsl(t.hue2, .75, .62), pale = hsl(t.hue + 20, .25, .8), gold = hsl(46, .8, .6), lit = t.glow ? glow : v;
  const foliage = (x, y, z) => { const q = hash(t.seed, x, y, z) % 9; return q < 2 ? leaf3 : q < 5 ? leaf2 : leaf; };
  const wood = (x, y, z) => hash(t.seed, x, y >> 1, z) % 3 ? bark : bark2;
  const dir = a => [Math.cos(a), Math.sin(a)];
  let u = .3, trunk = 0;

  if (PLANTS[t.form]) {
    [u, trunk] = PLANTS[t.form]({ t, v, glow, lit, rng, leaf, leaf2, leaf3, bark, bark2, acc, pale, gold, foliage, wood });
  } else if (t.form === 'tree' || t.form === 'willow') {
    const h = rng.int(10, 17), lean = rng.range(-2, 2); trunk = 3;
    v.line([0, 0, 0], [lean, h, 0], 1.5, 1, wood);
    for (let i = 0; i < 5; i++) { const [c, s] = dir(i / 5 * TAU + .3); v.line([0, 2, 0], [c * 3.4, 0, s * 3.4], .9, .5, wood); }
    if (t.form === 'tree') {
      const n = rng.int(4, 6);
      for (let i = 0; i < n; i++) {
        const [c, s] = dir(i / n * TAU + rng.range(-.3, .3)), y0 = h * rng.range(.5, .8), r = rng.range(3.6, 5), d = rng.range(4, 6.5), y1 = y0 + rng.range(3, 6);
        v.line([lean * .7, y0, 0], [lean + c * d, y1, s * d], .9, .6, wood);
        v.ball(lean + c * d, y1 + 1, s * d, r, r * .68, r, foliage, (x, y, z) => hash(t.seed, z, x, y) % 11 > 0);
        for (let j = 0; j < 3; j++) { const a = rng.range(0, TAU); lit.ball(lean + c * d + Math.cos(a) * r * .8, y1 - r * .4, s * d + Math.sin(a) * r * .8, 1, 1, 1, acc); }
      }
      v.ball(lean, h + 3, 0, 5, 3.6, 5, foliage);
    } else {
      v.ball(lean, h + 1, 0, 7.5, 4, 7.5, foliage, (x, y) => y > h - 1);
      for (let i = 0; i < 26; i++) { const [c, s] = dir(i * 2.4), r = 4 + (i % 4) * 1.1, len = rng.range(5, h - 1); v.line([lean + c * r, h, s * r], [lean + c * (r + .8), h - len, s * (r + .8)], .5, .5, foliage); if (i % 3 === 0) lit.set(lean + c * (r + .8), h - len - 1, s * (r + .8), acc); }
    }
  } else if (t.form === 'palm' || t.form === 'fan') {
    u = .24; trunk = 3;
    const h = rng.int(17, 25), bx = rng.range(2, 5);
    v.line([0, 0, 0], [bx, h, 0], 1.7, 1, (x, y) => y % 3 ? bark2 : bark, k => [-Math.sin(k * 3.1) * 1.5, 0, 0]);
    if (t.form === 'palm') {
      for (let i = 0; i < 9; i++) { const [c, s] = dir(i / 9 * TAU); for (let j = 0; j < 12; j++) { const k = j / 11, y = h + 1 + Math.sin(k * 2.5) * 3.6 - k * k * 5, w = Math.sin(k * 3 + .15) * 1.9; for (let q = -w; q <= w; q++) v.set(bx + c * j - s * q, y - Math.abs(q) * .5, s * j + c * q, Math.abs(q) < .6 ? leaf3 : j % 2 ? leaf : leaf2); } }
      for (let i = 0; i < 5; i++) { const [c, s] = dir(i / 5 * TAU); lit.ball(bx + c * 1.8, h - 1, s * 1.8, 1.2, 1.2, 1.2, acc); }
    } else for (let i = 0; i < 9; i++) {
      const a = (i / 8 - .5) * 2.7, dx = Math.sin(a), dy = Math.cos(a);
      v.line([bx, h, 0], [bx + dx * 8, h + dy * 8, 0], .6, .6, bark2);
      for (let j = 0; j < 8; j++) { const w = Math.sin(j / 7 * 2.8 + .25) * 2; for (let q = -w; q <= w; q++) v.set(bx + dx * (7 + j) + dy * q, h + dy * (7 + j) - dx * q, i % 2 ? 0 : 1, j % 3 ? leaf : leaf2); }
      if (i % 2) lit.ball(bx + dx * 15.4, h + dy * 15.4, 0, .9, .9, .9, acc);
    }
  } else if (t.form === 'mushroom') {
    u = .17; trunk = 2;
    const one = (x0, z0, h, r) => {
      v.line([x0, 0, z0], [x0, h, z0], r * .32, r * .2, (x, y) => y % 5 ? pale : hsl(t.hue + 20, .25, .7), k => [Math.sin(k * 3.1) * r * .16, 0, 0]);
      v.ball(x0, h * .72, z0, r * .42, 1, r * .42, pale).ball(x0, h, z0, r, r * .75, r, (x, y) => y < h + 1.4 ? leaf3 : y > h + r * .5 ? leaf2 : leaf, (x, y) => y >= h);
      for (let x = -r + 1; x < r; x++) for (let z = -r + 1; z < r; z++) if (Math.hypot(x, z) < r - 1 && (Math.atan2(z, x) * 5 + 20 | 0) % 2) v.set(x0 + x, h - 1, z0 + z, pale);
      for (let i = 0; i < r * 1.4; i++) { const [c, s] = dir(i * 2.4), q = .3 + (i % 4) * .18; lit.ball(x0 + c * r * q, h + r * .75 * Math.sqrt(1 - q * q), z0 + s * r * q, 1.2, .8, 1.2, acc); }
    };
    one(0, 0, rng.int(13, 21), rng.range(7, 10)); one(6, 3, rng.int(5, 8), 3.6); one(-5, 5, rng.int(4, 6), 2.8);
  } else if (t.form === 'flower') {
    u = .075;
    for (const [x0, z0, h, r] of [[0, 0, rng.int(13, 18), 6], [5, -3, 9, 4], [-5, 3, 7, 3.4]]) {
      v.line([x0 * .4, 0, z0 * .4], [x0, h, z0], .7, .6, leaf, k => [Math.sin(k * 5), 0, 0]);
      for (let i = 0; i < 3; i++) { const [c, s] = dir(i * 2.1 + x0); v.line([x0 * .6, h * (.2 + i * .18), z0 * .6], [x0 * .6 + c * 5, h * (.2 + i * .18) + 2.4, z0 * .6 + s * 5], .9, 1.2, i % 2 ? leaf2 : leaf); }
      for (let i = 0; i < 8; i++) { const [c, s] = dir(i / 8 * TAU); lit.line([x0 + c, h, z0 + s], [x0 + c * r, h + (i % 2 ? 2.6 : .6), z0 + s * r], .9, i % 2 ? .9 : 1.3, i % 2 ? acc : hsl(t.hue2 + 16, .7, .72)); }
      v.ball(x0, h + .8, z0, 1.8, 1.5, 1.8, gold);
    }
  } else if (t.form === 'fern') {
    u = .075;
    for (let i = 0; i < 10; i++) { const [c, s] = dir(i / 10 * TAU), hh = i % 2 ? 10 : 7; for (let j = 0; j < 13; j++) { const k = j / 12, y = Math.sin(k * 2.5) * hh, w = Math.sin(k * 2.8 + .3) * 2.3; v.set(c * j, y, s * j, leaf3); if (j % 2) for (let q = 1; q <= w; q++) for (const e of SIDES) v.set(c * j - s * q * e, y - q * .3, s * j + c * q * e, q > 1 ? leaf2 : leaf); if (j === 12) lit.ball(c * j, y, s * j, .9, .9, .9, acc); } }
    v.line([0, 0, 0], [0, 9, 0], .7, .7, leaf2).ball(1, 10, 0, 1.6, 1.6, .7, leaf2);
  } else if (t.form === 'cactus') {
    u = .16; trunk = 2;
    const h = rng.int(14, 22), rib = (x, y, z) => (x + z + 40) % 2 ? leaf : leaf3;
    v.line([0, 0, 0], [0, h, 0], 2.3, 2.3, rib);
    for (const [s, ax] of [[-1, 0], [1, 0], [1, 1]]) { const y = h * rng.range(.3, .6), up = rng.range(4, 8), at = (d, yy) => ax ? [0, yy, d] : [s * d, yy, 0]; v.line(at(2, y), at(6, y + 1), 1.3, 1.4, rib).line(at(6, y + 1), at(6, y + 1 + up), 1.4, 1.4, rib); lit.ball(...at(6, y + up + 3), 1.3, 1, 1.3, acc); }
    for (let y = 2; y < h; y += 2) for (let i = 0; i < 6; i++) { const [c, s] = dir(i / 6 * TAU + y); v.set(c * 3.2, y, s * 3.2, pale); }
    for (let i = 0; i < 6; i++) { const [c, s] = dir(i / 6 * TAU); lit.line([0, h + 2, 0], [c * 2.6, h + 4, s * 2.6], .7, .7, acc); }
  } else if (t.form === 'crystal') {
    u = .12;
    for (let i = 0; i < 9; i++) { const [c, s] = dir(i * 2.4), d = i ? 2.4 + (i % 3) : 0, h = i ? rng.range(6, 12) : 18, lean = i ? .45 : 0; v.line([c * d, 0, s * d], [c * (d + h * lean), h, s * (d + h * lean)], i ? 1.5 : 2.2, .5, (x, y) => (x + y) % 5 === 0 ? pale : i % 2 ? leaf : leaf2); lit.line([c * (d + h * lean * .8), h * .85, s * (d + h * lean * .8)], [c * (d + h * lean * 1.08), h * 1.1, s * (d + h * lean * 1.08)], .8, .4, i ? pale : acc); }
    v.ball(0, 0, 0, 6.5, 1.6, 6.5, (x, y, z) => (x * z + y + 90) % 4 ? bark : bark2, (x, y) => y >= 0);
  } else if (t.form === 'spiral') {
    u = .13;
    const h = rng.int(18, 27);
    for (let i = 0; i < h * 3; i++) { const k = i / (h * 3), r = 3.6 * (1 - k) + .8; for (const o of [0, Math.PI]) { const [c, s] = dir(i * .2 + o); v.set(c * r, k * h, s * r, o ? leaf2 : leaf).set(c * r, k * h + 1, s * r, leaf); if (i % 7 === 3) { v.ball(c * (r + 1.8), k * h, s * (r + 1.8), 1.4, .7, 1.4, leaf3); if (i % 2) lit.set(c * (r + 2), k * h + 1, s * (r + 2), acc); } } }
    lit.ball(0, h + 1.4, 0, 1.9, 1.9, 1.9, acc);
  } else if (t.form === 'bamboo') {
    u = .15; trunk = 2;
    for (let i = 0; i < 6; i++) { const [c, s] = dir(i * 2.4), d = i ? 2.6 + i * .5 : 0, h = rng.int(16, 30); v.line([c * d, 0, s * d], [c * d * 1.25, h, s * d * 1.25], .9, .7, (x, y) => y % 6 ? leaf : pale); for (let y = 8; y < h; y += 5) { const [a, b] = dir(y + i); v.line([c * d * 1.1, y, s * d * 1.1], [c * d * 1.1 + a * 5, y + 1.5, s * d * 1.1 + b * 5], .5, .8, leaf2, k => [0, Math.sin(k * 3.1), 0]); if (y % 3 === 0) lit.set(c * d * 1.1 + a * 5, y, s * d * 1.1 + b * 5, acc); } }
  } else if (t.form === 'pitcher') {
    u = .1;
    for (let i = 0; i < 4; i++) { const [c, s] = dir(i / 4 * TAU + .4), d = 5, y = 4 + i * 2.2; v.line([0, 0, 0], [c * d, y + 6, s * d], .7, .5, leaf, k => [0, Math.sin(k * 3.1) * 4, 0]); v.ball(c * d, y + 1, s * d, 2.5, 3.6, 2.5, (x, yy) => yy > y + 3 ? acc : (x + yy + 40) % 3 ? leaf2 : acc, (x, yy, z) => !(yy > y + 1 && Math.hypot(x - c * d, z - s * d) < 1.4)); lit.ball(c * d - c, y + 6.4, s * d - s, 2.7, .7, 2.7, acc); }
    for (let i = 0; i < 7; i++) { const [c, s] = dir(i / 7 * TAU); v.line([0, 0, 0], [c * 6, 2, s * 6], .8, 1.2, leaf3, k => [0, Math.sin(k * 3.1) * 1.6, 0]); }
  } else if (t.form === 'puff') {
    u = .11;
    for (const [x0, z0, h, r] of [[0, 0, rng.int(16, 23), 6], [4, 3, 11, 3.6]]) { v.line([0, 0, 0], [x0, h, z0], .7, .6, leaf).ball(x0, h + r, z0, 1.5, 1.5, 1.5, leaf3); for (let i = 0; i < r * 12; i++) { const n = r * 12, y = 1 - (i + .5) / n * 2, q = Math.sqrt(Math.max(0, 1 - y * y)), [c, s] = dir(i * 2.4); v.line([x0, h + r, z0], [x0 + c * q * (r - 1), h + r + y * (r - 1), z0 + s * q * (r - 1)], .3, .3, pale); (i % 3 ? v : lit).set(x0 + c * q * r, h + r + y * r, z0 + s * q * r, i % 3 ? pale : acc); } }
    for (let i = 0; i < 7; i++) { const [c, s] = dir(i / 7 * TAU); v.line([0, 0, 0], [c * 6, 1, s * 6], .8, 1, i % 2 ? leaf : leaf2); }
  } else if (t.form === 'rosette') {
    u = .09;
    for (let k = 0; k < 4; k++) { const n = 10 - k * 2; for (let i = 0; i < n; i++) { const [c, s] = dir((i + k * .5) / n * TAU), d = 9 - k * 2.2, y = 1.5 + k * 2.6; v.line([c * 1.5, y * .5, s * 1.5], [c * d, y + 1.6, s * d], 1.1, 1.6, k % 2 ? leaf2 : leaf); (k > 1 ? lit : v).set(c * (d + 1.6), y + 3, s * (d + 1.6), acc); } }
    lit.line([0, 6, 0], [0, 15, 0], .8, .6, acc).ball(0, 16, 0, 1.8, 1.8, 1.8, acc);
  } else if (t.form === 'kelp') {
    u = .12;
    for (let i = 0; i < 6; i++) { const [c, s] = dir(i * 2.4), d = i * .8, h = rng.int(12, 21); for (let y = 0; y < h; y++) { const x = c * d + Math.sin(y * .45 + i) * 1.3, z = s * d + Math.cos(y * .4 + i) * .9; v.set(x, y, z, leaf3); const e = y % 4 < 2 ? 1 : -1; for (let q = 1; q <= 2.6 * Math.sin(y / h * 2.7 + .3); q++) v.set(x + e * q, y + q * .4, z, q > 1 ? leaf2 : leaf); if (y % 6 === 5) lit.set(x - e, y, z, acc); } }
  } else if (t.form === 'coral') {
    u = .11;
    const grow = (p, a, tilt, len, r, n) => { const [c, s] = dir(a), q = [p[0] + c * len * Math.sin(tilt), p[1] + len * Math.cos(tilt), p[2] + s * len * Math.sin(tilt)]; v.line(p, q, r, r * .75, n % 2 ? leaf : leaf2); if (n === 0) { lit.ball(q[0], q[1] + .6, q[2], 1.1, 1.1, 1.1, acc); return; } for (let i = 0; i < 3; i++) grow(q, a + i * 2.1 + rng.range(-.4, .4), rng.range(.3, .8), len * .72, r * .72, n - 1); };
    grow([0, 0, 0], 0, 0, 6, 1.9, 2);
    v.ball(4, 0, 3, 3, 3, 3, (x, y, z) => (x + z + y + 60) % 3 ? leaf3 : pale, (x, y) => y >= 0);
  } else { // lotus：水面に浮かぶ
    u = .1;
    for (const [x0, z0, r] of [[0, 0, 7], [11, 4, 5], [-7, 9, 4.4]]) { for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) { const d = Math.hypot(x, z); if (d <= r && !(x > 0 && Math.abs(z) < x * .3)) v.set(x0 + x, d > r - 1 ? 1 : 0, z0 + z, d > r - 1 ? leaf3 : (Math.atan2(z, x) * 4 + 30 | 0) % 3 ? leaf : leaf2); } }
    for (let k = 0; k < 3; k++) for (let i = 0; i < 8; i++) { const [c, s] = dir((i + k * .5) / 8 * TAU); lit.line([0, 1, 0], [c * (5 - k * 1.4), 3 + k * 1.8, s * (5 - k * 1.4)], .8, .9, k % 2 ? acc : hsl(t.hue2 + 14, .7, .76)); }
    v.ball(0, 4.4, 0, 1.4, 1.2, 1.4, gold);
  }
  u *= t.size;
  const { lo, hi } = v.bounds();
  return { body: v.geometry(u), glow: glow.empty ? null : glow.geometry(u, [0, 0, 0], 1.4), limbs: [], height: (hi[1] + 1) * u, radius: Math.max(hi[0], hi[2], -lo[0], -lo[2]) * u * .8, trunk };
}
