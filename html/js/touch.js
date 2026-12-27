// スマホ・タブレットの操作：左側で移動、右側で見回す、ボタンで行動
const REACH = 52; // スティックを倒しきるまでの指の移動量（px）

export class Touch {
  // on.look(dx, dy)：見回す、on.act(名前)：ボタンが押された
  constructor(view, pad, stick, taps, on) {
    Object.assign(this, { stick, knob: stick.firstElementChild });
    this.clear();
    view.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      if (e.clientX < innerWidth * .45) {
        if (this.walk) return;
        this.walk = { id: e.pointerId, x: e.clientX, y: e.clientY };
        this.draw(0, 0);
      } else this.view ??= { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    addEventListener('pointermove', e => {
      const w = this.walk, v = this.view;
      if (w?.id === e.pointerId) {
        let x = (e.clientX - w.x) / REACH, y = (e.clientY - w.y) / REACH;
        const len = Math.hypot(x, y), k = len > 1 ? 1 / len : 1;
        x *= k; y *= k;
        this.draw(x, y);
        const live = len > .15; // 触れただけでは歩かない
        this.s = live ? x : 0; this.f = live ? -y : 0; this.run = len >= .97;
      }
      if (v?.id === e.pointerId) { on.look(e.clientX - v.x, e.clientY - v.y); v.x = e.clientX; v.y = e.clientY; }
    });
    const up = e => {
      if (this.walk?.id === e.pointerId) this.stop();
      if (this.view?.id === e.pointerId) this.view = null;
      if (this.leap === e.pointerId) { this.leap = null; this.jump = false; }
    };
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);

    // 構える・撮る・跳ぶは触れた瞬間に、画面を開くものは指を離したときに働く
    pad.addEventListener('pointerdown', e => {
      const b = e.target.closest('button');
      if (b?.dataset.now === undefined) return;
      if (b.dataset.act === 'jump') { this.leap = e.pointerId; this.jump = true; } else on.act(b.dataset.act);
    });
    const inside = (el, e) => { const r = el.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
    for (const el of [...pad.querySelectorAll('button:not([data-now])'), ...taps]) el.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse' && inside(el, e)) on.act(e.target.closest('[data-act]').dataset.act); });
    // 指を離したあとに遅れて届くクリックが、開いたばかりの画面のボタンを押してしまうのを防ぐ
    for (const el of [view, pad, ...taps]) el.addEventListener('touchend', e => e.cancelable && e.preventDefault(), { passive: false });
  }
  draw(x, y) {
    const { stick, walk } = this;
    stick.style.cssText = walk ? `left:${walk.x}px;top:${walk.y}px;bottom:auto;opacity:1` : '';
    this.knob.style.transform = `translate(${x * REACH}px,${y * REACH}px)`;
  }
  stop() { this.walk = null; this.f = this.s = 0; this.run = false; this.draw(0, 0); }
  clear() { this.stop(); this.view = this.leap = null; this.jump = false; }
}
