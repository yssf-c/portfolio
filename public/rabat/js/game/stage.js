// A stage is one place. Level files get this object and furnish it.
import * as THREE from 'three';
import { World } from '../gfx/world.js';
import { Terrain } from '../gfx/terrain.js';
import { Water } from '../gfx/water.js';
import { makeGrass } from '../gfx/grass.js';
import { plant } from '../gfx/foliage.js';
import { Build } from '../gfx/build.js';
import { lamps } from '../gfx/globals.js';
import { Actor } from './actor.js';
import { rng } from '../core/math.js';

export class Stage {
  constructor(game) { this.g = game; this.w = new World(game.gfx); this.scene = this.w.scene; this.phys = game.phys; this.ticks = []; this.spots = {}; this.r = rng(11); this.killY = -30; this.topY = 300; }
  /** Finish a Build: put its mesh in the scene and its triangles in the physics. */
  add(b, { still = true, collide = true, double = false, cast = true } = {}) { if (collide) this.phys.add(b); if (b.flora) (this.flora ||= []).push(...b.flora); if (!b.count) return null; const m = b.mesh({ double, cast }); m.userData.static = still; m.matrixAutoUpdate = false; this.scene.add(m); return m; }
  build(seed, fn, o) { const b = new Build(seed); fn(b); return this.add(b, o); }
  /** A movable prop: its own group, no collision. */
  prop(fn, at = [0, 0, 0], { ry = 0, seed = 1, double = false, s = 1 } = {}) { const b = new Build(seed); fn(b); const g = new THREE.Group(); const m = b.mesh({ double }); g.add(m); g.position.set(...at); g.rotation.y = ry; g.scale.setScalar(s); this.scene.add(g); g.mesh = m; return g; }
  terrain(o) { const t = new Terrain(o); this.T = t; this.phys.terrain = t; t.group.userData.static = true; t.group.children.forEach((c) => { c.userData.static = true; }); this.scene.add(t.group); return t; }
  water(o) { const w = this.w.addWater(new Water({ terrain: this.T || null, ...o })); w.lods = this.w.lods; w.hide = [...(w.hide || []), ...(this.w.grass || [])]; return w; }
  grass(o) { const m = makeGrass(this.T, { q: this.g.gfx.q.grass, ...o }); this.scene.add(m); (this.w.grass ||= []).push(m); for (const w of this.w.waters) (w.hide ||= []).push(m); return m; }
  plant(kind, opts, spots, { trunk = 0, ...o } = {}) { const q = this.g.gfx.q.trees; if (q < 1) spots = spots.filter((_, i) => i % 10 < q * 10); for (const s of spots) { if (s.y === undefined) s.y = this.T ? this.T.at(s.x, s.z) : 0; if (trunk) this.phys.pillar(s.x, s.z, trunk * (s.s || 1), s.y - 1, 8); } const t = plant(kind, opts, spots, { lod: this.g.gfx.q.lod, ...o }); this.w.lods.push(...t.userData.lods); t.traverse((c) => { c.userData.static = true; }); this.scene.add(t); return t; }
  /** Everything the builds asked to have growing in boxes and pots. */
  bloom() { const by = {}; for (const f of this.flora || []) (by[f.c + (f.leafy ? '|' : '')] ||= []).push(f); for (const c in by) this.plant('bush', c.endsWith('|') ? { color: c.slice(0, -1) } : { color: c, bloom: true }, by[c], { variants: 3, cell: 90, cast: false }); this.flora = null; }
  npc(name, at, o = {}) { const y = at.length > 2 ? at[1] : null, x = at[0], z = at[at.length - 1]; const a = new Actor(this.g, name, [x, y ?? this.phys.ground(x, this.topY, z, 0, 600).y, z], o); this.scene.add(a.root); this.g.actors.push(a); return a; }
  /** Things you can press E near. */
  use(pos, label, fn, { r = 2.1, h = 1.25, on = true } = {}) { const u = { pos: pos.isVector3 || pos.pos ? pos : new THREE.Vector3(...pos), label, fn, r, h, on }; this.g.uses.push(u); return u; }
  anchor(pos, o = {}) { const a = { pos: new THREE.Vector3(...pos), on: true, ...o }; if (o.perch) a.perch = new THREE.Vector3(...o.perch); this.g.anchors.push(a); return a; }
  trig(x, z, r, fn, { once = true, y = null } = {}) { const t = { x, z, r, y, fn, once, in: false }; this.g.trigs.push(t); return t; }
  subject(key, pos, name, o = {}) { const s = { key, pos: pos.isVector3 || pos.pos ? pos : new THREE.Vector3(...pos), name, far: 60, ...o }; this.g.subjects.push(s); return s; }
  tick(fn) { this.ticks.push(fn); return fn; }
  lamp(...a) { return lamps.add(...a); }
  gy(x, z) { return this.phys.ground(x, this.topY, z, 0, 600).y; }
}
