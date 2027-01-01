// BGMと効果音。音声ファイルは使わず、すべてその場で合成する
import { Rng, hash } from './rng.js';

const KEY = 'planet-journal-sound';
const BGM_LEVEL = 3, SFX_LEVEL = 2.4;
const hz = m => 440 * 2 ** ((m - 69) / 12);

// root：基準の音（MIDI番号）、prog：2小節ごとの和音、lead：旋律の音色、drum：打楽器の強さ
const THEMES = {
  forest:  { root: 60, bpm: 84, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 3, 5, 4], lead: 'pluck', density: .5, drum: 0 },
  desert:  { root: 57, bpm: 76, scale: [0, 1, 4, 5, 7, 8, 10], prog: [0, 1, 0, 6], lead: 'reed', density: .42, drum: .5 },
  ice:     { root: 62, bpm: 64, scale: [0, 2, 4, 6, 7, 9, 11], prog: [0, 4, 5, 1], lead: 'bell', density: .34, drum: 0 },
  volcano: { root: 52, bpm: 90, scale: [0, 2, 3, 5, 7, 9, 10], prog: [0, 6, 3, 0], lead: 'reed', density: .36, drum: 1 },
  crystal: { root: 64, bpm: 70, scale: [0, 2, 4, 6, 7, 9, 11], prog: [0, 1, 5, 4], lead: 'bell', density: .5, drum: 0 },
  fungus:  { root: 58, bpm: 98, scale: [0, 2, 4, 5, 7, 9, 10], prog: [0, 6, 3, 0], lead: 'pluck', density: .55, drum: .4 },
  ruin:    { root: 57, bpm: 56, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 2, 4], lead: 'bell', density: .2, drum: 0 },
  revive:  { root: 60, bpm: 72, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 4, 5, 3], lead: 'pluck', density: .4, drum: 0 },
};
export const THEME_NAMES = Object.keys(THEMES);

export class Sound {
  constructor() {
    this.set = { bgm: .6, sfx: .8, mute: false };
    try { Object.assign(this.set, JSON.parse(localStorage.getItem(KEY))); } catch { /* 既定値のまま */ }
    this.ctx = null;
    this.tune = null;
    this.next = null;
  }

