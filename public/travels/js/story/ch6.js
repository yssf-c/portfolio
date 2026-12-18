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
import { hold, look, back, framed, toward, night } from './direct.js';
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
  tableTop: { x: 2, y: 5 },                  // the kitchen table itself (house prop 'table')
  aceDoor: { x: 6, y: 6 },                   // just inside the door
  acePorch: { x: 6, y: 7 },                  // Tower Ace on the doormat, in the doorway
  aceOut: { x: 6, y: 8 },                    // outside the door, at the knock
  aceTable: { x: 3, y: 5 },                  // Ace at the table
  lab: { x: 134, y: 75 },                    // beside the Lab Mate
  jogger: { x: 138, y: 77 },                 // on the way to the clinic, Week 6
  photo: { x: 139, y: 67 },                  // Parliament Hill
  agent: { x: 144, y: 77 },                  // the terminal doors
  counter: { x: 144.55, y: 77.3 },           // the pass, slid across between them (hand height)
  terminal: { x: 147, y: 75 },               // the terminal's face (the departures board)
  board: { x: 147, y: 75 },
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
// A day ends the way a film cuts time: lights out, the frame to black, the
// night passes in the dark (the move, the season, the music land under it),
// and the next morning fades up slowly at the bedside — never an iris on the
// spot Youssef is already standing on.
function setDay(c, n) {
  c.setFlag('c6:day', n);
  c.setFlag('c6:eve', !!dayAt(n).night);
}
/** The night passes: dawn of day n at the bedside (a line can play on the black). */
async function toDay(ui, c, n, { line = null, out = 900, dark = 600, inn = 1500 } = {}) {
  ui.music?.('SILENT'); // the room goes quiet with the lamp
  await night(ui, async () => {
    setDay(c, n);
    await ui.goto('house', P.bedside.x, P.bedside.y, P.bedside.dir);
    ui.heal?.({ quiet: true });
    ui.refresh?.(); // the morning light (and the season outside) land in the dark
    applyMood(ui, c);
    if (line) await ui.say(line);
  }, { out, dark, in: inn });
}
/** The morning: the week's card, then whatever the day opens with. */
async function dawn(ui, c, n, { card = true } = {}) {
  const d = dayAt(n);
  if (card) await ui.card(CARDS[d.id]);
  if (d.id === 'w2') await knockScene(ui, c);
  if (d.id === 'w13') { await hold(ui, 500); await ui.say(T.w13); }
}

/** The day's errand is done: the light goes, and it is evening at home. */
async function evening(ui, c) {
  await hold(ui, 400);
  await ui.say(T.evening);
  await night(ui, async () => {
    c.setFlag('c6:eve', true);
    if (c.state.map !== 'house') await ui.goto('house', P.homeIn.x, P.homeIn.y, 'up');
    ui.refresh?.(); // the lamp on, the dark outside the window
    applyMood(ui, c);
  }, { out: 700, dark: 350, in: 1000 });
  ui.sound?.('tick'); // the lamp's switch
}

async function bedScene(ui, c) {
  if (!eve(c)) { await ui.say(T.bedEarly); return; }
  if (dayN(c) === 0 && !f(c, 'c6:fridge0')) { await ui.say(T.bedEarly); return; }
  if (dreamDue(c)) {
    // the fridge hums across the dark room: the camera finds it first
    await framed(ui, async () => { await look(ui, P.fridge.x, P.fridge.y, 900); await hold(ui, 350); await ui.say(T.bedFridge); });
    return;
  }
  toward(ui, c, P.bedside.x, P.bedside.y - 1);
  await ui.say(T.sleep);
  const n = nextDay(dayN(c), flagFn(c));
  await toDay(ui, c, n, { line: dayAt(n).id === 'w0b' ? T.sixDays : null });
  await dawn(ui, c, n);
}

