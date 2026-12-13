// ═══════════════════════════════════════════════
// CHAPTER 6 · THE COMEBACK — chapter logic.
// Text: data/story/ch6.js. Rules: js/game/comeback.js (weeks, seasons,
// caps, the seated pack), js/game/delaunay.js (the whiteboard),
// js/game/physio.js (the three sets), js/game/dreams.js (the five dreams).
//
// Ottawa by day, the fridge by night. Each week is one short day that ends
// by going to bed; once the day's errand is done the scene cuts to "That
// evening." at home, so no errand is ever walked twice:
//
//   Week 0      the clinic (Dr. Sami's plan) → the slow, silent walk home →
//               rest and ice → the fridge (16 magnets, 7 outlines) → bed
//   six days    the hoop ("Not yet.") → the terminal board: PARIS (DEPARTED)
//   Week 2      a knock: Tower Ace, an untorn boarding pass → the Prologue's
//               travel chess set → a seated duel (GRAPH + SOUL) → Dream 1
//   Week 4      the Graph Lab whiteboard (edge flips) → TIGHT BOUND → Dream 2
//   Week 6      (the canal jogger: yes = Week 7, a week lost) → heel raises,
//               cap 60, HEEL DROP → Dream 3
//   Week 8      the balance board, cap 80, PATIENCE → Dream 4
//   Week 10     eccentric drops, cap 100, the boot comes off → Parliament Hill
//   Week 13     the night before: Dream 5 → LUCID
//   Week 14     Dr. Sami's test (a real battle) → SCAR TISSUE → the terminal
//               counter: Summer 2027 (story flag trip:2027 — tripYear flips
//               here and only here) → Chapter 7 (the frontier's stand-in)
//
// The boot's rules while injuryStage is 'boot' (outside a dream): stamina
// capped (state.js reads 'c6:cap'), no running (engine + "The heel says
// no."), no flying (main.js flyBlock), no leaving town (the town-line
// trigger below), no trainer duels (main.js), WAVE / GRIT / SPEED greyed in
// battle (js/game/comeback.js battleExtras + seatedMoves). The boot sprite
// is state's (youssef_boot); a dream lifts all of it (ui.dream).
//
// Flags (story.flags): c6:start c6:day (index into DAYS) c6:eve (the day's
// errand is done, home for the night) c6:home c6:fridge0 c6:hoop c6:board
// c6:ace c6:chess c6:tri c6:jog ('yes' | 'no') c6:physio1 c6:physio2
// c6:physio3 c6:cap (60/80/100) c6:boot_off c6:photo c6:dreams (bitmask)
// c6:dreaming (dream id while inside one) c6:ball c6:sami c6:rebook trip:2027
// ═══════════════════════════════════════════════

import { CH6_TEXT as T, CH6_STEPS as S, CH6_LABELS as L, CH6_CARDS as CARDS, CH6_DREAM_RUN as DR } from '../../data/story/ch6.js';
import { CH2_TEXT } from '../../data/story/ch2.js';
import {
  DAYS, dayAt, dayIndex, dayDone, nextDay, dreamOf, dreamDone, withDream, allDreams, presetOf, PHYSIO_CAPS,
  OTTAWA_BOUNDS, onTownLine, backInside,
} from '../game/comeback.js';
import { DREAMS, NEWYORK_DREAM, isDreamMap } from '../game/dreams.js';
import { MAGNET_MOVES, QUEST_MOVES } from '../../data/magnets.js';
import { play, at } from './kit.js';
import { sandstormTrigger } from './ch4.js';

const inCh6 = (c) => c.story.currentId === 'ch6';
const f = (c, k) => !!c.flag(k);
const dayN = (c) => Math.max(0, Math.min(DAYS.length - 1, Math.floor(Number(c.flag('c6:day')) || 0)));
const today = (c) => dayAt(dayN(c));
const is = (c, id) => inCh6(c) && today(c).id === id;
const eve = (c) => f(c, 'c6:eve');
const booted = (c) => c.state.injuryStage === 'boot';
const dreaming = (c) => (inCh6(c) && typeof c.flag('c6:dreaming') === 'string' ? c.flag('c6:dreaming') : null);
const mask = (c) => Number(c.flag('c6:dreams')) || 0;
const dreamDue = (c) => { const d = dreamOf(dayN(c)); return d && !dreamDone(mask(c), d) ? d : null; };
const flagFn = (c) => (k) => c.flag(k);

