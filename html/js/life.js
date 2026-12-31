// 生き物・植物・ヒトの配置と行動
import * as THREE from '../vendor/three.module.js';
import { Rng, hash } from './rng.js';
import { SIZE, EARTH_GOAL, wrapDelta, wrap, cell } from './planet.js';
import { earthTree, hpOf, isTree, FEEDS } from './species.js';
import { buildModel } from './models.js';
import { buildPerson, PEOPLE } from './people.js';
import { hsl } from './boxes.js';
import { Vox } from './sculpt.js';
import { VIEW, bodyMat, glowMat } from './world.js';

const N = SIZE * SIZE, RESPAWN = 600; // 倒されてから、別の場所にまた現れるまでの秒数
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), TINT = new THREE.Color();
export const FOLLOWERS = 4;
const NOTICE = 2.5; // そばにいる人に気を許すまでの秒数
const RUN = { land: 6.6, sky: 6.2, water: 3.7, cave: 5.8 }; // 逃げる速さ。主人公の走り（陸9、水中5.4）より遅くする
const turn = (a, want, k) => a + Math.atan2(Math.sin(want - a), Math.cos(want - a)) * k;

const SEND = 1.3; // 転送の光に包まれてから消えるまでの秒数
// 転送中の姿：しばらく震え、細く長く引きのばされながら浮き上がる
const sendShape = t => { const p = Math.min(1, Math.max(0, (t - .3) / .65)) ** 2; return { wide: 1 - p, tall: 1 + p * 2.2, lift: p * 1.6, shake: Math.sin(t * 70) * .05 * (1 - p) }; };

let tints = null; // 個体ごとの色のちがい
const skins = () => tints ??= [[1, 1, 1], [1.12, 1.02, .92], [.92, 1.02, 1.12], [.82, .82, .84], [1.16, 1.14, 1.1], [1.1, .92, 1]].map(c => { const m = bodyMat.clone(); m.color.setRGB(...c); return m; });

export class Life {
  // species：この星の種。guests：地球に帰ってきた種
  constructor(world, species, stage, guests) {
    Object.assign(this, { world, t: world.terrain, scene: world.scene, animals: [], plants: [], graves: [], hearts: [], sends: [], plantAt: null });
    this.onFriend = null;
    const t = this.t, rng = new Rng(hash(world.info.seed, 5, stage));
    this.spots = { land: [], water: [], cave: [] };
    for (let c = 0; c < N; c++) {
      const x = c % SIZE, z = (c / SIZE) | 0, d = Math.hypot(wrapDelta(x - t.rocket.x), wrapDelta(z - t.rocket.z)), p = { x: x + .5, z: z + .5, d };
      if (t.reach[c + N] && t.C[c] - t.F[c] >= 4) this.spots.cave.push({ ...p, h: t.F[c], roof: t.C[c] });
      if (!t.reach[c] || t.K[c] || t.dry[c] || t.H[c] === t.water || d < 9) continue;
      this.spots[t.H[c] < t.water ? 'water' : 'land'].push({ ...p, h: t.H[c] });
    }
    const many = def => def.animal ? { land: [26, 13, 4], sky: [24, 12, 4], water: [26, 13, 5], cave: [16, 14, 4] }[def.zone][def.rarity]
      : def.zone === 'cave' ? 70 : def.zone === 'water' ? 170 : isTree(def) ? [180, 34, 5][def.rarity] : [260, 36, 6][def.rarity];
    for (const def of species) this.place(def, many(def), rng);
    if (!world.info.biome) {
      for (let i = 0; i < 2 && stage; i++) this.place(earthTree(hash(world.info.seed, 6, i)), stage * 48, rng);
      for (const def of guests) this.place(def, def.animal ? 7 : 20 + stage * 7, rng);
      this.addPeople(stage, rng);
    }
  }

