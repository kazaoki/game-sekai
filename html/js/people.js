// 地球に残ったヒト。地球が豊かになるほど、体つきも色も戻っていく
import { Rng } from './rng.js';
import { hsl } from './boxes.js';
import { Vox } from './sculpt.js';

export const PEOPLE = [3, 5, 9, 14, 20, 28]; // 再生の段階ごとの人数

// k：豊かさ（0〜1）
export function buildPerson(seed, k) {
  const r = new Rng(seed), v = new Vox(), limbs = [], u = .062 * r.range(.92, 1.08) * (r.chance(.25) ? .74 : 1);
  const tint = (h, s, l) => hsl(h, s * (.08 + k * .92), l + (1 - k) * (.45 - l) * .5);
  const tone = r.pick([[24, .5, .74], [24, .45, .6], [22, .45, .44], [20, .4, .31]]), skin = tint(...tone);
  const h1 = r.range(0, 360), top = tint(h1, .72, .55), top2 = tint(h1 + r.pick([30, 150, 200]), .75, .62), pants = tint(r.range(180, 300), .45, .36), shoe = tint(20, .4, .25);
  const hair = tint(r.pick([20, 28, 40, 8, 265]), .5, r.pick([.12, .2, .32, .5])), black = hsl(230, .2, .08), w = 1.7 + k * 1.5, arm = .75 + k * .5;
  const limb = (kind, vox, p, extra) => limbs.push({ kind, geo: vox.geometry(u, p), x: p[0] * u, y: p[1] * u, z: p[2] * u, phase: 0, side: 1, ...extra });
  const wear = r.int(0, 3), cloth = (x, y) => wear === 1 && Math.round(y) % 3 === 0 ? top2 : wear === 2 && y > 15 ? top2 : wear === 3 && Math.abs(x) < .6 ? top2 : top;
  v.ball(0, 15, 0, w + .5, 5.2, w * .75 + .5, cloth).ball(0, 10.6, 0, w + .3, 1.6, w * .75 + .4, pants);
  for (const s of [-1, 1]) {
    limb('leg', new Vox().line([s * w * .55, 10, 0], [s * w * .55, 1.4, 0], arm + .25, arm + .1, pants).ball(s * w * .55, .5, .8, arm + .4, .8, 1.7, shoe), [s * w * .55, 10, 0], { phase: s > 0 ? 0 : Math.PI, amp: .6 });
    limb('arm', new Vox().line([s * (w + .8), 18, 0], [s * (w + 1.5), 13, 0], arm, arm, cloth).line([s * (w + 1.5), 13, 0], [s * (w + 1.5), 9, .8], arm * .85, arm * .85, skin), [s * (w + .8), 18, 0], { phase: s > 0 ? Math.PI : 0, side: s });
  }
  const head = new Vox().line([0, 19, 0], [0, 21, 0], .8, .8, skin).ball(0, 24, 0, 3, 3.3, 3, skin).ball(0, 25.4, -.4, 3.4, 3, 3.3, hair, (x, y, z) => y > 26 || z < 0);
  if (r.chance(.5)) head.ball(0, 22, -2.6, 3, 4, 1.2, hair);
  if (r.chance(.3)) head.ball(0, 27, 0, 4.4, .7, 4.4, top2).ball(0, 28, 0, 3, 1.6, 3, top2);
  for (const s of [-1, 1]) { head.set(s * 1.3, 24, 3, black); if (k > .5) head.set(s * 2, 23, 3, tint(355, .6, .7)); }
  head.set(0, 22, 3, tint(355, .5, .4)); if (k > .5) head.set(-1, 22.6, 3, tint(355, .5, .4)).set(1, 22.6, 3, tint(355, .5, .4));
  limb('head', head, [0, 19.6, 0]);
  return { body: v.geometry(u), glow: null, limbs, pulse: 0, height: 28 * u, radius: 5 * u, leg: 8.6 * u, trunk: 0 };
}