export const CH6_SPOTS = {
  clinic: { x: 141, y: 81, dir: 'right' },   // world.clinicSpawn, facing Dr. Sami
  sami: { x: 142, y: 81 },
  houseDoor: { x: 133, y: 71 },              // the doorstep
  bedside: { x: 2, y: 3, dir: 'down' },      // the house: beside the bed
  homeIn: { x: 5, y: 6, dir: 'up' },         // just inside the door
  fridge: { x: 10, y: 3 },                   // in front of the fridge
  table: { x: 2, y: 6 },                     // in front of the kitchen table
  aceDoor: { x: 6, y: 6 },                   // Tower Ace on the doormat
  aceTable: { x: 3, y: 5 },                  // Ace at the table
  lab: { x: 134, y: 75 },                    // beside the Lab Mate
  jogger: { x: 138, y: 77 },                 // on the way to the clinic, Week 6
  photo: { x: 139, y: 67 },                  // Parliament Hill
  agent: { x: 144, y: 77 },                  // the terminal doors
  hoop: { x0: 131, y0: 72, x1: 134, y1: 72 }, // the driveway in front of the hoop
};
const P = CH6_SPOTS;
const HOME_REST = { map: 'house', x: P.bedside.x, y: P.bedside.y, dir: 'down', town: 'ottawa' };

// ── The mood of the moment, from the flags: music, pace, the fridge's glow, the dream ──
export function comebackMood(c) {
  const live = inCh6(c);
  const d = dreaming(c);
  const firstWalk = live && f(c, 'c6:start') && dayN(c) === 0 && !f(c, 'c6:home');
  let music = null;
  if (d) music = DREAMS[d]?.music || null;
  else if (live && dayN(c) === 0) music = 'SILENT'; // Week 0: no music, only the boot
  return {
    music,
    pace: firstWalk && c.state.map === 'world' ? 900 : 0,
    stepSound: firstWalk && c.state.map === 'world' ? 'thud' : null,
    fridge: live && !d && eve(c) && !!dreamDue(c),
    dream: d && c.state.map === DREAMS[d]?.map ? d : null,
  };
}
function applyMood(ui, c) {
  const m = comebackMood(c);
  ui.music?.(m.music);
  ui.pace?.(m.pace, m.stepSound);
  ui.dream?.(m.dream);
  ui.decor?.({ fridge: m.fridge, ball: m.dream === 'newyork' && !f(c, 'c6:ball') });
}
const scene = (c, fn) => play(c, async (ui) => { applyMood(ui, c); try { await fn(ui, c); } finally { applyMood(ui, c); } });
const learned = (id) => (QUEST_MOVES[id] || MAGNET_MOVES[id])?.label || id.replace(/_/g, ' ').toUpperCase();

// ── Days ──
async function startDay(ui, c, n, { card = true, line = null } = {}) {
  c.setFlag('c6:day', n);
  const d = dayAt(n);
  c.setFlag('c6:eve', !!d.night);
  await ui.goto('house', P.bedside.x, P.bedside.y, P.bedside.dir);
  ui.heal?.({ quiet: true });
  applyMood(ui, c);
  if (line) await ui.say(line);
  if (card) await ui.card(CARDS[d.id]);
  if (d.id === 'w2') await ui.say(T.w2wake);
  if (d.id === 'w13') await ui.say(T.w13);
}

/** The day's errand is done: cut to the evening at home. */
async function evening(ui, c) {
  c.setFlag('c6:eve', true);
  await ui.say(T.evening);
  if (c.state.map !== 'house') await ui.goto('house', P.homeIn.x, P.homeIn.y, 'up');
  applyMood(ui, c);
}

async function bedScene(ui, c) {
  if (!eve(c)) { await ui.say(T.bedEarly); return; }
  if (dayN(c) === 0 && !f(c, 'c6:fridge0')) { await ui.say(T.bedEarly); return; }
  if (dreamDue(c)) { await ui.say(T.bedFridge); return; }
  await ui.say(T.sleep);
  await ui.wake?.();
  const n = nextDay(dayN(c), flagFn(c));
  await startDay(ui, c, n, { line: dayAt(n).id === 'w0b' ? T.sixDays : null });
}

