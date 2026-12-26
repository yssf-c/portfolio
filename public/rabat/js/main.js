// Boot, title, pause, album, fridge, settings, chapter select, credits.
import { Game } from './game/game.js';
import { Runner } from './story/run.js';
import { save, settings, photos } from './game/store.js';
import { $, esc } from './ui/ui.js';
import { SCENES, CHAPTERS, MAGNETS } from './story/index.js';
import { together } from './story/epilogue.js';

const q = new URLSearchParams(location.search); const canvas = document.getElementById('c');
let g;
const loadE = $('<div id="load"><div class="in"><div class="b"></div><div class="bar2"><i></i></div></div></div>'); document.getElementById('ui').appendChild(loadE); const bar = (k) => { loadE.querySelector('i').style.width = k * 100 + '%'; };
const oops = (m) => { loadE.style.opacity = 1; loadE.style.display = 'grid'; loadE.innerHTML = `<div class="in" style="max-width:32em"><h2>${esc(m)}</h2><p>The pixel version of this trip runs on anything: <a href="/travels" style="color:var(--sign)">play it here</a>.</p></div>`; };
try { const t = document.createElement('canvas').getContext('webgl2'); if (!t) throw new Error('webgl'); t.getExtension('WEBGL_lose_context')?.loseContext(); g = new Game(canvas); } catch (e) { console.error(e); oops('This browser can\u2019t run WebGL 2, which the game needs.'); throw e; }
window.game = g; g.ui.boardBoot = g.ui.board([['NOW BOARDING'], ['Rabat', 'sub']], { el: loadE.querySelector('.b'), keep: true });
addEventListener('unhandledrejection', (e) => { if (typeof e.reason === 'symbol') e.preventDefault(); }); // a scene that was left early
const R = new Runner(g, SCENES); window.runner = R; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
document.fonts?.load('700 40px Archivo'); document.fonts?.load('40px Ruqaa');

// ── sound begins at the first touch ──
let woke = false; const wake = () => { if (woke) return; woke = true; g.audio.start(); if (g.onTitle) g.audio.play('title', { level: 0.9, fade: 2 }); }; for (const e of ['pointerdown', 'keydown', 'touchstart']) addEventListener(e, wake, { capture: true });
let padWake = 0; const pw = () => { if (woke) return; if ((navigator.getGamepads?.() || []).some((p) => p?.buttons.some((b) => b.pressed))) wake(); else padWake = setTimeout(pw, 200); }; pw(); void padWake;

const chapterOf = (id) => SCENES.find((s) => s.id === id)?.ch ?? 0;
const firstOf = (ch) => SCENES.findIndex((s) => s.ch === ch);

async function begin(i, fresh) {
  g.onTitle = false; g.titleShot = null; g.ui.closeMenu(true); g.menuFree = false; g.input.wantLock = true; if (g.input.device === 'kbd') g.input.lock(); g.audio.play(null, { fade: 1.2 });
  if (fresh) { save.clear(); g.mags = []; g.flags = {}; await photos.clear(); } else { g.mags = save.data?.mags || []; g.flags = save.data?.flags || {}; }
  g.photosOn = true; R.run(i);
}

