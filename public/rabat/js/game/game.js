// The loop, the scene loader and everything that is true in every chapter.
import * as THREE from 'three';
import { Gfx, TIERS } from '../gfx/gfx.js';
import { G, lamps } from '../gfx/globals.js';
import { Trail } from '../gfx/terrain.js';
import { Input } from '../core/input.js';
import { Audio2 } from '../audio/engine.js';
import { Phys } from './physics.js';
import { Player } from './player.js';
import { Cam } from './camera.js';
import { FX } from './fx.js';
import { Stage } from './stage.js';
import { UI } from '../ui/ui.js';
import { save, settings, photos } from './store.js';
import { clamp, damp } from '../core/math.js';

const _v = new THREE.Vector3();
export class Game {
  constructor(canvas) {
    this.canvas = canvas; this.settings = settings.load(); const q = new URLSearchParams(location.search); const coarse = matchMedia('(pointer: coarse)').matches; const tier = q.get('q') || settings.tier || (coarse ? 'low' : 'high'); this.gfx = new Gfx(canvas, TIERS[tier] ? tier : 'high'); this.input = new Input(canvas); this.input.sens = settings.sens; this.input.invert = settings.invert; this.input.rum = settings.rumble; this.audio = new Audio2(); for (const k of ['music', 'sfx', 'voice']) this.audio.setVol(k, settings[k]); this.phys = new Phys(); this.actors = []; this.uses = []; this.anchors = []; this.trigs = []; this.subjects = []; this.waits = []; this.flags = {}; this.mags = []; this.cam = new Cam(this); this.cam.baseFov = 50 + (settings.fov || 0); this.trail = new Trail(this.gfx.renderer); this.fx = new FX(this); this.player = new Player(this); this.ui = new UI(this); this.time = 0; this.scale = 1; this.slow = 0; this.playing = false; this.paused = false; this.level = null; this.fade = 1; this.fadeT = 1; this.fadeSp = 2; this.flash = 0; this.frame = 0; this.photosOn = true; this.dbg = q.has('dbg'); document.body.dataset.dev = this.input.device;
    this.input.onUnlock = () => { if (this.level && !this.onTitle && !this.ui.M && !this.ui._ch && !this.paused && !this.menuFree) this.pause?.(); }; addEventListener('resize', () => { this.gfx.resize(); this.cam.resize(); this.ui.resize(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.audio.ctx?.suspend(); if (this.level && !this.onTitle && !this.ui.M && !this.ui._ch && !this.paused) this.pause?.(); } else this.audio.ctx?.resume(); }); this.last = performance.now(); this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  // ── levels ──
  async load(name, opt = {}) {
    await this.gfx.surfaces;
    this.playing = false; await this.fadeTo(1, 0.45, this.fade > 0.98 ? this.fadeC : undefined); this.ui.show(this.ui.duelE, false); this.unload(); const mod = await import(`../levels/${name}.js`); const st = new Stage(this); this.level = null; this.st = st; this.world = st.w; await new Promise((r) => setTimeout(r)); const L = (await mod.default(st, opt)) || {}; st.bloom(); this.phys.bake(); for (const f of st._after || []) f(); this.level = Object.assign(L, { name, st, killY: L.killY ?? st.killY }); this.levelName = name; this.player.enter(st.scene); this.player.can = { run: true, jump: true, dash: true, magnet: false, camera: true, surf: true, bike: false }; this.player.maxSpeed = 1; this.player.carry = false; this.player.hidden = false; this.player.wind.set(0, 0, 0); this.player.jumpK = 1; this.player.lockPose = false; this.player.lookAt = null; this.player.noSwim = !!L.noSwim; this.player.custom = null; this.player.held = null; this.player.poseY = 0; this.player.aiming = false; this.photosOn = true; this.noSafe = false; this.dofOn = undefined; this.onFall = this.onPhoto = null; this.audio.muffle(false); this.fx.enter(st.scene); this.trail.clear(); if (L.env) { await st.w.setEnv(L.env[0], L.env[1]); } if (L.far) st.w.bakeFar(...L.far); const s = L.spawn || [0, null, 0, 0]; this.player.place(s[0], s[1], s[2], s[3]); this.cam.preset = L.cam || {}; this.cam.mode = 'follow'; this.cam.blend = 1; this.cam.lockOn = null; this.cam.behind(); this.cam.lift = 1.5; this.audio.amb(L.amb || {}); if (L.weather) this.fx.setWeather(...[].concat(L.weather)); for (const u of this._late || []) u(); await this.warm(); return L;
  }
  /** Compile and upload before the curtain rises. */
  async warm() { this.cam.update(0.016, null); this.world.update(0.016, this.player.pos, this.cam.cam); for (const a of this.actors) a.update(0.016); await this.gfx.precompile(this.world.scene, this.cam.cam); this.gfx.draw(this.world, this.cam.cam); }
  unload() { if (!this.world) return; this.level?.leave?.(); this.player.root.removeFromParent(); this.player.wire.removeFromParent(); this.player.bike = null; this.player.mode = 'walk'; this.fx.mesh.removeFromParent(); this.fx.tmp.length = 0; for (const l of [this.actors, this.uses, this.anchors, this.trigs, this.subjects]) l.length = 0; this.world.dispose(); this.phys.dispose(); this.phys = new Phys(); this.world = null; this.level = null; this.onHit = null; }
  onView(p) { const q = _v.copy(p).project(this.cam.cam); return q.z < 1 && Math.abs(q.x) < 1.2 && Math.abs(q.y) < 1.3; }
  // ── time and light tricks ──
  slowmo(k = 0.25, t = 0.5) { this.scale = k; this.slow = t; }
  fadeTo(v, sec = 0.6, col = '#000000') { this.fadeT = v; this.fadeSp = 1 / Math.max(0.01, sec); this.fadeC = col; return new Promise((ok) => { this._fok?.(); this._fok = ok; if (Math.abs(this.fade - v) < 1e-3) { this._fok = null; ok(); } }); }
  pop(k = 0.8) { this.flash = Math.max(this.flash, k); }
  respawn() { if (this._res) return; this._res = true; const P = this.player; this.onFall?.(); this.fadeTo(1, 0.16).then(() => { const b = P.mode === 'bike' ? P.bike : null; P.vel.set(0, 0, 0); P.pos.copy(P.safe); P.visY = P.pos.y; P.heading = P.safeH ?? P.heading; P.grounded = true; P.zip = null; if (!b) P.mode = P.mode === 'custom' ? 'custom' : 'walk'; P.swimming = false; this.cam.behind(); this._res = false; this.fadeTo(0, 0.3); }); }
  freeMouse(on) { this.menuFree = on; if (on) { this.input.unlock(); document.body.style.cursor = 'auto'; } else { this.input.wantLock = this.playing; if (this.playing && this.input.device === 'kbd') this.input.lock(); document.body.style.cursor = this.playing ? 'none' : 'auto'; } }
  control(on) { this.playing = on; this.input.flush(); if (!this.menuFree) { this.input.wantLock = true; document.body.style.cursor = 'none'; } }
  // ── waiting: every script pause goes through here so it can be cancelled ──
  until(fn) { return new Promise((ok, no) => this.waits.push({ fn, ok, no })); }
  abort() { const w = this.waits.splice(0); for (const x of w) x.no(ABORT); }
  // ── photographs ──
  /** Take a picture; `at` = {p,l,f} photographs from somewhere other than the game camera. */
  photo(cap, key = null, at = null) { return new Promise((ok) => { this.shotReq = { cap, key, ok, at }; }); }
  _grab(rq) { const c = (this._pc ||= document.createElement('canvas')); c.width = 720; c.height = 480; const x = c.getContext('2d'); const W = this.canvas.width, H = this.canvas.height; const a = Math.min(W / 1.5, H) * 0.92; const w = a * 1.5; x.drawImage(this.canvas, (W - w) / 2, (H - a) / 2, w, a, 0, 0, 720, 480); const url = c.toDataURL('image/jpeg', 0.84); const p = { url, cap: rq.cap, key: rq.key, ch: this.chapter || 0 }; photos.add(p); rq.ok(p); }
  _aim(input) {
    const P = this.player; this.ui.vf(P.aiming, this.lockS, this.lockS ? this.lockS.name : ''); this.lockS = null; if (!P.aiming) return; let best = null, bs = 0.5; for (const s of this.subjects) { if (s.off) continue; const p = this.cam._pt(s.pos.isVector3 ? s.pos : s.pos, _v.clone ? new THREE.Vector3() : _v); if (s.pos.isVector3) p.copy(s.pos); const d = p.distanceTo(this.cam.cam.position); if (d > s.far || d < (s.min || 0)) continue; const q = this.cam.onScreen(p); const o = Math.hypot(q.x, q.y); if (!q.behind && o < bs * (s.wide || 1)) { if (!s.thru) { const dir = p.clone().sub(this.cam.cam.position); const L = dir.length(); const h = this.phys.ray(this.cam.cam.position, dir.normalize(), L); if (h && h.d < L - (s.pad ?? 1.5)) continue; } best = s; bs = o; } } this.lockS = best;
    if (input.hit('snap') && this.time - (this._ls || 0) > 0.55) { this._ls = this.time; this.audio.sfx('shutter'); this.pop(0.55); this.input.rumble(0.2, 0.5, 60); const s = best; this.photo(s ? s.name : this.level?.title || 'Untitled', s?.key || null).then((ph) => { this.ui.photo(ph.url, ph.cap); if (s) { s.taken = ph; s.fn?.(ph); } this.onPhoto?.(s, ph); }); }
  }
  loop(now) {
    requestAnimationFrame(this.loop); let raw = (now - this.last) / 1000; this.last = now; if (this.manual) return; if (raw > 0.25) raw = 0.016; this.step(Math.min(raw, 0.05), raw);
  }
  step(rdt, raw = rdt) {
    this.frame++; const input = this.input.update(rdt); if (this.slow > 0) { this.slow -= rdt; if (this.slow <= 0) this.slow = 0; } this.scale = this.slow > 0 ? this.scale : damp(this.scale, 1, 9, rdt); const dt = rdt * this.scale; const menu = this.ui.menuInput(input); if (this.fade !== this.fadeT) { const s = rdt * this.fadeSp; this.fade = this.fade < this.fadeT ? Math.min(this.fadeT, this.fade + s) : Math.max(this.fadeT, this.fade - s); if (this.fade === this.fadeT) { const f = this._fok; this._fok = null; f?.(); } }
    if (this.level && !this.onTitle && !this.paused && !menu && !this.ui._ch && input.hit('pause')) this.pause?.(); if (this.playing && !this.paused && !menu && input.hit('album')) this.album?.();
    if (!this.world) { if (!this.paused) this._waits(rdt); this.ui.update(rdt); return; }
    if (!this.paused) {
      this.time += dt; G.uTime.value += dt; const on = this.playing && !menu; const P = this.player; this.dt = dt; if (this.photosOn) this._aim(on ? input : { hit: () => false }); if (on) this._interact(input);
      if (this.level) { P.update(dt, input, on); for (const a of [...this.actors]) a.update(dt); for (const f of this.st.ticks) f(dt, this.time); this.level?.update?.(dt, this.time); this._waits(dt); }
      if (!this.world) return; this.cam.update(dt, input); G.uHero.value.set(P.pos.x, P.pos.y, P.pos.z, 0.6); this.fx.update(dt); this.trail.update(P.pos.x, P.pos.z); this.world.update(dt, this.cam.mode === 'follow' ? P.pos : this.cam.look, this.cam.cam); this.audio.update(dt, { pos: this.cam.cam.position, yaw: Math.atan2(this.cam.fv?.x || 0, this.cam.fv?.z || 1) });
    } else this.audio.update(0, { pos: this.cam.cam.position, yaw: 0 });
    this.ui.goalAim(this.goalPos ? this.goalPos.pos || this.goalPos : null); this.ui.update(rdt); this.flash = Math.max(0, this.flash - rdt * 3.2); const L = this.world.look; L.flash = this.flash * this.flash; L.fade = this.fade; L.fadeCol.set(this.fadeC || '#000'); L.letterbox = damp(L.letterbox, this.bars ? 1 : 0, 6, rdt); L.damage = damp(L.damage, this.player.inv > 0.5 && this.dueling ? 0.5 : 0, 7, rdt);
    if (this.fade < 0.999 || this.forceDraw || this._fd !== this.fadeC) { this._fd = this.fade < 0.999 ? null : this.fadeC; this.gfx.draw(this.world, this.cam.cam); if (this.shotReq) { const f = L.flash, b = L.letterbox; L.flash = 0; L.letterbox = 0; const gr = L.grain; L.grain = 0; const ring = this.fx.mesh.visible; const wv = this.player.root.visible; const at = this.shotReq.at; let pc = this.cam.cam; if (this.player.aiming || at?.solo) this.player.root.visible = false; const dof = [L.dof, L.focus]; if (at) { pc = (this._phc ||= new THREE.PerspectiveCamera(30, 1, 0.1, 6000)); pc.aspect = innerWidth / innerHeight; pc.fov = at.f || 30; pc.position.set(...(at.p.isVector3 ? at.p.toArray() : at.p)); pc.lookAt(...(at.l.isVector3 ? at.l.toArray() : at.l)); pc.rotateZ(at.roll || 0); pc.updateProjectionMatrix(); pc.updateMatrixWorld(); L.dof = this.gfx.q.name === 'low' ? 0 : 0.9; L.focus = pc.position.distanceTo(_v.set(...(at.l.isVector3 ? at.l.toArray() : at.l))); } this.gfx.draw(this.world, pc); this._grab(this.shotReq); [L.dof, L.focus] = dof; this.player.root.visible = wv; void ring; L.flash = f; L.letterbox = b; L.grain = gr; this.shotReq = null; this.gfx.draw(this.world, this.cam.cam); } this.gfx.tune(raw); }
  }
  _waits(dt) { for (let i = 0; i < this.waits.length; i++) { const w = this.waits[i]; let r; try { r = w.fn(dt); } catch (e) { this.waits.splice(i--, 1); w.no(e); continue; } if (r) { this.waits.splice(i--, 1); w.ok(r); } } }
  _interact(input) {
    const P = this.player; let best = null, bd = 9; if (!P.aiming && !P.swimming && P.mode !== 'zip' && !P.auto && !this.dueling && !this.noUse) for (const u of this.uses) { if (!u.on) continue; const p = u.pos.pos || u.pos; const d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z); if (d > u.r || Math.abs(p.y - P.pos.y) > 2.4) continue; const f = (Math.sin(P.heading) * (p.x - P.pos.x) + Math.cos(P.heading) * (p.z - P.pos.z)) / Math.max(d, 0.1); const s = d - f * 0.8; if (s < bd) { bd = s; best = u; } } if (best) { const p = best.pos.pos || best.pos; this.ui.prompt(_v.set(p.x, p.y + (best.pos.pos ? 1.95 * (best.pos.body?.scale || 1) : best.h), p.z), best.label); if (input.hit('act', 0.08)) { this.ui.prompt(null); best.fn(best); return; } } else this.ui.prompt(null);
    // magnet: the anchor nearest the middle of the view
    let a = null; if (P.can.magnet && P.mode === 'walk' && !P.aiming) { let s0 = 0.62; for (const k of this.anchors) { if (!k.on) continue; const d = k.pos.distanceTo(P.pos); if (d > (k.far || 27) || d < 2.6) continue; const q = this.cam.onScreen(k.pos); if (q.behind) continue; const s = Math.hypot(q.x, q.y * 0.8) + d * 0.004; if (s < s0) { const o = _v.set(P.pos.x, P.pos.y + 1.4, P.pos.z); const dir = new THREE.Vector3().subVectors(k.pos, o); const L = dir.length(); const h = this.phys.ray(o.clone(), dir.normalize(), L); if (h && h.d < L - 1.4) continue; s0 = s; a = k; } } } this.anchorPick = a; this.ui.anchorAt(a?.pos);
    for (const t of [...this.trigs]) { const d = Math.hypot(P.pos.x - t.x, P.pos.z - t.z); const inn = d < t.r && (t.y === null || Math.abs(P.pos.y - t.y) < 2.5); if (inn && !t.in) { t.in = true; if (t.once) { const i = this.trigs.indexOf(t); if (i >= 0) this.trigs.splice(i, 1); } t.fn(t); } else if (!inn) t.in = false; }
  }
  give(id, name, line) { if (!this.mags.includes(id)) this.mags.push(id); this.ui.magnet(id, name, line); save.put({ mags: this.mags }); }
}
export const ABORT = Symbol('abort'); void clamp; void lamps;