// ── Week 0 ──
async function startScene(ui, c, resumed = false) {
  if (f(c, 'c6:start')) return;
  const pos = c.state.data?.pos || {};
  if (c.state.map !== 'world' || Math.abs((pos.x ?? 0) - P.clinic.x) + Math.abs((pos.y ?? 0) - P.clinic.y) > 3) {
    await ui.goto('world', P.clinic.x, P.clinic.y, P.clinic.dir);
  }
  ui.respawn(HOME_REST);
  c.setFlag('c6:day', 0);
  c.setFlag('c6:start');
  applyMood(ui, c);
  // a save from the end of Phase 4a already stood here: it never saw the chapter's banner
  if (resumed) await ui.banner('ch6');
  await ui.say(T.plan);
  await ui.card(CARDS.w0);
  await ui.say(T.walkHome);
}

async function homeScene(ui, c) {
  if (f(c, 'c6:home')) return;
  await ui.say(T.homeRest);
  ui.heal?.();
  ui.comeback?.('rehab_rest');
  c.setFlag('c6:home');
  c.setFlag('c6:eve', true);
  applyMood(ui, c);
}

async function fridgeScene(ui, c) {
  const due = eve(c) ? dreamDue(c) : null;
  if (due) { await dreamScene(ui, c, due); return; }
  if (dayN(c) === 0 && f(c, 'c6:home') && !f(c, 'c6:fridge0')) {
    await ui.say(T.fridge);
    c.setFlag('c6:fridge0');
    return;
  }
  await ui.say(T.fridgeDay);
  await ui.fridge?.();
}

async function boardScene(ui, c) {
  if (!is(c, 'w0b') || f(c, 'c6:board')) { await ui.say(T.terminalIdle); return; }
  await ui.say(T.board);
  c.setFlag('c6:board');
  await evening(ui, c);
}

// ── Week 2 ──
async function aceScene(ui, c) {
  if (!f(c, 'c6:ace')) {
    await ui.say(T.acePorch);
    await ui.say(T.ace);
    await ui.say(T.aceBoard);
    c.setFlag('c6:ace');
    ui.refresh?.();
    return;
  }
  await chessScene(ui, c);
}

async function chessScene(ui, c) {
  if (f(c, 'c6:chess')) { await ui.say(T.tableIdle); return; }
  if (!f(c, 'c6:ace')) { await ui.say(T.tableIdle); return; }
  if (!f(c, 'c6:chess_set')) { await ui.say(T.chessSet); c.setFlag('c6:chess_set'); }
  if (await ui.ask(T.chessAsk, T.chessChoices) !== 0) { await ui.say(T.chessLater); return; }
  ui.respawn(HOME_REST);
  if (await ui.fight('ace_chess') !== 'won') return;
  c.setFlag('c6:chess');
  await ui.say(T.aceLeaves);
  await evening(ui, c);
}

// ── Week 4 ──
async function labScene(ui, c) {
  if (!is(c, 'w4') || f(c, 'c6:tri')) { await ui.say(T.labIdle); return; }
  if (!f(c, 'c6:lab')) { await ui.say(T.labHello); c.setFlag('c6:lab'); }
  await ui.say(T.labBoard);
  if (await ui.ask(T.labAsk, T.labChoices) !== 0) { await ui.say(T.labLater); return; }
  const r = await ui.minigame('delaunay');
  if (!r?.won) { await ui.say(T.labLater); return; }
  await ui.say(T.labSolved);
  ui.learn('tight_bound');
  await ui.say(T.learned(learned('tight_bound')));
  await ui.say(T.labAfter);
  c.setFlag('c6:tri');
  await evening(ui, c);
}

// ── Weeks 6 / 8 / 10: physio ──
const PHYSIO = [
  { flag: 'c6:physio1', day: ['w6', 'w7'], game: 'heelraise', intro: 'physio1', pass: 'physio1Pass', cap: PHYSIO_CAPS.physio1, move: 'heel_drop' },
  { flag: 'c6:physio2', day: ['w8'], game: 'balance', intro: 'physio2', pass: 'physio2Pass', cap: PHYSIO_CAPS.physio2, move: 'patience' },
  { flag: 'c6:physio3', day: ['w10'], game: 'eccentric', intro: 'physio3', pass: 'physio3Pass', cap: PHYSIO_CAPS.physio3, move: null },
];
const physioToday = (c) => PHYSIO.find((p) => p.day.includes(today(c).id) && !f(c, p.flag)) || null;