  // その種が暮らせる場所をしぼり込む
  homeOf(def, height, rng) {
    const t = this.t, wet = def.zone === 'water', earth = !this.world.info.biome;
    let pool = this.spots[earth && def.zone === 'cave' ? 'land' : def.zone] || this.spots.land;
    if (def.zone === 'sky') pool = this.spots.land;
    if (wet) {
      const need = def.t.form === 'lotus' ? 1 : def.animal ? height + .7 : height * .7, deep = pool.filter(p => t.water - p.h >= need);
      pool = deep.length > 20 ? deep : [...pool].sort((a, b) => a.h - b.h).slice(0, 60);
    }
    if (def.rarity === 2 && !earth) {
      const far = pool.filter(p => p.d > 60), high = def.animal && !wet, sorted = (far.length > 20 ? far : pool).sort((a, b) => high ? b.h - a.h : a.h - b.h);
      const top = sorted.slice(0, Math.max(8, sorted.length * .03)), c = rng.pick(top);
      pool = top.filter(p => Math.hypot(wrapDelta(p.x - c.x), wrapDelta(p.z - c.z)) < 14);
    }
    return pool;
  }

  place(def, count, rng) {
    const models = [0, 1, 2].slice(0, def.rarity === 2 ? 1 : def.animal ? 2 : 3).map(k => buildModel(def, k)), pool = this.homeOf(def, models[0].height, rng);
    models.forEach(m => this.track(m));
    if (!pool.length) return;
    const list = Array.from({ length: count }, () => rng.pick(pool));
    if (def.animal) list.forEach((p, i) => this.addAnimal(def, models[i % models.length], p, pool, rng));
    else models.forEach((m, k) => this.addPlants(def, m, list.filter((_, i) => i % models.length === k), pool, rng));
  }

  addAnimal(def, model, p, pool, rng, human = false) {
    const g = new THREE.Group(), mat = human ? bodyMat : rng.pick(skins()), body = new THREE.Mesh(model.body, mat), solids = [body];
    g.add(body);
    if (model.glow) g.add(new THREE.Mesh(model.glow, glowMat));
    const limbs = model.limbs.map(l => {
      const m = new THREE.Mesh(l.geo, l.lit ? glowMat : mat);
      m.position.set(l.x, l.y, l.z);
      if (!l.lit) solids.push(m);
      g.add(m);
      return { m, l };
    });
    this.scene.add(g);
    // 個体差：全体の大きさと、太さ・高さの比率
    const size = human ? 1 : rng.range(.72, 1.32), wide = human ? 1 : rng.range(.9, 1.12), a = rng.range(0, 6.283);
    const s = { def, g, limbs, solids, human, shade: false, pulse: model.pulse, size, sx: size * wide, sy: size / Math.sqrt(wide), pool, dir: a, want: a, wait: rng.range(0, 3), going: rng.chance(.5), t: rng.range(0, 10), height: model.height * size, radius: model.radius * size, slot: a, leg: model.leg };
    this.settle(s, p);
    this.animals.push(s);
    return s;
  }
  settle(a, p) {
    const wet = a.def.zone === 'water', room = Math.max(0, this.t.water - .4 - a.height - p.h);
    Object.assign(a, { x: p.x, z: p.z, home: p, ground: p.h, base: undefined, cave: !!p.roof, dead: false, hp: hpOf(a.def), temper: a.def.t.temper, love: false, fed: 0, trust: 0, munch: 0, peek: 0, bored: 0, idle: Math.random() * 6.283, mull: 0, fear: 0, tired: 0, jolt: 0 });
    a.swim = p.h + .2 + Math.random() * room * (a.def.rarity === 2 && a.def.t.plan !== 'dolphin' ? .4 : 1);
    if (a.def.t.plan === 'starfish') a.swim = p.h;
    a.y = wet ? a.swim : p.h;
  }

  addPlants(def, model, list, pool, rng) {
    if (!list.length) return;
    const meshes = [];
    for (const [geo, mat] of [[model.body, bodyMat], [model.glow, glowMat]]) {
      if (!geo) continue;
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = mat === bodyMat;
      if (mat === bodyMat) m.setColorAt(0, TINT.setRGB(1, 1, 1));
      this.scene.add(m);
      this.world.trash.push(m);
      meshes.push(m);
    }
    const items = list.map(p => { const it = { def, model, pool, size: rng.range(.68, 1.32), wide: rng.range(.9, 1.12), rot: rng.range(0, 6.283), tint: [rng.range(.84, 1.14), rng.range(.88, 1.12), rng.range(.84, 1.14)], jolt: 0 }; this.plant(it, p); return it; });
    this.plants.push({ meshes, items });
  }
  plant(it, p) {
    const t = this.t, { def, model } = it, float = def.t.form === 'lotus';
    let k = it.size;
    if (def.zone === 'water' && !float) k = Math.min(k, Math.max(.35, (t.water - p.h - .4) / model.height));
    if (p.roof) k = Math.min(k, (p.roof - p.h - .5) / model.height);
    if (model.trunk && !p.roof) t.trunk[cell(p.x, p.z)] = model.trunk;
    Object.assign(it, { x: p.x, z: p.z, y: float ? t.water - .16 : p.h, scale: k, height: model.height * k, radius: model.radius * k, dead: false, hp: hpOf(def), cave: !!p.roof });
  }