async function title(first) {
  R.stop(); g.goalPos = null; g.ui.goal(null); g.ui.tip(null); g.ui.prompt(null); g.ui.anchorAt(null); g.ui.endLine(); g.ui.shutter(null); g.ui.duel(null); g.ui.clock(null); g.ui.score(null); g.ui.count(null); g.ui.meter(false); g.ui.vf(false); g.bars = false; g.paused = false; g.dueling = false; g.audio.muffle(false); g.player.auto = null; g.player.held = null;
  if (first) bar(0.5); await g.load('rabat', { title: true }); if (save.load()?.done) together(g.st); if (first) bar(1); g.photosOn = false; g.playing = false; g.player.hidden = true; g.level.titleCam?.(g); g.onTitle = true; g.audio.play('title', { level: 0.9, fade: 2 }); await wait(first ? 350 : 60); loadE.style.opacity = 0; setTimeout(() => { loadE.style.display = 'none'; }, 500); g.fadeTo(0, 1.4); titleMenu();
}
function titleMenu() {
  const d = save.load(); const has = d?.scene && SCENES.some((s) => s.id === d.scene); const it = [];
  if (has) it.push({ t: 'Continue', s: CHAPTERS[chapterOf(d.scene)]?.short, go: () => begin(R.index[d.scene]) });
  it.push({ t: 'New trip', go: () => (has ? confirm_() : begin(0, true)) }); if (has) it.push({ t: 'Chapters', go: () => chapters(titleMenu) }); it.push({ t: 'Photo album', go: () => album(titleMenu) }, { t: 'The fridge', go: () => fridge(titleMenu) }, { t: 'Settings', go: () => prefs(titleMenu) });
  g.ui.menu('title', '<div><h1>The Long Way to Rabat</h1><div class="ar" lang="ar" dir="rtl">الطريق الطويل إلى الرباط</div></div>', it, { dim: false });
}
function confirm_() { g.ui.menu('sure', '<h2>Start again from Ottawa?</h2><p>Your place, your magnets and your album will be cleared.</p>', [{ t: 'Keep my trip', go: titleMenu }, { t: 'Start again', go: () => begin(0, true) }], { back: titleMenu, foot: false }); }
function chapters(back) { const far = Math.max(save.data?.far ?? 0, chapterOf(save.data?.scene)); g.ui.menu('chapters', '<h2>Chapters</h2>', CHAPTERS.map((c, i) => ({ t: c.name, s: i <= far ? c.sub : 'Not yet', off: i > far, go: () => { g.paused = false; begin(firstOf(i)); } })), { back }); }

function prefs(back) {
  const S = settings; const vol = (k, t) => ({ t, bar: () => S[k], adj: (d) => { S[k] = Math.round(Math.max(0, Math.min(1, S[k] + (d || 1) * 0.1)) * 10) / 10; g.audio.setVol(k, S[k]); S.put(); } }); const num = (k, t, lo, hi, st, f, on) => ({ t, v: () => f(S[k]), adj: (d) => { let n = Math.round((S[k] + d * st) * 100) / 100; if (n > hi) n = lo; if (n < lo) n = hi; S[k] = n; on?.(n); S.put(); } }); const flag = (k, t, on, w = ['Off', 'On']) => ({ t, v: () => w[+!!S[k]], adj: () => { S[k] = S[k] ? 0 : 1; on?.(S[k]); S.put(); } }); const T = ['low', 'medium', 'high', 'ultra'];
  g.ui.menu('prefs', '<h2>Settings</h2>', [vol('music', 'Music'), vol('sfx', 'Sound'), vol('voice', 'Voices'), num('sens', 'Look speed', 0.3, 2.5, 0.1, (v) => v.toFixed(1), (v) => { g.input.sens = v; }), flag('invert', 'Invert look', (v) => { g.input.invert = !!v; }), num('fov', 'Field of view', -8, 16, 4, (v) => String(50 + v), (v) => { g.cam.baseFov = 50 + v; }), flag('shake', 'Camera shake'), flag('rumble', 'Rumble', (v) => { g.input.rum = v; }), flag('assist', 'Relaxed duels', null, ['Off', 'Longer windows']), { t: 'Graphics', v: () => (S.tier || g.gfx.q.name)[0].toUpperCase() + (S.tier || g.gfx.q.name).slice(1) + (S.tier && S.tier !== g.gfx.q.name ? ', after reload' : ''), adj: (d) => { const i = T.indexOf(S.tier || g.gfx.q.name); S.tier = T[(i + d + 4) % 4]; S.put(); } }, { t: 'Back', go: back }], { back });
}
async function album(back) { const l = await photos.load(); const m = g.ui.menu('album', `<h2>Photo album</h2><div class="grid" tabindex="0">${l.length ? l.slice().reverse().map((p) => `<figure><img src="${p.url}" alt=""><figcaption>${esc(p.cap)}</figcaption></figure>`).join('') : '<p>Nothing yet. Every picture you take goes here, and some of them come back at the end.</p>'}</div>`, [{ t: 'Back', go: back }], { back, foot: false }); const gr = m.querySelector('.grid'); g.ui.M.move = (d) => gr.scrollBy({ top: d * 260, behavior: 'smooth' }); }
function fridge(back) { const has = new Set(g.mags.length ? g.mags : save.data?.mags || []); const m = g.ui.menu('fridge', `<h2>The fridge</h2><div class="grid">${MAGNETS.map(([id], i) => `<div class="slot ${has.has(id) ? 'got' : ''}" data-i="${i}">${has.has(id) ? `<img src="magnets/${id}.webp" alt="">` : ''}</div>`).join('')}</div><p></p>`, [{ t: 'Back', go: back }], { back, foot: false }); const p = m.querySelector('p'); const sl = [...m.querySelectorAll('.slot')]; let s = 0; const pick = (i) => { s = (i + sl.length) % sl.length; sl.forEach((e, k) => e.classList.toggle('sel', k === s)); const [id, n, t] = MAGNETS[s]; p.textContent = has.has(id) ? `${n}. ${t}` : 'An empty space, about the size of a magnet.'; }; sl.forEach((e, i) => { e.onmouseenter = () => pick(i); }); pick(0); const cols = innerWidth < 760 ? 6 : 8; g.ui.M.move = (d) => { pick(s + d * cols); g.audio.sfx('ui'); }; g.ui.M.side = (d) => { pick(s + d); g.audio.sfx('ui'); }; }