async function clinicScene(ui, c) {
  if (is(c, 'w14')) { await testScene(ui, c); return; }
  const p = physioToday(c);
  if (!p || eve(c)) {
    await ui.say(booted(c) ? T.clinicIdle : f(c, 'c6:sami') ? T.cleared : T.grudge);
    return;
  }
  if (today(c).id === 'w7' && !f(c, 'c6:setback')) { await ui.say(T.setback); c.setFlag('c6:setback'); }
  await ui.say(T[today(c).id === 'w7' && T[`${p.intro}Late`] ? `${p.intro}Late` : p.intro]);
  if (await ui.ask(T.physioAsk, T.physioChoices) !== 0) { await ui.say(T.physioLater); return; }
  ui.music?.('15:physio'); // music: no beat under physio, quiet strings until control returns
  let r;
  try { r = await ui.minigame(p.game); } finally { ui.music?.(null); }
  if (!r?.won) { await ui.say(T.physioLater); return; }
  await ui.say(T[p.pass]);
  c.setFlag('c6:cap', p.cap);
  if (p.move) { ui.learn(p.move); await ui.say(T.learned(learned(p.move))); }
  c.setFlag(p.flag);
  ui.heal?.(); // the new cap, filled
  if (p.flag === 'c6:physio3') { await bootOffScene(ui, c); return; }
  await evening(ui, c);
}

async function bootOffScene(ui, c) {
  ui.bootOff?.();
  c.setFlag('c6:boot_off');
  applyMood(ui, c);
  await ui.say(T.bootOff);
}

async function jogScene(ui, c) {
  if (c.flag('c6:jog')) return;
  if (await ui.ask(T.jogger[0], T.jogChoices) === 0) {
    c.setFlag('c6:jog', 'yes');
    await ui.say(T.jogYes);
    await evening(ui, c);
    return;
  }
  c.setFlag('c6:jog', 'no');
  await ui.say(T.jogNo);
  ui.refresh?.();
}

async function photoScene(ui, c) {
  if (!is(c, 'w10') || !f(c, 'c6:boot_off') || f(c, 'c6:photo')) return;
  await ui.photo('photo_ottawa');
  c.setFlag('c6:photo');
  await evening(ui, c);
}

// ── Week 14 ──
async function testScene(ui, c) {
  if (f(c, 'c6:sami')) { await ui.say(T.cleared); return; }
  if (!f(c, 'c6:w14')) { await ui.say(T.w14); c.setFlag('c6:w14'); }
  if (await ui.ask(T.testAsk, T.testChoices) !== 0) { await ui.say(T.physioLater); return; }
  ui.respawn(HOME_REST);
  if (await ui.fight('dr_sami') !== 'won') return;
  await ui.say(T.testWon.slice(1));
  ui.learn('scar_tissue');
  await ui.say(T.learned('SCAR TISSUE'));
  c.setFlag('c6:sami');
}

async function rebookScene(ui, c) {
  if (f(c, 'c6:rebook')) return;
  if (!f(c, 'c6:sami')) { await ui.say(T.terminalIdle); return; }
  if (!f(c, 'c6:agent')) { await ui.say(T.agentUniform); c.setFlag('c6:agent'); }
  await ui.say(T.agent);
  if (await ui.ask(T.rebookAsk, T.rebookChoices) !== 0) { await ui.say(T.rebookLater); return; }
  ui.music?.('16'); // music: 16 · Window Seat, from the yellowed pass
  await ui.say(T.yellowed);
  c.setFlag('trip:2027'); // the trip becomes 2027 here, and only here
  ui.comeback?.('rebook_2027');
  await ui.say(T.reissued);
  c.setFlag('c6:rebook'); // the last step: Chapter 7's stand-in takes over
}

// ── The dreams ──
async function dreamScene(ui, c, id) {
  const d = DREAMS[id];
  if (!d) return;
  c.setFlag('c6:dreaming', id);
  c.setFlag('c6:ball', false);
  ui.decor?.({ reset: true });
  ui.dream?.(id); // before the move: the arrival's zone banner must already know it's a dream
  await ui.goto(d.map, d.start.x, d.start.y, d.start.dir);
  applyMood(ui, c);
  ui.atmosphere(d.preset);
  await ui.say(T.dreams[id].arrive);
  if (d.kind === 'run') await ui.run(d.spec, DR[id]);
  else if (d.kind === 'bridges') await ui.bridges(d.spec, DR[id]);
  else return; // a walking dream ends at its own trigger (New York: walking up to Fate)
  await wakeScene(ui, c, id);
}

