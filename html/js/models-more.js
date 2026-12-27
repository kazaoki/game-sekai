// 生き物・植物の型の追加分。models.js から道具（kit）を受け取って彫刻する
import { hash } from './rng.js';
import { hsl } from './boxes.js';
import { Vox } from './sculpt.js';

const TAU = Math.PI * 2, SIDES = [-1, 1];
const dir = a => [Math.cos(a), Math.sin(a)];

// ======== 生き物 ========
export const ANIMALS = {
  // ---- 陸 ----
  trunker({ v, limb, legs, eyes, skin, scale, main, dark, pale, alt }) {
    scale(1.25);
    v.ball(0, 12, 0, 6, 5.8, 8, skin(12)).ball(0, 14.4, 8, 4.4, 4.6, 4.2, main).ball(0, 17, 7, 3, 2, 3, alt);
    eyes(4, 15, 10);
    for (const s of SIDES) {
      limb('sway', new Vox().ball(s * 7, 14, 6, 3.6, 4.6, .8, dark).ball(s * 7, 14, 7, 2.4, 3.2, .6, alt), [s * 4, 14, 6], { amp: .3, speed: 2, phase: s });
      v.line([s * 2.4, 12, 11], [s * 3, 9.6, 16], .9, .5, pale);
    }
    limb('tent', new Vox().line([0, 13, 11.5], [0, 2, 16], 1.9, 1, (x, y) => y % 3 ? main : dark, k => [0, 0, Math.sin(k * 3.1) * 2.4]), [0, 13, 11.5], { amp: .16, speed: 1.8 });
    limb('sway', new Vox().line([0, 13, -7], [0, 6, -11], .6, .5, dark).ball(0, 5, -11, 1, 1.4, 1, alt), [0, 13, -7], { amp: .3, speed: 3 });
    legs(2, 3.5, 8, 5, -5, 1.9);
  },
  quill({ v, legs, eyes, ears, main, pale, alt, dark, black }) {
    v.ball(0, 5, 0, 4, 3.4, 6, (x, y) => y < 4 ? pale : main).ball(0, 4.6, 6, 2.7, 2.6, 2.8, main).ball(0, 4, 8.6, 1.4, 1.2, 1.4, pale).set(0, 4.4, 10, black);
    for (let i = 0; i < 70; i++) {
      const a = (i * 2.4) % Math.PI, k = (i % 11) / 10, z = 3.4 - k * 9, c = Math.cos(a), s = Math.sin(a);
      v.line([c * 3.4, 5 + s * 2.8, z], [c * 6.4, 6 + s * 7, z - 5], .4, .4, (x, y, q) => y > 9 || Math.abs(x) > 5 ? (i % 3 ? pale : alt) : dark);
    }
    eyes(2.4, 5, 7); ears(2.2, 7, 5.6); legs(2, 2.4, 3, 3.4, -3.4, .8);
  },
  hopper({ v, limb, legs, eyes, ears, skin, main, dark, pale, alt }) {
    v.line([0, 8, -2], [0, 15, 1], 4.2, 2.7, skin(9)).ball(0, 9, 2.6, 2.5, 2.8, 1.8, pale).ball(0, 11.4, 3.2, 1.8, .8, 1.6, dark);
    v.ball(0, 18, 3, 2.6, 2.5, 3, main).ball(0, 17, 5.6, 1.5, 1.3, 1.7, pale);
    eyes(2.2, 18.6, 4.4); ears(2, 20, 2);
    limb('sway', new Vox().line([0, 7, -4], [0, 1.4, -16], 2.2, .9, (x, y, z) => z < -13 ? alt : main), [0, 7, -4], { amp: .2, speed: 2 });
    for (const s of SIDES) limb('tent', new Vox().line([s * 2.6, 13, 2], [s * 3.4, 9, 5], .9, .6, main).ball(s * 3.4, 8.4, 5.4, .9, .9, .9, dark), [s * 2.6, 13, 2], { amp: .22, speed: 3, phase: s });
    legs(1, 3.4, 7, 0, 0, 1.6);
  },
  roller({ v, limb, legs, eyes, ears, main, dark, alt, pale }) {
    v.ball(0, 5, 0, 5, 5.2, 7, (x, y, z) => (z + 60) % 3 === 0 ? dark : (z + 60) % 6 < 3 ? main : alt, (x, y) => y >= 3).ball(0, 3.4, 0, 4.2, 1.6, 6, pale);
    v.ball(0, 4.4, 7.6, 2.2, 2, 2.6, main).line([0, 4, 9], [0, 3, 12.4], 1.2, .6, pale);
    eyes(1.8, 5, 8.6, 0); ears(1.6, 6, 7);
    limb('sway', new Vox().line([0, 4, -6], [0, 1.6, -13], 1.3, .5, (x, y, z) => z % 2 ? dark : alt), [0, 4, -6], { amp: .3, speed: 2.4 });
    legs(2, 2.6, 3, 3.6, -3.6, .9);
  },
  scorpion({ v, glow, limb, eyes, skin, main, dark, alt }) {
    for (let i = 0; i < 5; i++) v.ball(0, 3.6, 4 - i * 2.4, 3.6 - i * .3, 2, 1.8, i % 2 ? dark : skin(3));
    eyes(1.4, 5, 5.4, 0);
    const tail = new Vox();
    for (let i = 0; i < 9; i++) { const a = i / 8 * 3.5; tail.ball(0, 4 + (1 - Math.cos(a)) * 5.4, -7 - Math.sin(a) * 6, 1.7 - i * .08, 1.6, 1.7, i % 2 ? dark : main); }
    tail.line([0, 14, -3.6], [0, 11, .6], 1.2, .5, alt);
    limb('sway', tail, [0, 4, -7], { amp: .16, speed: 1.6 });
    glow.set(0, 5, 0, alt).set(0, 5, -3, alt);
    for (const s of SIDES) {
      limb('tent', new Vox().line([s * 2.6, 3.6, 4], [s * 7, 4.4, 8], .8, .9, main).ball(s * 7, 4.6, 11, 1.9, 1.7, 3, alt, (x, y, z) => !(Math.round(x) === Math.round(s * 7) && z > 11)), [s * 2.6, 3.6, 4], { amp: .18, speed: 2.2, phase: s });
      for (let i = 0; i < 4; i++) limb('leg', new Vox().line([s * 3, 3.6, 2.6 - i * 2.2], [s * 6.6, 5, 3.4 - i * 2.8], .6, .6, main).line([s * 6.6, 5, 3.4 - i * 2.8], [s * 9, 0, 3.8 - i * 3.2], .6, .4, dark), [s * 3, 3.6, 2.6 - i * 2.2], { phase: i * 1.6 + (s > 0 ? 1.6 : 0), amp: .28 });
    }
  },
  mantis({ v, limb, eyes, skin, main, dark, pale, alt, black }) {
    v.line([0, 9, -11], [0, 10, 0], 1.4, 2.4, (x, y, z) => (z + 60) % 3 ? main : dark).line([0, 10, 0], [0, 18, 4], 1.7, 1.2, skin(12));
    v.ball(0, 20, 5, 2.6, 1.9, 1.9, main).line([0, 18.6, 6], [0, 17.6, 6.8], .9, .5, pale);
    for (const s of SIDES) {
      v.ball(s * 2.6, 21, 5.4, 1.2, 1.4, 1.3, alt).set(s * 3, 21, 6.6, black).line([s, 22, 5], [s * 3.4, 26, 8], .4, .4, dark);
      limb('sway', new Vox().line([s * 1.2, 12, 0], [s * 2.8, 10.4, -11], .7, 1.5, alt), [s * 1.2, 12, 0], { amp: .08, speed: 2, phase: s });
      limb('tent', new Vox().line([s * 1.6, 16, 4], [s * 3, 13, 9], .7, .9, main).line([s * 3, 13, 9], [s * 2.8, 18.6, 11], 1, .6, dark).line([s * 2.8, 18.6, 11], [s * 2.6, 13.6, 13], .7, .4, alt), [s * 1.6, 16, 4], { amp: .2, speed: 2.4, phase: s });
      for (let i = 0; i < 2; i++) limb('leg', new Vox().line([s * 1.8, 10, -1 - i * 4], [s * 6, 12, -i * 6], .5, .5, main).line([s * 6, 12, -i * 6], [s * 8, 0, 1 - i * 8], .5, .4, dark), [s * 1.8, 10, -1 - i * 4], { phase: i * Math.PI + (s > 0 ? Math.PI : 0), amp: .26 });
    }
  },
  frog({ v, limb, skin, main, dark, pale, black, white, alt }) {
    v.ball(0, 4.6, 0, 5, 3.6, 5.4, (x, y, z) => y < 3.6 ? pale : skin(4)(x, y, z)).line([-3.6, 4.4, 4.6], [3.6, 4.4, 4.6], .4, .4, dark);
    for (const s of SIDES) {
      v.ball(s * 2.8, 8, 2.4, 1.8, 1.8, 1.8, main).ball(s * 3, 8.2, 3.6, 1, 1.1, .9, black).set(s * 3, 9, 4.4, white).set(s * 4.4, 3.6, 4, alt);
      limb('leg', new Vox().ball(s * 5, 3.4, -2.6, 1.8, 2.8, 3.4, main).line([s * 5.6, 1.4, -4], [s * 6.4, .4, 1.6], 1, 1.2, dark), [s * 4.6, 4, -2.6], { phase: 0, amp: .5 });
      limb('leg', new Vox().line([s * 3.4, 3.4, 3], [s * 4.4, .4, 5], 1.1, .9, main).ball(s * 4.6, 0, 5.6, 1.4, .7, 1.4, dark), [s * 3.4, 3.4, 3], { phase: Math.PI, amp: .3 });
    }
  },
  waddler({ v, limb, legs, eyes, ears, main, dark, pale, beak, alt }) {
    v.ball(0, 9, 0, 4.4, 7.2, 4, (x, y, z) => z > 1 && Math.abs(x) < 3.4 ? pale : y > 12 ? dark : main).line([0, 13.4, 3.4], [0, 13, 7], 1.1, .5, beak).ball(0, 10.6, 3.4, 2.4, .7, 1, alt);
    eyes(2.4, 13.6, 3, 0); ears(1.8, 16, 0);
    for (const s of SIDES) limb('wing', new Vox().line([s * 4, 12, 0], [s * 6, 5, -.6], 1, 1.3, dark), [s * 4, 12, 0], { side: s, speed: 5, amp: .3 });
    legs(1, 1.9, 2.6, .6, .6, .9);
  },
  swinger({ v, limb, legs, eyes, ears, skin, main, dark, pale, alt, black }) {
    v.ball(0, 10, 0, 3.4, 4.4, 2.8, skin(10)).ball(0, 9.4, 1.6, 2.2, 3, 1.6, pale).ball(0, 16.4, 1, 3.4, 3.2, 3, main).ball(0, 15.8, 3.2, 2.2, 2, 1.2, pale);
    v.set(0, 15.6, 4.6, black).set(-1, 14.6, 4.2, dark).set(0, 14.4, 4.4, dark).set(1, 14.6, 4.2, dark);
    eyes(1.4, 16.6, 4, 0); ears(2.8, 18.6, .6);
    for (const s of SIDES) limb('leg', new Vox().line([s * 3.4, 13, 0], [s * 6, 7.6, .4], 1.2, .9, main).line([s * 6, 7.6, .4], [s * 5.4, 1.6, 2], .9, .9, main).ball(s * 5.4, 1, 2.4, 1.2, 1.1, 1.4, dark), [s * 3.4, 13, 0], { phase: s > 0 ? 0 : Math.PI, amp: .45 });
    const tail = new Vox();
    for (let i = 0; i < 26; i++) { const k = i / 25, a = k * 5.4, r = 5 * (1 - k * .55); tail.ball(0, 8 + Math.sin(a) * r + k * 3, -3 - k * 4 - (1 - Math.cos(a)) * r * .7, .9, .9, .9, i > 19 ? alt : main); }
    limb('sway', tail, [0, 8, -3], { amp: .3, speed: 1.8 });
    legs(1, 1.9, 6.4, 0, 0, 1);
  },
  serpent({ v, limb, eyes, u, main, dark, pale, alt }) {
    v.line([0, 2, 5], [0, 10, 8], 1.8, 1.8, (x, y, z) => z > 7 ? pale : y % 3 ? main : alt).ball(0, 9, 7, 3.6, 3, .9, (x, y) => Math.abs(x) > 2 ? alt : main).ball(0, 11.6, 9.4, 2.2, 1.6, 2.8, main);
    v.line([0, 11, 12], [0, 10.6, 14], .4, .4, hsl(350, .8, .5)).set(-1, 10.6, 15, hsl(350, .8, .5)).set(1, 10.6, 15, hsl(350, .8, .5));
    eyes(1.8, 12, 10.6, 0);
    for (let i = 0; i < 11; i++) {
      const z = 4 - i * 2.8, r = 2 - i * .12;
      limb('seg', new Vox().ball(0, r - .1, z, r, r, 2, (x, y) => y < r * .5 ? pale : i % 3 === 0 ? alt : i % 3 === 1 ? main : dark), [0, 0, z], { phase: i * .7, amp: 2.4 * u() });
    }
  },
  peacock({ v, glow, limb, legs, eyes, skin, main, dark, alt, pale, beak }) {
    v.ball(0, 9, 0, 3, 3.2, 4.6, skin(9)).line([0, 10, 3], [0, 17, 5], 1.6, 1.1, main, k => [0, 0, Math.sin(k * 3.1)]).ball(0, 18, 5.4, 1.9, 1.8, 2.1, main).line([0, 17.6, 7], [0, 17, 10], .8, .4, beak);
    for (let i = -1; i <= 1; i++) { v.line([0, 19, 5], [i * 1.8, 23, 4], .3, .3, dark); glow.set(i * 1.8, 24, 4, alt); }
    eyes(1.6, 18, 6.2, 0);
    const fan = new Vox();
    for (let i = 0; i < 13; i++) {
      const a = (i / 12 - .5) * 2.7, x = Math.sin(a), y = Math.cos(a);
      fan.line([x * 1.4, 10 + y, -4], [x * 15, 10 + y * 15, -7], .4, .7, i % 2 ? main : dark).ball(x * 16, 10 + y * 16, -7, 1.9, 1.9, .7, i % 2 ? alt : pale).ball(x * 16, 10 + y * 16, -6, 1, 1, .5, dark);
    }
    limb('sway', fan, [0, 10, -4], { amp: .1, speed: 1.4 });
    legs(1, 1.5, 7, 0, 0, .6);
  },
  slime({ v, glow, limb, eyes, pulse, sd, main, dark, pale, alt }) {
    pulse(.09);
    v.ball(0, 0, 0, 6.4, 8, 6.4, (x, y, z) => y > 6 ? pale : hash(sd, x >> 1, y >> 1, z >> 1) % 5 === 0 ? alt : main, (x, y) => y >= 0).ball(0, 0, 0, 7.6, 1.4, 7.6, dark, (x, y) => y >= 0);
    eyes(3, 4, 5); v.line([-1.6, 2.4, 6], [1.6, 2.4, 6], .4, .4, dark);
    for (let i = 0; i < 5; i++) { const [c, s] = dir(i * 2.4); glow.set(c * 4.4, 5.4, s * 4.4, alt); }
    limb('sway', new Vox().line([0, 7, 0], [0, 12, -2], 1, .5, main).ball(0, 13, -2, 1.4, 1.4, 1.4, alt), [0, 7, 0], { amp: .5, speed: 3 });
  },

  // ---- 空 ----
  bee({ v, limb, wings, eyes, main, dark, pale, alt, black }) {
    v.ball(0, 6, -2, 3.6, 3.6, 5.4, (x, y, z) => (z + 60) % 4 < 2 ? black : alt).ball(0, 6.4, 4, 3, 3, 2.6, main).line([0, 6, -7], [0, 5.6, -10], .7, .4, pale);
    eyes(2.4, 6.6, 5.2);
    for (const s of SIDES) { v.line([s, 9, 5], [s * 3, 12, 7], .4, .4, black).ball(s * 3, 12.6, 7, .8, .8, .8, alt); for (let i = 0; i < 3; i++) v.line([s * 2, 3, 2 - i * 2], [s * 3, .6, 1 - i * 2], .4, .4, black); }
    wings(9, 1, 1, 8, 2.8, pale, pale, 26); wings(9, -2, 1, 6, 2, pale, dark, 26, .6);
  },
  whale({ v, glow, limb, eyes, scale, main, dark, pale, alt }) {
    scale(1.9);
    v.ball(0, 9, 0, 6.4, 5.4, 11, (x, y, z) => y < 7 ? (Math.round(x) % 2 ? pale : dark) : z % 7 === 0 ? dark : main).line([0, 9, -8], [0, 11, -16], 3.4, 1.4, main);
    eyes(5.4, 8.6, 6); v.ball(0, 14, 2, 1.2, .8, 1.2, dark);
    for (const s of SIDES) for (let i = 0; i < 5; i++) glow.set(s * (6 - i * .3), 10.4, 4 - i * 3, alt);
    limb('tent', new Vox().ball(-3.4, 11.4, -18, 3.8, .8, 2.2, dark).ball(3.4, 11.4, -18, 3.8, .8, 2.2, dark), [0, 11, -15], { amp: .22, speed: 1.4 });
    for (const s of SIDES) limb('wing', new Vox().line([s * 5, 7, 2], [s * 13, 5.4, -3], 1.8, .9, (x) => Math.abs(x) > 11 ? alt : dark), [s * 5, 7, 2], { side: s, speed: 1.4, amp: .35 });
  },
  kite({ v, glow, limb, eyes, main, dark, pale, alt }) {
    for (let z = -9; z <= 8; z++) { const w = z > 1 ? (9 - z) * 1.2 : (z + 10) * .85; for (let x = -Math.round(w); x <= w; x++) v.set(x, 6 - Math.abs(x) * .16, z, Math.abs(x) > w - 1.5 ? dark : x === 0 ? pale : (x > 0) === (z > 0) ? main : alt); }
    v.ball(0, 6.4, 5, 1.6, 1.4, 2, main); eyes(1.4, 7, 6, 0);
    for (const s of SIDES) glow.ball(s * 5, 6, -1, .9, .6, .9, alt);
    for (const x of [-2, 0, 2]) limb('tent', new Vox().line([x, 6, -8], [x * 1.6, 4, -22 + Math.abs(x) * 2], .5, .5, (q, y, z) => (z + 60) % 5 < 2 ? alt : pale, k => [Math.sin(k * 8 + x) * 1.6, 0, 0]), [x, 6, -8], { amp: .14, speed: 2.4, phase: x });
  },
  saucer({ v, glow, limb, eyes, pulse, main, dark, pale, alt }) {
    pulse(.03);
    v.ball(0, 7, 0, 8.4, 1.8, 8.4, (x, y, z) => (Math.hypot(x, z) | 0) % 3 ? main : dark).ball(0, 7.6, 0, 4.4, 5, 4.4, pale, (x, y) => y > 8).ball(0, 5.6, 0, 4, 1.6, 4, dark);
    for (let i = 0; i < 10; i++) { const [c, s] = dir(i / 10 * TAU); glow.ball(c * 7.6, 5.6, s * 7.6, .9, .7, .9, alt); }
    eyes(1.8, 9.4, 4);
    for (let i = 0; i < 5; i++) { const [c, s] = dir(i / 5 * TAU); limb('tent', new Vox().line([c * 3, 5, s * 3], [c * 4, 0, s * 4], .7, .4, (x, y) => y % 2 ? main : alt), [c * 3, 5, s * 3], { amp: .3, speed: 2, phase: i }); }
  },
  owl({ v, limb, wings, skin, main, dark, pale, alt, beak, black, white }) {
    v.ball(0, 8, 0, 4.6, 6.2, 4, (x, y, z) => z > 1.6 && y < 9 ? ((x + y + 60) % 3 ? pale : dark) : skin(8)(x, y, z));
    for (const s of SIDES) {
      v.ball(s * 2, 11, 3.4, 2, 2.1, .9, pale).ball(s * 2, 11, 4.2, 1.2, 1.3, .7, alt).set(s * 2, 11, 5, black).set(s * 2 + 1, 12, 5, white).line([s * 2.6, 13, 0], [s * 4, 16.6, -.6], 1, .4, dark);
      v.line([s * 1.8, 2, 1], [s * 1.8, .4, 2.4], .6, .6, beak);
    }
    v.line([0, 10, 4.4], [0, 8.8, 5.6], .7, .4, beak);
    wings(9, 0, 4, 10, 5, main, dark, 4.5);
    limb('sway', new Vox().line([0, 4, -3], [0, 2, -7], 1.6, 2.2, dark), [0, 4, -3], { amp: .12, speed: 2 });
  },

  // ---- 水 ----
  octopus({ v, limb, eyes, pulse, skin, main, pale, alt }) {
    pulse(.04);
    v.ball(0, 11, -1, 4.6, 5.6, 4.8, skin(11)).ball(0, 6.4, 0, 3.4, 2, 3.4, main); eyes(3, 8.6, 3.2);
    for (let i = 0; i < 8; i++) {
      const [c, s] = dir(i / 8 * TAU + .2);
      limb('tent', new Vox().line([c * 2.6, 6, s * 2.6], [c * 10, 2.4, s * 10], 1.3, .6, (x, y) => (x + y + 60) % 3 ? main : alt, k => [Math.sin(k * 5 + i) * 1.4, -Math.sin(k * 3.1) * 2, 0]).ball(c * 10.6, 3.4, s * 10.6, .9, .9, .9, pale), [c * 2.6, 6, s * 2.6], { amp: .2, speed: 1.8, phase: i * .8 });
    }
  },
  dolphin({ v, limb, eyes, scale, main, dark, pale, alt }) {
    scale(1.5);
    v.ball(0, 6, 0, 3, 3.3, 8.4, (x, y) => y < 4.6 ? pale : y > 7.6 ? dark : main).line([0, 6, -6], [0, 6.4, -13], 2.2, .9, (x, y) => y < 5 ? pale : main).ball(0, 6.4, 7.4, 2.5, 2.5, 2.8, (x, y) => y < 5.6 ? pale : main);
    v.line([0, 5.4, 9.4], [0, 5.2, 13], 1.2, .8, (x, y) => y < 5 ? pale : dark); eyes(2.2, 6.4, 8.4, 0);
    for (let i = 0; i < 5; i++) v.line([0, 8.6, .8 - i], [0, 8.8 + i * .85, -.6 - i * 1.1], .4, .4, dark);
    for (const s of SIDES) { v.line([s * 2.8, 6.6, 4], [s * 2.9, 6.4, -5], .4, .4, alt); limb('wing', new Vox().line([s * 2.4, 4.4, 3], [s * 6.4, 2.6, -.6], 1.1, .6, dark), [s * 2.4, 4.4, 3], { side: s, speed: 2.4, amp: .3 }); }
    limb('tent', new Vox().line([0, 6.4, -12], [-4.4, 6.4, -15.4], 1.1, .6, dark).line([0, 6.4, -12], [4.4, 6.4, -15.4], 1.1, .6, dark), [0, 6.4, -12], { amp: .3, speed: 4 });
  },
  shark({ v, limb, eyes, scale, main, dark, pale, black, white }) {
    scale(1.8);
    v.ball(0, 6, 0, 3.2, 3.4, 10.6, (x, y) => y < 5 ? pale : y > 8 ? dark : main).line([-1.6, 4, 7.4], [1.6, 4, 7.4], .5, .5, black);
    for (const x of [-1.4, 0, 1.4]) v.set(x, 4, 8.6, white);
    for (let i = 0; i < 6; i++) v.line([0, 8.6, 1.6 - i], [0, 8.6 + i * .95, -i * 1.05], .4, .4, dark);
    eyes(2.4, 6.6, 6, 0);
    for (const s of SIDES) {
      for (let i = 0; i < 3; i++) v.line([s * 3, 7, 4 - i * 2], [s * 3, 5, 4 - i * 2], .3, .3, black);
      limb('wing', new Vox().line([s * 2.6, 5, 2], [s * 8, 3.4, -2.6], 1.4, .6, dark), [s * 2.6, 5, 2], { side: s, speed: 2, amp: .22 });
    }
    limb('sway', new Vox().line([0, 6, -9], [0, 6, -12], 1.4, .8, main).line([0, 6, -12], [0, 13, -17], 1.1, .5, dark).line([0, 6, -12], [0, 1.6, -15], 1, .5, dark), [0, 6, -9], { amp: .45, speed: 4 });
  },
  starfish({ v, glow, main, pale, alt, black, white }) {
    for (let i = 0; i < 5; i++) {
      const [c, s] = dir(i / 5 * TAU + Math.PI / 2);
      v.line([0, 1.4, 0], [c * 10, 1, s * 10], 3, 1, (x, y, z) => (x + z + 80) % 4 === 0 ? alt : main);
      for (let j = 2; j < 9; j += 2) glow.set(c * j, 3.4 - j * .18, s * j, j % 4 ? pale : alt);
    }
    v.ball(0, 2, 0, 3.4, 2.4, 3.4, main);
    for (const s of SIDES) v.ball(s * 1.4, 4, 1.6, .8, 1.2, .8, black).set(s * 1.4, 5, 2, white);
  },
  nautilus({ v, limb, eyes, main, dark, pale, alt }) {
    const band = (x, y, z) => { const a = Math.atan2(y - 9, z + 2), r = Math.hypot(y - 9, z + 2); return (a / TAU * 12 + r * .5 + 40) % 3 < 1.3 ? alt : r < 2 ? dark : pale; };
    v.ball(0, 9, -2, 3.6, 7, 7, band).ball(0, 9, -2, 4.4, 3, 3, band).ball(0, 7, 5, 3, 3, 2.6, main).ball(0, 10.4, 4.6, 3.2, 1, 3.4, dark); eyes(2.8, 7, 5.6);
    for (let i = 0; i < 9; i++) { const [c, s] = dir(i / 9 * TAU); limb('tent', new Vox().line([c * 1.6, 6 + s * 1.6, 7], [c * 3, 5 + s * 3, 13 + i % 3], .6, .4, (x, y, z) => z % 2 ? main : alt), [c * 1.6, 6 + s * 1.6, 7], { amp: .22, speed: 2.4, phase: i }); }
  },
  sunfish({ v, limb, eyes, scale, skin, main, dark, pale, alt }) {
    scale(1.15);
    v.ball(0, 11, 0, 2, 7.4, 6.6, skin(11)).ball(0, 10, 6.4, 1.2, 1.4, 1, pale); eyes(1.6, 12, 4);
    for (const s of SIDES) limb('wing', new Vox().ball(s * 3.4, 10, 0, 1.8, .7, 1.8, alt), [s * 1.8, 10, 0], { side: s, speed: 5, amp: .5 });
    for (const [y0, y1] of [[17, 25], [5, -2]]) limb('sway', new Vox().line([0, y0, -3], [0, y1, -6], 1.7, .7, dark), [0, y0, -3], { amp: .35, speed: 2.6 });
    for (let y = 5; y <= 17; y++) v.line([0, y, -5], [0, y, -7.6 - (y % 3 === 0)], .4, .4, y % 2 ? alt : main);
  },
  seal({ v, limb, eyes, skin, main, dark, pale, black }) {
    v.line([0, 5, 4], [0, 4, -9], 4, 1.4, skin(5)).ball(0, 7.4, 7, 3, 2.9, 3, main).ball(0, 6.4, 9.6, 1.8, 1.4, 1.2, pale).set(0, 7.4, 10.8, black); eyes(2.2, 8, 8.4);
    for (const s of SIDES) {
      for (let i = 0; i < 2; i++) v.line([s * 1.4, 6.4 - i, 10], [s * 5, 6.6 - i * 1.4, 10], .3, .3, pale);
      limb('wing', new Vox().line([s * 3.4, 4, 2], [s * 8.4, 2, -1.6], 1.5, 1, dark), [s * 3.4, 4, 2], { side: s, speed: 3, amp: .5 });
    }
    limb('tent', new Vox().line([0, 4, -9], [-3.4, 4, -13.4], 1, 1.2, dark).line([0, 4, -9], [3.4, 4, -13.4], 1, 1.2, dark), [0, 4, -9], { amp: .35, speed: 3 });
  },
  swordfish({ v, limb, eyes, skin, main, dark, pale, alt }) {
    v.ball(0, 6, 0, 2.2, 2.9, 9, skin(6)).line([0, 6.6, 8], [0, 7, 19], 1, .4, pale); eyes(1.8, 6.6, 6);
    for (let z = -5; z <= 5; z++) v.line([0, 8, z], [0, 9 + Math.sin((z + 6) / 12 * 3.1) * 6.6, z - 1.4], .4, .4, z % 2 ? alt : dark);
    limb('sway', new Vox().line([0, 6, -8], [0, 13, -14], 1.1, .5, dark).line([0, 6, -8], [0, -1, -14], 1.1, .5, dark).ball(0, 6, -8.6, .9, 1.2, 1.4, main), [0, 6, -7], { amp: .5, speed: 7 });
    for (const s of SIDES) limb('wing', new Vox().line([s * 1.8, 5, 3], [s * 6, 3, -1], .8, .4, alt), [s * 1.8, 5, 3], { side: s, speed: 4, amp: .3 });
  },
  axolotl({ v, limb, legs, eyes, main, dark, pale, alt, sd }) {
    v.line([0, 4, 4], [0, 4, -7], 2.8, 1.8, (x, y, z) => hash(sd, x, y, z) % 9 === 0 ? dark : y < 3 ? pale : main).ball(0, 5, 7, 4, 2.8, 3.2, main).line([-2, 4, 10], [2, 4, 10], .4, .4, dark); eyes(3, 5.4, 9, 0);
    for (const s of SIDES) for (let i = 0; i < 3; i++) limb('tent', new Vox().line([s * 3.4, 6 + i * .6, 5.4 - i], [s * (7 + i * .4), 6 + i * 2.6, 3 - i * 2], .8, .5, alt).line([s * 5, 6.6 + i * 1.4, 4 - i], [s * 6, 9 + i * 1.4, 3.6 - i], .4, .4, pale), [s * 3.4, 6 + i * .6, 5.4 - i], { amp: .22, speed: 2.4, phase: i + s });
    const g = new Vox();
    for (let i = 0; i < 10; i++) g.line([0, 4 - 2.4 * Math.sin(i / 10 * 2.6 + .4), -6 - i], [0, 4 + 3 * Math.sin(i / 10 * 2.6 + .4), -6 - i], .4, .4, i > 7 ? alt : main);
    limb('sway', g, [0, 4, -6], { amp: .5, speed: 3.4 }); legs(2, 2.6, 2.6, 3, -5, .7, 2);
  },

  // ---- 洞窟 ----
  mole({ v, limb, main, dark, pale, black }) {
    const pink = hsl(350, .55, .7);
    v.ball(0, 5, 0, 4.4, 4.2, 6.6, (x, y) => y < 3 ? pale : main).ball(0, 5, 6, 3, 2.9, 3, main).line([0, 4.6, 8.4], [0, 4.4, 11], 1.2, .8, pink);
    for (let i = 0; i < 6; i++) { const [c, s] = dir(i / 6 * TAU); v.set(c * 1.6, 4.4 + s * 1.6, 11.6, pink); }
    for (const s of SIDES) {
      v.line([s * 2, 6.4, 8], [s * 2.8, 6, 7.6], .3, .3, black);
      const g = new Vox().line([s * 3.4, 3.6, 4], [s * 6, 2, 6], 1.4, 1.6, dark);
      for (let i = 0; i < 3; i++) g.line([s * (5.4 + i), 1.8, 7], [s * (5.4 + i * 1.5), .4, 10.4 - i], .5, .4, pale);
      limb('leg', g, [s * 3.4, 3.6, 4], { phase: s > 0 ? 0 : Math.PI, amp: .5 });
      limb('leg', new Vox().line([s * 3, 3, -4], [s * 4, .4, -3], 1, 1, dark), [s * 3, 3, -4], { phase: s > 0 ? Math.PI : 0, amp: .4 });
    }
    limb('sway', new Vox().line([0, 4, -6], [0, 5, -11], .9, .5, pink), [0, 4, -6], { amp: .4, speed: 4 });
  },
  golem({ v, glow, limb, scale, sd, t, alt }) {
    scale(1.15);
    const rock = (x, y, z) => hsl(t.hue, .16, .3 + hash(sd, x >> 1, y >> 1, z >> 1) % 20 / 100);
    const chunk = (g, x, y, z, a, b, c) => { for (let i = -a; i <= a; i++) for (let j = -b; j <= b; j++) for (let k = -c; k <= c; k++) if (Math.abs(i) / a + Math.abs(j) / b + Math.abs(k) / c < 2.5) g.set(x + i, y + j, z + k, rock); return g; };
    chunk(v, 0, 12, 0, 5, 5, 4); chunk(v, 0, 20, 1, 3, 3, 3); chunk(v, -3, 18, -2, 2, 2, 2);
    for (const s of SIDES) {
      glow.ball(s * 1.6, 20.4, 4.2, .9, .9, .6, alt);
      limb('leg', chunk(chunk(new Vox(), s * 7, 14, 0, 2, 2, 2), s * 7.6, 8, .4, 2, 4, 2), [s * 6, 15, 0], { phase: s > 0 ? 0 : Math.PI, amp: .4 });
      limb('leg', chunk(new Vox(), s * 2.6, 3, 0, 2, 3, 2), [s * 2.6, 6, 0], { phase: s > 0 ? Math.PI : 0, amp: .4 });
    }
    glow.line([-2, 15, 5], [0, 12, 5], .4, .4, alt).line([0, 12, 5], [2, 9, 5], .4, .4, alt).line([0, 12, 5], [3, 13, 5], .4, .4, alt);
    for (let i = 0; i < 3; i++) glow.line([i * 2 - 2, 22, 0], [i * 3 - 3, 25 + i % 2 * 2, -1], .8, .4, alt);
  },
  salamander({ v, glow, limb, legs, eyes, main, dark, pale, alt }) {
    v.line([0, 4, 5], [0, 4, -6], 2.8, 2.2, (x, y) => y < 3 ? pale : main).ball(0, 4.6, 8, 3.2, 2.2, 3.4, main); eyes(2.6, 6, 8.6, 0);
    for (let i = 0; i < 5; i++) glow.ball(i % 2 ? 1.6 : -1.4, 6.4, 4 - i * 2.4, .9, .7, .9, alt);
    limb('sway', new Vox().line([0, 4, -6], [0, 2, -18], 2.2, .5, (x, y, z) => (z + 60) % 4 ? main : alt, k => [Math.sin(k * 4) * 1.6, 0, 0]), [0, 4, -6], { amp: .4, speed: 2.6 });
    legs(2, 2.6, 3, 4, -4, .8, 2.6); v.line([-2, 3.6, 11], [2, 3.6, 11], .4, .4, dark);
  },
  bat({ v, limb, eyes, main, dark, pale, alt, white }) {
    v.ball(0, 6, 0, 2.9, 3.6, 2.9, (x, y, z) => z > 1 ? pale : main).ball(0, 9.4, 1.4, 2.6, 2.4, 2.4, main); eyes(2, 9.6, 3);
    v.set(-1, 7.6, 3.6, white).set(1, 7.6, 3.6, white);
    for (const s of SIDES) {
      v.line([s * 1.8, 11, 1], [s * 3.6, 16, 0], 1.6, .5, dark).line([s * 1.8, 11, 2], [s * 3.2, 14, 1], .8, .4, alt);
      const g = new Vox();
      for (let i = 0; i <= 13; i++) { const top = 3 - i * .16, low = -(5 - i * .26) + Math.abs(Math.sin(i * .75)) * 2; for (let j = low; j <= top; j++) g.set(s * (2.6 + i), 8, j, i % 4 === 0 || j > top - 1 ? dark : alt); }
      limb('wing', g, [s * 2.6, 8, 0], { side: s, speed: 10, amp: .8 });
    }
  },
  spider({ v, glow, limb, eyes, skin, main, dark, alt }) {
    v.ball(0, 6.4, -5, 4.6, 4.4, 5, skin(6)).ball(0, 5, 2, 3, 2.6, 3, dark); eyes(1.4, 5.6, 4.6);
    for (const [x, y] of [[-3, 6], [3, 6], [-2.4, 7.6], [2.4, 7.6]]) glow.set(x, y, 3.4, alt);
    for (let i = 0; i < 3; i++) glow.ball(0, 10.6 - Math.abs(i - 1), -7.4 + i * 2.4, 1 - Math.abs(i - 1) * .3, .6, .8, alt);
    for (const s of SIDES) for (let i = 0; i < 4; i++) { const z = 3.4 - i * 1.5, w = (1.5 - i) * 3; limb('leg', new Vox().line([s * 2.4, 5, z], [s * 7, 10, z + w * .7], .7, .6, main).line([s * 7, 10, z + w * .7], [s * 10.6, 0, z + w * 1.3], .6, .4, (x, y) => y % 4 ? dark : alt), [s * 2.4, 5, z], { phase: i * 1.7 + (s > 0 ? 1.6 : 0), amp: .22 }); }
  },
  glowworm({ v, limb, eyes, ears, u, main, dark, pale, alt }) {
    v.ball(0, 3, 8, 3, 2.9, 2.8, main).ball(0, 2.4, 10.4, 1.6, 1, 1, pale); eyes(2.6, 3.6, 9.4); ears(1.8, 5.4, 8);
    for (let i = 0; i < 7; i++) {
      const z = 4.6 - i * 3.2, r = 2.8 - i * .2, lit = i % 2 === 1;
      limb('seg', new Vox().ball(0, r - .2, z, r, r, 2.2, lit ? alt : i % 4 ? main : dark), [0, 0, z], { phase: i * .8, amp: 1.7 * u(), lit });
    }
  },
  isopod({ v, limb, main, dark, alt, black, white }) {
    for (let i = 0; i < 8; i++) { const z = 7 - i * 2, r = 5 * Math.sin((i + 1.3) / 9.4 * 3.1) + .8; v.ball(0, 1.4, z, r, r * .95, 1.5, i % 2 ? main : dark, (x, y) => y >= 1); if (i % 2) v.line([-r * .5, r * .84 + 1.4, z], [r * .5, r * .84 + 1.4, z], .4, .4, alt); }
    for (const s of SIDES) {
      v.set(s * 1.6, 3, 8.6, black).set(s * 1.6, 4, 8.4, white).line([s, 2.4, 8.6], [s * 4, 5, 12], .4, .4, dark);
      for (let i = 0; i < 6; i++) limb('leg', new Vox().line([s * 3, 1.4, 5 - i * 2], [s * 5.4, 0, 5.4 - i * 2.2], .5, .4, black), [s * 3, 1.4, 5 - i * 2], { phase: i * 1.2 + (s > 0 ? 1.5 : 0), amp: .35 });
    }
  },
};

