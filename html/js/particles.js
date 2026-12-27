// 煙・火花・花火などの粒
import * as THREE from '../vendor/three.module.js';
import { wrapDelta } from './planet.js';

const MAX = 1400, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3();

export class Particles {
  constructor(scene) {
    this.list = [];
    this.geo = new THREE.BoxGeometry(1, 1, 1);
    this.mat = new THREE.MeshBasicMaterial({ fog: false });
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, MAX);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  // grav：下向きの加速、drag：減速、grow：1秒ごとの大きさの変化、fade：しぼみながら消える
  emit(p) { if (this.list.length < MAX) this.list.push({ vx: 0, vy: 0, vz: 0, life: 1, size: .1, grav: 0, drag: 0, grow: 0, age: 0, color: new THREE.Color(1, 1, 1), ...p }); }
  burst(n, at, speed, extra) {
    for (let i = 0; i < n; i++) {
      const y = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - y * y), v = speed * (.4 + Math.random() * .6), e = typeof extra === 'function' ? extra(i) : extra;
      this.emit({ ...at, vx: Math.cos(a) * r * v, vy: y * v, vz: Math.sin(a) * r * v, ...e });
    }
  }
  // 目の前の煙で視界がふさがらないよう、近い粒は小さく描く
  update(dt, px, py, pz) {
    let n = 0;
    this.list = this.list.filter(p => (p.age += dt) < p.life);
    for (const p of this.list) {
      const k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const left = 1 - p.age / p.life, s = (p.size + p.grow * p.age) * Math.min(1, left * 2.5);
      const dx = wrapDelta(p.x - px), dz = wrapDelta(p.z - pz), near = p.grow ? Math.min(1, Math.max(0, (Math.hypot(dx, p.y - py, dz) - 2.5) / 5)) : 1;
      M.compose(V.set(px + dx, p.y, pz + dz), Q, S.setScalar(Math.max(.001, s * near)));
      this.mesh.setMatrixAt(n, M);
      this.mesh.setColorAt(n++, p.color);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.mesh.dispose(); }
}