  // ヒト。最初はやせて色あせ、その場から動かない
  addPeople(stage, rng) {
    const k = stage / EARTH_GOAL, near = this.spots.land.filter(p => p.d > 9 && p.d < 24 && Math.abs(p.h - this.t.rocket.y) < 3), wide = this.spots.land.filter(p => p.d < 60 && Math.abs(p.h - this.t.rocket.y) < 6);
    for (let i = 0; i < PEOPLE[stage]; i++) {
      const model = buildPerson(hash(this.world.info.seed, 40, i), k), def = { i: -2, animal: true, human: true, zone: 'land', rarity: 0, t: { move: 'walk', speed: 1, temper: 'calm' } };
      this.track(model);
      const spots = i % 3 === 0 && wide.length ? wide : near.length ? near : this.spots.land;
      const a = this.addAnimal(def, model, rng.pick(spots), spots, rng, true);
      a.pose = stage === 0 ? (i % 3 === 1 ? 'stand' : 'sit') : stage === 1 && i % 2 ? 'sit' : 'walk';
      a.verve = k;
    }
  }

  track(model) {
    this.world.trash.push(model.body);
    if (model.glow) this.world.trash.push(model.glow);
    model.limbs.forEach(l => this.world.trash.push(l.geo));
  }

  *subjects() {
    for (const a of this.animals) if (!a.dead && !a.human && a.sent == null) yield a;
    for (const p of this.plants) for (const it of p.items) if (!it.dead && it.sent == null) yield it;
  }

  // 種ごとに、いちばん近い1体の場所を返す（ヒント花火）
  nearest(px, pz) {
    const best = new Map();
    for (const s of this.subjects()) {
      const d = Math.hypot(wrapDelta(s.x - px), wrapDelta(s.z - pz));
      if (d < (best.get(s.def.i)?.d ?? 1e9)) best.set(s.def.i, { d, i: s.def.i, x: s.x, z: s.z });
    }
    return [...best.values()];
  }

