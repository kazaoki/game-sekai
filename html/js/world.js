// 星の見た目：地形、洞窟、空、水、ロケット、旗。生き物と植物は life.js
import * as THREE from '../vendor/three.module.js';
import { Rng, hash, noise } from './rng.js';
import { SIZE, BIOMES, KIND, EARTH_GOAL, buildTerrain, wrapDelta, wrap, cell } from './planet.js';
import { buildModel } from './models.js';
import { Boxes, FACES, hsl } from './boxes.js';
import { Vox } from './sculpt.js';
import { Life } from './life.js';
import { Particles } from './particles.js';
import { PICKUP } from './hand.js';
import { RECIPES } from './dishes.js';

export const HALF_DAY = 300; // 昼と夜、それぞれの長さ（秒）
const DUSK = 30;             // 明るさが移り変わる時間（秒）

const CHUNK = 16, CHUNKS = SIZE / CHUNK;
export const VIEW = { r: 94, shadow: 2048 }; // 見える距離と、影の細かさ（0で影なし）。スマホでは下げる
const V = new THREE.Vector3(), S = new THREE.Vector3();

export const bodyMat = new THREE.MeshLambertMaterial({ vertexColors: true });
export const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });

function blockTexture() {
  const c = document.createElement('canvas'), n = 16, g = c.getContext('2d'), r = new Rng(5);
  c.width = c.height = n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const rim = x === 0 || y === 0 || x === n - 1 || y === n - 1;
    const v = 238 + Math.floor(r.next() * 17) - (rim ? 16 : 0);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(x, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: blockTexture() });

const SUNSET = new THREE.Color(0xff8a4a), NIGHT = new THREE.Color(0x5f78b8), LAMP = new THREE.Color(0xffdcae), FLARE = new THREE.Color(0xffd04a);
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

function lookOf(info, stage) {
  if (info.biome) return BIOMES[info.biome];
  const k = stage / EARTH_GOAL;
  return {
    top: [[30, .20, .40], [22, .16, .34]], sub: [24, .18, .28], rock: [30, .05, .30], feature: [30, .05, .45],
    sky: [mix(0x6b5a4c, 0x3f8fd0, k), mix(0xc79a6c, 0xcfe8ee, k)], sun: mix(0xffc58a, 0xfff4dd, k),
    waterColor: mix(0x54483a, 0x2f8fae, k),
  };
}

