// 一人称の移動と当たり判定
import { wrap } from './planet.js';

const HALF = .3, TALL = 1.75;
const JUMP = 8.6, JUMP2 = 11; // 跳び上がる速さ。1段目で約1.5ブロック、2段目はそこから約2.4ブロック上がる
export const EYE = 1.58;

export class Player {
  constructor(terrain) {
    this.t = terrain;
    this.reset();
  }
  reset() {
    const r = this.t.rocket;
    // 地球ではロケットを見上げ、よその星ではいちばんひらけた方角を向く
    const earth = !this.t.info.biome;
    this.yaw = earth ? 0 : this.openYaw(r); this.pitch = earth ? .22 : .04;
    const side = earth ? -7.5 : 4.2;
    this.x = wrap(r.x - Math.sin(this.yaw) * side); this.z = wrap(r.z - Math.cos(this.yaw) * side);
    this.y = this.t.height(this.x, this.z);
    this.vx = this.vy = this.vz = 0;
    this.ground = true; this.step = 0;
    this.spare = true; this.flips = 0; // spare：空中でもう一度跳べるか、flips：2段ジャンプした回数
  }
  // 自動保存した場所から再開する。地形に埋まる場所ならロケットのそばのまま
  restore(p) {
    if (![p.x, p.y, p.z, p.yaw, p.pitch].every(Number.isFinite)) return;
    // 壁ぎわで保存すると端数の丸めで壁に触れることがあるので、少しずらした場所も試す
    for (const [dx, dz] of [[0, 0], [.03, 0], [-.03, 0], [0, .03], [0, -.03], [.03, .03], [.03, -.03], [-.03, .03], [-.03, -.03]]) {
      if (this.hits(p.x + dx, p.y + .02, p.z + dz)) continue;
      Object.assign(this, { x: wrap(p.x + dx), y: p.y + .02, z: wrap(p.z + dz), yaw: p.yaw, pitch: p.pitch });
      return;
    }
  }
  openYaw(r) {
    let best = 0, low = Infinity;
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      let sum = 0;
      for (let d = 10; d < 44; d += 2) sum += Math.max(0, this.t.height(r.x - Math.sin(a) * d, r.z - Math.cos(a) * d) - r.y) / d;
      if (sum < low) { low = sum; best = a; }
    }
    return best;
  }
  hits(x, y, z) {
    for (const dx of [-HALF, HALF]) for (const dz of [-HALF, HALF]) if (this.t.blocked(x + dx, y + .001, z + dz) || this.t.blocked(x + dx, y + TALL, z + dz)) return true;
    return false;
  }
  update(dt, input, aiming) {
    this.press = input.jump && !this.held; this.held = input.jump; // 押した瞬間だけを2段ジャンプの合図にする
    const n = Math.ceil(dt / .012);
    for (let i = 0; i < n; i++) this.tick(dt / n, input, aiming);
    this.x = wrap(this.x); this.z = wrap(this.z);
  }
  tick(dt, input, aiming) {
    const inWater = this.t.wet(this.x, this.y + .75, this.z);
    this.wet = !!inWater;
    let f = input.f, s = input.s;
    const len = Math.max(1, Math.hypot(f, s)), speed = aiming ? 2.4 : input.run ? 9 : 5.2, sp = inWater ? speed * .6 : speed;
    f /= len; s /= len;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const tx = (-sin * f + cos * s) * sp, tz = (-cos * f - sin * s) * sp, k = Math.min(1, dt * (this.ground ? 14 : 6));
    this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k;

    let bumped = false;
    const nx = this.x + this.vx * dt, nz = this.z + this.vz * dt;
    if (this.hits(nx, this.y, this.z)) { this.vx = 0; bumped = true; } else this.x = nx;
    if (this.hits(this.x, this.y, nz)) { this.vz = 0; bumped = true; } else this.z = nz;

    if (inWater) {
      this.spare = true;
      // 下を向いて進むと潜り、上を向いて進むと浮かぶ
      const up = input.jump ? 3.4 : f > 0 ? Math.sin(this.pitch) * sp * 1.1 * Math.min(1, f * 1.5) : -.12;
      this.vy += (up - this.vy) * Math.min(1, dt * 6);
      if (bumped && this.y > this.t.water - 2.2 && (input.jump || f > 0 && this.pitch > -.35)) this.vy = 6.5; // 岸に上がる
    } else {
      this.vy = Math.max(-40, this.vy - 25 * dt);
      if (this.ground) this.spare = true;
      if (input.jump && this.ground) { this.vy = JUMP; this.press = false; }
      else if (this.press && this.spare) { this.vy = JUMP2; this.spare = this.press = false; this.flips++; }
    }
    const ny = this.y + this.vy * dt;
    this.ground = false;
    if (this.vy <= 0 && this.hits(this.x, ny, this.z)) {
      let top = 0;
      for (const dx of [-HALF, HALF]) for (const dz of [-HALF, HALF]) {
        for (let y = Math.floor(this.y + .5); y >= 0; y--) if (this.t.blocked(this.x + dx, y, this.z + dz)) { top = Math.max(top, y + 1); break; }
      }
      this.y = Math.min(this.y, Math.max(top, ny)); this.vy = 0; this.ground = true;
    } else if (this.vy > 0 && this.hits(this.x, ny, this.z)) this.vy = 0; // 洞窟の天井
    else this.y = ny;
    if (this.ground) this.step += Math.hypot(this.vx, this.vz) * dt;
  }
}
