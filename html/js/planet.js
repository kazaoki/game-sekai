// 星の設定と地形データの生成
import { Rng, hash, noise, fbm } from './rng.js';

export const SIZE = 320;       // 星の一辺（ブロック）。端は反対側につながる
export const MAX_HEIGHT = 60;
const BASE = 10;               // 洞窟を掘れるように、地面全体を持ち上げる高さ
const LAKE_BED = 12;           // 水の底の最も低い高さ。洞窟の天井はこれより下に収まる
const CAVES = 6;               // 1つの星にある洞窟の数
const AREA = (SIZE / 192) ** 2;
const per = n => Math.round(n * SIZE / 192); // 起伏の細かさ（一周あたりの数）
export const EARTH_GOAL = 5;   // 地球の再生に必要な星の数

export const wrap = v => ((v % SIZE) + SIZE) % SIZE;
export const wrapDelta = d => wrap(d + SIZE / 2) - SIZE / 2;
export const cell = (x, z) => wrap(Math.floor(z)) * SIZE + wrap(Math.floor(x));

// 地面の種類
export const KIND = { GROUND: 0, FEATURE: 1, GLOW: 2, RUIN: 3 };

// 色は [色相, 彩度, 明度]
// 星の種類ごとの特産品。その種類の星の地上にだけ落ちている
export const SPECIAL = { forest: 'honey', desert: 'salt', ice: 'ice', volcano: 'chili', crystal: 'sugar', fungus: 'truffle' };
export const BIOMES = {
  forest: {
    label: '森の星', water: 12, waterColor: 0x2f8f9d,
    top: [[128, .38, .40], [96, .42, .46]], sub: [28, .32, .32], rock: [200, .08, .42], feature: [150, .12, .36],
    sky: [0x3f86b8, 0xbfe0d8], sun: 0xfff1d6, hues: [20, 45, 170, 200, 330], leaf: [100, 130, 155, 75, 175], accent: [350, 45, 290],
    plants: ['tree', 'flower', 'fern', 'mushroom', 'palm', 'spiral'],
    morePlants: ['willow', 'bamboo', 'pitcher', 'puff', 'fan', 'conifer', 'berry', 'topiary', 'coil', 'tulip', 'arch'],
  },
  desert: {
    label: '砂の星', water: 0, waterColor: 0x2aa198,
    top: [[36, .58, .64], [24, .55, .56]], sub: [22, .50, .48], rock: [14, .42, .42], feature: [10, .45, .40],
    sky: [0x4a7fa8, 0xf3d3a4], sun: 0xffe2b0, hues: [15, 40, 180, 350, 265], leaf: [90, 70, 160, 50, 120], accent: [335, 15, 285],
    plants: ['cactus', 'palm', 'flower', 'spiral', 'crystal', 'fern'],
    morePlants: ['fan', 'rosette', 'puff', 'pitcher', 'bamboo', 'baobab', 'umbrella', 'reed', 'trumpet', 'arch'],
  },
  ice: {
    label: '氷の星', water: 11, waterColor: 0x3a6fa5,
    top: [[205, .30, .88], [195, .35, .80]], sub: [205, .32, .68], rock: [215, .22, .48], feature: [192, .60, .72],
    sky: [0x35558c, 0xd3e4f2], sun: 0xfdf6ff, hues: [210, 265, 350, 30, 185], leaf: [185, 205, 235, 165, 265], accent: [340, 20, 280],
    plants: ['crystal', 'tree', 'flower', 'spiral', 'fern', 'mushroom'],
    morePlants: ['puff', 'willow', 'rosette', 'bamboo', 'conifer', 'lantern', 'reed', 'tulip', 'topiary'],
  },
  volcano: {
    label: '火山の星', water: 0, waterColor: 0x4f8f86,
    top: [[14, .14, .27], [350, .12, .22]], sub: [10, .20, .20], rock: [0, .08, .17], feature: [12, .30, .15],
    sky: [0x3a1f33, 0xc4694a], sun: 0xffc199, hues: [8, 35, 50, 190, 300], leaf: [20, 350, 45, 170, 0], accent: [50, 15, 180],
    plants: ['cactus', 'spiral', 'mushroom', 'fern', 'crystal', 'flower'],
    morePlants: ['pitcher', 'rosette', 'puff', 'fan', 'umbrella', 'lantern', 'trumpet', 'coil', 'baobab'],
  },
  crystal: {
    label: '結晶の星', water: 11, waterColor: 0x6a5acd,
    top: [[262, .28, .58], [225, .32, .56]], sub: [250, .26, .42], rock: [240, .22, .34], feature: [178, .62, .62],
    sky: [0x231d54, 0xb59adf], sun: 0xf6e6ff, hues: [175, 200, 300, 50, 335], leaf: [175, 290, 205, 320, 150], accent: [50, 330, 185],
    plants: ['crystal', 'spiral', 'flower', 'tree', 'mushroom', 'fern'],
    morePlants: ['rosette', 'puff', 'willow', 'bamboo', 'fan', 'topiary', 'lantern', 'coil', 'tulip', 'arch'],
  },
  fungus: {
    label: 'きのこの星', water: 12, waterColor: 0x5f9e7a,
    top: [[318, .24, .50], [285, .22, .46]], sub: [325, .20, .34], rock: [280, .12, .32], feature: [35, .38, .62],
    sky: [0x3d6b73, 0xf0c9c4], sun: 0xffeedd, hues: [340, 45, 160, 200, 25], leaf: [345, 30, 270, 165, 55], accent: [48, 10, 180],
    plants: ['mushroom', 'fern', 'spiral', 'flower', 'tree', 'cactus'],
    morePlants: ['pitcher', 'puff', 'willow', 'rosette', 'bamboo', 'trumpet', 'coil', 'berry', 'baobab', 'lantern'],
  },
};