async function wakeScene(ui, c, id) {
  ui.music?.('SILENT'); // music: every dream path cut in 60 ms at wake onset; 15 only at the bedside
  c.setFlag('c6:dreams', withDream(mask(c), id));
  c.setFlag('c6:dreaming', false);
  ui.dream?.(null);
  ui.atmosphere(null);
  try { await ui.wake?.(); } finally { ui.music?.(null); }
  const n = nextDay(dayN(c), flagFn(c));
  await startDay(ui, c, n, { card: false });
  await ui.say(T.dreams[id].wake);
  if (id === 'newyork' && allDreams(mask(c)) && !c.state.learnedMoveIds?.includes?.('lucid')) {
    ui.learn('lucid');
    await ui.say(T.learned('LUCID'));
  }
  await ui.card(CARDS[dayAt(n).id]);
  if (dayAt(n).id === 'w2') await ui.say(T.w2wake);
}

async function ballScene(ui, c) {
  if (f(c, 'c6:ball')) return;
  c.setFlag('c6:ball');
  ui.sound?.('bump');
  applyMood(ui, c);
}

// ── The town line (the boot's leash) ──
async function leashScene(ui, c) {
  const pos = c.state.data?.pos || {};
  const b = backInside(pos.x ?? P.houseDoor.x, pos.y ?? P.houseDoor.y);
  await ui.say(T.leave);
  ui.place?.(b.x, b.y);
}

const OTTAWA_AREA = { map: 'world', x0: OTTAWA_BOUNDS.x0 - 30, y0: OTTAWA_BOUNDS.y0 - 20, x1: OTTAWA_BOUNDS.x1 + 30, y1: OTTAWA_BOUNDS.y1 + 20 };
const seasonArea = (preset) => ({ id: `c6_${preset}`, ...OTTAWA_AREA, atmosphere: preset, when: (c) => inCh6(c) && presetOf(dayN(c)) === preset });

