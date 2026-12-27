// 細かいブロックを積んで形を作る「彫刻」。隠れた面は省き、くぼみに陰を付ける
import * as THREE from '../vendor/three.module.js';
import { FACES } from './boxes.js';
import { hash } from './rng.js';

const id = (x, y, z) => (x + 256) * 262144 + (y + 256) * 512 + (z + 256);

export class Vox {
  constructor() { this.m = new Map(); }
  get empty() { return !this.m.size; }
  // color は THREE.Color か、(x, y, z) から色を返す関数
  set(x, y, z, color) {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    this.m.set(id(x, y, z), [x, y, z, typeof color === 'function' ? color(x, y, z) : color]);
    return this;
  }
  has(x, y, z) { return this.m.has(id(x, y, z)); }
  // だ円体。keep で一部だけ残せる
  ball(cx, cy, cz, rx, ry, rz, color, keep) {
    for (let x = Math.ceil(cx - rx); x <= cx + rx; x++) for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) for (let z = Math.ceil(cz - rz); z <= cz + rz; z++) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1.02 && (!keep || keep(x, y, z))) this.set(x, y, z, color);
    }
    return this;
  }
  // 太さが r0 から r1 に変わる線。bend は途中で加える曲がり
  line(a, b, r0, r1, color, bend) {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 1.4));
    for (let i = 0; i <= n; i++) {
      const k = i / n, o = bend ? bend(k) : [0, 0, 0], r = r0 + (r1 - r0) * k;
      const p = [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * k + o[j]);
      if (r < .8) this.set(...p, color); else this.ball(...p, r, r, r, color);
    }
    return this;
  }
  bounds() {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const v of this.m.values()) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], v[i]); hi[i] = Math.max(hi[i], v[i]); }
    return { lo, hi };
  }
  // u：ブロック1個の大きさ、o：原点にする位置、boost：明るさ
  geometry(u, o = [0, 0, 0], boost = 1) {
    const P = [], N = [], C = [], I = [];
    for (const [x, y, z, c] of this.m.values()) {
      const j = boost > 1 ? 1 : .95 + hash(x, y, z) % 100 / 1000;
      for (const f of FACES) {
        const [nx, ny, nz] = f.n, ox = x + nx, oy = y + ny, oz = z + nz;
        if (this.has(ox, oy, oz)) continue;
        const b = P.length / 3;
        for (const p of f.c) {
          const d = [p[0] * 2 - 1, p[1] * 2 - 1, p[2] * 2 - 1], a1 = nx ? [0, d[1], 0] : [d[0], 0, 0], a2 = nz ? [0, d[1], 0] : [0, 0, d[2]];
          const s = this.has(ox + a1[0], oy + a1[1], oz + a1[2]) + this.has(ox + a2[0], oy + a2[1], oz + a2[2]), l = (boost > 1 ? 1 : 1 - s * .13) * j * boost;
          P.push((x - .5 + p[0] - o[0]) * u, (y + p[1] - o[1]) * u, (z - .5 + p[2] - o[2]) * u);
          N.push(nx, ny, nz); C.push(c.r * l, c.g * l, c.b * l);
        }
        I.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setIndex(I);
    return g;
  }
}