const SYL = ['ア', 'ミ', 'ル', 'ノ', 'ラ', 'セ', 'ト', 'カ', 'リ', 'ユ', 'テ', 'オ', 'ネ', 'ロ', 'ヴェ', 'シ', 'フィ', 'ダ', 'モ', 'エ'];

// index 0 は地球、1以降が巡る星
export function planetInfo(master, index) {
  if (index === 0) return { index: 0, master, seed: hash(master, 0), name: '地球', biome: null, label: 'ふるさと' };
  const seed = hash(master, 7919, index);
  const rng = new Rng(seed);
  // 6つごとに並べ替えるので、最初の5つの星は環境が重ならない
  const round = Math.floor((index - 1) / 6);
  const biome = new Rng(hash(master, 31, round)).shuffle(Object.keys(BIOMES))[(index - 1) % 6];
  let name = '';
  for (let i = rng.int(2, 3); i > 0; i--) name += rng.pick(SYL);
  name += rng.pick(['ン', 'ス', 'ア', 'ール', 'ナ']);
  return { index, master, seed, name, biome, label: BIOMES[biome].label };
}

function shape(biome, seed, x, z) {
  const n = (s, c, o) => Math.min(1, Math.max(0, (fbm(seed + s, x, z, SIZE, per(c), o) - .5) * 1.7 + .5));
  const ridge = (s, c, o) => 1 - Math.abs(n(s, c, o) * 2 - 1);
  switch (biome) {
    case 'desert': {
      const mesa = noise(seed + 9, x, z, SIZE, per(6));
      return 8 + ridge(1, 6, 3) * 9 + (mesa > .68 ? Math.min(1, (mesa - .68) * 14) * 9 : 0);
    }
    case 'ice': return 6 + n(1, 4, 4) * 15 + ridge(2, 5, 3) ** 3 * 9;
    case 'volcano': return 8 + n(1, 4, 4) * 8 + ridge(2, 4, 3) ** 2 * 15;
    case 'crystal': return 6 + n(1, 5, 4) * 16;
    case 'fungus': return 7 + Math.round(n(1, 5, 3) * 6) * 2 + n(2, 16, 1) * 1.5;
    case 'earth': return 8 + n(1, 4, 4) * 11;
    default: return 6 + n(1, 4, 4) * 20;
  }
}