// ── Week 0 ──
// The clinic: Dr. Sami's plan in three lines, the camera showing the way the
// plan goes (the terminal), then the way home; the WEEK 0 card; and the walk
// itself is the player's — every step at the boot's pace, no music.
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
  await framed(ui, async () => {
    ui.face?.('player', 'right'); // Dr. Sami, at his door
    await hold(ui, 700);
    await ui.say(T.plan.slice(0, 1));
    await hold(ui, 300);
    await ui.say(T.plan.slice(1, 2));
    // "the terminal can rebook you": the camera finds it, a long way off on one leg
    await look(ui, P.terminal.x, P.terminal.y, 1300);
    await hold(ui, 250);
    await ui.say(T.plan.slice(2));
    // and home: the house at the far end of the street
    await look(ui, P.houseDoor.x, P.houseDoor.y - 1, 1700);
    await hold(ui, 900);
  }, { home: 1500 });
  await ui.card(CARDS.w0);
  ui.face?.('player', 'left');
  await hold(ui, 400);
  await ui.say(T.walkHome);
}

// Through the door at last: a beat on the threshold, the flights cancelled one
// by one, the phone; then the afternoon goes by in the dark and it is evening,
// Youssef by the bed, foot up.
async function homeScene(ui, c) {
  if (f(c, 'c6:home')) return;
  await hold(ui, 700);
  await ui.say(T.homeRest.slice(0, 1));
  await hold(ui, 500);
  await ui.say(T.homeRest.slice(1, 2));
  await hold(ui, 1100); // the quiet after "You are."
  ui.sound?.('blip');
  await hold(ui, 260);
  ui.sound?.('blip');
  await ui.emote?.('...');
  await ui.say(T.homeRest.slice(2));
  ui.heal?.();
  ui.comeback?.('rehab_rest');
  c.setFlag('c6:home');
  await night(ui, async () => {
    c.setFlag('c6:eve', true);
    await ui.goto('house', P.bedside.x, P.bedside.y, P.bedside.dir);
    ui.refresh?.();
    applyMood(ui, c);
  }, { out: 1000, dark: 700, in: 1300 });
}

async function fridgeScene(ui, c) {
  const due = eve(c) ? dreamDue(c) : null;
  if (due) { await dreamScene(ui, c, due); return; }
  if (dayN(c) === 0 && f(c, 'c6:home') && !f(c, 'c6:fridge0')) {
    // sixteen magnets, seven outlines: a held look before the line
    await framed(ui, async () => {
      await look(ui, P.fridge.x, P.fridge.y - 0.5, 700);
      await hold(ui, 900);
      await ui.say(T.fridge);
      await hold(ui, 500);
    });
    c.setFlag('c6:fridge0');
    return;
  }
  await ui.say(T.fridgeDay);
  await ui.fridge?.();
}

// Six days later: the board flips, and the camera holds on PARIS (DEPARTED)
// long enough to read it twice.
async function boardScene(ui, c) {
  if (!is(c, 'w0b') || f(c, 'c6:board')) { await ui.say(T.terminalIdle); return; }
  await framed(ui, async () => {
    ui.face?.('player', 'up');
    await look(ui, P.board.x, P.board.y, 900);
    for (let i = 0; i < 4; i++) { ui.sound?.('tick'); await hold(ui, 140 + i * 60); }
    await hold(ui, 500);
    await ui.say(T.board);
    await hold(ui, 1200); // nobody says anything
  });
  c.setFlag('c6:board');
  await evening(ui, c);
}

// ── Week 2 ──
// The knock: two raps, the camera to the door, and Ace steps in off the
// porch onto the mat (he walks in; he never pops in). Control comes back:
// the player crosses the room to him.
async function knockScene(ui, c) {
  if (f(c, 'c6:ace') || f(c, 'c6:ace_in')) return;
  await ui.say(T.w2wake.slice(0, 1));
  await hold(ui, 600);
  ui.sound?.('bump');
  await hold(ui, 260);
  ui.sound?.('bump');
  await hold(ui, 300);
  await framed(ui, async () => {
    toward(ui, c, P.acePorch.x, P.acePorch.y);
    await ui.say(T.w2wake.slice(1));
    await look(ui, P.acePorch.x, P.acePorch.y - 1, 800);
    c.setFlag('c6:knock'); // Ace, outside the door
    ui.refresh?.();
    await hold(ui, 250);
    await ui.walk?.('c6_ace', ['up'], { ms: 420 });
    c.setFlag('c6:ace_in'); // on the mat, in the doorway
    ui.refresh?.();
    await hold(ui, 500);
  }, { home: 800 });
}

