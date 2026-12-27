// 色つきの箱を集めて1つの形にする
import * as THREE from '../vendor/three.module.js';

export const FACES = [
  { n: [0, 1, 0], c: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { n: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], c: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { n: [0, 0, 1], c: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]] },
  { n: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
];

export const hsl = (h, s, l) => new THREE.Color().setHSL((((h % 360) + 360) % 360) / 360, s, l);

export class Boxes {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  get empty() { return !this.i.length; }
  // 幅・高さ・奥行き、中心座標、色
  add(w, h, d, x, y, z, color, boost = 1) {
    for (const f of FACES) {
      const b = this.p.length / 3;
      for (const c of f.c) {
        this.p.push(x + (c[0] - .5) * w, y + (c[1] - .5) * h, z + (c[2] - .5) * d);
        this.n.push(...f.n);
        this.c.push(color.r * boost, color.g * boost, color.b * boost);
      }
      this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
}