function addFeatures(rng, biome, H, K) {
  const put = (x, z, h, kind) => {
    const c = cell(x, z);
    if (h > H[c]) { H[c] = Math.min(MAX_HEIGHT - 1, Math.round(h)); K[c] = kind; }
  };
  const spec = { crystal: [46, 5, 15], ice: [26, 3, 9], volcano: [22, 3, 8], desert: [18, 3, 11], fungus: [16, 2, 4], forest: [22, 1, 4] }[biome];
  for (let i = 0; i < spec[0] * AREA; i++) {
    const cx = rng.int(0, SIZE - 1), cz = rng.int(0, SIZE - 1), base = H[cell(cx, cz)];
    const r = rng.int(1, 3), h = rng.range(spec[1], spec[2]);
    for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) {
      const d = Math.hypot(x, z) / (r + .5);
      if (d <= 1) put(cx + x, cz + z, base + h * (1 - d * d * .8) + rng.range(-1, 1), KIND.FEATURE);
    }
  }
}

function addRuins(rng, H, K) {
  for (let i = 0; i < 34 * AREA; i++) {
    const w = rng.int(5, 9), d = rng.int(5, 9), x0 = rng.int(0, SIZE), z0 = rng.int(0, SIZE);
    const base = H[cell(x0 + (w >> 1), z0 + (d >> 1))], h = rng.int(4, 19), lean = rng.range(-1.4, 1.4), door = rng.int(1, w - 3);
    for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) {
      const c = cell(x0 + x, z0 + z);
      const wall = x === 0 || z === 0 || x === w - 1 || z === d - 1;
      const open = (z === 0 || z === d - 1) && (x === door || x === door + 1);
      K[c] = KIND.RUIN;
      H[c] = wall && !open ? Math.max(base, Math.min(MAX_HEIGHT - 1, Math.round(base + h + lean * x - rng.int(0, 3)))) : base;
    }
  }
}

// 出発点から歩いて行ける場所を調べる。前半が地上、後半が洞窟の床
const N = SIZE * SIZE;
// back：逆向き。そこから出発点まで歩いて帰れる場所を調べる
function reachable({ H, F, C, dry, water }, start, back = false) {
  const near = (from, to) => (back ? from - to : to - from) <= 1;
  const top = c => dry[c] ? H[c] : Math.max(H[c], water);
  const seen = new Uint8Array(N * 2), queue = new Int32Array(N * 2);
  let head = 0, tail = 0;
  seen[start] = 1; queue[tail++] = start;
  while (head < tail) {
    const i = queue[head++], cave = i >= N, c = cave ? i - N : i, x = c % SIZE, z = (c / SIZE) | 0;
    const floor = cave ? F[c] : top(c), roof = cave ? C[c] : 99;
    for (const n of [cell(x + 1, z), cell(x - 1, z), cell(x, z + 1), cell(x, z - 1)]) {
      const up = top(n);
      if (!seen[n] && near(floor, up) && roof - up >= 2) { seen[n] = 1; queue[tail++] = n; }
      if (C[n] > F[n] && !seen[n + N] && near(floor, F[n]) && Math.min(roof, C[n]) - Math.max(floor, F[n]) >= 2) { seen[n + N] = 1; queue[tail++] = n + N; }
    }
  }
  return { seen, count: tail };
}

