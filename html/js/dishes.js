// 料理：地球のテーブルで、集めた材料から作る。作った料理はテーブルに並ぶ
import { hsl } from './boxes.js';
import { Vox } from './sculpt.js';

const white = hsl(40, .2, .93), rim = hsl(200, .25, .78), green = hsl(115, .5, .42), red = hsl(6, .8, .5), gold = hsl(42, .9, .55);
const plate = v => v.ball(0, 0, 0, 10, .6, 10, (x, y, z) => Math.hypot(x, z) > 8 ? rim : white);
// 深い器。liquid は中身の色
const bowl = (v, c, liquid, r = 8.5) => v.ball(0, 0, 0, 4, .6, 4, c).ball(0, 8, 0, r, 7, r, c, (x, y) => y >= 1 && y <= 7).ball(0, 7, 0, r - 1.2, .6, r - 1.2, liquid);
const done = v => ({ body: v.geometry(.04), glow: null, limbs: [] });

function grilledMeat() {
  const v = plate(new Vox()), meat = hsl(18, .55, .36), burn = hsl(16, .5, .2), fat = hsl(30, .5, .7);
  for (const o of [-6, 0, 6]) for (let x = -2; x <= 2; x++) for (let z = -6; z <= 6; z++) for (let y = 1; y <= 2; y++) v.set(o + x, y + (o ? 0 : 1), z + o / 6, Math.abs(z) === 6 ? fat : y === 2 && (z + 12) % 3 === 0 ? burn : meat);
  for (const [x, z] of [[-6, -3], [-5, 2], [0, -4], [1, 3], [6, 0], [5, 4]]) v.set(x, x ? 3 : 4, z, red);
  v.ball(7, 1, -7, 2.4, 1.2, 2.4, green);
  return done(v);
}
function boneSoup() {
  const v = bowl(new Vox(), hsl(28, .35, .8), hsl(42, .55, .72)), bone = hsl(45, .3, .9);
  v.line([-3, 7, -1], [4, 13, 2], 1.1, 1.1, bone).ball(4, 14, 1, 1.5, 1.5, 1.5, bone).ball(5, 13, 3, 1.5, 1.5, 1.5, bone);
  for (const [x, z] of [[-4, 3], [-2, -4], [3, -3], [1, 4], [-5, -1]]) v.set(x, 8, z, green).set(x + 1, 8, z, green);
  return done(v);
}
function sashimiPlate() {
  const v = plate(new Vox()), line = hsl(20, .6, .9);
  v.ball(0, 1, 0, 8, .6, 6.5, green);
  [hsl(354, .75, .5), hsl(18, .9, .62), hsl(40, .3, .92), hsl(354, .75, .5)].forEach((c, i) => {
    for (let y = 0; y <= 5; y++) for (let z = -4; z <= 4; z++) for (let x = 0; x < 2; x++) v.set(-7 + i * 4 + x + y * .5, 2 + y, z, (z + y + 20) % 4 === 0 ? line : c);
  });
  v.ball(-7, 2, 6, 1.6, 1.6, 1.6, hsl(85, .6, .6));
  return done(v);
}
function fruitSalad() {
  const v = bowl(new Vox(), hsl(150, .3, .8), green), petal = hsl(335, .75, .7);
  for (const [x, z, c] of [[-4, -2, red], [3, -4, hsl(28, .9, .58)], [4, 3, hsl(280, .5, .5)], [-3, 4, gold], [0, 0, hsl(95, .6, .6)]]) v.ball(x, 9, z, 2.6, 2.6, 2.6, c);
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) v.ball(x * 2.4, 12, z * 2.4, 1.6, .8, 1.6, petal);
  v.set(0, 13, 0, gold);
  return done(v);
}
function seedBread() {
  const v = plate(new Vox()), crust = hsl(28, .6, .45), pale = hsl(36, .65, .68), seed = hsl(40, .4, .85);
  v.ball(0, 2, 0, 6, 7, 9, (x, y, z) => y > 6 && (z + 20) % 5 === 0 ? pale : (x * 7 + z * 13 + y * 5 + 200) % 9 === 0 ? seed : crust, (x, y) => y >= 1);
  return done(v);
}
function honeyCake() {
  const v = plate(new Vox()), cake = hsl(34, .65, .55), honey = hsl(40, .95, .5);
  for (let y = 1; y <= 6; y++) v.ball(0, y, 0, 7, .6, 7, (x, yy, z) => y === 6 ? honey : (y === 3 ? hsl(40, .5, .85) : cake));
  for (let a = 0; a < 6; a++) for (let y = 3; y <= 5; y++) v.set(Math.cos(a * 1.05) * 7, y + (a % 2), Math.sin(a * 1.05) * 7, honey);
  v.ball(0, 8, 0, 2, 2, 2, red).set(1, 10, 0, green);
  return done(v);
}
function volcanoCurry() {
  const v = plate(new Vox()), curry = hsl(24, .75, .36), hot = hsl(10, .85, .45);
  v.ball(-4, 1, 0, 5, 4, 7.5, white, (x, y) => y >= 1 && x <= 0).ball(4, 1, 0, 5.5, 2.6, 7.5, (x, y, z) => (x * 5 + z * 3 + 60) % 7 === 0 ? hot : curry, (x, y) => y >= 1 && x >= 0);
  v.ball(5, 3, 3, 1.6, 1.4, 1.6, hsl(30, .5, .3)).ball(4, 3, -3, 1.6, 1.4, 1.6, hsl(30, .8, .55));
  v.line([-6, 5, -2], [-1, 6, 3], 1.1, .6, red).set(-7, 6, -3, green);
  return done(v);
}
function shavedIce() {
  const v = bowl(new Vox(), hsl(195, .5, .8), white, 6.5), syrup = hsl(350, .8, .6);
  v.ball(0, 10, 0, 6, 7, 6, (x, y, z) => y > 14 || (y > 10 && (x + z + 40) % 3 === 0) ? syrup : white, (x, y) => y >= 8);
  v.ball(0, 18, 0, 1.6, 1.6, 1.6, red);
  return done(v);
}
function flowerCandy() {
  const v = plate(new Vox()), stick = hsl(40, .2, .9);
  [[-5, -3, hsl(335, .8, .7)], [5, -2, hsl(280, .6, .72)], [0, 5, hsl(48, .9, .65)]].forEach(([x, z, c], i) => {
    v.line([x, 1, z], [x, 9 + i, z], .5, .5, stick);
    for (let a = 0; a < 5; a++) v.ball(x + Math.cos(a * 1.257) * 2.6, 12 + i + Math.sin(a * 1.257) * 2.6, z, 1.7, 1.7, 1, c);
    v.ball(x, 12 + i, z, 1.4, 1.4, 1.4, white);
  });
  return done(v);
}
function truffleStew() {
  const iron = hsl(220, .1, .24), v = bowl(new Vox(), iron, hsl(22, .55, .3), 9), dark = hsl(268, .25, .2);
  v.ball(-10, 6, 0, 2, 1.2, 2, iron).ball(10, 6, 0, 2, 1.2, 2, iron);
  v.ball(-3, 8, -2, 2.4, 2, 2.4, dark).ball(3, 8, 3, 2, 1.8, 2, dark).set(-3, 10, -2, gold).set(3, 10, 3, gold);
  for (const [x, z] of [[4, -3], [-4, 4], [0, 5]]) v.set(x, 8, z, hsl(28, .9, .55)).set(x + 1, 8, z, hsl(28, .9, .55));
  v.line([1, 7, -4], [5, 11, -6], .9, .9, hsl(45, .3, .9));
  return done(v);
}

