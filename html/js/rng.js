// シード値つき乱数と、端がつながるノイズ

export function hash(...n) {
  let h = 0x811c9dc5;
  for (const v of n) {
    h = Math.imul(h ^ (v | 0), 0x01000193);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h ^= h >>> 13;
  }
  return h >>> 0;
}

export class Rng {
  constructor(seed) { this.s = seed >>> 0; }
  next() {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  chance(p) { return this.next() < p; }
  pick(list) { return list[Math.floor(this.next() * list.length)]; }
  shuffle(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
}

const smooth = t => t * t * (3 - 2 * t);

// size の幅で一周する値ノイズ（0〜1）。cells は一周あたりのマス数
export function noise(seed, x, z, size, cells) {
  const fx = x / size * cells, fz = z / size * cells;
  const x0 = Math.floor(fx), z0 = Math.floor(fz);
  const m = v => ((v % cells) + cells) % cells;
  const v = (a, b) => hash(seed, m(a), m(b)) / 4294967296;
  const tx = smooth(fx - x0), tz = smooth(fz - z0);
  const a = v(x0, z0), b = v(x0 + 1, z0), c = v(x0, z0 + 1), d = v(x0 + 1, z0 + 1);
  return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
}

export function fbm(seed, x, z, size, cells, octaves) {
  let sum = 0, amp = 1, total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise(seed + i * 101, x, z, size, cells << i) * amp;
    total += amp;
    amp *= 0.5;
  }
  return sum / total;
}