// 洞窟：地表から坂を下り、地下の広間を通路でつなぐ。空洞は1マスに1層だけ
function addCaves(rng, t, start) {
  const { H, K, F, C, dry, water } = t, open = reachable(t, start).seen;
  const far = (a, b) => Math.hypot(wrapDelta(a.x - b.x), wrapDelta(a.z - b.z));
  const disc = (x, z, r, fn) => { for (let dx = -Math.ceil(r); dx <= r; dx++) for (let dz = -Math.ceil(r); dz <= r; dz++) { const d = Math.hypot(dx, dz) / r; if (d <= 1) fn(cell(x + dx, z + dz), d); } };
  const carve = (x, z, r, floor, tall, dome = 0, ramp = false) => disc(x, z, r, (c, d) => {
    if (H[c] < floor + 7) { // 地表に近いところは天井を抜いて、切り通しにする
      if (H[c] > floor) { H[c] = floor; dry[c] = 1; K[c] = 0; }
      if (C[c]) C[c] = F[c] = 0;
      return;
    }
    if (!ramp && C[c] && F[c] > floor) return; // 先に掘った坂を崩すと、段差ができて出られなくなる
    const top = Math.min(H[c] - 3, floor + tall + Math.round((1 - d * d) * dome));
    F[c] = C[c] ? Math.min(F[c], floor) : floor;
    C[c] = Math.max(C[c], top);
  });
  // つながっている床どうしの段差を1段以内にならす。跳んで登れるので、必ず歩いて外へ出られる
  const level = () => {
    const low = c => C[c] ? F[c] : H[c], high = c => C[c] ? C[c] : 99;
    for (let again = true; again;) {
      again = false;
      for (let c = 0; c < N; c++) {
        if (!C[c] && !dry[c]) continue;
        const x = c % SIZE, z = (c / SIZE) | 0;
        for (const n of [cell(x + 1, z), cell(x - 1, z), cell(x, z + 1), cell(x, z - 1)]) {
          if ((!C[n] && !dry[n]) || low(c) <= low(n) + 1 || high(n) - low(c) < 2) continue;
          if (C[c]) F[c] = low(n) + 1; else H[c] = low(n) + 1;
          again = true;
        }
      }
    }
  };
  const escapes = () => { const go = reachable(t, start).seen, home = reachable(t, start, true).seen; for (let c = 0; c < N; c++) if ((dry[c] && go[c] && !home[c]) || (C[c] && go[c + N] && !home[c + N])) return false; return true; };
  for (let tries = 0; tries < 1500 && t.caves.length < CAVES; tries++) {
    const from = { x: rng.int(0, SIZE - 1), z: rng.int(0, SIZE - 1) }, c0 = cell(from.x, from.z), h0 = H[c0];
    if (!open[c0] || K[c0] || h0 <= water + 1 || far(from, t.rocket) < 26 || t.caves.some(q => far(from, q) < 52)) continue;
    let a = rng.range(0, 6.283), x = from.x, z = from.z, ok = true;
    const path = [], bend = rng.range(-.035, .035);
    for (let y = h0; y > 4 && ok; y -= .55) {
      const floor = Math.round(y);
      path.push([x, z, floor]);
      if (far({ x, z }, t.rocket) < 20) ok = false;
      disc(x, z, 4, c => { if (dry[c] || C[c] || (H[c] <= water + 1 && H[c] < floor + 7)) ok = false; });
      x += Math.sin(a); z += Math.cos(a); a += bend;
    }
    if (!ok) continue;
    const before = [H, K, F, C, dry].map(a => a.slice());
    for (const [px, pz, floor] of path) carve(px, pz, 2, floor, 4, 0, true);
    const rooms = [{ x, z }];
    carve(x, z, 6, 4, 4, 2);
    for (let n = rng.int(4, 6); n > 0; n--) {
      const s = rng.chance(.65) ? rooms[rooms.length - 1] : rng.pick(rooms);
      let ang = rng.range(0, 6.283), cx = s.x, cz = s.z;
      for (let len = rng.int(14, 24); len > 0; len--) { cx += Math.sin(ang); cz += Math.cos(ang); ang += rng.range(-.22, .22); carve(cx, cz, 2, 4, 4); }
      carve(cx, cz, rng.range(5, 9), rng.int(3, 4), 4, 3);
      rooms.push({ x: cx, z: cz });
    }
    level();
    // 落ちたら出られない穴ができたら、掘る前に戻して別の場所を探す
    if (!escapes()) { [H, K, F, C, dry].forEach((a, i) => a.set(before[i])); continue; }
    t.caves.push({ x: wrap(from.x) + .5, z: wrap(from.z) + .5, rooms });
  }
}

