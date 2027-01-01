// ミニマップ。北が上。ふだんは近所だけ、ヒント花火の間は印がすべて入る広さを映す
import { SIZE, KIND, wrapDelta } from './planet.js';
import { hsl } from './boxes.js';
import { FLAG_COLORS } from './world.js';

const NEAR = 130;
// 見たことのある場所だけを明るく映す。8ブロック四方のます目でおおまかに覚える
export const FOG = SIZE / 8;
const SIGHT = 46, CAVE_SIGHT = 13; // 地上と洞窟で、まわりが見える距離
export const MARK_COLORS = { land: '#ff9b52', sky: '#ffe066', water: '#5cc8ff', cave: '#d79bff', plant: '#7be08a' };
export const markColor = d => d.zone === 'cave' ? MARK_COLORS.cave : d.animal ? MARK_COLORS[d.zone] : MARK_COLORS.plant;

export class MiniMap {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.span = NEAR; this.wide = false; this.timer = 0; }

  setWorld(world) {
    this.t = world.terrain;
    const { t } = this, look = world.look, top = look.top.map(c => hsl(...c)), feat = hsl(...look.feature), grass = hsl(105, .38, .42), sea = top[0].clone().set(look.waterColor), rock = hsl(look.rock[0], .2, .55);
    const paint = fn => {
      const c = document.createElement('canvas'); c.width = c.height = SIZE;
      const g = c.getContext('2d'), img = g.createImageData(SIZE, SIZE);
      for (let i = 0; i < SIZE * SIZE; i++) { const [r, gg, b, a = 255] = fn(i, i % SIZE, (i / SIZE) | 0); img.data.set([r, gg, b, a], i * 4); }
      g.putImageData(img, 0, 0);
      return c;
    };
    const out = (c, l) => { const s = c.clone().convertLinearToSRGB(); return [s.r * 255 * l, s.g * 255 * l, s.b * 255 * l]; };
    this.land = paint((i, x, z) => {
      const h = t.H[i];
      if (t.dry[i]) return [28, 24, 34];
      if (h < t.water) return out(sea, Math.max(.45, 1 - (t.water - h) * .06));
      // 北西から光が当たっているように、段差に明暗を付ける
      const slope = Math.max(-3, Math.min(3, h - t.height(x - 1, z - 1))), l = .82 + (h - t.water) * .012 + slope * .09;
      return out(t.K[i] === KIND.GLOW ? hsl(18, .9, .55) : t.K[i] ? feat : !t.info.biome && t.isGreen(x, z) ? grass : top[0], l);
    });
    this.under = paint(i => t.C[i] ? out(rock, .8 + t.F[i] * .02) : [16, 14, 22]);
    this.span = NEAR;
  }

  toggle() { this.wide = !this.wide; }

  // seen：{ land, cave } それぞれ FOG×FOG のます目（見た場所が 1）。null ならすべて明るい
  setFog(seen) {
    this.seen = seen;
    this.dark = null;
    if (!seen) return;
    this.dark = { land: document.createElement('canvas'), cave: document.createElement('canvas') };
    for (const k of ['land', 'cave']) { this.dark[k].width = this.dark[k].height = FOG; this.shade(k); }
  }
  shade(k) {
    const g = this.dark[k].getContext('2d'), img = g.createImageData(FOG, FOG), a = this.seen[k];
    for (let i = 0; i < FOG * FOG; i++) img.data.set([9, 14, 20, a[i] ? 0 : 225], i * 4);
    g.putImageData(img, 0, 0);
  }
  lit(q, cave) { return !this.seen || !!this.seen[cave ? 'cave' : 'land'][(Math.floor(q.z / 8) % FOG) * FOG + Math.floor(q.x / 8) % FOG]; }
  // 今いる場所のまわりを「見た」ことにする
  reveal(p, cave) {
    const k = cave ? 'cave' : 'land', a = this.seen[k], r = cave ? CAVE_SIGHT : SIGHT, n = Math.ceil(r / 8), cx = Math.floor(p.x / 8), cz = Math.floor(p.z / 8);
    let changed = false;
    for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) {
      const x = ((cx + dx) % FOG + FOG) % FOG, z = ((cz + dz) % FOG + FOG) % FOG, i = z * FOG + x;
      if (!a[i] && Math.hypot(wrapDelta(x * 8 + 4 - p.x), wrapDelta(z * 8 + 4 - p.z)) <= r) { a[i] = 1; changed = true; }
    }
    if (changed) this.shade(k);
  }

  draw(dt, p, { hints = [], flags = [], pickups = [], cave = false }) {
    const far = hints.reduce((m, q) => Math.max(m, Math.abs(wrapDelta(q.x - p.x)), Math.abs(wrapDelta(q.z - p.z))), 0);
    const goal = this.wide ? SIZE : Math.min(SIZE, Math.max(NEAR, far * 2.2)); // 花火の印がすべて入る広さ
    this.span += (goal - this.span) * Math.min(1, dt * 6);
    if ((this.timer -= dt) > 0) return;
    this.timer = .05;
    const { g, c, t } = this, W = c.width, k = W / this.span, half = W / 2, u = W / 200;
    const at = q => [half + wrapDelta(q.x - p.x) * k, half + wrapDelta(q.z - p.z) * k];
    const edge = ([x, y], m = 9 * u) => [Math.min(W - m, Math.max(m, x)), Math.min(W - m, Math.max(m, y))];
    g.imageSmoothingEnabled = false;
    for (const ox of [-1, 0, 1]) for (const oz of [-1, 0, 1]) g.drawImage(cave ? this.under : this.land, half + (ox * SIZE - p.x) * k, half + (oz * SIZE - p.z) * k, SIZE * k + 1, SIZE * k + 1);
    if (this.seen) {
      this.reveal(p, cave);
      g.imageSmoothingEnabled = true; // 境目をぼかす
      for (const ox of [-1, 0, 1]) for (const oz of [-1, 0, 1]) g.drawImage(this.dark[cave ? 'cave' : 'land'], half + (ox * SIZE - p.x) * k, half + (oz * SIZE - p.z) * k, SIZE * k + 1, SIZE * k + 1);
    }
    g.lineWidth = 1.5 * u; g.strokeStyle = '#10202a';
    // 洞窟の入口
    for (const q of t.caves) { const [x, y] = at(q); if (x < 0 || y < 0 || x > W || y > W || !this.lit(q, false)) continue; g.fillStyle = '#10202a'; g.beginPath(); g.arc(x, y, 5 * u, Math.PI, 0); g.lineTo(x + 5 * u, y + 4 * u); g.lineTo(x - 5 * u, y + 4 * u); g.closePath(); g.fill(); g.strokeStyle = '#ffffffb0'; g.stroke(); g.strokeStyle = '#10202a'; }
    // ロケット
    { const [x, y] = edge(at(t.rocket)); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x, y - 8 * u); g.lineTo(x + 5 * u, y + 5 * u); g.lineTo(x - 5 * u, y + 5 * u); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#ff5a2d'; g.fillRect(x - 2 * u, y + 5 * u, 4 * u, 3 * u); }
    for (const f of flags) { const [x, y] = edge(at(f)), [h, s, l] = FLAG_COLORS[f.c % FLAG_COLORS.length]; g.fillStyle = '#fff'; g.fillRect(x - u, y - 9 * u, 2 * u, 10 * u); g.fillStyle = `hsl(${h} ${s * 100}% ${l * 100}%)`; g.beginPath(); g.moveTo(x + u, y - 9 * u); g.lineTo(x + 8 * u, y - 6 * u); g.lineTo(x + u, y - 3 * u); g.closePath(); g.fill(); g.stroke(); }
    const beat = 1 + Math.sin(performance.now() / 180) * .18;
    // 火薬。洞窟の地図にだけ出る
    if (cave) for (const q of pickups) { if (q.kind !== 'powder' || !this.lit(q, true)) continue; const [x, y] = at(q); g.fillStyle = '#ffd04a'; g.fillRect(x - 3.5 * u * beat, y - 3.5 * u * beat, 7 * u * beat, 7 * u * beat); g.strokeRect(x - 3.5 * u * beat, y - 3.5 * u * beat, 7 * u * beat, 7 * u * beat); }
    for (const q of hints) { const [x, y] = edge(at(q)); g.fillStyle = q.color; g.beginPath(); if (q.animal) g.arc(x, y, 5 * u * beat, 0, 7); else { const r = 6 * u * beat; g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); } g.fill(); g.stroke(); }
    g.save(); g.translate(half, half); g.rotate(-p.yaw); g.fillStyle = '#ff7a3d'; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(0, -8 * u); g.lineTo(5.5 * u, 6 * u); g.lineTo(0, 3 * u); g.lineTo(-5.5 * u, 6 * u); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
}
