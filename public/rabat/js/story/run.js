// The script API. Scenes are plain async functions that read like a script:
//   await s.talk(ace, `ace: Line.\nme: Line.`)
// Every pause is cancellable, and any cutscene can be skipped.
import * as THREE from 'three';
import { NAMES } from './names.js';
import { ABORT } from '../game/game.js';
import { save } from '../game/store.js';
import { Duel } from '../game/duel.js';
import { clamp } from '../core/math.js';

const P3 = (p) => (p?.isVector3 ? p : p?.pos ? p.pos : new THREE.Vector3(...(p || [0, 0, 0])));
export class Script {
  constructor(game) { this.g = game; this.who = {}; this.skip = false; this.depth = 0; this.barkId = 0; }
  get L() { return this.g.level; } get me() { return this.g.player; } get cam() { return this.g.cam; } get ui() { return this.g.ui; } get audio() { return this.g.audio; } get flags() { return this.g.flags; } get st() { return this.g.st; }
  until(fn) { return this.g.until(fn); }
  wait(t) { if (this.skip) return this.until(() => true); let k = 0; return this.until((dt) => { k += dt; return k >= t || this.skip; }); }
  /** Name the actors on stage so lines can find their speaker. */
  cast(m) { Object.assign(this.who, m); return this; }
  _speaker(id) { return id === 'me' ? this.me : this.who[id] || this.L?.[id] || null; }
  async _line(id, mood, text, { narr = false, auto = 0, cam = null } = {}) {
    const g = this.g; const N = NAMES[id]; const a = id ? this._speaker(id) : null; if (this.skip) return; if (!auto) this.barkId++; const bid = this.barkId; let stale = false; if (a?.mood && mood) a.mood({ [mood]: 1 }); if (cam) cam(a, id); a?.talk?.(0.9); this.ui.line(N ? N[0] : id || '', text, N ? N[1] : 3, { narr: narr || !id }); if (!auto) g.input.flush(); let t = 0, held = 0; const inp = g.input;
    await this.until((dt) => { if (this.skip) return true; if (auto && bid !== this.barkId) { stale = true; return true; } if (this.ui.lineDone) { a?.talk?.(0); t += dt; } if (auto) return t > auto + text.length * 0.018; if (inp.hit('act') || inp.hit('jump') || inp.hit('snap')) { if (!this.ui.lineDone) { this.ui.finishLine(); return false; } g.audio.sfx('ui', { v: 0.6 }); return true; } void held; return false; }); a?.talk?.(0); if (a?.mood && mood) a.mood(); if (!stale) this.ui.endLine();
  }
  static parse(t) { return t.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const m = l.match(/^([a-z0-9]+)(?:\{(\w+)\})?:\s*(.*)$/i); return m && (NAMES[m[1]]) ? { id: m[1], mood: m[2], text: m[3] } : { id: null, text: l.replace(/^\*\s*/, '') }; }); }
  /** Lines without touching the camera. */
  async lines(t) { const own = !this.depth; const was = this.g.playing; if (own) { this.g.control(false); this._stop(); } for (const l of Script.parse(t)) await this._line(l.id, l.mood, l.text); if (own) this.g.control(was || true); }
  _stop() { const P = this.me; if (P.mode === 'walk') { P.vel.x *= 0.2; P.vel.z *= 0.2; } }
  /** Subtitles that don't stop you playing. */
  async bark(t, gap = 0.5) { const id = ++this.barkId; for (const l of Script.parse(t)) { if (id !== this.barkId || (this.depth && !this.skip)) return; await this._line(l.id, l.mood, l.text, { auto: 1.2 }); await this.wait(gap); } }
  /** A conversation: turn to each other, frame whoever is speaking. */
  async talk(who, t, { side = 1, keep = false, wide = 0, turn = true, stay = false } = {}) {
    const g = this.g, P = this.me; const cine = this.depth > 0; const was = g.playing; g.control(false); if (!cine) g.bars = true; P.vel.set(0, 0, 0); if (turn && who?.pos) { if (!P.held && P.mode === 'walk') P.face(who); if (!stay && who.anim && !who.anim.over) who.face(P); } let last = null, sd = side; const frame = (a, id) => { if (!a?.pos || id === last) return; last = id; const other = a === P ? who : P; if (other?.pos && a.pos) { g.cam.talk(other, a, { side: a === P ? sd : -sd, cut: this._cut, wide }); this._cut = true; } }; this._cut = false; if (who?.pos) { last = 'x'; g.cam.talk(P, who, { side: -sd, wide: wide + 0.3 }); await this.wait(0.35); this._cut = true; }
    for (const l of Script.parse(t)) await this._line(l.id, l.mood, l.text, { cam: l.id ? frame : null }); if (!cine) g.bars = false; if (!keep && !cine) g.cam.follow(0.8); if (!cine) { if (turn && who?.wantYaw !== undefined) { /* stays facing you */ } g.control(was || true); }
  }
  async choice(q, opts) { if (q) { const [l] = Script.parse(q); const N = NAMES[l.id]; this.ui.line(N ? N[0] : '', l.text, N ? N[1] : 3, { narr: !l.id }); } const was = this.g.playing; this.g.control(false); const sk = this.skip; this.skip = false; let r = null; this.ui.choice(opts).then((i) => { r = { i }; }); await this.until(() => r); this.skip = sk; this.ui.endLine(); this.g.control(was); return r.i; }
  /** A staged sequence: bars down, controls off, hold to skip. */
  async cine(fn, { cut = false, bars = true, release = true } = {}) {
    const g = this.g; this.depth++; const top = this.depth === 1; if (top) { this.skip = false; g.control(false); g.bars = bars; this._stop(); this.ui.goalE.classList.add('hide'); this.ui.tip(null); this._watch = true; let h = 0; this.until((dt) => { if (!this._watch) return true; if (this.ui._ch) return false; h = g.input.down('act') || g.input.down('skip') ? h + g.dt / Math.max(0.2, g.scale) : 0; this.ui.hint(h > 0.3 ? (h - 0.3) / 0.75 : 0); if (h > 1.05) { this.skip = true; this.ui.hint(0); this.ui.finishLine(); this.ui.endLine(); g.fadeTo(1, 0.12); return true; } void dt; return false; }).catch(() => {}); }
    try { await fn(this); } finally { this.depth--; if (top) { this._watch = false; this.ui.hint(0); this.ui.goalE.classList.remove('hide'); } }
    if (top) { const sk = this.skip; this.skip = false; g.bars = false; if (release) { if (g.cam.mode !== 'follow') g.cam.follow(cut || sk ? 0 : 1); g.control(true); } if (sk) g.fadeTo(0, 0.4); }
  }
  shot(a, b, d, o) { if (this.skip) return this.wait(0); this.cam.shot(a, b, d, o); return this.wait(o?.wait ?? d); }
  async walk(who, pts, sp) { const f = who.walk(pts, sp); if (this.skip) this._warp(who, pts); let done = false; f.then(() => { done = true; }); return this.until(() => { if (this.skip && !done) { this._warp(who, pts); return true; } return done; }); }
  _warp(who, pts) { const p = Array.isArray(pts[0]) ? pts[pts.length - 1] : pts; const x = p[0], z = p[p.length - 1]; const y = this.g.phys.ground(x, who.pos.y + 1, z).y; if (who === this.me) { who.auto = null; who.pos.set(x, y, z); who.visY = y; } else { who.path = null; who.at(x, y, z); } }
  async fade(on, t = 0.6, col) { if (this.skip) { if (!on) return; return; } let ok = false; this.g.fadeTo(on ? 1 : 0, t, col).then(() => { ok = true; }); return this.until(() => ok || this.skip); }
  title(a, b, status, hold = 3.6) { if (this.skip) return; const rows = [[a], [b, 'sub']]; if (status) rows.push([status, status === 'ON TIME' ? 'sub go' : 'sub stop']); this.ui.board(rows, { hold }); }
  goal(t, p = null, sub = '') { if (t && !this.depth) { if (this.cam.mode === 'shot') this.cam.follow(0.9); if (!this.g.playing) this.g.control(true); } this.ui.goal(t, sub); this.g.goalPos = p ? (p.pos ? p : P3(p)) : null; }
  /** Wait until the player gets somewhere. */
  reach(p, r = 3, y = 4) { const t = p.pos ? p : { pos: P3(p) }; return this.until(() => { const q = t.pos; return Math.hypot(q.x - this.me.pos.x, q.z - this.me.pos.z) < r && Math.abs(q.y - this.me.pos.y) < y && this.g.playing; }); }
  async go(t, p, r = 3, sub) { this.goal(t, p, sub); await this.reach(p, r); this.goal(null); }
  /** Wait for the player to use something. */
  use(p, label, o = {}) { return new Promise((ok, no) => { const u = this.st.use(p, label, () => { u.on = false; done = true; }, o); let done = false; this.until(() => done).then(() => ok(u), no); }); }
  async meet(npc, label = 'Talk', goal, sub) { if (goal) this.goal(goal, npc, sub); await this.use(npc, label, { r: 2.6 }); this.goal(null); }
  async meetAt(pos, label, goal, o = {}) { if (goal) this.goal(goal, pos); await this.use(pos, label, o); this.goal(null); }
  /** Wait for a photograph of something. */
  photo(key, pos, name, o = {}) { const sub = this.st.subject(key, pos, name, o); let got = null; sub.fn = (p) => { got = p; }; return this.until(() => got).then((p) => { sub.off = true; return p; }); }
  tip(...a) { this.ui.tip(...a); } can(o) { Object.assign(this.me.can, o); }
  magnet(id, name, line) { this.g.give(id, name, line); }
  duel(def) { return new Duel(this, def).run(); }
  music(n, o) { this.audio.play(n, o); }
  look(who, at) { if (who === this.me) who.lookAt = at; else who.lookAt = at; }
  /** Snap a memory automatically: it goes in the album and the credits. */
  async memory(cap, key, at = null) { if (this.skip) { this.g.photo(cap, key, at); return this.wait(0); } this.audio.sfx('shutter'); this.g.pop(0.9); const p = await this.g.photo(cap, key, at); this.ui.photo(p.url, cap); }
}