// need は材料と数。星の特産品を使う料理は、その種類の星へ行かないと作れない
export const RECIPES = [
  { id: 'grill', name: '焼き肉', need: { meat: 2, spice: 1 }, make: grilledMeat },
  { id: 'soup', name: '骨のスープ', need: { bone: 2, leaf: 2 }, make: boneSoup },
  { id: 'sashimi', name: '刺し身の盛り合わせ', need: { sashimi: 3, leaf: 1 }, make: sashimiPlate },
  { id: 'salad', name: 'フルーツサラダ', need: { fruit: 2, leaf: 2, flower: 1 }, make: fruitSalad },
  { id: 'bread', name: '種のパン', need: { seed: 3, salt: 1 }, make: seedBread },
  { id: 'cake', name: 'ハチミツの焼き菓子', need: { seed: 2, fruit: 1, honey: 1 }, make: honeyCake },
  { id: 'curry', name: '火山カレー', need: { meat: 1, spice: 2, chili: 1 }, make: volcanoCurry },
  { id: 'ice', name: 'かき氷', need: { fruit: 2, ice: 1 }, make: shavedIce },
  { id: 'candy', name: '花のキャンディ', need: { flower: 2, sugar: 1 }, make: flowerCandy },
  { id: 'stew', name: 'トリュフの煮込み', need: { guts: 1, bone: 1, spice: 1, truffle: 1 }, make: truffleStew },
];