async function aceScene(ui, c) {
  if (!f(c, 'c6:ace')) {
    await ui.say(T.acePorch);
    await hold(ui, 350);
    await ui.say(T.ace);
    await hold(ui, 600);
    await ui.say(T.aceBoard);
    // he crosses to the kitchen table and sits; the camera goes with him
    await framed(ui, async () => {
      const walk = ui.walk?.('c6_ace', ['up', 'left', 'left', 'left', 'up'], { ms: 330 });
      await look(ui, P.aceTable.x + 0.5, P.aceTable.y, 1300);
      await walk;
      c.setFlag('c6:ace');
      ui.refresh?.();
      ui.face?.('c6_ace_table', 'left');
      await hold(ui, 450);
    }, { home: 700 });
    toward(ui, c, P.aceTable.x, P.aceTable.y);
    return;
  }
  await chessScene(ui, c);
}

async function chessScene(ui, c) {
  if (f(c, 'c6:chess')) { await ui.say(T.tableIdle); return; }
  if (!f(c, 'c6:ace')) { await ui.say(T.tableIdle); return; }
  if (!f(c, 'c6:chess_set')) {
    toward(ui, c, P.table.x, P.table.y - 1);
    await hold(ui, 300);
    await ui.say(T.chessSet);
    c.setFlag('c6:chess_set');
  }
  if (await ui.ask(T.chessAsk, T.chessChoices) !== 0) { await ui.say(T.chessLater); return; }
  ui.respawn(HOME_REST);
  ui.face?.('c6_ace_table', 'left');
  await hold(ui, 250);
  if (await ui.fight('ace_chess') !== 'won') return;
  c.setFlag('c6:chess');
  // he gets up, leaves the pass on the table, and lets himself out
  await framed(ui, async () => {
    await hold(ui, 600);
    const walk = ui.walk?.('c6_ace_table', ['right', 'right', 'down', 'right', 'down'], { ms: 360, hide: true });
    await ui.say(T.aceLeaves);
    await walk;
    ui.sound?.('bump');
    await hold(ui, 700);
  });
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

/** Dr. Sami at the clinic door: Youssef turns to him, a beat, the line. */
async function samiBeat(ui, c, lines) {
  toward(ui, c, P.sami.x, P.sami.y);
  await hold(ui, 350);
  await ui.say(lines);
}

async function clinicScene(ui, c) {
  if (is(c, 'w14')) { await testScene(ui, c); return; }
  const p = physioToday(c);
  if (!p || eve(c)) {
    await ui.say(booted(c) ? T.clinicIdle : f(c, 'c6:sami') ? T.cleared : T.grudge);
    return;
  }
  // the lead-in: the bars, Sami framed with Youssef, the week's one line
  const go = await framed(ui, async () => {
    await look(ui, (P.clinic.x + P.sami.x) / 2, P.clinic.y - 0.5, 600);
    if (today(c).id === 'w7' && !f(c, 'c6:setback')) { await samiBeat(ui, c, T.setback); c.setFlag('c6:setback'); await hold(ui, 500); }
    await samiBeat(ui, c, T[today(c).id === 'w7' && T[`${p.intro}Late`] ? `${p.intro}Late` : p.intro]);
    return await ui.ask(T.physioAsk, T.physioChoices) === 0;
  }, { home: 400 });
  if (!go) { await ui.say(T.physioLater); return; }
  ui.music?.('15:physio'); // music: no beat under physio, quiet strings until control returns
  let r;
  try { r = await ui.minigame(p.game); } finally { ui.music?.(null); }
  if (!r?.won) { await ui.say(T.physioLater); return; }
  await hold(ui, 400);
  await ui.say(T[p.pass]);
  c.setFlag('c6:cap', p.cap);
  if (p.move) { ui.learn(p.move); await ui.say(T.learned(learned(p.move))); }
  c.setFlag(p.flag);
  ui.heal?.(); // the new cap, filled
  if (p.flag === 'c6:physio3') { await bootOffScene(ui, c); return; }
  await evening(ui, c);
}

// Week 10: the strap, a beat, the boot is off (the sprite changes in frame),
// then the camera lifts to Parliament Hill where the snow is sliding off.
async function bootOffScene(ui, c) {
  await framed(ui, async () => {
    await hold(ui, 600);
    ui.sound?.('swipe'); // the velcro
    await hold(ui, 300);
    ui.bootOff?.();
    c.setFlag('c6:boot_off');
    applyMood(ui, c);
    await hold(ui, 700);
    await ui.say(T.bootOff.slice(0, 1));
    await ui.emote?.('!');
    await look(ui, P.photo.x, P.photo.y - 3, 1800);
    await hold(ui, 500);
    await ui.say(T.bootOff.slice(1));
    await hold(ui, 400);
  }, { home: 1400 });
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
  const go = await framed(ui, async () => {
    await look(ui, (P.clinic.x + P.sami.x) / 2, P.clinic.y - 0.5, 600);
    if (!f(c, 'c6:w14')) { await samiBeat(ui, c, T.w14); c.setFlag('c6:w14'); await hold(ui, 400); }
    return await ui.ask(T.testAsk, T.testChoices) === 0;
  }, { home: 400 });
  if (!go) { await ui.say(T.physioLater); return; }
  ui.respawn(HOME_REST);
  if (await ui.fight('dr_sami') !== 'won') return;
  await hold(ui, 500);
  await ui.say(T.testWon.slice(1));
  ui.learn('scar_tissue');
  await ui.say(T.learned('SCAR TISSUE'));
  c.setFlag('c6:sami');
}

// The counter: the agent in plain blue; the question; then the music starts
// as she reaches under the counter, and the yellowed pass lies between them.
async function rebookScene(ui, c) {
  if (f(c, 'c6:rebook')) return;
  if (!f(c, 'c6:sami')) { await ui.say(T.terminalIdle); return; }
  ui.letterbox?.(true);
  try {
    toward(ui, c, P.agent.x, P.agent.y);
    ui.face?.('c6_agent', 'right');
    await look(ui, P.agent.x + 0.5, P.agent.y, 600);
    if (!f(c, 'c6:agent')) { await hold(ui, 400); await ui.say(T.agentUniform); c.setFlag('c6:agent'); }
    await ui.say(T.agent);
    if (await ui.ask(T.rebookAsk, T.rebookChoices) !== 0) { await ui.say(T.rebookLater); return; }
    ui.music?.('16'); // music: 16 · Window Seat, from the yellowed pass
    await hold(ui, 900);
    ui.decor?.({ pass: P.counter });
    ui.sound?.('swipe');
    await hold(ui, 600);
    await ui.say(T.yellowed);
    await hold(ui, 900);
    c.setFlag('trip:2027'); // the trip becomes 2027 here, and only here
    ui.comeback?.('rebook_2027');
    await ui.say(T.reissued);
    await hold(ui, 700);
    ui.decor?.({ pass: null });
  } finally {
    ui.decor?.({ pass: null });
    await back(ui, 600);
    ui.letterbox?.(false);
  }
  if (f(c, 'trip:2027')) c.setFlag('c6:rebook'); // the last step: Chapter 7's stand-in takes over
}

// ── The dreams ──
// In: the fridge glows in the dark room; Youssef reaches for the magnet; the
// frame fades slowly to black and the dream fades up out of it (no iris: a
// dream is not a doorway). Out: the dream is cut off at once (music in 60 ms,
// the frame to black fast), a held dark, and the bedroom comes up slowly.
async function dreamScene(ui, c, id) {
  const d = DREAMS[id];
  if (!d) return;
  const fresh = c.state.map === 'house';
  if (fresh) {
    // the bars stay on into the black: the HUD never blinks back between the fridge and the dream
    ui.letterbox?.(true);
    ui.face?.('player', 'up');
    await look(ui, P.fridge.x, P.fridge.y - 0.5, 800);
    await hold(ui, 900);
    ui.sound?.('blip'); // a fingertip on the magnet
    await hold(ui, 300);
  }
  c.setFlag('c6:dreaming', id);
  c.setFlag('c6:ball', false);
  try {
    await night(ui, async () => {
      ui.letterbox?.(false);
      await back(ui, 0);
      ui.decor?.({ reset: true });
      ui.dream?.(id); // before the move: the arrival's zone banner must already know it's a dream
      await ui.goto(d.map, d.start.x, d.start.y, d.start.dir);
      applyMood(ui, c);
      ui.atmosphere(d.preset);
    }, fresh ? { out: 1300, dark: 500, in: 1700 } : { out: 200, dark: 200, in: 900 });
  } finally { ui.letterbox?.(false); }
  await hold(ui, 700);
  await ui.say(T.dreams[id].arrive);
  if (d.kind === 'run') await ui.run(d.spec, DR[id]);
  else if (d.kind === 'bridges') await ui.bridges(d.spec, DR[id]);
  else return; // a walking dream ends at its own trigger (New York: walking up to Fate)
  await hold(ui, 500);
  await wakeScene(ui, c, id);
}

/** Dream 5: Youssef walks the last tiles up to Fate; they face each other; nobody speaks. */
async function fateNearScene(ui, c) {
  ui.letterbox?.(true);
  try {
    ui.face?.('player', 'left');
    await look(ui, NEWYORK_DREAM.fate.x + 1, NEWYORK_DREAM.fate.y, 900);
    await hold(ui, 1400); // the two of them, the basket light, nothing
  } finally {
    ui.letterbox?.(false);
  }
  await wakeScene(ui, c, 'newyork', { jolt: true });
}

async function wakeScene(ui, c, id, { jolt = false } = {}) {
  ui.music?.('SILENT'); // music: every dream path cut in 60 ms at wake onset; 15 only at the bedside
  if (jolt) ui.shake?.(1, 200);
  c.setFlag('c6:dreams', withDream(mask(c), id));
  const n = nextDay(dayN(c), flagFn(c));
  await night(ui, async () => {
    c.setFlag('c6:dreaming', false);
    ui.dream?.(null);
    ui.atmosphere(null);
    ui.decor?.({ reset: true });
    setDay(c, n);
    await ui.goto('house', P.bedside.x, P.bedside.y, P.bedside.dir);
    ui.heal?.({ quiet: true });
    ui.refresh?.();
    applyMood(ui, c);
  }, { out: jolt ? 120 : 320, dark: jolt ? 1200 : 800, in: 1800 });
  await hold(ui, 500);
  await ui.say(T.dreams[id].wake);
  if (id === 'newyork' && allDreams(mask(c)) && !c.state.learnedMoveIds?.includes?.('lucid')) {
    ui.learn('lucid');
    await ui.say(T.learned('LUCID'));
  }
  await dawn(ui, c, n);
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
  // he turns round and walks the step back; a dip only if the step is blocked
  if (!(await ui.guide?.(b.x, b.y))) await ui.place?.(b.x, b.y);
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
        if (!f(c, 'c6:ace')) return { text: L.door, target: home ? at(P.acePorch.x, P.acePorch.y - 1, 'house') : door };
        return { text: L.table, target: home ? at(P.table.x, P.table.y, 'house') : door };
      case 'w4': return out(L.lab, at(P.lab.x, P.lab.y));
      case 'w6': case 'w7': case 'w8': return out(L.clinic, at(P.clinic.x, P.clinic.y));
      case 'w10': return f(c, 'c6:boot_off') ? out(L.photo, at(P.photo.x, P.photo.y)) : out(L.clinic, at(P.clinic.x, P.clinic.y));
      case 'w14': return f(c, 'c6:sami') ? out(L.counter, at(P.agent.x + 1, P.agent.y)) : out(L.test, at(P.clinic.x, P.clinic.y));
      default: return null;
    }
  },

  actors: [
    // Week 2: Ace outside the door at the knock, then on the mat in the doorway
    { id: 'c6_ace', map: 'house', ...P.aceOut, dir: 'up', look: 'duelist_ace', name: 'TOWER ACE', when: (c) => is(c, 'w2') && !f(c, 'c6:ace') && f(c, 'c6:knock') && !f(c, 'c6:ace_in') },
    { id: 'c6_ace', map: 'house', ...P.acePorch, dir: 'up', look: 'duelist_ace', name: 'TOWER ACE', when: (c) => is(c, 'w2') && !f(c, 'c6:ace') && f(c, 'c6:ace_in') },
    { id: 'c6_ace_table', map: 'house', ...P.aceTable, dir: 'left', look: 'duelist_ace', name: 'TOWER ACE', when: (c) => is(c, 'w2') && f(c, 'c6:ace') && !f(c, 'c6:chess') },
    { id: 'c6_jogger', map: 'world', ...P.jogger, dir: 'left', look: 'jogger', name: 'JOGGER', when: (c) => is(c, 'w6') && !c.flag('c6:jog') && !f(c, 'c6:physio1') && !eve(c) },
    { id: 'c6_agent', map: 'world', ...P.agent, dir: 'right', look: 'gate_agent', name: 'GATE AGENT', when: (c) => inCh6(c) && f(c, 'c6:sami') && !f(c, 'c6:rebook') },
    // Dream 5: Fate under the basket, still
    { id: 'c6_fate', map: 'arena', ...NEWYORK_DREAM.fate, dir: 'right', look: 'fate', name: 'RIVAL FATE', still: true, when: (c) => dreaming(c) === 'newyork' },
  ],

  // Ace's Paris boarding pass, left on the kitchen table after the chess
  // (T.aceLeaves; the table reads T.passIdle while it lies there)
  decals: [
    { id: 'c6_pass', map: 'house', ...P.tableTop, kind: 'boarding_pass', layer: 'air', when: (c) => inCh6(c) && f(c, 'c6:chess') },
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
      when: (c) => dreaming(c) === 'newyork' && f(c, 'c6:ball'), run: (c) => scene(c, fateNearScene) },
  ],

  // Chapter 5's last beat hands straight over (the clinic, the boot)
  onStart: (c) => scene(c, startScene),

  // A reload cut off mid-beat: the save holds the errand's flag, but not what
  // the scene did after it. Finish that quietly, so nothing is left waiting
  // on a scene that already said no (the doctor's done, the fridge is dark).
  repair(c) {
    if (!inCh6(c) || dreaming(c)) return;
    // Week 10: physio 3 won, the boot still on → it comes off
    if (f(c, 'c6:physio3') && !f(c, 'c6:boot_off')) {
      if (booted(c)) c.ui?.bootOff?.();
      c.setFlag('c6:boot_off');
    }
    // the day's errand is done but the evening never came → it is evening
    if (f(c, 'c6:start') && !eve(c) && dayDone(dayN(c), flagFn(c))) c.setFlag('c6:eve', true);
    // all five dreams, woken from the last, LUCID never written
    if (allDreams(mask(c)) && !c.state.learnedMoveIds?.includes?.('lucid')) c.ui?.learn?.('lucid');
  },

  // A reload: an end-of-Phase-4a save starts the chapter here; inside a dream,
  // the dream starts again from its first tile; otherwise the mood comes back
  onResume(c) {
    if (!inCh6(c)) return null;
    if (!f(c, 'c6:start')) return scene(c, (ui) => startScene(ui, c, true));
    const d = dreaming(c);
    if (d) return scene(c, (ui) => dreamScene(ui, c, d));
    if (is(c, 'w2') && !f(c, 'c6:ace') && !f(c, 'c6:ace_in') && c.state.map === 'house') return scene(c, knockScene);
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
      if (a.id === 'c6_fate') return f(c, 'c6:ball') ? scene(c, fateNearScene) : scene(c, async () => {});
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
