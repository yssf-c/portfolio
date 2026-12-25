// One input model over keyboard + mouse, gamepad and touch. Everything reads
// actions; prompts ask which device was used last.
import { clamp } from './math.js';

const KEYS = { KeyW: 'up', KeyZ: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'act', Enter: 'act', KeyF: 'aim', KeyQ: 'magnet', KeyC: 'crouch', Tab: 'album', Escape: 'pause', KeyP: 'pause', Backspace: 'skip', KeyR: 'recenter' };
const PAD = ['jump', 'back', 'act', 'magnet', 'aimL', 'dash', 'aim', 'snap', 'album', 'pause', 'dash', 'recenter', 'dup', 'ddown', 'dleft', 'dright'];
export const LABEL = {
  kbd: { jump: 'Space', dash: 'Shift', act: 'E', aim: 'F', snap: 'Click', magnet: 'Q', pause: 'Esc', album: 'Tab', skip: 'Hold E', move: 'WASD', look: 'Mouse', back: 'Esc', recenter: 'R', left: 'A', right: 'D', up: 'W', down: 'S' },
  pad: { jump: 'A', dash: 'RB', act: 'X', aim: 'LT', snap: 'RT', magnet: 'Y', pause: 'Menu', album: 'View', skip: 'Hold X', move: 'Left stick', look: 'Right stick', back: 'B', recenter: 'R3', left: 'LS ←', right: 'LS →', up: 'LS ↑', down: 'LS ↓' },
  touch: { jump: 'Jump', dash: 'Dash', act: 'Tap', aim: 'Cam', snap: 'Snap', magnet: 'Pull', pause: 'II', album: 'Album', skip: 'Hold', move: 'Left thumb', look: 'Right thumb', back: 'Back', recenter: '', left: '←', right: '→', up: '↑', down: '↓' },
};