export default {
  id: 'ch6',
  opens: [],

  // one step per week (each ends when that day is over: going to bed moves the day on)
  steps: [
    ...['w0', 'w0b', 'w2', 'w4', 'w6', 'w8', 'w10', 'w13'].map((id) => ({
      id, label: S[id], target: null,
      done: (c) => dayN(c) > dayIndex(id),
    })),
    { id: 'w14', label: S.w14, target: at(P.clinic.x, P.clinic.y), done: (c) => f(c, 'c6:sami') },
    { id: 'rebook', label: S.rebook, target: at(P.agent.x + 1, P.agent.y), done: (c) => f(c, 'c6:rebook') },
  ],

  /** What the HUD names right now: one thing, always reachable. */
  tracker(c) {
    if (!inCh6(c)) return null;
    const map = c.state.map;
    const home = map === 'house';
    const d = dreaming(c);
    if (d === 'newyork') return f(c, 'c6:ball') ? { text: L.fate, target: at(NEWYORK_DREAM.fate.x + 1, NEWYORK_DREAM.fate.y, 'arena') } : { text: L.ball, target: at(NEWYORK_DREAM.ball.x, NEWYORK_DREAM.ball.y, 'arena') };
    if (d) return { text: { coxbay: L.bonfire, hopewell: L.car, amsterdam: L.bridges, tangier: L.gate }[d], target: null };
    const day = today(c).id;
    const door = home ? at(5, 6, 'house') : at(P.houseDoor.x, P.houseDoor.y);
    if (eve(c) || day === 'w13') {
      if (!home) return { text: L.home, target: door };
      if (dreamDue(c) || (day === 'w0' && !f(c, 'c6:fridge0'))) return { text: L.fridge, target: at(P.fridge.x, P.fridge.y, 'house') };
      return { text: L.bed, target: at(P.bedside.x, P.bedside.y, 'house') };
    }
    const out = (text, target) => ({ text, target: home ? at(5, 6, 'house') : target });
    switch (day) {
      case 'w0': return { text: L.home, target: door };
      case 'w0b': return out(L.board, at(147, 77));
      case 'w2':
        if (!f(c, 'c6:ace')) return { text: L.door, target: home ? at(P.aceDoor.x, P.aceDoor.y - 1, 'house') : door };
        return { text: L.table, target: home ? at(P.table.x, P.table.y, 'house') : door };
      case 'w4': return out(L.lab, at(P.lab.x, P.lab.y));
      case 'w6': case 'w7': case 'w8': return out(L.clinic, at(P.clinic.x, P.clinic.y));
      case 'w10': return f(c, 'c6:boot_off') ? out(L.photo, at(P.photo.x, P.photo.y)) : out(L.clinic, at(P.clinic.x, P.clinic.y));
      case 'w14': return f(c, 'c6:sami') ? out(L.counter, at(P.agent.x + 1, P.agent.y)) : out(L.test, at(P.clinic.x, P.clinic.y));
      default: return null;
    }
  },

  actors: [
    { id: 'c6_ace', map: 'house', ...P.aceDoor, dir: 'up', look: 'duelist_ace', name: 'TOWER ACE', when: (c) => is(c, 'w2') && !f(c, 'c6:ace') },
    { id: 'c6_ace_table', map: 'house', ...P.aceTable, dir: 'left', look: 'duelist_ace', name: 'TOWER ACE', when: (c) => is(c, 'w2') && f(c, 'c6:ace') && !f(c, 'c6:chess') },
    { id: 'c6_jogger', map: 'world', ...P.jogger, dir: 'left', look: 'jogger', name: 'JOGGER', when: (c) => is(c, 'w6') && !c.flag('c6:jog') && !f(c, 'c6:physio1') && !eve(c) },
    { id: 'c6_agent', map: 'world', ...P.agent, dir: 'right', look: 'gate_agent', name: 'GATE AGENT', when: (c) => inCh6(c) && f(c, 'c6:sami') && !f(c, 'c6:rebook') },
    // Dream 5: Fate under the basket, still
    { id: 'c6_fate', map: 'arena', ...NEWYORK_DREAM.fate, dir: 'right', look: 'fate', name: 'RIVAL FATE', still: true, when: (c) => dreaming(c) === 'newyork' },
  ],

  areas: [
    // the season over Ottawa (the dreams and the house have their own light)
    ...['ottawa_late_summer', 'ottawa_leaves', 'ottawa_bare', 'ottawa_snow', 'ottawa_thaw', 'ottawa_tulips'].map(seasonArea),
    { id: 'c6_night', map: 'house', x0: 0, y0: 0, x1: 11, y1: 8, atmosphere: 'house_night', when: (c) => inCh6(c) && eve(c) && !dreaming(c) },
    // Dream 5: the empty arena, dark but for Fate's basket and the ball
    { id: 'c6_dark_court', map: 'arena', x0: 0, y0: 0, x1: 33, y1: 25, atmosphere: 'dream_newyork',
      visibility: { mode: 'dark', density: 0.92, sight: 2, fixedSight: true, lights: [{ id: 'basket', kind: 'point', x: NEWYORK_DREAM.fate.x, y: NEWYORK_DREAM.fate.y, r: 2.5, color: 'rgba(255,244,214,0.85)' }] },
      when: (c) => dreaming(c) === 'newyork' },
  ],

  triggers: [
    sandstormTrigger('c6_sandstorm', inCh6),
    // the boot's leash: the town line turns you round
    { id: 'c6_leash', map: 'world', x0: OTTAWA_BOUNDS.x0 - 1, y0: OTTAWA_BOUNDS.y0 - 1, x1: OTTAWA_BOUNDS.x1 + 1, y1: OTTAWA_BOUNDS.y1 + 1,
      tiles: (x, y) => onTownLine(x, y), when: (c) => inCh6(c) && booted(c), run: (c) => scene(c, leashScene) },
    // the driveway hoop: two words, once
    { id: 'c6_hoop', map: 'world', ...P.hoop, once: true, when: (c) => inCh6(c) && booted(c) && dayN(c) >= 1, run: (c) => scene(c, (ui) => ui.say(T.hoop)) },
    // Week 10: the first photo since New York
    { id: 'c6_photo', map: 'world', x0: P.photo.x, y0: P.photo.y, x1: P.photo.x, y1: P.photo.y,
      when: (c) => is(c, 'w10') && f(c, 'c6:boot_off') && !f(c, 'c6:photo'), run: (c) => scene(c, photoScene) },
    // Dream 5: the ball at your feet, then Fate
    { id: 'c6_ball', map: 'arena', x0: NEWYORK_DREAM.ball.x, y0: NEWYORK_DREAM.ball.y, x1: NEWYORK_DREAM.ball.x, y1: NEWYORK_DREAM.ball.y,
      when: (c) => dreaming(c) === 'newyork' && !f(c, 'c6:ball'), run: (c) => scene(c, ballScene) },
    { id: 'c6_fate_near', map: 'arena', ...NEWYORK_DREAM.near,
      when: (c) => dreaming(c) === 'newyork' && f(c, 'c6:ball'), run: (c) => scene(c, (ui) => wakeScene(ui, c, 'newyork')) },
  ],

  // Chapter 5's last beat hands straight over (the clinic, the boot)
  onStart: (c) => scene(c, startScene),

  // A reload: an end-of-Phase-4a save starts the chapter here; inside a dream,
  // the dream starts again from its first tile; otherwise the mood comes back
  onResume(c) {
    if (!inCh6(c)) return null;
    if (!f(c, 'c6:start')) return scene(c, (ui) => startScene(ui, c, true));
    const d = dreaming(c);
    if (d) return scene(c, (ui) => dreamScene(ui, c, d));
    if (isDreamMap(c.state.map)) return scene(c, (ui) => ui.goto('house', P.bedside.x, P.bedside.y, P.bedside.dir));
    if (is(c, 'w0') && f(c, 'c6:home') === false && c.state.map === 'house') return scene(c, homeScene);
    return scene(c, async () => {});
  },

  hooks: {
    actor(c, a) {
      if (!inCh6(c)) return false;
      if (a.id === 'c6_ace' || a.id === 'c6_ace_table') return scene(c, aceScene);
      if (a.id === 'c6_jogger') return scene(c, jogScene);
      if (a.id === 'c6_agent') return scene(c, rebookScene);
      if (a.id === 'c6_fate') return f(c, 'c6:ball') ? scene(c, (ui) => wakeScene(ui, c, 'newyork')) : scene(c, async () => {});
      return false;
    },
    prop(c, ref) {
      if (!inCh6(c)) return false;
      if (ref.id === 'fridge') return scene(c, fridgeScene);
      if (ref.id === 'table') {
        if (is(c, 'w2') && f(c, 'c6:ace') && !f(c, 'c6:chess')) return scene(c, chessScene);
        return scene(c, (ui) => ui.say(f(c, 'c6:chess') ? T.passIdle : T.tableIdle));
      }
      if (ref.id === 'hoop' && booted(c)) return scene(c, (ui) => ui.say(T.hoop));
      return false;
    },
    rest(c, stop) {
      if (!inCh6(c) || stop?.map !== 'house') return false;
      return scene(c, bedScene);
    },
    building(c, b) {
      if (!inCh6(c)) return false;
      if (b.action === 'clinic') return scene(c, clinicScene);
      if (b.action === 'terminal') return f(c, 'c6:sami') ? scene(c, rebookScene) : scene(c, boardScene);
      if (b.action === 'uottawa') return scene(c, labScene);
      // the house from outside: in through the door (never the legacy couch scene)
      if (b.action === 'house') {
        return scene(c, async (ui) => {
          await ui.goto('house', P.homeIn.x, P.homeIn.y, 'up');
          applyMood(ui, c);
          if (is(c, 'w0') && !f(c, 'c6:home')) await homeScene(ui, c);
        });
      }
      if (b.door === 'arena') return scene(c, (ui) => ui.say(T.arena));
      return false;
    },
    door(c, ref) {
      if (!inCh6(c)) return false;
      if (dreaming(c)) return scene(c, async () => {}); // a dream has no doors
      if (ref.door === 'house' && is(c, 'w0') && !f(c, 'c6:home')) {
        return scene(c, async (ui) => { await ui.goto('house', P.homeIn.x, P.homeIn.y, 'up'); applyMood(ui, c); await homeScene(ui, c); });
      }
      if (ref.to?.map === 'world' && c.state.map === 'house' && (eve(c) || today(c).night)) return scene(c, (ui) => ui.say(T.night));
      if (ref.door === 'arena') return scene(c, (ui) => ui.say(T.arena));
      return false;
    },
    npc(c, npc) {
      if (!inCh6(c)) return false;
      if (npc.id === 'physio') return scene(c, clinicScene);
      if (npc.id === 'graph_colleague') return scene(c, labScene);
      if (npc.id === 'ferry') return scene(c, (ui) => ui.say(CH2_TEXT.ferryClosed));
      return false;
    },
  },
};