  // 武器を当てる。倒したら true
  hurt(s, px, pz) {
    const fx = this.world.particles, { def } = s, at = { x: s.x, y: s.y + s.height * .5, z: s.z }, color = hsl(def.t.hue, .5, .55), alt = hsl(def.t.hue2, .7, .6);
    s.hp--; s.jolt = 1;
    if (def.animal) { s.love = false; s.fed = s.trust = 0; s.temper = 'shy'; s.fear = 3.5; s.tired = 0; s.want = Math.atan2(wrapDelta(s.x - px), wrapDelta(s.z - pz)); } else this.plantAt = null;
    const done = s.hp <= 0, size = Math.min(.22, .06 + s.height * .03);
    fx.burst(done ? 46 : 12, at, done ? 5 : 3.4, i => ({ life: .5 + Math.random() * .6, size: size * (.6 + Math.random()), grav: 9, color: i % 3 ? color : alt }));
    if (!done) return false;
    s.dead = true;
    if (def.animal) s.g.visible = false;
    else if (s.model.trunk) this.t.trunk[cell(s.x, s.z)] = 0;
    this.graves.push({ s, left: RESPAWN });
    return true;
  }
  // 撮ったものを地球へ転送する。光の柱に包まれて消え、たおしたときと同じように、しばらくすると離れた場所にまた現れる
  send(s) {
    if (s.dead || s.sent != null) return;
    this.beamGeo ??= (() => { const g = new THREE.BoxGeometry(1, 1, 1); this.world.trash.push(g); return g; })();
    const mat = new THREE.MeshBasicMaterial({ color: 0x66ffe0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const m = new THREE.Mesh(this.beamGeo, mat);
    this.world.trash.push(mat);
    this.scene.add(m);
    s.sent = 0; s.love = false;
    this.sends.push({ s, m });
  }
  sending(dt, px, pz) {
    const fx = this.world.particles;
    this.sends = this.sends.filter(({ s, m }) => {
      const was = s.sent, t = s.sent += dt, x = px + wrapDelta(s.x - px), z = pz + wrapDelta(s.z - pz), r = Math.max(.5, s.radius);
      // 光の柱：すっと立ち上がり、最後に細くなって消える
      const k = Math.min(1, t / .25) * Math.min(1, Math.max(0, (SEND - t) / .3));
      m.position.set(x, s.y + 30, z);
      m.scale.set(r * 1.7 * k + .01, 60, r * 1.7 * k + .01);
      m.material.opacity = .4 * k + Math.sin(t * 40) * .05 * k;
      if (dt) for (let i = 0; i < 5; i++) { const a = Math.random() * 6.283, d = Math.random() * r; fx.emit({ x: s.x + Math.cos(a) * d, y: s.y + Math.random() * s.height * (1 + t), z: s.z + Math.sin(a) * d, vy: 7 + Math.random() * 12, life: .35 + Math.random() * .4, size: .1, color: hsl(168, .9, i % 3 ? .6 : .88) }); }
      if (was < .95 && t >= .95) fx.burst(36, { x: s.x, y: s.y + s.height + 1.6, z: s.z }, 4, i => ({ vy: 6 + Math.random() * 10, life: .5 + Math.random() * .5, size: .12, drag: 1, color: hsl(168, .9, i % 2 ? .7 : .92) }));
      if (!s.def.animal) this.plantAt = null; // 植物は毎フレーム描き直す
      if (t < SEND) return true;
      s.sent = null; s.dead = true;
      if (s.def.animal) s.g.visible = false; else if (s.model.trunk) this.t.trunk[cell(s.x, s.z)] = 0;
      this.graves.push({ s, left: RESPAWN });
      this.scene.remove(m); m.material.dispose();
      return false;
    });
  }
  // 転送中の生き物は、その場で光に吸い上げられる
  lifted(a, px, pz) {
    const b = sendShape(a.sent);
    a.g.visible = b.wide > .02;
    a.g.position.set(px + wrapDelta(a.x - px), a.y + b.lift, pz + wrapDelta(a.z - pz));
    a.g.rotation.z = b.shake * 3;
    a.g.scale.set(a.sx * b.wide, a.sy * b.tall, a.sx * b.wide);
  }
  revive(s, px, pz) {
    const far = s.pool.filter(p => Math.hypot(wrapDelta(p.x - px), wrapDelta(p.z - pz)) > 45);
    if (!far.length) return false;
    const p = far[Math.floor(Math.random() * far.length)];
    if (s.def.animal) this.settle(s, p); else { this.plant(s, p); this.plantAt = null; }
    return true;
  }

  // 好物をあげる。なつくまでの残り回数を返す
  feed(a) {
    a.fed++; a.munch = 1.6; a.jolt = .6;
    this.world.particles.burst(10, { x: a.x, y: a.y + a.height * .6, z: a.z }, 2, i => ({ life: .5 + Math.random() * .4, size: .09, grav: 6, color: hsl(['meat', 'sashimi'].includes(a.def.t.fav) ? 8 : 110, .6, i % 2 ? .5 : .7) }));
    return Math.max(0, FEEDS[a.temper] - a.fed);
  }

  heart(a) {
    this.heartGeo ??= (() => { const v = new Vox(), c = hsl(345, .85, .62); ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'].forEach((row, y) => [...row].forEach((q, x) => q === '#' && v.set(x - 3, 5 - y, 0, c))); const g = v.geometry(.07, [0, 0, 0], 1.3); this.world.trash.push(g); return g; })();
    const m = new THREE.Mesh(this.heartGeo, glowMat);
    this.scene.add(m);
    this.hearts.push({ m, a, age: 0 });
  }

  update(dt, px, py, pz, who) {
    if (dt) this.graves = this.graves.filter(g => (g.left -= dt) > 0 || !this.revive(g.s, px, pz));
    this.sending(dt, px, pz);
    if (!this.plantAt || Math.hypot(this.plantAt.x - px, this.plantAt.z - pz) > 3) this.drawPlants(px, pz);
    this.fans = this.animals.reduce((n, a) => n + (a.love && !a.dead), 0);
    for (const a of this.animals) if (!a.dead) a.sent == null ? this.move(a, dt, px, py, pz, who) : this.lifted(a, px, pz);
    this.hearts = this.hearts.filter(h => {
      if ((h.age += dt) > 1.8) { this.scene.remove(h.m); return false; }
      h.m.position.set(px + wrapDelta(h.a.x - px), h.a.y + h.a.height + .3 + h.age * .5, pz + wrapDelta(h.a.z - pz));
      h.m.rotation.y = Math.atan2(px - h.m.position.x, pz - h.m.position.z);
      h.m.scale.setScalar(Math.min(1, h.age * 6) * Math.min(1, (1.8 - h.age) * 3));
      return true;
    });
  }

  drawPlants(px, pz) {
    this.plantAt = { x: px, z: pz };
    for (const p of this.plants) {
      let n = 0;
      for (const it of p.items) {
        const dx = wrapDelta(it.x - px), dz = wrapDelta(it.z - pz);
        if (it.dead || Math.hypot(dx, dz) > VIEW.r + 3) continue;
        const b = it.sent == null ? null : sendShape(it.sent), w = it.scale * it.wide * (b ? b.wide : 1);
        M.compose(V.set(px + dx + (b ? b.shake : 0), it.y + (b ? b.lift : 0), pz + dz), Q.setFromAxisAngle(UP, it.rot), S.set(w, it.scale * (b ? b.tall : 1), w));
        for (const m of p.meshes) { m.setMatrixAt(n, M); if (m.instanceColor) m.setColorAt(n, TINT.setRGB(...it.tint)); }
        n++;
      }
      for (const m of p.meshes) { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }
  }

  // 進めるなら進む。climb は登れる段差
  step(a, sp, climb = 1) {
    const t = this.t, fly = a.def.t.move === 'fly', wet = a.def.zone === 'water', sin = Math.sin(a.dir), cos = Math.cos(a.dir);
    const nx = wrap(a.x + sin * sp), nz = wrap(a.z + cos * sp), ax = nx + sin * a.radius * .7, az = nz + cos * a.radius * .7;
    const floor = (x, z) => { const c = cell(x, z); return a.cave ? t.C[c] - t.F[c] >= 3 ? t.F[c] : 99 : t.H[c]; }, h = floor(ax, az), c = cell(ax, az);
    if (Math.hypot(wrapDelta(ax - t.rocket.x), wrapDelta(az - t.rocket.z)) < 5 && !a.cave) return false;
    if (wet) { if (t.water - h < Math.min(a.height + .6, t.water - a.home.h) || Math.max(h, floor(nx, nz)) > a.y + .01) return false; }
    else if (fly) { if (h > a.ground + (a.cave ? 1 : 6)) return false; }
    else if (h - a.ground > climb || a.ground - h > (climb > 1 ? 6 : 1) || (!a.cave && (h <= t.water && !t.dry[c] || t.trunk[c]))) return false;
    a.x = nx; a.z = nz;
    a.ground = floor(nx, nz) > 90 ? a.ground : Math.max(floor(nx, nz), fly && !a.cave ? t.water : 0);
    return true;
  }

  move(a, dt, px, py, pz, who) {
    const t = this.t, k = a.def.t, fly = k.move === 'fly', wet = a.def.zone === 'water', dx = wrapDelta(px - a.x), dz = wrapDelta(pz - a.z), dist = Math.hypot(dx, dz);
    a.t += dt; a.wait -= dt; a.tired -= dt; a.peek -= dt; a.bored -= dt; a.mull -= dt; a.munch -= dt;
    // 立ち止まっているときの体の向き。ときどき気まぐれに変える
    if (a.mull <= 0) { a.idle = a.dir + (Math.random() - .5) * 3.4; a.mull = 1.5 + Math.random() * 3; }
    a.jolt = Math.max(0, a.jolt - dt * 5);
    const meets = who && Math.abs(who.y - a.y) < 9 && who.cave === a.cave, calm = (fly ? 1.9 : wet ? 1.4 : k.move === 'hop' ? 2 : 1.2) * (k.speed || 1);
    let want = a.want, speed = 0, look = false;

    // 気を許す：武器を持たず、走らずにそばにいると、こちらに気づいて待ってくれる
    const gentle = meets && !a.human && !who.armed && !who.fast && a.fear <= 0 && dist < 5 + a.radius;
    a.trust = Math.max(0, Math.min(1, a.trust + (gentle ? dt / NOTICE : -dt)));
    // 好物を持っている人からは、おくびょうな種も逃げにくい
    const lure = meets && !who.armed && who.items?.[k.fav] > 0;
    // 逃げる：近づくと走りだし、しばらくすると息を切らして休む
    if (meets && a.temper === 'shy' && !a.love && a.fear <= 0 && a.tired <= 0 && dist < (who.fast ? 13 : a.trust >= 1 && !who.armed ? 0 : lure ? 3 : who.aim ? 5.5 : 8.5)) { a.fear = 2.6 + Math.random() * 1.4; a.want = Math.atan2(-dx, -dz) + (Math.random() - .5) * .8; }
    // なつく：気を許した相手から好物をもらうとついていく。はぐれたらあきらめるが、また会えば思い出す
    if (meets && !a.human && !a.love && a.trust >= 1 && a.fed >= FEEDS[a.temper] && this.fans < FOLLOWERS) { a.love = true; this.fans++; this.heart(a); this.onFriend?.(a); }
    if (a.love && who && (dist > 45 || !meets && dist > 16)) a.love = false;

    if (a.pose === 'sit' || a.pose === 'stand') speed = 0;
    else if (a.fear > 0) {
      a.fear -= dt;
      if (a.fear <= 0) a.tired = 4 + Math.random() * 2;
      want = a.want; speed = RUN[a.def.zone] || 6;
    } else if (a.love && who) {
      // まわりをうろうろする。カメラを構えている間は追いかけるのをやめ、その場で好きなほうを向いて過ごす
      a.slot += dt * (.35 + Math.sin(a.t * .4) * .5);
      const slot = a.slot, r = 3 + a.radius + Math.sin(a.t * .7) * .8;
      const gx = dx + Math.sin(slot) * r, gz = dz + Math.cos(slot) * r, d = Math.hypot(gx, gz);
      if (who.aim && dist < 12) want = a.idle;
      else if (d > 1) { want = Math.atan2(gx, gz); speed = Math.min(wet ? 5 : 8.4, 1 + d * 1.5); } else want = a.idle;
    } else {
      if (a.wait <= 0) {
        a.going = !a.going || fly || wet;
        if (wet) a.swim = a.ground + .2 + Math.random() * Math.max(0, t.water - .4 - a.height - a.ground) * (a.def.rarity === 2 && a.def.t.plan !== 'dolphin' ? .4 : 1);
        a.wait = a.going ? 2 + Math.random() * 4 : 1 + Math.random() * 3;
        const hx = wrapDelta(a.home.x - a.x), hz = wrapDelta(a.home.z - a.z);
        a.want = Math.hypot(hx, hz) > (a.def.rarity === 2 ? wet ? 14 : 7 : 20) ? Math.atan2(hx, hz) : a.want + (Math.random() - .5) * 2.6;
      }
      want = a.want;
      if (a.trust >= 1 && !who?.aim) { want = Math.atan2(dx, dz); look = true; } // 気を許した相手を見て待つ
      else if (a.tired > 0) speed = 0;
      else if (a.human && meets && dist < 5) { want = Math.atan2(dx, dz); look = true; }
      // 人に気づくと一瞬だけこちらを見る。カメラを構えている間は見ない
      else if (a.peek > 0 && !who?.aim) { want = Math.atan2(dx, dz); look = true; }
      else if (meets && !who.aim && dist < 7 && a.bored <= 0 && !fly && !wet && a.temper === 'calm') { a.peek = 1.1; a.bored = 9 + Math.random() * 9; }
      else if (a.going) speed = a.human ? .5 + a.verve * 1.7 : calm;
    }
    if (a.pose !== 'sit' && a.pose !== 'stand') a.dir = turn(a.dir, want, Math.min(1, dt * (a.fear > 0 || a.love ? 9 : 4)));
    let moving = speed > 0 && dt > 0;
    if (moving && !this.step(a, speed * dt, a.love ? 2 : a.fear > 0 ? 2 : 1)) {
      moving = false;
      if (a.fear > 0) a.want = a.dir + (a.x * 7 % 2 > 1 ? 1 : -1) * (.6 + Math.random());
      else if (a.love) a.slot += dt * 2;
      else { a.want = a.dir + 1.5 + Math.random() * 2; if (!fly && !wet) a.wait = Math.min(a.wait, 1.5); }
    }
    a.busy = moving;

    // 高さ
    const run = a.fear > 0 || (a.love && speed > 4), joy = a.human && a.verve > .7 && look;
    let lift = fly ? 2.1 + a.height * .25 + Math.sin(a.t * 1.6) * .35 : (k.move === 'hop' || a.love) && moving ? Math.abs(Math.sin(a.t * (run ? 9 : 6))) * (k.move === 'hop' ? .55 : .18) : joy ? Math.abs(Math.sin(a.t * 7)) * .3 : 0;
    if (a.cave && fly) lift = Math.max(.2, Math.min(lift, t.C[cell(a.x, a.z)] - a.ground - a.height - .4));
    a.base = a.base === undefined ? a.ground : a.base + (a.ground - a.base) * Math.min(1, dt * 9);
    if (wet) {
      const lo = a.ground + .1, hi = Math.max(lo, t.water - .35 - a.height), deep = a.love && who ? who.y - a.height * .3 : a.swim;
      a.y += (Math.min(hi, Math.max(lo, (k.plan === 'starfish' ? 0 : deep) + Math.sin(a.t * .9) * .15)) - a.y) * Math.min(1, dt * (a.love ? 2.4 : .9));
    } else a.y = a.base + lift - (a.pose === 'sit' ? a.leg * .86 : 0);

    a.g.visible = dist < VIEW.r;
    if (!a.g.visible) return;
    a.g.position.set(px - dx, a.y, pz - dz);
    a.g.rotation.y = a.dir;
    a.g.rotation.z = Math.sin(a.jolt * 9) * a.jolt * .25;
    const shade = dist < 40;
    if (shade !== a.shade) { a.shade = shade; a.solids.forEach(m => { m.castShadow = shade; }); }
    const q = a.pulse ? Math.sin(a.t * 2.2) * a.pulse : 0;
    a.g.scale.set(a.sx * (1 + q), a.sy * (1 - q - a.jolt * .2), a.sx * (1 + q));
    const pace = (k.move === 'hop' ? 6 : 8 * Math.sqrt(k.speed || 1)) * (run ? 1.8 : 1);
    for (const { m, l } of a.limbs) {
      const amp = l.amp || .55, wave = Math.sin(a.t * (l.speed || 4) - l.phase);
      if (a.human) this.pose(a, m, l, moving, pace, look);
      else if (l.kind === 'wing') m.rotation.z = wave * amp * l.side;
      else if (l.kind === 'leg') m.rotation.x = moving ? Math.sin(a.t * pace + l.phase) * amp : 0;
      else if (l.kind === 'sway') m.rotation.y = wave * amp * (a.love ? 1.5 : 1);
      else if (l.kind === 'tent') { m.rotation.x = wave * amp; m.rotation.z = Math.cos(a.t * (l.speed || 4) * .8 - l.phase) * amp; }
      else m.position.x = l.x + Math.sin(a.t * 4 - l.phase) * l.amp * (moving ? 1 : .35);
    }
  }

  // ヒトの身ぶり。豊かになると腕を大きく振り、近づくと手を振ってくれる
  pose(a, m, l, moving, pace, look) {
    const v = a.verve, swing = moving ? Math.sin(a.t * pace * (.6 + v * .4) + l.phase) * (.25 + v * .5) : 0;
    if (l.kind === 'leg') m.rotation.x = a.pose === 'sit' ? -1.45 : swing;
    else if (l.kind === 'arm') {
      const hi = look && v > .35 && l.side > 0;
      m.rotation.x = a.pose === 'sit' ? -.7 : hi ? 0 : swing;
      m.rotation.z = hi ? l.side * (2.5 + Math.sin(a.t * 9) * .35) : 0;
    } else { m.rotation.x = a.pose ? (1 - v) * (a.pose === 'walk' ? .35 : .6) : 0; m.rotation.y = moving ? 0 : Math.sin(a.t * .7) * .4 * v; }
  }
}