g.pause = () => { if (g.paused || g.onTitle || g.ui.M || !R.live) return; g.paused = true; g.audio.muffle(true); pauseMenu(); };
const resume = () => { g.paused = false; g.audio.muffle(false); g.ui.closeMenu(); g.input.flush(); };
function pauseMenu() { const c = CHAPTERS[g.chapter || 0]; g.ui.menu('pause', `<h2>${esc(c?.name || 'Paused')}</h2>`, [{ t: 'Resume', go: resume }, { t: 'Photo album', go: () => album(pauseMenu) }, { t: 'The fridge', go: () => fridge(pauseMenu) }, { t: 'Settings', go: () => prefs(pauseMenu) }, { t: 'Restart this scene', go: () => { g.paused = false; g.audio.muffle(false); g.ui.closeMenu(); R.run(R.i); } }, { t: 'Save and quit to title', go: () => { g.paused = false; g.ui.closeMenu(true); title(); } }], { back: resume }); }
g.album = () => { if (g.paused || g.dueling || g.bars) return; g.paused = true; album(resume); };
g.onError = (e, sc) => { g.paused = false; g.fadeTo(0, 0.3); g.playing = false; g.ui.menu('err', `<h2>Something came loose</h2><p>The scene \u201c${esc(sc.id)}\u201d stopped working. Your progress is saved.</p>`, [{ t: 'Try the scene again', go: () => { g.ui.closeMenu(); R.run(R.i); } }, { t: 'Skip to the next scene', go: () => { g.ui.closeMenu(); R.run(R.i + 1); } }, { t: 'Title', go: () => { g.ui.closeMenu(true); title(); } }], { foot: false }); };
g.onEnd = () => { save.put({ done: true, far: CHAPTERS.length - 1 }); title(); };
g.photosAll = () => photos.load();

(async () => {
  try {
    bar(0.15); await document.fonts?.ready; const lv = q.get('level'); if (lv) { g.testing = true; await g.load(lv, JSON.parse(q.get('o') || '{}')); bar(1); loadE.style.display = 'none'; g.warm(); g.fadeTo(0, 0.1); g.control(true); window.levelUp = true; return; } const sc = q.get('scene'); if (sc) { save.load(); g.mags = save.data?.mags || []; bar(1); loadE.style.display = 'none'; g.testing = true; await R.run(R.index[sc] ?? 0); return; } await title(true);
  } catch (e) { console.error(e); window.bootErr = e; oops('The game couldn\u2019t start.'); }
})();