function chunkGeometry(t, look, cx, cz) {
  const P = [], N = [], C = [], U = [], I = [], seed = t.info.seed;
  const tops = look.top.map(c => hsl(...c)), sub = hsl(...look.sub), rock = hsl(...look.rock), feat = hsl(...look.feature);
  const grass = [hsl(105, .38, .42), hsl(88, .42, .47)], lava = new THREE.Color(2.6, .75, .12), cave = hsl(look.rock[0], look.rock[1] + .08, Math.max(.34, look.rock[2])), gem = hsl(look.accent ? look.accent[0] : 0, .8, .6), sand = hsl(...look.sub).lerp(tops[0], .45), col = new THREE.Color();
  // 洞窟の壁は暗くし、ところどころに光る石を混ぜる
  const isGem = (x, y, z) => hash(seed, wrap(x), y, wrap(z), 7) % 70 === 0;
  const colorAt = (x, y, z, h, kind, top, dark) => {
    const j = (hash(seed, wrap(x), y, wrap(z)) % 1000) / 1000 - .5;
    if (dark) return isGem(x, y, z) ? col.copy(gem).multiplyScalar(2.2) : col.copy(cave).lerp(sub, noise(seed + 61, x, z, SIZE, 40) * .7).multiplyScalar((top ? .78 : .6) * (1 + j * .25));
    if (kind === KIND.GLOW && y === h - 1) return col.copy(lava).multiplyScalar(1 + j * .3);
    if (kind === KIND.FEATURE) col.copy(feat).multiplyScalar(.8 + (y % 5) * .05);
    else if (kind === KIND.RUIN) {
      const win = !top && y < h - 1 && y % 4 > 1 && (wrap(x) + wrap(z)) % 3;
      col.copy(feat).multiplyScalar(win ? .22 : 1);
      if (top && t.isGreen(x, z)) col.copy(grass[0]);
    } else if (y >= h - 1) {
      if (t.water && h <= t.water + 1) col.copy(sand);
      else if (!t.info.biome && t.isGreen(x, z)) col.copy(grass[j > 0 ? 1 : 0]);
      else col.copy(tops[0]).lerp(tops[1], noise(seed + 60, x, z, SIZE, 40));
    } else col.copy(y >= h - 4 ? sub : rock);
    return col.multiplyScalar(1 + j * .16);
  };
  const face = (f, x, y, z, h, kind, dark = false) => {
    const [nx, ny, nz] = f.n, b = P.length / 3, ox = x + nx, oy = y + ny, oz = z + nz, ao = [];
    const c = colorAt(x, y, z, h, kind, ny === 1, dark), glow = dark ? isGem(x, y, z) : kind === KIND.GLOW && y === h - 1;
    f.c.forEach((p, k) => {
      const d = [p[0] * 2 - 1, p[1] * 2 - 1, p[2] * 2 - 1];
      const a1 = nx ? [0, d[1], 0] : [d[0], 0, 0], a2 = nz ? [0, d[1], 0] : [0, 0, d[2]];
      const s1 = t.solid(ox + a1[0], oy + a1[1], oz + a1[2]), s2 = t.solid(ox + a2[0], oy + a2[1], oz + a2[2]);
      const s3 = t.solid(ox + a1[0] + a2[0], oy + a1[1] + a2[1], oz + a1[2] + a2[2]);
      const v = s1 && s2 ? 0 : 3 - s1 - s2 - s3;
      ao.push(v);
      const l = glow ? 1 : .5 + v / 6;
      P.push(x - cx + p[0], y + p[1], z - cz + p[2]); N.push(nx, ny, nz); C.push(c.r * l, c.g * l, c.b * l);
      U.push(k > 1 ? 1 : 0, k === 1 || k === 2 ? 1 : 0);
    });
    if (ao[0] + ao[2] < ao[1] + ao[3]) I.push(b + 1, b + 2, b + 3, b + 1, b + 3, b);
    else I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  for (let z = cz; z < cz + CHUNK; z++) for (let x = cx; x < cx + CHUNK; x++) {
    const c = cell(x, z), h = t.H[c], kind = t.K[c], F = t.F[c], C = t.C[c];
    face(FACES[0], x, h - 1, z, h, kind);
    if (C) { face(FACES[0], x, F - 1, z, h, kind, true); face(FACES[5], x, C, z, h, kind, true); }
    for (let k = 1; k < 5; k++) {
      const f = FACES[k], n = cell(x + f.n[0], z + f.n[2]);
      for (const [lo, hi] of C ? [[0, F], [C, h]] : [[0, h]]) {
        for (let y = Math.max(lo, t.H[n]); y < hi; y++) face(f, x, y, z, h, kind);
        if (t.C[n]) for (let y = Math.max(lo, t.F[n]); y < Math.min(hi, t.C[n]); y++) face(f, x, y, z, h, kind, true);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeBoundingSphere();
  return g;
}

// 水面。低い土地の上にだけ張る
function waterGeometry(t, cx, cz) {
  const P = [], N = [], I = [], wet = (x, z) => { const c = cell(x, z); return t.H[c] < t.water && !t.dry[c]; };
  for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) {
    if (!wet(cx + x, cz + z)) continue;
    const x0 = x, b = P.length / 3;
    while (x + 1 < CHUNK && wet(cx + x + 1, cz + z)) x++;
    P.push(x0, 0, z, x0, 0, z + 1, x + 1, 0, z + 1, x + 1, 0, z); N.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  if (!I.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setIndex(I);
  return g;
}

export const FLAG_COLORS = [[8, .8, .56], [46, .9, .56], [130, .5, .45], [200, .7, .55], [280, .5, .6], [330, .7, .65]];
function flagModel(n) {
  const v = new Vox(), color = hsl(...FLAG_COLORS[n % FLAG_COLORS.length]), light = color.clone().lerp(new THREE.Color(1, 1, 1), .35);
  v.line([0, 0, 0], [0, 27, 0], .5, .5, hsl(35, .3, .75)).ball(0, 28, 0, 1.2, 1.2, 1.2, hsl(46, .8, .6)).ball(0, 0, 0, 2.4, 1.4, 2.4, hsl(30, .1, .4), (x, y) => y >= 0);
  for (let x = 1; x < 15; x++) for (let y = 0; y < 9; y++) if (x < 13 || Math.abs(y - 4) > x - 13) v.set(x, 18 + y, Math.sin(x * .7) * 1.3, y === 4 || y === 3 ? light : color);
  return v.geometry(.1);
}

// 地球のテーブル。料理を置く皿が10枚のっている
const dishSlot = i => [i % 2 ? .5 : -.5, 1.04, (i >> 1) - 2];
function tableModel() {
  const b = new Boxes(), wood = hsl(28, .42, .36), dark = hsl(26, .4, .26), cloth = hsl(40, .3, .88), line = hsl(14, .7, .55), plate = hsl(200, .2, .8);
  b.add(2.2, .16, 5.3, 0, .9, 0, wood).add(1.5, .02, 5.3, 0, .99, 0, cloth).add(.08, .025, 5.3, -.68, .99, 0, line).add(.08, .025, 5.3, .68, .99, 0, line);
  for (const x of [-.95, .95]) for (const z of [-2.45, 2.45]) b.add(.2, .82, .2, x, .41, z, dark);
  b.add(.1, .1, 4.8, -.95, .3, 0, dark).add(.1, .1, 4.8, .95, .3, 0, dark);
  for (let i = 0; i < RECIPES.length; i++) { const [x, , z] = dishSlot(i); b.add(.62, .03, .62, x, 1.015, z, plate); }
  const m = new THREE.Mesh(b.geometry(), bodyMat), g = new THREE.Group();
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return g;
}

// 地球の掲示ボード。写真を3枚まで貼れる。南を向いている
export const BOARD_SLOTS = 3;
const PHOTO_W = 1.44, NOTE_H = .34, POSTER_H = PHOTO_W * .75 + NOTE_H + .1, slotX = i => (i - 1) * 1.58;
// 写真の下の白いところに書く、タイトルと撮った星の名前
function noteTexture(title, star) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), font = getComputedStyle(document.body).fontFamily;
  c.width = 768; c.height = Math.round(768 * NOTE_H / PHOTO_W);
  const line = (text, size, y, color) => {
    g.font = `bold ${size}px ${font}`;
    const wide = g.measureText(text).width;
    if (wide > 740) g.font = `bold ${Math.floor(size * 740 / wide)}px ${font}`; // 長ければ、入るまで小さく
    g.fillStyle = color; g.fillText(text, 384, y);
  };
  g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, c.width, c.height);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  line(title, 84, 58, '#16242b'); line(star, 56, 140, '#2f6a78');
  return new THREE.CanvasTexture(c);
}
function boardModel() {
  const b = new Boxes(), wood = hsl(28, .42, .36), dark = hsl(26, .4, .26), cork = hsl(34, .42, .6), empty = hsl(34, .34, .52);
  for (const x of [-2.4, 2.4]) b.add(.2, 2.9, .2, x, 1.45, 0, dark);
  b.add(4.8, 1.72, .1, 0, 1.75, 0, cork).add(5, .12, .2, 0, .87, 0, wood).add(5, .12, .2, 0, 2.63, 0, wood).add(5.3, .1, .8, 0, 2.95, 0, wood);
  for (let i = 0; i < BOARD_SLOTS; i++) b.add(PHOTO_W, POSTER_H - .08, .02, slotX(i), 1.75, .055, empty);
  const m = new THREE.Mesh(b.geometry(), bodyMat), g = new THREE.Group();
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return g;
}

function rocketModel() {
  const b = new Boxes(), white = hsl(40, .15, .88), red = hsl(14, .75, .52), dark = hsl(210, .2, .25), glass = hsl(190, .6, .62);
  const ring = (r, h, y, c) => b.add(r * 2, h, r * 1.2, 0, y, 0, c).add(r * 1.2, h, r * 2, 0, y, 0, c).add(r * 1.64, h, r * 1.64, 0, y, 0, c);
  ring(.75, .5, .75, dark); ring(1.15, 1, 1.5, red); ring(1.3, 3, 3.5, white); ring(1.32, .3, 4.2, red); ring(1.15, 1, 5.5, white);
  ring(.85, .8, 6.4, red); ring(.5, .7, 7.1, red); ring(.18, .8, 7.8, dark);
  b.add(.8, .8, .2, 0, 3.4, 1.28, dark).add(.56, .56, .2, 0, 3.4, 1.34, glass);
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    b.add(x ? .9 : .24, 1.3, z ? .9 : .24, x * 1.5, 1.5, z * 1.5, red);
    b.add(x ? .5 : .28, 1.6, z ? .5 : .28, x * 2, .8, z * 2, red);
  }
  const g = new THREE.Group(), body = new THREE.Mesh(b.geometry(), bodyMat);
  body.castShadow = body.receiveShadow = true;
  const f = new Boxes();
  f.add(1, 1.2, 1, 0, 0, 0, new THREE.Color(1.8, 1.1, .3)).add(.6, 1.2, .6, 0, -1.1, 0, new THREE.Color(1.8, .6, .15)).add(.3, 1, .3, 0, -2, 0, new THREE.Color(1.4, .3, .1));
  const flame = new THREE.Mesh(f.geometry(), glowMat);
  flame.visible = false;
  g.add(body, flame);
  g.userData.flame = flame;
  return g;
}

export class World {
  // species：この星の種。guests：地球に帰ってきた種（{def}の配列）
  constructor(info, species, stage = 0, guests = []) {
    this.info = info;
    this.scene = new THREE.Scene();
    this.terrain = buildTerrain(info, stage);
    this.look = lookOf(info, stage);
    this.trash = [];
    this.time = 0;
    this.clock = 60; // 0〜600が昼、600〜1200が夜
    this.sunAt = null;
    this.makeSky();
    this.makeTerrain();
    this.rocket = rocketModel();
    this.rocketLift = 0;
    this.rocket.traverse(o => o.geometry && this.trash.push(o.geometry));
    this.scene.add(this.rocket);
    this.particles = new Particles(this.scene);
    this.trash.push(this.particles);
    this.flags = [];
    this.pickups = []; this.pickGeo = {};
    this.dishes = [];
    if (this.terrain.table) { this.table = tableModel(); this.trash.push(this.table.children[0].geometry); this.scene.add(this.table); }
    this.posters = [];
    if (this.terrain.board) { this.board = boardModel(); this.trash.push(this.board.children[0].geometry); this.scene.add(this.board); }
    this.lamp = new THREE.PointLight(LAMP, 0, 26, 1); // 洞窟で足もとを照らす明かり
    this.scene.add(this.lamp);
    this.dim = 0;
    this.flare = null; // 花火の明かり { x, y, z, power }。power は 0〜1
    this.life = new Life(this, species, stage, guests);
  }

  makeSky() {
    const [top, low] = this.look.sky.map(c => new THREE.Color(c));
    this.tones = { top, low, nightTop: mix(top, 0x03060f, .9), nightLow: mix(low, 0x131d3c, .95), hemi: mix(top, 0xffffff, .55), wet: new THREE.Color(this.look.waterColor) };
    this.scene.fog = new THREE.Fog(low.clone(), 38, 90);
    this.hemi = new THREE.HemisphereLight(this.tones.hemi.clone(), hsl(...this.look.sub), 1.7);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(this.look.sun, 2.5);
    this.setShadow();
    Object.assign(this.sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 170 });
    this.sun.shadow.normalBias = .06;
    this.sun.shadow.bias = -.0004;
    this.scene.add(this.sun, this.sun.target);

    this.sky = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { a: { value: top.clone() }, b: { value: low.clone() } },
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 a, b; varying float h; void main(){ gl_FragColor = vec4(mix(b, a, smoothstep(.02, .6, h)), 1.);\n#include <colorspace_fragment>\n}',
    }));
    this.dome = dome;
    dome.renderOrder = -10;
    this.sky.add(dome);
    this.trash.push(dome.geometry, dome.material);

    const rng = new Rng(hash(this.info.seed, 4)), pts = [];
    for (let i = 0; i < 420; i++) {
      const a = rng.range(0, 6.283), y = rng.range(.12, 1), r = Math.sqrt(1 - y * y);
      pts.push(Math.cos(a) * r * 172, y * 172, Math.sin(a) * r * 172);
    }
    const sg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const bright = top.r * .3 + top.g * .6 + top.b * .1;
    const sm = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false, opacity: bright < .06 ? .85 : .16 });
    this.stars = sm; this.starDay = sm.opacity;
    const stars = new THREE.Points(sg, sm);
    stars.renderOrder = -9;
    this.sky.add(stars);
    this.trash.push(sg, sm);

    // 太陽と月
    const disc = (r, color) => {
      const g = new THREE.SphereGeometry(r, 20, 14), m = new THREE.MeshBasicMaterial({ color, fog: false, depthWrite: false }), o = new THREE.Mesh(g, m);
      o.renderOrder = -7;
      this.sky.add(o);
      this.trash.push(g, m);
      return o;
    };
    this.sunDisc = disc(9, new THREE.Color(this.look.sun).multiplyScalar(1.25));
    this.moonDisc = disc(6.5, 0xdfe8ff);

    // 空に浮かぶ隣の星
    this.neighbors = [];
    for (let i = this.info.biome ? rng.int(1, 3) : 1; i > 0; i--) {
      const g = new THREE.SphereGeometry(rng.range(5, 17), 24, 16), c = hsl(rng.range(0, 360), .3, .6).lerp(low, .45);
      const m = new THREE.MeshLambertMaterial({ color: c, emissive: low, emissiveIntensity: .35, fog: false, depthWrite: false });
      const o = new THREE.Mesh(g, m), a = rng.range(0, 6.283), y = rng.range(.25, .7);
      o.position.set(Math.cos(a) * 150, y * 150, Math.sin(a) * 150);
      o.renderOrder = -8;
      this.sky.add(o);
      this.neighbors.push(m);
      this.trash.push(g, m);
    }
    this.scene.add(this.sky);
  }

  setShadow() {
    const { shadow } = this.sun;
    this.sun.castShadow = VIEW.shadow > 0;
    shadow.map?.dispose(); shadow.map = null;
    shadow.mapSize.setScalar(VIEW.shadow || 512);
  }

  makeTerrain() {
    this.chunks = [];
    for (let z = 0; z < CHUNKS; z++) for (let x = 0; x < CHUNKS; x++) this.chunks.push({ m: null, x: x * CHUNK, z: z * CHUNK });
    this.waterMat = new THREE.MeshLambertMaterial({ color: this.look.waterColor, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide });
    this.trash.push(this.waterMat);
  }

  // 地形は近いところから必要な分だけ作る。limit は一度に作る数
  prepare(px, pz, limit = Infinity) {
    const todo = this.chunks.filter(c => !c.m).map(c => ({ c, d: Math.hypot(wrapDelta(c.x + 8 - px), wrapDelta(c.z + 8 - pz)) })).filter(o => o.d < VIEW.r + 14);
    if (todo.length > limit) todo.sort((a, b) => a.d - b.d).length = limit;
    for (const { c } of todo) {
      const g = chunkGeometry(this.terrain, this.look, c.x, c.z), w = waterGeometry(this.terrain, c.x, c.z);
      c.m = new THREE.Mesh(g, terrainMat);
      c.m.castShadow = c.m.receiveShadow = true;
      this.trash.push(g);
      if (w) { c.w = new THREE.Mesh(w, this.waterMat); c.w.receiveShadow = true; c.m.add(c.w); this.trash.push(w); }
      this.scene.add(c.m);
    }
  }

  setFlags(list) {
    this.flags.forEach(f => { this.scene.remove(f.m); f.m.geometry.dispose(); });
    this.flags = list.map((f, i) => { const m = new THREE.Mesh(flagModel(f.c), bodyMat); m.castShadow = true; m.rotation.y = i; this.scene.add(m); return { m, ...f }; });
  }

  // 落ちているもの（洞窟の火薬、地上の旗など）。list はまだ拾っていないもの
  setPickups(list) {
    this.pickups.forEach(p => this.scene.remove(p.g));
    const geo = kind => this.pickGeo[kind] ??= (() => { const m = PICKUP[kind](); this.trash.push(m.body); if (m.glow) this.trash.push(m.glow); return m; })();
    this.pickups = list.map(p => { const g = new THREE.Group(), m = geo(p.kind); g.add(new THREE.Mesh(m.body, bodyMat)); if (m.glow) g.add(new THREE.Mesh(m.glow, glowMat)); this.scene.add(g); return { ...p, g }; });
  }
  takePickup(p) {
    this.scene.remove(p.g);
    this.pickups = this.pickups.filter(q => q !== p);
    this.particles.burst(26, { x: p.x, y: p.y + .6, z: p.z }, 3.4, i => ({ life: .5 + Math.random() * .5, size: .1, grav: 4, color: hsl(46, 1, i % 3 ? .6 : .85) }));
  }

  // テーブルに並べる料理。ids は作った料理
  setDishes(ids) {
    if (!this.table) return;
    this.dishes.forEach(d => { this.table.remove(d); d.geometry.dispose(); });
    this.dishes = ids.map(id => {
      const i = RECIPES.findIndex(r => r.id === id), m = new THREE.Mesh(RECIPES[i].make().body, bodyMat);
      m.castShadow = true; m.position.set(...dishSlot(i)); m.rotation.y = i * 1.3;
      this.table.add(m);
      return m;
    });
  }

  // 掲示ボードに貼る写真。list は左から順の {photo, title, star}（空きは null）
  setBoard(list) {
    if (!this.board) return;
    this.clearBoard();
    // 夜でもうっすら見えるように、少しだけ光らせる
    const sheet = (map, h, y) => {
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(PHOTO_W, h), new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .25 }));
      m.position.set(0, y, .02);
      m.receiveShadow = true;
      return m;
    };
    list.forEach((p, i) => {
      if (!p) return;
      const h = PHOTO_W * .75, top = POSTER_H / 2, g = new THREE.Group();
      const b = new Boxes().add(PHOTO_W + .08, POSTER_H, .03, 0, 0, 0, hsl(0, 0, .95)).add(.09, .09, .06, 0, top - .05, .04, hsl(14, .8, .55));
      g.add(new THREE.Mesh(b.geometry(), bodyMat), sheet(new THREE.TextureLoader().load(p.photo), h, top - .04 - h / 2), sheet(noteTexture(p.title, p.star), NOTE_H, -top + .03 + NOTE_H / 2));
      g.position.set(slotX(i), 1.75, .08); g.rotation.z = [.02, -.015, .025][i];
      this.board.add(g);
      this.posters.push(g);
    });
  }
  clearBoard() {
    for (const g of this.posters) {
      const [back, ...sheets] = g.children;
      this.board.remove(g);
      back.geometry.dispose();
      for (const s of sheets) { s.geometry.dispose(); s.material.map.dispose(); s.material.dispose(); }
    }
    this.posters = [];
  }

  // 時刻に合わせて、空の色・光・太陽と月を動かす
  light(px, py, pz) {
    const T = this.clock % (HALF_DAY * 2), n = this.tones, ease = x => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
    // day：1が昼、0が夜。夜明けは昼の最初、日暮れは昼の最後
    const day = T < HALF_DAY ? Math.min(ease(T / DUSK), ease((HALF_DAY - T) / DUSK)) : 0;
    const glow = T < HALF_DAY ? Math.max(0, 1 - Math.min(T, HALF_DAY - T) / (DUSK * 2)) * Math.min(1, day * 3) : 0;
    const under = this.terrain.wet(px, py + .18, pz);
    this.day = day;

    const { a, b } = this.dome.material.uniforms, fog = this.scene.fog;
    a.value.lerpColors(n.nightTop, n.top, day);
    b.value.lerpColors(n.nightLow, n.low, day).lerp(SUNSET, glow * .55);
    if (under) { a.value.copy(n.wet).multiplyScalar(.25 + day * .75); b.value.copy(n.wet).multiplyScalar(.12 + day * .4); }
    fog.color.copy(b.value);
    fog.near = under ? -4 : VIEW.r * .4; fog.far = under ? 30 : VIEW.r - 4;
    // 洞窟の奥では外の光を落とし、手元の明かりをともす
    this.dim += ((this.terrain.inCave(px, py, pz) ? 1 : 0) - this.dim) * .05;
    fog.color.multiplyScalar(1 - this.dim * .92);
    // 花火の間は、同じ明かりを空に上げて周りを照らす
    const flare = this.flare, shine = flare?.power || 0;
    if (flare) this.lamp.position.set(flare.x, flare.y, flare.z); else this.lamp.position.set(px, py + 1.1, pz);
    this.lamp.color.set(flare ? FLARE : LAMP);
    this.lamp.distance = flare ? 150 : 26;
    this.lamp.intensity = flare ? shine * (110 - day * 40) : this.dim * 4.5;
    a.value.lerp(FLARE, shine * .16); b.value.lerp(FLARE, shine * .24); fog.color.lerp(FLARE, shine * .24);
    this.stars.opacity = under ? 0 : this.starDay + (.95 - this.starDay) * (1 - day);
    this.neighbors.forEach(m => m.emissive.copy(b.value));

    this.hemi.color.lerpColors(NIGHT, n.hemi, day);
    this.hemi.intensity = .95 + day * .75;
    this.hemi.intensity *= 1 - this.dim * .45;
    if (under) this.hemi.color.lerp(n.wet, .6);
    if (flare) { this.hemi.color.lerp(FLARE, shine * .5); this.hemi.intensity += shine * (1.3 - day * .8); }
    const sunny = T < HALF_DAY, k = (T % HALF_DAY) / HALF_DAY, arc = Math.PI * k;
    this.sun.color.set(sunny ? this.look.sun : 0x9db8ff).lerp(SUNSET, sunny ? glow * .6 : 0);
    this.sun.intensity = (under ? .5 : 1) * (sunny ? 2.5 * day : .85 * ease(k * HALF_DAY / 30) * ease((1 - k) * HALF_DAY / 30));
    for (const [o, on] of [[this.sunDisc, sunny], [this.moonDisc, !sunny]]) { o.visible = on && !under; o.position.set(Math.cos(arc) * 150, Math.sin(arc) * 130 - 6, 55); }

    // 影のちらつきを抑えるため、光の向きは少しずつまとめて動かす
    const step = Math.floor(this.clock / 2);
    if (!this.sunAt || step !== this.sunStep || Math.hypot(this.sunAt.x - px, this.sunAt.z - pz) > 6 || Math.abs(this.sunAt.y - py) > 8) {
      if (!this.sunAt || Math.hypot(this.sunAt.x - px, this.sunAt.z - pz) > 6 || Math.abs(this.sunAt.y - py) > 8) this.sunAt = new THREE.Vector3(px, py, pz);
      this.sunStep = step;
      const tilt = .45 + arc * (Math.PI - .9) / Math.PI;
      this.sun.target.position.copy(this.sunAt);
      this.sun.position.copy(this.sunAt).add(V.set(Math.cos(tilt) * 78, Math.sin(tilt) * 72, 30));
    }
  }

  // px,py,pz：見ている人の位置、who：プレイヤーの様子（生き物が反応する。いないときは null）
  update(dt, px, py, pz, who = null) {
    this.time += dt;
    const t = this.terrain, wave = t.water - .18 + Math.sin(this.time * .8) * .04;
    this.prepare(px, pz, 1);
    for (const c of this.chunks) if (c.m) {
      const dx = wrapDelta(c.x + 8 - px), dz = wrapDelta(c.z + 8 - pz);
      c.m.visible = Math.hypot(dx, dz) < VIEW.r + 14;
      c.m.position.set(px + dx - 8, 0, pz + dz - 8);
      if (c.w) c.w.position.y = wave;
    }
    this.sky.position.set(px, py, pz);
    this.light(px, py, pz);
    this.rocket.position.set(px + wrapDelta(t.rocket.x - px), t.rocket.y + this.rocketLift, pz + wrapDelta(t.rocket.z - pz));
    if (this.table) {
      const b = t.table;
      this.table.position.set(px + wrapDelta(b.x - px), b.y, pz + wrapDelta(b.z - pz));
      // 全部そろったら、テーブルがきらめく
      if (this.dishes.length === RECIPES.length && Math.random() < dt * 14) this.particles.emit({ x: b.x + (Math.random() - .5) * 2, y: b.y + 1.2, z: b.z + (Math.random() - .5) * 5, vy: .7 + Math.random(), life: 1, size: .07, color: hsl(46 + Math.random() * 40, 1, .72) });
    }
    if (this.board) { const b = t.board; this.board.position.set(px + wrapDelta(b.x - px), b.y, pz + wrapDelta(b.z - pz)); }
    for (const f of this.flags) f.m.position.set(px + wrapDelta(f.x - px), f.y, pz + wrapDelta(f.z - pz));
    for (const p of this.pickups) {
      p.g.visible = Math.hypot(wrapDelta(p.x - px), wrapDelta(p.z - pz)) < VIEW.r;
      if (!p.g.visible) continue;
      p.g.position.set(px + wrapDelta(p.x - px), p.y + .25 + Math.sin(this.time * 2 + p.x) * .1, pz + wrapDelta(p.z - pz));
      p.g.rotation.y = this.time * .9 + p.z;
      if (Math.random() < dt * 5) this.particles.emit({ x: p.x + (Math.random() - .5) * .5, y: p.y + 1.2, z: p.z + (Math.random() - .5) * .5, vy: .8 + Math.random(), life: .7, size: .06, color: hsl(46, 1, .7) });
    }
    this.life.update(dt, px, py, pz, who);
    this.particles.update(dt, px, py, pz);
  }

  dispose() {
    this.clearBoard();
    this.trash.forEach(x => x.dispose());
    this.sun.dispose();
  }
}