export class Input {
  constructor(el) {
    this.el = el; this.held = {}; this.pd = {}; this.t = {}; this.mv = { x: 0, y: 0 }; this.lk = { x: 0, y: 0 }; this.device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'kbd'; this.sens = 1; this.invert = false; this.locked = false; this.wantLock = false; this.now = 0; this.on = { device: () => {} }; this.pad = null; this.padPrev = []; this.stick = null; this.lookTouch = null; this.rum = 1; this.navT = 0;
    addEventListener('keydown', (e) => { const a = KEYS[e.code]; if (!a || e.target.closest?.('input,select')) return; if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'Backspace'].includes(e.code)) e.preventDefault(); if (!e.repeat) { this._dev('kbd'); this.press(a); } });
    addEventListener('keyup', (e) => { const a = KEYS[e.code]; if (a) this.release(a); }); addEventListener('blur', () => { this.held = {}; });
    el.addEventListener('mousedown', (e) => { this._dev('kbd'); if (this.wantLock && !this.locked) { this.lock(); if (!this._lockFail) return; } if (e.button === 0) this.press('snap'); if (e.button === 2) this.press('aim'); if (e.button === 1) this.press('magnet'); this.drag = true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.release('snap'); if (e.button === 2) this.release('aim'); if (e.button === 1) this.release('magnet'); this.drag = false; }); addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { if (this.locked || (this.drag && this.wantLock)) { const k = Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300 ? 0 : 1; this.lk.x += e.movementX * 0.0022 * k; this.lk.y += e.movementY * 0.0022 * k; } });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (was && !this.locked && this.wantLock) this.onUnlock?.(); }); document.addEventListener('pointerlockerror', () => { this._lockFail = true; });
    this._touch(el);
  }
  _dev(d) { if (this.device !== d) { this.device = d; document.body.dataset.dev = d; this.on.device(d); } }
  label(a) { return LABEL[this.device][a] ?? a; }
  lock() { if (this.device !== 'kbd' || this.locked) return; try { const p = this.el.requestPointerLock({ unadjustedMovement: false }); p?.catch?.(() => { this._lockFail = true; }); } catch { this._lockFail = true; } }
  unlock() { this.wantLock = false; if (this.locked) document.exitPointerLock(); }
  press(a) { this.held[a] = true; this.pd[a] = this.now; this.t[a] = this.now; }
  release(a) { this.held[a] = false; }
  /** Pressed within `buf` seconds; consumes the press. */
  hit(a, buf = 0.02) { const p = this.pd[a]; if (p !== undefined && this.now - p <= buf + 0.017) { delete this.pd[a]; return true; } return false; }
  peek(a, buf = 0.02) { const p = this.pd[a]; return p !== undefined && this.now - p <= buf + 0.017; }
  down(a) { return !!this.held[a]; }
  heldFor(a) { return this.held[a] ? this.now - (this.t[a] ?? this.now) : 0; }
  flush() { this.pd = {}; }
  rumble(s = 0.4, w = 0.4, ms = 120) { if (!this.rum) return; if (this.device === 'pad') this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(s * this.rum), weakMagnitude: clamp(w * this.rum) }).catch?.(() => {}); else if (this.device === 'touch') navigator.vibrate?.(Math.min(60, ms * 0.3)); }
  update(dt) {
    this.now += dt; const h = this.held; let x = (h.right ? 1 : 0) - (h.left ? 1 : 0), y = (h.up ? 1 : 0) - (h.down ? 1 : 0); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } let lx = this.lk.x, ly = this.lk.y; this.lk.x = this.lk.y = 0;
    const p = [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected && g.buttons.length > 10); this.pad = p || null; if (p) {
      const dz = (a, b) => { const r = Math.hypot(a, b); if (r < 0.16) return [0, 0]; const k = Math.min(1, (r - 0.16) / 0.8) / r; return [a * k, b * k]; }; const [a, b] = dz(p.axes[0], p.axes[1]), [c, d] = dz(p.axes[2] || 0, p.axes[3] || 0); if (a || b || c || d) this._dev('pad'); if (a || b) { x = a; y = -b; } const cr = (v) => v * Math.abs(v) * 0.6 + v * 0.4; lx += cr(c) * dt * 3.1; ly += cr(d) * dt * 2.1;
      p.buttons.forEach((q, i) => { const n = PAD[i]; if (!n) return; const on = q.pressed || q.value > 0.35; if (on && !this.padPrev[i]) { this._dev('pad'); this.press(n); } if (!on && this.padPrev[i]) this.release(n); this.padPrev[i] = on; });
    }
    if (this.stick) { x = this.stick.x; y = this.stick.y; } this.mv.x = x; this.mv.y = y; this.look = { x: lx * this.sens, y: ly * this.sens * (this.invert ? -1 : 1) }; return this;
  }
  /** Menu navigation as discrete steps from any device. */
  nav() { const x = this.mv.x, y = this.mv.y; const on = Math.hypot(x, y) > 0.55; let r = null; if (on && this.now - this.navT > (this.navHeld ? 0.16 : 0)) { r = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'up' : 'down'; this.navT = this.now + (this.navHeld ? 0 : 0.22); this.navHeld = true; } if (!on) { this.navHeld = false; this.navT = 0; } for (const [k, v] of [['dup', 'up'], ['ddown', 'down'], ['dleft', 'left'], ['dright', 'right']]) if (this.hit(k)) r = v; return r; }
  _touch(el) {
    const S = {}; const R = 58; const show = (x, y, dx, dy) => { const k = document.getElementById('stick'); if (!k) return; k.style.cssText = `display:block;left:${x}px;top:${y}px`; k.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; };
    el.addEventListener('touchstart', (e) => { this._dev('touch'); for (const t of e.changedTouches) { if (t.clientX < innerWidth * 0.42 && !this.stickId) { this.stickId = t.identifier + 1; S.x = t.clientX; S.y = t.clientY; this.stick = { x: 0, y: 0 }; show(S.x, S.y, 0, 0); } else if (!this.lookId) { this.lookId = t.identifier + 1; S.lx = t.clientX; S.ly = t.clientY; S.lt = performance.now(); S.moved = 0; } } e.preventDefault(); }, { passive: false });
    el.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) { if (t.identifier + 1 === this.stickId) { let dx = t.clientX - S.x, dy = t.clientY - S.y; const m = Math.hypot(dx, dy); if (m > R) { dx *= R / m; dy *= R / m; } this.stick.x = dx / R; this.stick.y = -dy / R; show(S.x, S.y, dx, dy); } else if (t.identifier + 1 === this.lookId) { const dx = t.clientX - S.lx, dy = t.clientY - S.ly; S.lx = t.clientX; S.ly = t.clientY; S.moved += Math.abs(dx) + Math.abs(dy); this.lk.x += dx * 0.0062; this.lk.y += dy * 0.0052; } } e.preventDefault(); }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) { if (t.identifier + 1 === this.stickId) { this.stickId = 0; this.stick = null; const k = document.getElementById('stick'); if (k) k.style.display = 'none'; } if (t.identifier + 1 === this.lookId) { this.lookId = 0; if (S.moved < 12 && performance.now() - S.lt < 260) { this.press('act'); setTimeout(() => this.release('act'), 60); } } } }; el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  }
  bindButton(b, a) { b.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this._dev('touch'); this.press(a); b.classList.add('on'); }, { passive: false }); const up = (e) => { e.preventDefault(); this.release(a); b.classList.remove('on'); }; b.addEventListener('touchend', up); b.addEventListener('touchcancel', up); }
}
