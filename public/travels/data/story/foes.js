// ═══════════════════════════════════════════════
// STORY FOES — the battles the Prologue, Chapter 1
// and the Delayed interlude stage (same spec shape
// as data/foes.js; merged into FOES there).
// Every line here is script text (editor's script,
// "Lines to Protect" verbatim).
//   barks: [{ turn | hp | strong, text }] mid-battle lines (battle.js)
//   countdown: { move, turns, repeat } a move on a fixed beat
// ═══════════════════════════════════════════════

import config from '../config.js';

const TIDE_WARDEN = config.duelists.tide_warden;

export const STORY_FOES = {
  // Prologue — the Graph Lab practice bout. GRAPH: SPEED blitzes it.
  lab_mate: {
    id: 'lab_mate', name: 'LAB MATE', title: 'GRAPH LAB', type: 'GRAPH', role: 'tutorial',
    level: 3, maxHp: 67, xp: 40, sprite: 'lab_mate',
    intro: 'LAB MATE: Practice bout? Winner gets bragging rights. Loser brings croissants.',
    victoryLine: 'LAB MATE: Q.E.D. Clean proof! Now go collect data. And bring croissants.',
    defeatLine: 'LAB MATE: Counter-example found. Run it again — the proof is sound, the execution wasn\'t.',
    rematchLine: 'LAB MATE: Back for the second draft?',
    barks: [
      { strong: true, text: 'LAB MATE: Nice! Watch the type edge - 1.5x when you follow the arrow.' },
      { turn: 3, text: 'LAB MATE: SPEED blitzes GRAPH. Follow the arrow!' },
    ],
    moves: [
      { id: 'lemma', label: 'LEMMA', type: 'GRAPH', power: 14, line: 'A tidy little lemma lands on the whiteboard!' },
      { id: 'marker_squeak', label: 'MARKER SQUEAK', type: 'GEAR', power: 10, effect: 'dazzle', chance: 0.3, line: 'SQUEEEAK. Everyone in the lab winces.' },
      { id: 'coffee_break', label: 'COFFEE BREAK', type: 'SOUL', heal: 12, line: 'A sip of lab coffee. Questionable, but restorative.' },
    ],
  },

  // Prologue — Tower Ace's warm-up on the plaza. Can't be lost badly:
  // the chapter carries on either way and Atlas heals you after.
  ace_warmup: {
    id: 'ace_warmup', name: 'TOWER ACE', title: 'SKYLINE RIVAL', type: 'SPEED', role: 'rival',
    level: 4, maxHp: 86, xp: 60, sprite: 'tower_ace',
    intro: 'TOWER ACE: Warm-up bout! Let\'s see if those trail runners actually move.',
    victoryLine: 'TOWER ACE: One-zero to you. I\'m counting. See you at the next skyline!',
    defeatLine: 'TOWER ACE: One-zero to me! Don\'t sweat it - Atlas has tea on the plaza.',
    rematchLine: 'TOWER ACE: Again? Love it.',
    barks: [{ turn: 2, text: 'TOWER ACE: Hey, not bad! Wait till you see my time on the CN Tower.' }],
    moves: [
      { id: 'quick_step', label: 'QUICK STEP', type: 'SPEED', power: 16, line: 'Ace is already behind you. How?' },
      { id: 'lean_back', label: 'LEAN BACK', type: 'SPEED', effect: 'boost', line: 'Ace leans back like he\'s 356 metres up. Showing off.' },
      { id: 'skyline_dash', label: 'SKYLINE DASH', type: 'SPEED', power: 22, line: 'A sprint straight across the plaza!' },
    ],
  },

  // Chapter 1 — Carousel 2 at YVR. Dee & Lay, then the goose.
  dee_lay: {
    id: 'dee_lay', name: 'DEE & LAY', title: 'TEAM LAYOVER', type: 'DELAY', role: 'rival',
    level: 6, maxHp: 115, xp: 120, sprite: 'dee_lay',
    intro: 'DEE: Stand back! Official Team Layover baggage audit!',
    victoryLine: 'DEE: Gate change! Run for Terminal B!',
    afterDefeat: 'LAY: We don\'t even HAVE a Terminal B!',
    defeatLine: 'Held at Carousel 2 by Team Layover. Grab a coffee and re-check in.',
    rematchLine: 'LAY: Your connection has been… cancelled.',
    moves: [
      { id: 'hold_music', label: 'HOLD MUSIC', type: 'DELAY', power: 10, inflict: 'delayed', line: 'DEE: Your call is important to us. Please hold.' },
      { id: 'red_tape', label: 'RED TAPE', type: 'GRAPH', power: 9, inflict: 'redtape', line: 'LAY: Form 27-B. In triplicate. Same move? Denied.' },
      { id: 'gate_change', label: 'GATE CHANGE', type: 'DELAY', power: 20, line: 'DEE: Gate change! Run to B-forty-two!' },
    ],
    phases: [
      {
        at: 0.5, name: 'CARRY-ON', type: 'SPEED', line: 'CARRY-ON: HONK.',
        moves: [
          { id: 'honk', label: 'HONK', type: 'SPEED', power: 22, line: 'CARRY-ON: HONK!' },
          { id: 'wing_flap', label: 'WING FLAP', type: 'SPEED', power: 10, hits: 2, effect: 'dazzle', chance: 0.3, line: 'Feathers everywhere. You can’t see the carousel!' },
          { id: 'red_tape', label: 'RED TAPE', type: 'GRAPH', power: 9, inflict: 'redtape', line: 'DEE: The goose has filed a complaint.' },
        ],
      },
    ],
    phaseLines: [['LAY: Carry-On, do the hiss thing! Do the hiss thing!']],
  },

  // Chapter 1, Keeper 1 — the Bar Judge. CUSTARD LAYER every second turn:
  // boost (MINT TEA SIP) and then burst through it.
  bar_judge: {
    id: 'bar_judge', name: 'BAR JUDGE', title: 'NANAIMO TASTING TRAIL', type: 'SOUL', role: 'keeper',
    level: 8, maxHp: 138, xp: 220, sprite: 'bar_judge',
    intro: 'BAR JUDGE: Good palate. Let\'s see if you handle a heavy custard layer.',
    victoryLine: 'BAR JUDGE: 9.5 out of 10. Clean finish. Take the NANAIMO stamp and magnet.',
    defeatLine: 'BAR JUDGE: Underbaked. Rest up and come back with a plan.',
    rematchLine: 'BAR JUDGE: Second tasting. I am still not impressed. Yet.',
    countdown: { move: 'custard_layer', turns: 2, repeat: true },
    barks: [
      { turn: 2, text: 'BAR JUDGE: Steady heal every second turn. Boost first, then break through.' },
      { hp: 0.35, text: 'BAR JUDGE: The glaze is cracking…' },
    ],
    moves: [
      { id: 'crumb_base', label: 'CRUMB BASE', type: 'GRIT', power: 17, line: 'A firm crumb base. Very firm. Painfully firm.' },
      { id: 'custard_layer', label: 'CUSTARD LAYER', type: 'SOUL', heal: 21, line: 'BAR JUDGE: A level custard layer. Restorative.' },
      { id: 'dark_glaze', label: 'DARK GLAZE', type: 'GEAR', power: 14, effect: 'dazzle', chance: 0.35, line: 'A crisp dark-chocolate glaze snaps across the table!' },
      { id: 'verdict', label: 'THE VERDICT', type: 'SOUL', power: 22, line: 'BAR JUDGE: My verdict is final.' },
    ],
  },

  // Chapter 1 — Local 3's test: eleven-degree water, then a bout on the sand.
  local_plunge: {
    id: 'local_plunge', name: 'LOCAL 3', title: 'COX BAY LOCAL', type: 'WAVE', role: 'local',
    level: 8, maxHp: 112, xp: 150, sprite: 'local3',
    intro: 'LOCAL 3: Still shivering? Good. Now show me you can stand your ground.',
    victoryLine: 'LOCAL 3: Teeth chattering, still standing. Go see Tide Warden on the bar.',
    defeatLine: 'The cold wins this round. Warm up at the bench and paddle back out.',
    rematchLine: 'LOCAL 3: Back in the water, tourist?',
    barks: [{ turn: 2, text: 'LOCAL 3: You came in with no wetsuit. Respect is earned in degrees.' }],
    moves: [
      { id: 'cold_snap', label: 'COLD SNAP', type: 'WAVE', power: 19, line: 'A slap of eleven-degree spray!' },
      { id: 'board_check', label: 'BOARD CHECK', type: 'GRIT', power: 16, line: 'A longboard swings past your shins.' },
      { id: 'paddle_out', label: 'PADDLE OUT', type: 'WAVE', power: 14, effect: 'guard', line: 'LOCAL 3 ducks under the next wave.' },
    ],
  },

  // Chapter 1, Keeper 2 — the Tide Warden on the sandbar. config.duelists
  // keeps her protected intro / victory lines; the chapter fights this
  // tuned copy (balance: scripts/travels-story.test.mjs simulator checks).
  tide_warden_ch1: {
    ...TIDE_WARDEN,
    id: 'tide_warden', level: 12, maxHp: 132, sprite: 'tide_warden',
    barks: [{ turn: 2, text: 'TIDE WARDEN: Cold enough yet? Watch the rip current!' }],
    moves: TIDE_WARDEN.moves.map((m) => ({ ...m, power: Math.round((m.power || 0) * 1.35) })),
  },
};