// 図鑑用の1体だけの絵を作る
export class Portrait {
  constructor() {
    this.r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    this.r.setSize(240, 180, false);
    this.cam = new THREE.PerspectiveCamera(28, 4 / 3, .1, 100);
    this.black = new THREE.MeshBasicMaterial({ color: 0x223038 });
    this.cache = new Map();
  }
  silhouette(key, def) { return this.picture(key, () => buildModel(def), true); }
  picture(key, make, dark = false) {
    if (this.cache.has(key)) return this.cache.get(key);
    const m = make(), s = new THREE.Scene(), g = new THREE.Group();
    if (dark) s.overrideMaterial = this.black;
    else { const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(2, 3, 4); s.add(sun, new THREE.HemisphereLight(0xffffff, 0x8a8070, 1.8)); }
    g.add(new THREE.Mesh(m.body, bodyMat));
    if (m.glow) g.add(new THREE.Mesh(m.glow, glowMat));
    m.limbs.forEach(l => { const o = new THREE.Mesh(l.geo, l.lit ? glowMat : bodyMat); o.position.set(l.x, l.y, l.z); g.add(o); });
    s.add(g);
    const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), r = box.getSize(S).length() / 2;
    this.cam.position.copy(c).add(new THREE.Vector3(.75, .25, .8).normalize().multiplyScalar(r / Math.sin(14 * Math.PI / 180)));
    this.cam.lookAt(c);
    this.r.render(s, this.cam);
    const url = this.r.domElement.toDataURL();
    m.body.dispose(); m.glow?.dispose(); m.limbs.forEach(l => l.geo.dispose());
    this.cache.set(key, url);
    return url;
  }
}