export class Runner {
  constructor(game, scenes) { this.g = game; this.scenes = scenes; this.i = 0; this.live = null; }
  async run(i) {
    const tok = (this.live = {}); this.g.abort(); for (; i < this.scenes.length; i++) { if (this.live !== tok) return; const sc = this.scenes[i]; this.i = i; this.g.chapter = sc.ch; save.put({ scene: sc.id, flags: this.g.flags, mags: this.g.mags, t: Date.now() }); const s = (this.s = new Script(this.g)); this.g.goalPos = null; this.g.ui.goal(null); this.g.ui.tip(null); this.g.ui.clock(null); this.g.ui.count(null); this.g.ui.score(null); this.g.ui.meter(false); this.g.bars = false; this.g.dueling = false; this.g.ui.endLine(); this.g.noAim = false; this.g.noUse = false; this.g._goal = this.g._auto = this.g._bot = null; this.g._slow = 0; this.g._run = false;
      try { if (sc.level) { await this.g.load(sc.level, sc.opt || {}); this.g.player.setLook(sc.look || 'youssef'); this.g.player.limp = sc.limp || 0; Object.assign(this.g.player.can, sc.can || {}); if (sc.limp) Object.assign(this.g.player.can, { run: false, jump: false, dash: false, magnet: false }); this.g.warm(); } if (this.live !== tok) return; this.g.control(false); await sc.run(s); } catch (e) { if (e === ABORT || this.live !== tok) return; console.error('scene', sc.id, e); this.g.onError?.(e, sc); return; } }
    this.live = null; this.g.onEnd?.();
  }
  stop() { this.live = null; this.g.abort(); }
  get index() { return Object.fromEntries(this.scenes.map((s, i) => [s.id, i])); }
}
export { P3 }; void clamp;