export function buildTerrain(info, earthStage = 0) {
  const rng = new Rng(hash(info.seed, 1)), biome = info.biome || 'earth';
  const H0 = new Uint8Array(N), K0 = new Uint8Array(N), none = new Uint8Array(N);
  for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) {
    H0[z * SIZE + x] = Math.max(2, Math.min(MAX_HEIGHT - 8, BASE + Math.round(shape(biome, info.seed, x, z))));
  }
  // どの星にも水辺を作る。低いほうから16%が沈む高さに水面を置き、底を深く掘る
  const water = Math.max((info.biome ? BIOMES[info.biome].water : 11) + BASE, Uint8Array.from(H0).sort()[Math.floor(N * .16)] + 1, LAKE_BED + 7);
  for (let c = 0; c < N; c++) if (H0[c] < water - 1) H0[c] = Math.max(LAKE_BED, Math.round(water - 1 - (water - 1 - H0[c]) * 2.2));
  if (biome === 'volcano') {
    for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) {
      if (Math.abs(fbm(info.seed + 50, x, z, SIZE, per(8), 2) - .5) < .012 && H0[z * SIZE + x] > water) K0[z * SIZE + x] = KIND.GLOW;
    }
  }
  if (info.biome) addFeatures(rng, biome, H0, K0); else addRuins(rng, H0, K0);

  // 着陸地点：平らにならし、いちばん広く歩ける場所を採用する
  let best = null;
  for (let t = 0; t < 10 && !(best && best.count > N * .7); t++) {
    const x = rng.int(0, SIZE - 1), z = rng.int(0, SIZE - 1), h = Math.max(H0[cell(x, z)], water + 1);
    if (K0[cell(x, z)] || h > 24 + BASE) { if (t < 9 || best) continue; }
    const H = H0.slice(), K = K0.slice();
    for (let dx = -16; dx <= 16; dx++) for (let dz = -16; dz <= 16; dz++) {
      const d = Math.hypot(dx, dz), c = cell(x + dx, z + dz);
      if (d > 16) continue;
      H[c] = d < 8 ? h : Math.round(h + (H[c] - h) * (d - 8) / 8);
      K[c] = 0;
    }
    const { count } = reachable({ H, F: none, C: none, dry: none, water }, cell(x, z + 5));
    if (!best || count > best.count) best = { H, K, x, z, count };
  }

  // H：地表の高さ、F〜C：洞窟の床と天井（なければ 0）、dry：水面より低くても水のない切り通し
  const { H, K, x, z } = best, F = new Uint8Array(N), C = new Uint8Array(N), dry = new Uint8Array(N);
  const t = {
    info, H, K, F, C, dry, water, caves: [], earthStage,
    rocket: { x: x + .5, z: z + .5, y: H[cell(x, z)] },
    trunk: new Uint8Array(N), // 幹など、見えない当たり判定の高さ
  };
  const start = cell(x, z + 5);
  if (info.biome) addCaves(rng, t, start);
  const r = reachable(t, start);
  t.reach = r.seen; t.reachRatio = best.count / N;
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) t.trunk[cell(x + dx, z + dz)] = 12;
  // 火薬：洞窟ごとに、あるかないか（0か1つ）。いちばん奥の広間から順に、歩いて行ける床をさがして置く。
  // 星全体で2〜3個に足りなければ、まだない洞窟に足す
  t.powders = [];
  const putPowder = (cave, i) => {
    for (const room of [...cave.rooms].reverse()) for (let d = 0; d < 5; d++) for (let a = 0; a < 8; a++) {
      const c = cell(room.x + Math.sin(a * .785) * d, room.z + Math.cos(a * .785) * d);
      if (!r.seen[c + N] || C[c] - F[c] < 3) continue;
      t.powders.push({ id: `${i}-1`, kind: 'powder', x: c % SIZE + .5, y: F[c], z: ((c / SIZE) | 0) + .5 });
      return;
    }
  };
  const lucky = i => hash(info.seed, 21, i) % 2, least = 2 + hash(info.seed, 24) % 2;
  t.caves.forEach((cave, i) => lucky(i) && putPowder(cave, i));
  t.caves.forEach((cave, i) => !lucky(i) && t.powders.length < least && putPowder(cave, i));

  // 地上に落ちているもの。歩いて行ける地面に、たがいに離して置く（地形づくりとは別の乱数を使う）
  t.drops = [];
  const scatter = (kind, count, gap, salt, tag = kind[0]) => {
    const pr = new Rng(hash(info.seed, salt)), mine = [];
    for (let tries = 0; tries < 6000 && mine.length < count; tries++) {
      const px = pr.int(0, SIZE - 1), pz = pr.int(0, SIZE - 1), c = cell(px, pz), far = q => Math.hypot(wrapDelta(q.x - px), wrapDelta(q.z - pz));
      if (!r.seen[c] || K[c] || dry[c] || H[c] <= water || far(t.rocket) < 14 || mine.some(q => far(q) < gap) || t.drops.some(q => far(q) < 6)) continue;
      mine.push({ id: `${tag}${mine.length}`, kind, x: px + .5, y: H[c], z: pz + .5 });
    }
    t.drops.push(...mine);
  };
  if (info.biome) { scatter('flag', 8, 34, 22); scatter(SPECIAL[info.biome], 5, 44, 23, 'x'); }

  // 地球：料理を並べるテーブル。ロケットの横の、ならした地面に置く（2×5ブロック。乗ることもできる）
  if (!info.biome) {
    const tx = Math.floor(t.rocket.x) + 6, tz = Math.floor(t.rocket.z), under = [];
    for (let dx = 0; dx < 2; dx++) for (let dz = -2; dz <= 2; dz++) under.push(cell(tx + dx, tz + dz));
    const y = Math.max(...under.map(c => H[c]));
    for (const c of under) t.trunk[c] = y - H[c] + 1;
    t.table = { x: wrap(tx + 1), y, z: wrap(tz + .5) };
    // 写真の掲示ボード。テーブルの反対側に置く（5×1ブロック、高さ3）
    const bx = Math.floor(t.rocket.x) - 8, foot = [0, 1, 2, 3, 4].map(dx => cell(bx + dx, tz)), by = Math.max(...foot.map(c => H[c]));
    for (const c of foot) t.trunk[c] = by - H[c] + 3;
    t.board = { x: wrap(bx + 2.5), y: by, z: wrap(tz + .5) };
  }

  t.height = (x, z) => H[cell(x, z)];
  t.solid = (x, y, z) => { const c = cell(x, z); return y < H[c] && !(y >= F[c] && y < C[c]); };
  t.blocked = (x, y, z) => { const c = cell(x, z); return y < H[c] + t.trunk[c] && !(y >= F[c] && y < C[c]); };
  t.wet = (x, y, z) => { const c = cell(x, z); return y < water && y >= H[c] && !dry[c]; }; // 水の中か
  t.inCave = (x, y, z) => { const c = cell(x, z); return y >= F[c] - .5 && y < C[c]; };
  t.isGreen = (x, z) => noise(info.seed + 77, x, z, SIZE, per(12)) * .8 + noise(info.seed + 78, x, z, SIZE, per(48)) * .2 < earthStage / EARTH_GOAL * .85;
  return t;
}