  // ブラウザの決まりで、最初のクリックやキー操作のあとでしか音を出せない
  unlock() {
    if (!this.ctx) {
      try { this.build(new AudioContext()); } catch { return; }
      setInterval(() => this.ctx.state === 'running' && this.schedule(this.ctx.currentTime + .6), 150);
      if (this.next) this.play(...this.next);
    }
    if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {});
  }
  sleep(on) { if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }

  build(ctx) {
    this.ctx = ctx;
    const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
    this.master = gain(1);
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -10; limit.ratio.value = 8; limit.release.value = .2;
    this.master.connect(limit).connect(ctx.destination);
    const k = this.set.mute ? 0 : 1;
    this.bgm = gain(this.set.bgm ** 2 * BGM_LEVEL * k); this.sfx = gain(this.set.sfx ** 2 * SFX_LEVEL * k); this.duck = gain(1);
    this.muffle = ctx.createBiquadFilter(); // 水中では音をこもらせる
    this.muffle.type = 'lowpass'; this.muffle.frequency.value = 18000;
    this.bgm.connect(this.duck).connect(this.muffle).connect(this.master);
    this.sfx.connect(this.master);

    const rate = ctx.sampleRate, rng = new Rng(9), noise = ctx.createBuffer(1, rate * 2, rate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = rng.next() * 2 - 1;
    this.noise = noise;
    // 低くうねる雑音。ロケットの地響きに使う
    const deep = ctx.createBuffer(1, rate * 4, rate), e = deep.getChannelData(0);
    for (let i = 0, x = 0; i < e.length; i++) { x = (x + (rng.next() * 2 - 1) * .06) * .996; e[i] = x * 3.2; }
    this.deep = deep;
    this.crush = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 4));
    const ir = ctx.createBuffer(2, rate * 2.6, rate);
    for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < b.length; i++) b[i] = (rng.next() * 2 - 1) * (1 - i / b.length) ** 3; }
    const hall = bus => { const v = ctx.createConvolver(); v.buffer = ir; v.connect(bus); return v; };
    this.sfxHall = hall(this.sfx);
    this.bgmHall = hall(this.bgm);
  }

  volume(change) {
    Object.assign(this.set, change);
    try { localStorage.setItem(KEY, JSON.stringify(this.set)); } catch { /* 保存できなくても動く */ }
    if (!this.ctx) return;
    const t = this.ctx.currentTime, k = this.set.mute ? 0 : 1;
    this.bgm.gain.setTargetAtTime(this.set.bgm ** 2 * BGM_LEVEL * k, t, .05);
    this.sfx.gain.setTargetAtTime(this.set.sfx ** 2 * SFX_LEVEL * k, t, .05);
  }
  quiet(on) { if (this.ctx) this.duck.gain.setTargetAtTime(on ? .4 : 1, this.ctx.currentTime, .3); }

  dive(on) { if (this.ctx) this.muffle.frequency.setTargetAtTime(on ? 480 : 18000, this.ctx.currentTime, .12); }

  // ---- 音の部品 ----
  tone({ type = 'sine', f, to, at = 0, len, vol, attack = .005, out = this.sfx, send, wet = 0, pan = 0, cut, t0 = this.ctx.currentTime }) {
    const c = this.ctx, t = t0 + at, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(vol * .001, t + Math.max(attack + .02, len));
    p.pan.value = pan;
    let last = o;
    if (cut) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = cut; last = o.connect(q); }
    last.connect(g).connect(p).connect(out);
    if (wet) { const w = c.createGain(); w.gain.value = wet; p.connect(w).connect(send || this.sfxHall); }
    o.start(t); o.stop(t + len + .05);
  }
  hiss({ f, to, q = .8, type = 'bandpass', at = 0, len, vol, attack = .004, out = this.sfx, t0 = this.ctx.currentTime }) {
    const c = this.ctx, t = t0 + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true;
    b.type = type; b.Q.value = q;
    b.frequency.setValueAtTime(f, t);
    if (to) b.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(vol * .001, t + len);
    s.connect(b).connect(g).connect(out);
    s.start(t, Math.random() * 1.5); s.stop(t + len + .05);
  }

  // 噴射音。env は [秒, 音量] の並び、cut は [秒, 明るさHz] の並び
  roar({ env, cut, drive = 1, deep = true, rate = 1, out = this.sfx }) {
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), pre = c.createGain(), w = c.createWaveShaper(), f = c.createBiquadFilter(), g = c.createGain(), end = env[env.length - 1][0];
    s.buffer = deep ? this.deep : this.noise; s.loop = true; s.playbackRate.value = rate;
    pre.gain.value = drive; w.curve = this.crush; f.type = 'lowpass';
    g.gain.setValueAtTime(0, t); f.frequency.setValueAtTime(cut[0][1], t);
    for (const [at, v] of env) g.gain.linearRampToValueAtTime(v, t + at + .001);
    for (const [at, v] of cut) f.frequency.exponentialRampToValueAtTime(v, t + at + .001);
    s.connect(pre).connect(w).connect(f).connect(g).connect(out);
    const h = c.createGain(); h.gain.value = .25; g.connect(h).connect(this.sfxHall);
    s.start(t, Math.random() * 1.5); s.stop(t + end + .1);
  }
  boom(at, vol, f = 90) {
    this.tone({ f, to: 26, at, len: 1.1, vol, attack: .004, wet: .3 });
    this.hiss({ type: 'lowpass', f: 1400, to: 90, at, len: .8, vol: vol * 1.1 });
  }

  // 途中で止められる音。fn の中で鳴らした音は専用の出口を通り、hush() でまとめて消せる
  ride(fn) {
    const c = this.ctx, bus = c.createGain(), hall = c.createGain(), { sfx, sfxHall } = this;
    bus.connect(sfx); hall.connect(sfxHall);
    this.riding = [bus, hall];
    this.sfx = bus; this.sfxHall = hall;
    try { fn(); } finally { this.sfx = sfx; this.sfxHall = sfxHall; }
  }
  hush() {
    if (!this.ctx || !this.riding) return;
    for (const g of this.riding) g.gain.setTargetAtTime(0, this.ctx.currentTime, .06);
    this.riding = null;
  }

  // ---- BGM ----
  // 同じ環境でも、星のシード値ごとに旋律が変わる
  play(name, seed) {
    this.next = [name, seed];
    if (!this.ctx) return;
    const id = `${name}:${seed}`, t = this.ctx.currentTime;
    if (this.tune?.id === id) return;
    if (this.tune) {
      const old = this.tune.out;
      old.gain.setTargetAtTime(0, t, .5);
      setTimeout(() => old.disconnect(), 5000);
    }
    const th = THEMES[name], rng = new Rng(hash(seed, 88)), out = this.ctx.createGain(), send = this.ctx.createGain();
    out.connect(this.bgm);
    out.connect(send).connect(this.bgmHall);
    send.gain.value = .35;
    // 2小節（8分音符16個）の旋律を2種類作り、A A B A と並べる
    const phrase = () => {
      let d = rng.pick([2, 4, 7]);
      return Array.from({ length: 16 }, (_, i) => {
        if (!rng.chance(th.density * (i % 4 === 0 ? 1.5 : i % 2 ? .55 : 1)) || i > 13) return null;
        d = Math.max(0, Math.min(11, d + rng.pick([-2, -1, -1, 1, 1, 2, 3])));
        return d;
      });
    };
    this.tune = { id, th, out, step: 0, at: t + .15, a: phrase(), b: phrase(), root: th.root + rng.int(-2, 2) };
  }

  schedule(until) {
    const u = this.tune;
    if (!u) return;
    if (u.at < this.ctx.currentTime - .3) u.at = this.ctx.currentTime + .1; // 止まっていた分は飛ばす
    const eighth = 30 / u.th.bpm;
    while (u.at < until) { this.step(u, eighth); u.at += eighth; u.step++; }
  }

  step(u, e) {
    const { th, out } = u, s = u.step, i = s % 16, block = Math.floor(s / 16), t0 = u.at;
    const note = d => u.root + th.scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
    const chord = th.prog[block % 4], tones = [chord, chord + 2, chord + 4];
    if (i === 0) {
      const len = e * 16;
      for (const [k, d] of [...tones, chord + 6].entries()) for (const x of [-4, 4]) {
        this.tone({ t0, type: 'triangle', f: hz(note(d) - (k ? 0 : 12)) * 2 ** (x / 1200), len: len * 1.25, attack: len * .3, vol: .05, cut: 900, pan: x / 8, out });
      }
      this.tone({ t0, f: hz(note(chord) - 24), len: e * 8, attack: .06, vol: .2, out });
      this.tone({ t0, at: e * 8, f: hz(note(chord) - 24), len: e * 7, attack: .06, vol: .15, out });
    }
    // 分散和音。4ブロックごとに出たり休んだりする
    if (Math.floor(block / 4) % 3 !== 2 && i % 2 === 0 && (i / 2 + block) % 4 !== 3) {
      this.tone({ t0, f: hz(note(tones[(i / 2) % 3]) + 12), len: e * 3, vol: .04, pan: (i % 4 ? .4 : -.4), out });
    }
    // 旋律。最初の4ブロックは伴奏だけ、その後は8ブロック鳴らして4ブロック休む
    const lead = block >= 2 && Math.floor((block - 2) / 4) % 3 !== 2, d = (block % 4 === 2 ? u.b : u.a)[i];
    if (lead && d !== null) {
      const near = i % 4 === 0 ? [...tones, ...tones.map(x => x + 7)].reduce((a, b) => Math.abs(b - d) < Math.abs(a - d) ? b : a) : d;
      this.voice(th.lead, hz(note(near)), t0, e, out);
    }
    if (th.drum) {
      if (i % 8 === 0) this.tone({ t0, f: 105, to: 45, len: .3, vol: .22 * th.drum, out });
      if (i % 8 === 5) this.tone({ t0, f: 150, to: 80, len: .16, vol: .1 * th.drum, out });
      if (i % 2) this.hiss({ t0, f: 6500, len: .05, vol: .035 * th.drum, out });
    }
  }

  voice(kind, f, t0, e, out) {
    if (kind === 'bell') {
      this.tone({ t0, f: f * 2, len: 2.2, vol: .075, out });
      this.tone({ t0, f: f * 5.4, len: .7, vol: .016, out });
    } else if (kind === 'reed') {
      this.tone({ t0, type: 'sawtooth', f, len: e * 3.4, attack: .05, vol: .06, cut: 1300, out });
      this.tone({ t0, f, len: e * 3.4, attack: .04, vol: .05, out });
    } else {
      this.tone({ t0, type: 'triangle', f: f * 2, len: 1, vol: .085, cut: 2600, out });
      this.tone({ t0, f: f * 4, len: .3, vol: .02, out });
    }
  }

  // ---- 効果音 ----
  fx(name, ...a) { if (this.ctx?.state === 'running') this[`fx_${name}`](...a); }
  fx_click() { this.tone({ type: 'triangle', f: 620, to: 820, len: .08, vol: .32 }); }
  fx_open() { this.hiss({ f: 900, to: 2600, len: .16, vol: .22, attack: .05 }); this.tone({ f: 520, len: .1, at: .05, vol: .08 }); }
  fx_close() { this.hiss({ f: 2400, to: 800, len: .14, vol: .2, attack: .03 }); }
  fx_aim() { this.tone({ type: 'square', f: 1500, len: .03, vol: .04 }); this.tone({ type: 'square', f: 1900, at: .06, len: .03, vol: .04 }); }
  fx_shutter() { this.hiss({ f: 3800, len: .04, vol: .6 }); this.hiss({ f: 2200, at: .07, len: .07, vol: .5 }); this.tone({ f: 190, to: 90, len: .06, vol: .2 }); }
  fx_miss() { this.tone({ type: 'triangle', f: 300, to: 220, at: .15, len: .2, vol: .14 }); }
  fx_found(rarity) {
    const run = [[0, 4, 7], [0, 4, 7, 12], [0, 4, 7, 11, 14, 19]][rarity];
    run.forEach((n, i) => this.tone({ type: 'triangle', f: hz(76 + n), at: .16 + i * .09, len: .55, vol: .16, wet: .5 }));
    if (rarity === 2) this.tone({ f: hz(100), to: hz(107), at: .75, len: 1.4, vol: .05, wet: .8 });
  }
  fx_retake() { this.tone({ type: 'triangle', f: hz(76), at: .15, len: .25, vol: .12 }); }
  fx_clear() {
    [[60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79, 84]].forEach((c, i) => c.forEach(n => this.tone({ type: 'triangle', f: hz(n), at: .8 + i * .24, len: i === 3 ? 1.8 : .4, vol: .09, wet: .5 })));
  }
  // 足音は地面で変わる
  fx_step(biome, run) {
    const f = { forest: 700, desert: 1500, ice: 2600, volcano: 480, crystal: 2100, fungus: 380 }[biome] || 850;
    this.hiss({ f: f * (.85 + Math.random() * .3), q: 1.1, len: .09, vol: run ? .7 : .5 });
    if (biome === 'crystal') this.tone({ f: 1900 + Math.random() * 900, len: .12, vol: .04, wet: .5 });
  }
  fx_jump() { this.tone({ f: 210, to: 360, len: .12, vol: .2 }); }
  fx_jump2() { this.tone({ f: 330, to: 620, len: .14, vol: .2 }); this.hiss({ f: 1200, to: 2600, len: .16, vol: .2, attack: .02 }); }
  fx_land(v) { this.tone({ f: 120, to: 55, len: .13, vol: Math.min(.35, v * .025) }); this.hiss({ f: 500, len: .09, vol: Math.min(.3, v * .02) }); }
  fx_splash() { this.hiss({ f: 1800, to: 500, q: .5, len: .45, vol: .4, attack: .02 }); }
  fx_swim() { this.hiss({ f: 700, to: 1100, q: 1.5, len: .3, vol: .13, attack: .1 }); }
  // 点火の爆発 → 地響き → 1.5秒後に離陸 → 遠ざかる
  fx_launch() { this.ride(() => this.launch()); }
  launch() {
    this.boom(0, .36); this.boom(1.45, .3, 70);
    this.roar({ env: [[.12, .2], [1.4, .2], [1.75, .31], [3.4, .25], [5.4, .11], [7.6, 0]], cut: [[0, 180], [1.4, 320], [1.9, 1500], [3.6, 900], [7.6, 140]], drive: 2.2 });
    this.roar({ env: [[1.4, .02], [1.8, .08], [3, .06], [5.6, 0]], cut: [[0, 700], [1.8, 5200], [5.6, 700]], deep: false });
    for (const f of [31, 34.5]) this.tone({ type: 'sawtooth', f, to: f * 1.5, len: 5.6, vol: .08, attack: 1.2, cut: 150 });
    for (let i = 0; i < 46; i++) this.hiss({ f: 500 + Math.random() * 1500, at: 1.5 + (i / 46) ** 1.3 * 4, len: .03 + Math.random() * .05, vol: .18 * (1 - i / 60) }); // パチパチとはぜる音
  }
  // 近づく噴射 → 逆噴射 → 接地 → 蒸気
  fx_arrive() { this.ride(() => this.arrive()); }
  arrive() {
    this.roar({ env: [[1.2, .08], [2.2, .17], [2.4, .3], [3.9, .27], [4.35, .05], [5, 0]], cut: [[0, 160], [2.2, 420], [2.5, 1300], [3.9, 900], [5, 120]], drive: 2 });
    this.tone({ type: 'sawtooth', f: 58, to: 32, len: 4.4, vol: .08, attack: 1.4, cut: 170 });
    this.boom(4.25, .42, 110);
    for (const [f, at] of [[312, 4.3], [467, 4.33], [741, 4.36]]) this.tone({ type: 'triangle', f, to: f * .97, at, len: .9, vol: .05, wet: .5 }); // 脚の金属音
    this.hiss({ type: 'highpass', f: 3200, at: 4.7, len: 1.5, vol: .14, attack: .12 });
    this.hiss({ type: 'highpass', f: 2600, at: 6, len: .7, vol: .08, attack: .06 });
  }
  // ヒント花火
  fx_firework() {
    this.hiss({ f: 900, to: 300, len: .3, vol: .45 });
    this.tone({ f: 480, to: 1900, at: .05, len: 1.3, vol: .07, attack: .1, wet: .4 });
    this.boom(1.4, .62, 105);
    for (let i = 0; i < 70; i++) this.hiss({ f: 2500 + Math.random() * 4000, at: 1.75 + Math.random() * 3.1, len: .03, vol: .09 });
    [79, 83, 86, 91].forEach((n, i) => this.tone({ type: 'triangle', f: hz(n), at: 5.3 + i * .09, len: .6, vol: .1, wet: .5 }));
  }
  fx_tick(left) { const f = left <= 3 ? 1320 : 880, len = left <= 3 ? .3 : .14; this.tone({ type: 'square', f, len, vol: .2, cut: 3500 }); this.tone({ f, len: len * 1.4, vol: .2, wet: .3 }); }
  fx_hintend() { [76, 72, 67].forEach((n, i) => this.tone({ type: 'triangle', f: hz(n), at: i * .14, len: .4, vol: .16, wet: .4 })); }
  fx_denied() { this.tone({ type: 'square', f: 180, len: .1, vol: .13, cut: 900 }); this.tone({ type: 'square', f: 150, at: .11, len: .14, vol: .13, cut: 900 }); }
  fx_flag() { this.tone({ f: 170, to: 70, len: .12, vol: .32 }); this.hiss({ f: 900, len: .07, vol: .3 }); for (let i = 0; i < 3; i++) this.hiss({ f: 1500, to: 700, at: .16 + i * .11, len: .1, vol: .16, attack: .03 }); }
  fx_unflag() { this.hiss({ f: 600, to: 1700, len: .18, vol: .28, attack: .06 }); this.tone({ f: 200, to: 420, at: .1, len: .1, vol: .16 }); }
  fx_hold(kind) { if (kind === 'camera') return this.fx_aim(); this.hiss({ f: 2600, to: 6200, q: 3, len: .22, vol: .35, attack: .05 }); this.tone({ type: 'triangle', f: 2350, len: .5, at: .06, vol: .08, wet: .4 }); }
  fx_swing(wet) { this.hiss({ f: wet ? 350 : 700, to: wet ? 900 : 2300, q: 1.2, len: wet ? .28 : .17, vol: .36, attack: .06 }); }
  fx_hit() { this.tone({ f: 190, to: 75, len: .12, vol: .32 }); this.hiss({ f: 1300, to: 500, len: .09, vol: .4 }); }
  fx_beat() { this.tone({ f: 260, to: 60, len: .32, vol: .3 }); this.hiss({ f: 2400, to: 300, len: .35, vol: .3 }); [67, 74].forEach((n, i) => this.tone({ type: 'triangle', f: hz(n), at: .22 + i * .08, len: .3, vol: .12, wet: .3 })); }
  fx_feed() { for (let i = 0; i < 3; i++) this.hiss({ f: 520, to: 300, at: i * .15, len: .07, vol: .3 }); this.tone({ f: 620, to: 880, at: .5, len: .12, vol: .1 }); }
  fx_powder() { this.hiss({ f: 1800, to: 500, len: .12, vol: .3 }); [67, 74, 79].forEach((n, i) => this.tone({ type: 'triangle', f: hz(n), at: .08 + i * .07, len: .22, vol: .14, wet: .4 })); }
  // 料理：じゅうっと焼ける音のあとに、できあがりの合図
  fx_cook() { this.hiss({ f: 5200, to: 2600, q: 1, len: .7, vol: .22, attack: .05 }); [72, 76, 79, 84, 88].forEach((n, i) => this.tone({ type: 'triangle', f: hz(n), at: .55 + i * .08, len: i === 4 ? .7 : .22, vol: .13, wet: .5 })); }
  fx_warp() { this.hiss({ f: 500, to: 5200, q: 2, len: .32, vol: .3, attack: .18 }); this.tone({ f: 330, to: 1320, len: .3, vol: .1, attack: .1, wet: .5 }); this.tone({ type: 'triangle', f: 1568, at: .3, len: .35, vol: .12, wet: .6 }); }
  fx_friend() { [72, 76, 79, 84].forEach((n, i) => this.tone({ f: hz(n), at: i * .07, len: .3, vol: .13, wet: .4 })); }
  // 転送：うなりが高まり、光の粒がかけ上がって、最後にはじける
  fx_send() {
    this.tone({ type: 'sawtooth', f: 130, to: 1100, len: 1.05, vol: .08, attack: .3, cut: 1500 });
    this.hiss({ f: 700, to: 6500, q: 2, at: .2, len: .85, vol: .24, attack: .55 });
    for (let i = 0; i < 12; i++) this.tone({ f: hz(72 + i * 2), at: .2 + i * .065, len: .14, vol: .045, wet: .6 });
    this.tone({ f: 2093, to: 3136, at: .98, len: .4, vol: .1, wet: .7 });
    this.hiss({ type: 'highpass', f: 5000, at: .98, len: .28, vol: .12 });
  }
  fx_drip() { const f = 900 + Math.random() * 900; this.tone({ f, to: f * 1.7, len: .09, vol: .3, wet: 1, pan: Math.random() * 1.6 - .8 }); }
  // 種ごとに決まった声で鳴く
  fx_call(def, near, pan) {
    const r = new Rng(hash(Math.round(def.t.hue * 10), def.i, 17)), f = r.range(420, 900) / def.t.size, n = r.int(1, 3), up = r.range(.7, 1.5), gap = r.range(.1, .2), type = r.pick(['sine', 'triangle']);
    for (let i = 0; i < n; i++) this.tone({ type, f: f * (1 + i * .12), to: f * up, at: i * gap, len: gap * 1.1, attack: .02, vol: .17 * near, pan, wet: .35 });
  }
}