// ======== 植物 ========
// 返り値は [ブロックの大きさ, 当たり判定の高さ]
export const PLANTS = {
  conifer({ v, lit, rng, foliage, wood, acc }) {
    const h = rng.int(18, 26);
    v.line([0, 0, 0], [0, h, 0], 1.3, .6, wood);
    for (let k = 0; k < 6; k++) { const y = 5 + k * (h - 5) / 6, r = 7.4 - k * 1.1; for (let j = 0; j < 4; j++) v.ball(0, y + j, 0, r - j * 1.5, .8, r - j * 1.5, foliage); for (let i = 0; i < 4; i++) { const [c, s] = dir(i * 1.57 + k); lit.ball(c * r, y - .6, s * r, .8, 1, .8, acc); } }
    v.ball(0, h + 1, 0, 1, 2, 1, foliage); lit.ball(0, h + 3.4, 0, 1.2, 1.2, 1.2, acc);
    return [.27, 3];
  },
  baobab({ v, lit, rng, foliage, wood, acc }) {
    const h = rng.int(12, 17);
    v.line([0, 0, 0], [0, h, 0], 3.8, 3, wood).ball(0, 2, 0, 4.8, 3, 4.8, wood, (x, y) => y >= 0);
    for (let i = 0; i < 7; i++) { const [c, s] = dir(i / 7 * TAU + rng.range(-.2, .2)), d = rng.range(5, 8), y = h + rng.range(3, 6); v.line([c * 2, h - 1, s * 2], [c * d, y, s * d], 1.2, .6, wood).ball(c * d, y + 1.2, s * d, 3, 1.6, 3, foliage); lit.ball(c * d, y - 1, s * d, .9, 1.3, .9, acc); }
    return [.27, 3];
  },
  umbrella({ v, lit, rng, foliage, wood, acc }) {
    const h = rng.int(14, 20), b = rng.range(-3, 3);
    v.line([0, 0, 0], [b, h, 0], 1.4, .9, wood, k => [Math.sin(k * 4) * 1.4, 0, 0]);
    for (const [x, z, y, r] of [[0, 0, 0, 8], [5, 4, -4, 5], [-5, -3, -3, 5.6]]) { v.line([b * .8, h - 5, 0], [b + x, h + y, z], .8, .6, wood).ball(b + x, h + y + 1, z, r, 1.7, r, foliage); for (let i = 0; i < 4; i++) { const [c, s] = dir(i * 1.57 + x); lit.set(b + x + c * r * .7, h + y - 1, z + s * r * .7, acc); } }
    return [.27, 3];
  },
  topiary({ v, lit, rng, foliage, wood, acc }) {
    let y = 5;
    const n = rng.int(3, 4);
    v.line([0, 0, 0], [0, n * 8, 0], .9, .7, wood);
    for (let i = 0; i < n; i++) { const r = 5.2 - i * 1.1; v.ball(0, y + r, 0, r, r, r, foliage); for (let j = 0; j < 5; j++) { const [c, s] = dir(j / 5 * TAU + i); lit.ball(c * r * .9, y + r + 1, s * r * .9, .9, .9, .9, acc); } y += r * 2 + 1.6; }
    return [.2, 3];
  },
  lantern({ v, glow, rng, leaf, leaf2, leaf3, acc }) {
    for (let i = 0; i < 5; i++) {
      const [c, s] = dir(i / 5 * TAU + rng.range(-.3, .3)), h = rng.range(11, 18), d = rng.range(4, 7);
      v.line([0, 0, 0], [c * d, h, s * d], .8, .5, i % 2 ? leaf : leaf3, k => [0, Math.sin(k * 3.1) * 4, 0]).line([c * d, h, s * d], [c * d, h - 2, s * d], .4, .4, leaf3).ball(c * d, h - 2, s * d, 1.6, .8, 1.6, leaf3).ball(c * d, h - 6.6, s * d, 1.3, .7, 1.3, leaf3);
      glow.ball(c * d, h - 4.4, s * d, 1.9, 1.9, 1.9, acc);
    }
    for (let i = 0; i < 8; i++) { const [c, s] = dir(i / 8 * TAU); v.line([0, 0, 0], [c * 5, 1.6, s * 5], .8, 1.2, leaf2); }
    return [.11, 0];
  },
  coil({ v, lit, rng, leaf, leaf2, leaf3, acc }) {
    for (let i = 0; i < 5; i++) {
      const [c, s] = dir(i * 2.4), d = i ? 4 : 0, h = i ? rng.range(6, 12) : 17, r0 = i ? 2.4 : 4;
      v.line([0, 0, 0], [c * d, h, s * d], .9, .8, leaf);
      for (let j = 0; j < 40; j++) { const a = j / 40 * 9.6, r = r0 * (1 - j / 44); v.ball(c * (d + r0) - c * Math.cos(a) * r, h + Math.sin(a) * r, s * (d + r0) - s * Math.cos(a) * r, .8, .8, .8, j % 6 < 2 ? leaf3 : leaf2); }
      lit.ball(c * (d + r0), h, s * (d + r0), .9, .9, .9, acc);
    }
    return [.1, 0];
  },
  tulip({ v, lit, rng, leaf, leaf2, gold, acc, t }) {
    const deep = hsl(t.hue2 + 12, .7, .5);
    for (let i = 0; i < 4; i++) {
      const [c, s] = dir(i * 2.4 + .5), d = i ? 5 : 0, h = rng.range(9, 16);
      v.line([c * d * .5, 0, s * d * .5], [c * d, h, s * d], .7, .6, leaf);
      for (const e of [1, 2.6]) { const [a, b] = dir(i + e * 2); v.line([c * d * .6, 0, s * d * .6], [c * d * .6 + a * 3.4, h * .7, s * d * .6 + b * 3.4], .9, .5, leaf2, k => [a * Math.sin(k * 3.1), 0, b * Math.sin(k * 3.1)]); }
      lit.ball(c * d, h + 3, s * d, 2.7, 3.4, 2.7, (x, y, z) => (Math.atan2(z - s * d, x - c * d) * 2 + 20 | 0) % 2 ? acc : deep, (x, y, z) => y < h + 4.6 + (Math.round(x + z) % 2) * 1.4 && !(y > h + 3 && Math.hypot(x - c * d, z - s * d) < 1.5));
      v.ball(c * d, h + 3, s * d, .8, 1, .8, gold);
    }
    return [.085, 0];
  },
  berry({ v, lit, rng, foliage, leaf3, acc }) {
    for (const [x, z, r] of [[0, 0, 7], [6, 3, 5], [-5, 5, 4.6], [-3, -6, 4.4]]) v.ball(x, r * .6, z, r, r * .85, r, foliage, (q, y) => y >= 0);
    for (let i = 0; i < 26; i++) { const [c, s] = dir(i * 2.4), k = .25 + (i % 6) * .13, r = 7.6 * k, y = 4.6 + 6 * Math.sqrt(1 - (r / 7.8) ** 2); v.set(c * r, y + 1.6, s * r, leaf3); lit.ball(c * r, y + .4, s * r, 1.1, 1.1, 1.1, acc); }
    return [.12, 0];
  },
  reed({ v, lit, rng, leaf, leaf2, pale, acc }) {
    for (let i = 0; i < 16; i++) {
      const [c, s] = dir(i * 2.4), d = 1 + (i % 5) * .8, h = rng.range(13, 24), b = rng.range(2, 6), tip = [c * (d + b), h, s * (d + b)];
      v.line([c * d, 0, s * d], tip, .5, .4, i % 2 ? leaf : leaf2, k => [0, Math.sin(k * 3.1) * 2, 0]);
      if (i % 2) (i % 4 === 1 ? lit : v).line(tip, [tip[0] + c * 2.6, h + 4, tip[2] + s * 2.6], 1, .5, i % 4 === 1 ? acc : pale);
    }
    return [.1, 0];
  },
  trumpet({ v, lit, rng, leaf, leaf2, leaf3, acc, gold }) {
    for (let i = 0; i < 4; i++) {
      const [c, s] = dir(i / 4 * TAU + .5), h = rng.range(9, 17), d = 3 + i;
      v.line([0, 0, 0], [c * d, h, s * d], .9, .8, leaf);
      for (let j = 0; j < 7; j++) { const r = .9 + j * j * .085, n = Math.ceil(r * 9); for (let q = 0; q < n; q++) { const [a, b] = dir(q / n * TAU); (j > 4 ? lit : v).set(c * (d + j) + a * r * Math.abs(s) + 0, h + j * .8 + b * r, s * (d + j) + a * r * Math.abs(c), j > 4 ? acc : leaf2); } }
      v.line([c * d, h, s * d], [c * (d + 6), h + 5, s * (d + 6)], .5, .5, gold);
    }
    for (let i = 0; i < 6; i++) { const [c, s] = dir(i / 6 * TAU); v.line([0, 0, 0], [c * 6, 2, s * 6], .9, 1.3, leaf3, k => [0, Math.sin(k * 3.1) * 2, 0]); }
    return [.1, 0];
  },
  arch({ v, lit, rng, leaf, leaf2, leaf3, acc }) {
    const w = rng.range(9, 12), h = rng.range(12, 17), n = 60;
    for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI, x = Math.cos(a) * w, y = Math.sin(a) * h;
      for (const o of [0, 2.1, 4.2]) v.ball(x + Math.cos(i * .4 + o) * 1.1, y, Math.sin(i * .4 + o) * 1.1, .8, .8, .8, o ? leaf : leaf3);
      if (i % 6 === 3) { const len = 2 + i % 4; v.line([x, y, 0], [x, y - len, 0], .5, .5, leaf2); lit.ball(x, y - len - .8, 0, 1, 1, 1, acc); }
      if (i % 5 === 0) v.ball(x * 1.12, y * 1.1, i % 2 ? 1.4 : -1.4, 1.4, .8, 1.4, leaf2);
    }
    return [.16, 0];
  },
  // ---- 洞窟 ----
  glowshroom({ v, glow, rng, pale, acc, t }) {
    for (let i = 0; i < 8; i++) { const [c, s] = dir(i * 2.4), d = i ? 2.6 + i * .7 : 0, h = i ? rng.range(3, 9) : 13, r = i ? rng.range(1.8, 3.2) : 4.6; v.line([c * d, 0, s * d], [c * d * 1.1, h, s * d * 1.1], r * .3, r * .24, pale).ball(c * d * 1.1, h, s * d * 1.1, r * .8, .7, r * .8, pale); glow.ball(c * d * 1.1, h + .6, s * d * 1.1, r, r * .8, r, (x, y, z) => hash(t.seed, x, y, z) % 5 ? hsl(t.hue, .6, .45) : acc, (x, y) => y >= h + .6); }
    return [.12, 0];
  },
  moss({ v, glow, rng, foliage, leaf2, acc, t }) {
    for (const [x, z, r] of [[0, 0, 9], [8, 4, 6], [-7, 6, 6], [2, -9, 5]]) v.ball(x, 0, z, r, 2.2, r, foliage, (q, y) => y >= 0);
    for (let i = 0; i < 34; i++) { const [c, s] = dir(i * 2.4), d = 1.6 * Math.sqrt(i * 1.5), h = rng.range(3, 7); v.line([c * d, 1, s * d], [c * d + c, h, s * d + s], .4, .4, leaf2); if (i % 2) glow.ball(c * d + c, h + .8, s * d + s, .8, .8, .8, i % 4 === 1 ? acc : hsl(t.hue, .6, .55)); }
    return [.1, 0];
  },
  geode({ v, glow, rng, bark, bark2, pale, acc, t }) {
    v.ball(0, 3, 0, 8, 7, 8, (x, y, z) => hash(t.seed, x >> 1, y >> 1, z >> 1) % 3 ? bark : bark2, (x, y, z) => y >= 0 && Math.hypot(x, y - 5, z - 5) > 5.6);
    for (let i = 0; i < 12; i++) { const [c, s] = dir(i * 2.4), k = .3 + (i % 4) * .2; glow.line([c * 3 * k, 3.4 + s * 3 * k, 0], [c * 5 * k, 4 + s * 5 * k, 5 + rng.range(0, 3)], 1, .4, i % 3 ? hsl(t.hue, .6, .55) : acc); }
    for (let i = 0; i < 4; i++) { const [c, s] = dir(i * 1.7 + 3); v.line([c * 6, 4, s * 6 - 2], [c * 8, 9 + i, s * 8 - 2], 1.2, .4, pale); }
    return [.11, 0];
  },
  // ---- 水辺 ----
  seagrass({ v, lit, rng, leaf, leaf2, leaf3, acc }) {
    for (let i = 0; i < 22; i++) { const [c, s] = dir(i * 2.4), d = Math.sqrt(i) * 1.5, h = rng.range(7, 17); v.line([c * d, 0, s * d], [c * d + 2, h, s * d], .7, .4, [leaf, leaf2, leaf3][i % 3], k => [Math.sin(k * 4 + i) * 1.2, 0, 0]); if (i % 5 === 0) lit.ball(c * d + 2, h + .8, s * d, .9, .9, .9, acc); }
    return [.12, 0];
  },
  tubes({ v, lit, rng, leaf, leaf2, leaf3, acc }) {
    for (let i = 0; i < 7; i++) {
      const [c, s] = dir(i * 2.4), d = i ? 3 + (i % 3) * 1.4 : 0, h = i ? rng.range(6, 13) : 16, r = i ? 1.9 : 2.5, lean = i ? .2 : 0, x = c * (d + h * lean), z = s * (d + h * lean);
      v.line([c * d, 0, s * d], [x, h, z], r * .8, r, (q, y) => y % 3 ? (i % 2 ? leaf : leaf2) : leaf3);
      for (let q = 0; q < 14; q++) { const [a, b] = dir(q / 14 * TAU); lit.set(x + a * (r + .7), h + r, z + b * (r + .7), acc); }
      v.ball(x, h + r, z, r * .6, .6, r * .6, leaf3);
    }
    return [.12, 0];
  },
  anemone({ v, lit, leaf, leaf2, leaf3, acc }) {
    v.line([0, 0, 0], [0, 5, 0], 4.4, 3.8, (x, y) => (Math.round(x) % 2) ? leaf : leaf3);
    for (let i = 0; i < 40; i++) { const [c, s] = dir(i * 2.4), r = .4 + Math.sqrt(i / 40) * 4, h = 14 - r * .9; v.line([c * r * .8, 6, s * r * .8], [c * r * 1.9, h, s * r * 1.9], .6, .5, i % 2 ? leaf2 : leaf, k => [Math.sin(k * 5 + i) * .8, 0, 0]); lit.ball(c * r * 1.9, h + .6, s * r * 1.9, .8, .8, .8, acc); }
    return [.11, 0];
  },
};
