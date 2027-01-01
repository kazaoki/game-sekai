// ゲームパッド。標準的な並び（Xbox 配置）のボタンとスティックを読む
const DEAD = .18; // スティックの遊び

export class Pad {
  constructor() { this.was = []; }
  // つながっていなければ null。hit は今押されたボタン、down は押されているボタン
  read() {
    let g = null;
    for (const p of navigator.getGamepads?.() || []) if (p?.connected && (!g || p.mapping === 'standard' && g.mapping !== 'standard')) g = p;
    if (!g) { this.was = []; return null; }
    const axis = i => { const v = g.axes[i] || 0, a = Math.abs(v); return a < DEAD ? 0 : Math.sign(v) * (a - DEAD) / (1 - DEAD); };
    const down = g.buttons.map(b => b.pressed || b.value > .5), hit = down.map((d, i) => d && !this.was[i]);
    this.was = down;
    const lx = axis(0), ly = axis(1), rx = axis(2), ry = axis(3);
    return { lx, ly, rx, ry, down, hit, active: down.some(Boolean) || !!(lx || ly || rx || ry) };
  }
}
