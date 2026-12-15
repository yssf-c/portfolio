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
const GALE_CAPTAIN = config.duelists.gale_captain;
const CANAL_RACER = config.duelists.canal_racer;
const GORGE_GUARDIAN = config.duelists.gorge_guardian;
const ATLAS_MIRAGE = config.duelists.atlas_mirage;

export const STORY_FOES = {
  // Prologue — the Graph Lab practice bout. GRAPH: SPEED blitzes it.
  lab_mate: {
    id: 'lab_mate', name: 'LAB MATE', title: 'GRAPH LAB', type: 'GRAPH', role: 'tutorial',
    level: 3, maxHp: 67, xp: 40, sprite: 'lab_mate',
    intro: 'LAB MATE: Whiteboard checked. Now run the proof live.',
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
    level: 6, maxHp: 127, xp: 120, sprite: 'dee_lay',
    intro: 'DEE: Stand back! Official Team Layover baggage audit!',
    victoryLine: 'DEE: Gate change! Run for Terminal B!',
    afterDefeat: 'LAY: We don\'t even HAVE a Terminal B!',
    defeatLine: 'Held at Carousel 2 by Team Layover. Grab a coffee and re-check in.',
    rematchLine: 'LAY: Your connection has been… cancelled.',
    moves: [
      { id: 'hold_music', label: 'HOLD MUSIC', type: 'DELAY', power: 11, inflict: 'delayed', line: 'DEE: Your call is important to us. Please hold.' },
      { id: 'red_tape', label: 'RED TAPE', type: 'GRAPH', power: 10, inflict: 'redtape', line: 'LAY: Form 27-B. In triplicate. Same move? Denied.' },
      { id: 'gate_change', label: 'GATE CHANGE', type: 'DELAY', power: 22, line: 'DEE: Gate change! Run to B-forty-two!' },
    ],
    phases: [
      {
        at: 0.5, name: 'CARRY-ON', type: 'SPEED', line: 'CARRY-ON: HONK.',
        moves: [
          { id: 'honk', label: 'HONK', type: 'SPEED', power: 24, line: 'CARRY-ON: HONK!' },
          { id: 'wing_flap', label: 'WING FLAP', type: 'SPEED', power: 11, hits: 2, effect: 'dazzle', chance: 0.3, line: 'Feathers everywhere. You can’t see the carousel!' },
          { id: 'red_tape', label: 'RED TAPE', type: 'GRAPH', power: 10, inflict: 'redtape', line: 'DEE: The goose has filed a complaint.' },
        ],
      },
    ],
    phaseLines: [['LAY: Carry-On, do the hiss thing! Do the hiss thing!']],
  },

  // Chapter 1, Keeper 1 — the Bar Judge. CUSTARD LAYER every second turn:
  // boost (MINT TEA SIP) and then burst through it.
  bar_judge: {
    id: 'bar_judge', name: 'BAR JUDGE', title: 'NANAIMO TASTING TRAIL', type: 'SOUL', role: 'keeper',
    level: 8, maxHp: 110, xp: 220, sprite: 'bar_judge',
    intro: 'BAR JUDGE: Good palate. Now get through a proper custard layer.',
    victoryLine: 'BAR JUDGE: 9.5 out of 10. Clean finish. Take the NANAIMO stamp and magnet.',
    defeatLine: 'BAR JUDGE: Underbaked. Rest up and come back with a plan.',
    rematchLine: 'BAR JUDGE: Second tasting. I am still not impressed. Yet.',
    countdown: { move: 'custard_layer', turns: 2, repeat: true },
    barks: [
      { turn: 2, text: 'BAR JUDGE: Steady heal every second turn. Boost first, then break through.' },
      { hp: 0.35, text: 'BAR JUDGE: The glaze is cracking…' },
    ],
    moves: [
      { id: 'crumb_base', label: 'CRUMB BASE', type: 'GRIT', power: 24, line: 'A firm crumb base. Very firm. Painfully firm.' },
      { id: 'custard_layer', label: 'CUSTARD LAYER', type: 'SOUL', heal: 17, line: 'BAR JUDGE: A level custard layer. Restorative.' },
      { id: 'dark_glaze', label: 'DARK GLAZE', type: 'GEAR', power: 20, effect: 'dazzle', chance: 0.35, line: 'A crisp dark-chocolate glaze snaps across the table!' },
      { id: 'verdict', label: 'THE VERDICT', type: 'SOUL', power: 32, line: 'BAR JUDGE: My verdict is final.' },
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
    id: 'tide_warden', level: 12, maxHp: 160, sprite: 'tide_warden', // Duels v2: 132 → 160 (a Keeper fight, not a sprint)
    barks: [{ turn: 2, text: 'TIDE WARDEN: Cold enough yet? Watch the rip current!' }],
    moves: TIDE_WARDEN.moves.map((m) => ({ ...m, power: Math.round((m.power || 0) * 1.35) })),
  },

  // Chapter 2, Keeper 3 — the Magnetist at the top of Magnetic Hill. GEAR.
  // POLARITY FLIP steals a boost (battle.js `steal: 'boost'`): boost and
  // strike in the same breath, or guard / dazzle him first.
  magnetist: {
    id: 'magnetist', name: 'MAGNETIST', title: 'MAGNETIC HILL', type: 'GEAR', role: 'keeper',
    level: 11, maxHp: 135, xp: 300, sprite: 'magnetist',
    intro: 'MAGNETIST: Let\'s flip your bearings and see if you still know north!',
    victoryLine: 'MAGNETIST: Ha! Good compass in your head. Take the MONCTON stamp.',
    defeatLine: 'The hill pulls you back to the bench. Rest up and climb again.',
    rematchLine: 'MAGNETIST: Back up the hill? It\'s easier going down. Usually.',
    barks: [{ turn: 3, text: 'MAGNETIST: Everything pulls the wrong way if you let it.' }],
    moves: [
      { id: 'iron_filings', label: 'IRON FILINGS', type: 'GEAR', power: 21, line: 'A whirl of iron filings rattles off your jacket!' },
      { id: 'polarity_flip', label: 'POLARITY FLIP', type: 'GEAR', power: 0, steal: 'boost', line: 'MAGNETIST: Nice boost. Let\'s flip the poles and borrow it.' },
      { id: 'compass_spin', label: 'COMPASS SPIN', type: 'GEAR', power: 13, effect: 'dazzle', chance: 0.35, line: 'Your compass spins. North is... over there? No.' },
      { id: 'uphill_roll', label: 'UPHILL ROLL', type: 'GRIT', power: 27, line: 'A parked car rolls UPHILL, straight at you!' },
    ],
  },

  // Chapter 2 — Dee & Lay in the Wreckers' tide cave, water rising.
  dee_lay_cave: {
    id: 'dee_lay_cave', name: 'DEE & LAY', title: 'TEAM LAYOVER', type: 'DELAY', role: 'rival',
    level: 11, maxHp: 182, xp: 260, sprite: 'dee_lay',
    intro: 'DEE: We were contracted for cone placement! Step off the seabed!',
    victoryLine: 'DEE: Gate change! High ground! Run for Terminal B!',
    defeatLine: 'Swept out of the cave by Team Layover. Dry off on the bench and try again.',
    rematchLine: 'LAY: The tide is literally coming in, can we not?',
    barks: [{ turn: 3, text: 'LAY: Dee, the water\'s at my ankles! Wrap this up!' }],
    moves: [
      { id: 'cone_wall', label: 'CONE WALL', type: 'DELAY', power: 14, inflict: 'delayed', line: 'DEE: Lane closed. Please use the scenic route.' },
      { id: 'wet_boots', label: 'WET BOOTS', type: 'WAVE', power: 23, line: 'LAY: My boots are full of the Bay of Fundy!' }, // Duels v2: 20 → 23
      { id: 'manifest', label: 'MANIFEST', type: 'GRAPH', power: 11, inflict: 'redtape', line: 'DEE: Your luggage is on the manifest. As OURS.' },
      { id: 'gate_change', label: 'GATE CHANGE', type: 'DELAY', power: 26, line: 'DEE: Gate change! Gate change!' }, // Duels v2: 23 → 26
    ],
  },

  // Chapter 2 — Old Lantern on the Halifax pier, the false light in the fog.
  old_lantern: {
    id: 'old_lantern', name: 'OLD LANTERN', title: 'THE WRECKERS', type: 'SOUL', role: 'boss',
    level: 12, maxHp: 190, xp: 320, sprite: 'old_lantern', // Duels v2: 210 → 190
    intro: 'OLD LANTERN: Step onto my pier and see how a false light bites!',
    victoryLine: 'OLD LANTERN: Fine, fine! Keep your true north. Tough crowd this season.',
    defeatLine: 'Lured off the pier by a false light. Warm up at the harbourfront and come back.',
    rematchLine: 'OLD LANTERN: Lost again, friend? Follow the glow.',
    barks: [{ turn: 2, text: 'OLD LANTERN: Follow the glow, friend! Just one little detour!' }],
    moves: [
      { id: 'false_light', label: 'FALSE LIGHT', type: 'SOUL', power: 17, effect: 'dazzle', chance: 0.4, line: 'A warm, friendly glow. It is lying to you.' },
      { id: 'lobster_roll', label: 'LOBSTER ROLL', type: 'SOUL', heal: 22, line: 'OLD LANTERN: Forty dollars of pure comfort.' },
      { id: 'wreckers_hook', label: 'WRECKER\'S HOOK', type: 'WAVE', power: 29, line: 'A boathook swings out of the fog!' },
      { id: 'scenic_shortcut', label: 'SCENIC SHORTCUT', type: 'DELAY', power: 21, inflict: 'jetlag', inflictChance: 0.5, line: 'OLD LANTERN: This way, friend! Just a little longer!' },
    ],
  },

  // Chapter 2, Keeper 4 — the Gale Captain. config.duelists keeps her
  // protected intro / victory lines; the chapter fights this tuned copy.
  gale_captain_ch2: {
    ...GALE_CAPTAIN,
    id: 'gale_captain', level: 14, maxHp: 192, sprite: 'gale_captain', // 168 → 192: Ch2's momentum sink (COX BAY SWELL 4/36) made her a five-turn walkover for an average player
    barks: [{ turn: 2, text: 'GALE CAPTAIN: Hold your hat! Noon gun\'s loaded!' }],
    moves: GALE_CAPTAIN.moves.map((m) => ({ ...m, power: Math.round((m.power || 0) * 1.15) })), // Duels v2: 1.5 → 1.15 (she now picks her shots)
  },
  // Chapter 3, Keeper 5 — the Canal Racer by the lock. config.duelists keeps
  // her protected intro / victory lines; the chapter fights this tuned copy.
  canal_racer_ch3: {
    ...CANAL_RACER,
    id: 'canal_racer', level: 15, maxHp: 158, xp: 340, sprite: 'canal_racer', role: 'keeper',
    barks: [{ turn: 2, text: 'CANAL RACER: Keep up! Nobody brakes for a tram here!' }],
    moves: CANAL_RACER.moves.map((m) => ({ ...m, power: Math.round((m.power || 0) * 1.5), ...(m.heal ? { heal: 24 } : {}) })), // Duels v2: 1.8 → 1.5
  },

  // Chapter 3 — Tower Ace's ambush under the Eiffel Tower.
  ace_paris: {
    id: 'ace_paris', name: 'TOWER ACE', title: 'SKYLINE RIVAL', type: 'SPEED', role: 'rival',
    level: 15, maxHp: 204, xp: 300, sprite: 'tower_ace',
    intro: 'TOWER ACE: Under the Eiffel Tower! Best of one, loser buys croissants!',
    victoryLine: 'TOWER ACE: Fine! Fine. Beaten under three hundred metres of iron. Croissants are on me.',
    defeatLine: 'TOWER ACE: Point to me! Grab a croissant on the bench and run it back.',
    rematchLine: 'TOWER ACE: Again? Love it.',
    barks: [{ turn: 2, text: 'TOWER ACE: 330 metres of iron right above us. Don\'t blink!' }],
    moves: [
      { id: 'quick_step', label: 'QUICK STEP', type: 'SPEED', power: 24, line: 'Ace is already behind you. How?' },
      { id: 'lean_back', label: 'LEAN BACK', type: 'SPEED', effect: 'boost', line: 'Ace leans back like he\'s 330 metres up. Showing off.' },
      { id: 'iron_lattice', label: 'IRON LATTICE', type: 'GRIT', power: 30, line: 'Ace vaults off a girder of the tower!' },
      { id: 'skyline_glare', label: 'SKYLINE GLARE', type: 'GEAR', power: 12, effect: 'dazzle', chance: 0.35, line: 'Paris sun flashes off his visor!' },
    ],
  },

  // Chapter 3 — Dee & Lay, now parking-valets at the Monaco casino.
  dee_lay_valet: {
    id: 'dee_lay_valet', name: 'DEE & LAY', title: 'TEAM LAYOVER', type: 'DELAY', role: 'rival',
    level: 15, maxHp: 198, xp: 320, sprite: 'dee_lay',
    intro: 'DEE: Sir, this is a black-tie lanyard zone!',
    victoryLine: 'DEE: Gate change! Valet shift cancelled! Run for Terminal B!',
    afterDefeat: 'LAY: Carry-On, wait! You have all the keys!',
    defeatLine: 'Towed from the casino steps by Team Layover. Cool off at the café and try again.',
    rematchLine: 'LAY: The valet line is closed. For you. Specifically.',
    barks: [{ turn: 2, text: 'LAY: Careful! Scratched yachts come out of our meal vouchers!' }],
    moves: [
      { id: 'valet_ticket', label: 'VALET TICKET', type: 'DELAY', power: 15, inflict: 'delayed', line: 'DEE: Your car will be ready in forty to ninety minutes.' },
      { id: 'velvet_rope', label: 'VELVET ROPE', type: 'GRAPH', power: 12, inflict: 'redtape', line: 'LAY: Are you on the list? Is anybody?' },
      { id: 'key_toss', label: 'KEY TOSS', type: 'SPEED', power: 22, line: 'A fistful of supercar keys flies at your head!' },
      { id: 'gate_change', label: 'GATE CHANGE', type: 'DELAY', power: 24, line: 'DEE: Gate change! The gala has moved to Gate Z!' },
    ],
    phases: [
      {
        at: 0.4, name: 'CARRY-ON', type: 'SPEED', line: 'CARRY-ON: HONK.',
        moves: [
          { id: 'honk', label: 'HONK', type: 'SPEED', power: 24, line: 'CARRY-ON: HONK!' },
          { id: 'key_heist', label: 'KEY HEIST', type: 'SPEED', power: 12, hits: 2, line: 'The goose snatches a valet key in each foot. Somehow.' },
        ],
      },
    ],
    phaseLines: [['LAY: Carry-On! Not the valet keys! NOT THE VALET KEYS!']],
  },

  // Chapter 3 — the Collector in his vault. He has no moves of his own:
  // he copies the four Youssef carries at half power (battle.js
  // copyLoadout) — a perfect catalogue with nothing behind it.
  collector: {
    id: 'collector', name: 'THE COLLECTOR', title: 'THE VAULT', type: 'MIXED', role: 'boss',
    level: 18, maxHp: 230, xp: 420, sprite: 'collector',
    copyLoadout: { factor: 0.5 },
    copyLine: 'No weight behind it. He has never been there.',
    copyLineTimes: 2,
    intro: 'COLLECTOR: Watch closely. I catalogued every move you carried!',
    victoryLine: 'COLLECTOR: My vault... open?! The sea breeze is mixing Barcelona into Banff!',
    afterDefeat: 'COLLECTOR: No matter. I already sold the routing ledger. Enjoy your tin souvenirs.',
    defeatLine: 'Escorted off the yacht. Dry off on the quay and swim back out.',
    rematchLine: 'COLLECTOR: Back to browse? Hands where I can catalogue them.',
    barks: [{ turn: 3, text: 'COLLECTOR: Impossible! The notation is identical! Why is it half strength?!' }],
    moves: [],
  },
  // Chapter 4, Keeper 6 — El Arquitecto at the Basílica. GRAPH: SPEED
  // blitzes it. TRUE LINES guards on a fixed beat (every third turn): boost
  // on the guard turn and strike after it.
  el_arquitecto: {
    id: 'el_arquitecto', name: 'EL ARQUITECTO', title: 'THE BASÍLICA', type: 'GRAPH', role: 'keeper',
    level: 16, maxHp: 196, xp: 360, sprite: 'el_arquitecto', // 182 → 196: the Ch1–2 momentum sinks (CLEAN FINISH, COX BAY SWELL) still packed at Lv 16 ended him in ~4 turns
    intro: 'EL ARQUITECTO: A building unfinished for a century still stands. Show me your balance.',
    victoryLine: 'EL ARQUITECTO: True lines. Take the BARCELONA stamp and magnet.',
    defeatLine: 'The scaffolding wins this round. Rest in the plaza and measure twice.', // new
    rematchLine: 'EL ARQUITECTO: The scaffolding is up. Again?', // new
    countdown: { move: 'true_lines', turns: 3, repeat: true },
    barks: [{ turn: 2, text: 'EL ARQUITECTO: Every angle carries weight. Check the diagonals.' }],
    moves: [
      { id: 'buttress', label: 'BUTTRESS', type: 'GRIT', power: 29, line: 'A stone buttress leans in. All of it.' }, // new
      { id: 'catenary', label: 'CATENARY', type: 'GRAPH', power: 32, line: 'A hanging chain swings in a perfect curve!' }, // new
      { id: 'true_lines', label: 'TRUE LINES', type: 'GRAPH', power: 0, effect: 'guard', line: 'EL ARQUITECTO squares the angles. Nothing gets through.' }, // new
      { id: 'mosaic', label: 'TRENCADÍS', type: 'GEAR', power: 15, effect: 'dazzle', chance: 0.35, line: 'A thousand broken tiles flash in the sun!' }, // new
    ],
  },

  // Chapter 4, Keeper 7 — the Gorge Guardian at the end of the Caminito.
  // config.duelists keeps his protected intro / victory lines; the chapter
  // fights this tuned copy.
  gorge_guardian_ch4: {
    ...GORGE_GUARDIAN,
    id: 'gorge_guardian', level: 17, maxHp: 360, xp: 380, sprite: 'gorge_guardian', role: 'keeper', // Duels v2: 320 → 360
    barks: [{ turn: 2, text: 'GORGE GUARDIAN: Don\'t look down. Eyes on the cable.' }],
    moves: GORGE_GUARDIAN.moves.map((m) => ({ ...m, power: Math.round((m.power || 0) * 1.3) })),
  },

  // Chapter 4, Keeper 8 — Atlas Mirage on the Kasbah wall at dusk.
  // config.duelists keeps the protected intro / victory lines. MIRAGE VEIL
  // splits him in two for two turns (battle.js \`veil\`): every move hits
  // the decoy except a camera move (GEAR), which sees which shadow is real.
  atlas_mirage_ch4: {
    ...ATLAS_MIRAGE,
    id: 'atlas_mirage', level: 18, maxHp: 196, xp: 420, sprite: 'atlas_mirage', role: 'keeper', // Duels v2: 232 → 196
    countdown: { move: 'mirage_veil', turns: 3, repeat: true },
    barks: [{ turn: 2, text: 'ATLAS MIRAGE: Heat bends the horizon. A sharp lens sees which shadow is mine.' }],
    moves: ATLAS_MIRAGE.moves.map((m) => {
      if (m.id === 'mirage_veil') { const { effect, ...rest } = m; return { ...rest, power: 0, veil: 2 }; }
      if (m.heal) return { ...m, heal: 24 };
      return { ...m, power: Math.round((m.power || 0) * 1.3) };
    }),
  },

  // ── Chapter 5 · New York ──
  // The concourse: Dee, Lay and Carry-On in usher blazers. The goose takes
  // over at 40%. DELAY again: SPEED is weak into it, GRAPH cuts through.
  ushers_ny: {
    id: 'ushers_ny', name: 'DEE & LAY', title: 'USHERS ON DUTY', type: 'DELAY', role: 'rival',
    level: 19, maxHp: 205, xp: 360, sprite: 'dee_lay',
    intro: 'DEE: Ushers on duty! Tickets, please! Actually, no tickets allowed!',
    victoryLine: 'DEE: Gate change! All staff to Terminal B!',
    defeatLine: 'Escorted back to the concession stand. Grab a pretzel and try the staff door again.', // new
    rematchLine: 'LAY: Please return to section 112. Or don\'t. Honestly, we\'re not sure.', // new
    barks: [{ turn: 2, text: 'LAY: Wait, is that the kid from Vancouver AND Monaco? Small world!' }],
    moves: [
      { id: 'hold_seat', label: 'REMAIN SEATED', type: 'DELAY', power: 14, inflict: 'delayed', line: 'DEE: Remain seated until the next announcement. There is no next announcement.' }, // new
      { id: 'no_ticket', label: 'NO-TICKET', type: 'GRAPH', power: 13, inflict: 'redtape', line: 'LAY: That ticket is valid. That is the problem.' }, // new
      { id: 'flashlight', label: 'USHER TORCH', type: 'GEAR', power: 11, effect: 'dazzle', chance: 0.35, line: 'A torch beam right in the eyes. Aisle etiquette!' }, // new
      { id: 'gate_change', label: 'GATE CHANGE', type: 'DELAY', power: 23, line: 'DEE: Gate change! Section 112 is now section 3,000!' }, // new
    ],
    phases: [
      {
        at: 0.4, name: 'CARRY-ON', type: 'SPEED', line: 'CARRY-ON: HONK.',
        moves: [
          { id: 'honk', label: 'HONK', type: 'SPEED', power: 23, line: 'CARRY-ON: HONK!' },
          { id: 'lanyard_whip', label: 'LANYARD WHIP', type: 'SPEED', power: 12, hits: 2, line: 'The goose swings a staff lanyard like a lasso.' }, // new
          { id: 'red_tape', label: 'RED TAPE', type: 'GRAPH', power: 11, inflict: 'redtape', line: 'DEE: The goose has filed a complaint with the arena.' }, // new
        ],
      },
    ],
    phaseLines: [['LAY: Carry-On, off the velvet rope! That comes out of our blazers!']], // new
  },

  // The control room: Lt. Final Call. Delays, a cancelled boost, a long
  // announcement every third turn (the clock shows it coming).
  final_call: {
    id: 'final_call', name: 'LT. FINAL CALL', title: 'BROADCAST BOOTH', type: 'DELAY', role: 'boss',
    level: 20, maxHp: 175, xp: 420, sprite: 'final_call', // Duels v2: 189 → 175
    intro: 'LT. FINAL CALL: Final call for Youssef. Proceeding to involuntary cancellation.',
    victoryLine: 'LT. FINAL CALL: ...announcement cancelled. Gate override is... on centre court.',
    defeatLine: 'Escorted down from the booth. Grab a pretzel at the concession stand and climb back up.', // new
    rematchLine: 'LT. FINAL CALL: This is a repeat announcement.', // new
    countdown: { move: 'last_call', turns: 3, repeat: true, label: 'LAST CALL', only: true },
    barks: [{ turn: 2, text: 'LT. FINAL CALL: Your turn has been delayed due to operational congestion.' }],
    moves: [
      { id: 'congestion', label: 'CONGESTION', type: 'DELAY', power: 14, inflict: 'delayed', line: 'Feedback screeches out of every speaker in the bowl.' }, // new
      { id: 'involuntary', label: 'AUTO-CANCEL', type: 'DELAY', power: 12, strip: 'boost', line: 'A red stamp comes down: CANCELLED.' }, // new
      { id: 'pa_blast', label: 'PA BLAST', type: 'GEAR', power: 22, line: 'LT. FINAL CALL leans into the microphone. Every speaker in the bowl goes off.' }, // new
      { id: 'last_call', label: 'LAST CALL', type: 'DELAY', power: 27, line: 'LT. FINAL CALL: This is the last and final call.' }, // new; Duels v2: 30 → 27
    ],
  },

  // Centre court: Director Standby — the hardest fight so far. Phase 1: the
  // FINAL BOARDING CALL clock (a visible countdown; it fires on zero, so
  // guard or heal on the last tick). Phase 2 (half HP): CANCELLATION strips
  // a boost (boost on a turn she can't answer), STANDBY delays your pick a
  // turn, and the clock comes back faster. GRAPH beats DELAY.
  director_standby: {
    id: 'director_standby', name: 'DIRECTOR STANDBY', title: 'GROUND STOP', type: 'DELAY', role: 'boss',
    level: 20, maxHp: 260, xp: 600, sprite: 'standby',
    intro: 'DIRECTOR STANDBY: Please stow your expectations. This flight will not depart.',
    victoryLine: 'The shot clock stops. The scoreboard flickers.', // new (her admission plays after the battle)
    defeatLine: 'Held at the gate. Catch your breath at the stand and walk back down.', // new
    rematchLine: 'DIRECTOR STANDBY: Again. If you must.', // new
    countdown: { move: 'final_boarding', turns: 3, repeat: true, label: 'FINAL BOARDING CALL', only: true },
    barks: [{ turn: 1, text: 'DIRECTOR STANDBY: Twenty-four seconds on the clock. Every plan expires.' }],
    moves: [
      { id: 'ground_stop', label: 'GROUND STOP', type: 'DELAY', power: 14, line: 'Every board in the bowl flips red at once.' }, // new
      { id: 'holding', label: 'HOLDING PATTERN', type: 'DELAY', power: 0, effect: 'guard', line: 'DIRECTOR STANDBY circles. Nothing lands.' }, // new
      { id: 'red_eye', label: 'RED-EYE', type: 'GEAR', power: 11, effect: 'dazzle', chance: 0.35, line: 'The scoreboard flares white, then red.' }, // new
      { id: 'final_boarding', label: 'FINAL BOARDING CALL', type: 'DELAY', power: 27, line: 'The shot clock hits zero. The gate closes.' }, // new
    ],
    phases: [
      {
        at: 0.5, name: 'DIRECTOR STANDBY', type: 'DELAY',
        line: 'DIRECTOR STANDBY: Delayed. Rescheduled. Wouldn\'t it hurt less to stop waiting?',
        countdown: { move: 'final_boarding', turns: 3, repeat: true, label: 'FINAL BOARDING CALL', only: true },
        moves: [
          { id: 'cancellation', label: 'CANCELLATION', type: 'DELAY', power: 10, strip: 'boost', line: 'A red line through your name.' }, // new
          { id: 'standby', label: 'STANDBY', type: 'DELAY', power: 6, inflict: 'delayed', line: 'Please wait to be called.' }, // new
          { id: 'ground_stop', label: 'GROUND STOP', type: 'DELAY', power: 16, line: 'Every board on Earth flips red at once.' }, // new
          { id: 'final_boarding', label: 'FINAL BOARDING CALL', type: 'DELAY', power: 29, line: 'The shot clock hits zero. The gate closes.' }, // new
        ],
      },
    ],
  },

  // Chapter 6, Week 2 — Tower Ace at the kitchen table, the travel chess set
  // between you. A seated duel: GRAPH moves only on his side; in the boot
  // Youssef's WAVE, GRIT and SPEED stay in the bag (js/game/comeback.js).
  ace_chess: {
    id: 'ace_chess', name: 'TOWER ACE', title: 'KITCHEN TABLE', type: 'GRAPH', role: 'rival',
    level: 15, maxHp: 180, xp: 260, sprite: 'tower_ace', // Duels v2: 195 → 180
    intro: 'TOWER ACE: Seated match. White to move. No running required.',
    victoryLine: 'TOWER ACE: Checkmate. Okay, three-zero. I\'m coming back next week.',
    defeatLine: 'TOWER ACE: Mate in four. Set them up again.', // new
    rematchLine: 'TOWER ACE: Again? Board\'s set.', // new
    barks: [{ turn: 2, text: 'TOWER ACE: Hey - did that café guy in Paris teach you that line?' }],
    moves: [
      { id: 'opening_book', label: 'OPENING BOOK', type: 'GRAPH', power: 17, line: 'Ace plays the first ten moves without looking up.' }, // new; Duels v2: 19 → 17
      { id: 'knight_fork', label: 'KNIGHT FORK', type: 'GRAPH', power: 23, line: 'A knight lands on two of your pieces at once.' }, // new; Duels v2: 26 → 23
      { id: 'castle', label: 'CASTLE', type: 'GRAPH', power: 0, effect: 'guard', line: 'Ace castles. The king tucks in behind a wall of pawns.' }, // new
      { id: 'pin', label: 'PIN', type: 'GRAPH', power: 14, inflict: 'delayed', inflictChance: 0.3, line: 'Your bishop is pinned. Moving it would cost the queen.' }, // new
    ],
  },

  // Chapter 6, Week 14 — Dr. Sami's return-to-travel test. Firm and fair:
  // no clock, no tricks, a long fight that only asks the calf to hold up.
  dr_sami: {
    id: 'dr_sami', name: 'DR. SAMI', title: 'RETURN-TO-TRAVEL TEST', type: 'GRIT', role: 'boss',
    level: 23, maxHp: 324, xp: 480, sprite: 'dr_sami', trainerLook: 'doctor', // ~6 turns, ~90% first try (simulated, every style)
    intro: 'DR. SAMI: Return-to-travel test. Show me that calf holds up.',
    victoryLine: 'DR. SAMI: Clean hop. Both sides match. You\'re cleared.',
    defeatLine: 'DR. SAMI: Not yet. Rest tonight. We go again tomorrow.', // new
    rematchLine: 'DR. SAMI: Again. Warm up first.', // new
    moves: [
      { id: 'resistance_band', label: 'RESISTANCE BAND', type: 'GRIT', power: 18, line: 'DR. SAMI: Resistance band. Push through cleanly.' }, // Duels v2: 16 → 18
      { id: 'hop_test', label: 'SINGLE-LEG HOP TEST', type: 'SPEED', power: 25, line: 'DR. SAMI: Single-leg hop test. Land soft, knees bent.' }, // Duels v2: 22 → 24 → 25 (the auto pack stopped wasting a slot on SECOND WIND: the test went soft)
      { id: 'one_more_set', label: 'ONE MORE SET', type: 'GRIT', power: 9, ramp: 7, line: 'DR. SAMI: One more set.' }, // ramp 6 → 7: a long test wears you down (the warp save no longer walks it at 120/120; a sensible water+ save still clears 85%)
      { id: 'clipboard', label: 'CLIPBOARD', type: 'GRIT', power: 0, effect: 'guard', line: 'DR. SAMI writes something down. You can\'t see what.' }, // new
    ],
  },

  // ── Chapter 7 · Continental '27 ──
  // Sacré-Cœur: two optional bouts on the landings (a breather, not a wall).
  sacre_painter: {
    id: 'sacre_painter', name: 'PAINTER', title: 'MONTMARTRE', type: 'GEAR', role: 'trainer',
    level: 20, maxHp: 120, xp: 160, sprite: 'painter', trainerLook: 'local',
    intro: 'PAINTER: Hold still. No - move. I paint better when you move.', // new
    victoryLine: 'PAINTER: Good. I will paint you halfway up, mid-stride.', // new
    defeatLine: 'PAINTER: Ha! Sit a minute. The bench is right there.', // new
    rematchLine: 'PAINTER: Another sitting?', // new
    moves: [
      { id: 'palette_knife', label: 'PALETTE KNIFE', type: 'GEAR', power: 16, line: 'A smear of cadmium yellow, right across your view.' }, // new
      { id: 'easel_swing', label: 'EASEL SWING', type: 'GRIT', power: 18, line: 'The easel tips. Nearly on purpose.' }, // new
    ],
  },
  sacre_busker: {
    id: 'sacre_busker', name: 'BUSKER', title: 'MONTMARTRE', type: 'SOUL', role: 'trainer',
    level: 21, maxHp: 130, xp: 170, sprite: 'busker', trainerLook: 'friend',
    intro: 'BUSKER: One song, one round. Fair?', // new
    victoryLine: 'BUSKER: Encore! No, really. The top of the hill deserves one.', // new
    defeatLine: 'BUSKER: Catch your breath. The song isn\'t going anywhere.', // new
    rematchLine: 'BUSKER: Same key?', // new
    moves: [
      { id: 'minor_key', label: 'MINOR KEY', type: 'SOUL', power: 16, line: 'A sad chord. The whole landing goes quiet.' }, // new
      { id: 'tempo_up', label: 'TEMPO UP', type: 'SPEED', power: 18, line: 'Double time! The tourists start clapping.' }, // new
    ],
  },
  // The top of the steps at sunset: the Café Regular, now Le Grand Maître.
  // GRAPH: SPEED blitzes it; DELAY is weak into it.
  grand_maitre: {
    id: 'grand_maitre', name: 'LE GRAND MAÎTRE', title: 'SACRÉ-CŒUR, SUNSET', type: 'GRAPH', role: 'rival',
    level: 23, maxHp: 265, xp: 420, sprite: 'cafe_regular', trainerLook: 'barista', // Duels v2: 286 → 265
    intro: 'LE GRAND MAÎTRE: Sunset over Paris. Sicilian Defence. Show me your board.',
    victoryLine: 'LE GRAND MAÎTRE: Magnifique. You saw the fork coming. Take the PARIS magnet, and the view.',
    defeatLine: 'Back at the foot of the steps. The board is still set at the top.', // new
    rematchLine: 'LE GRAND MAÎTRE: Again. The sun is lower; play faster.', // new
    barks: [
      { turn: 2, text: 'LE GRAND MAÎTRE: Always watch the knight forks.' },
      { hp: 0.5, text: 'LE GRAND MAÎTRE: Patient. You stopped rushing the middle game.' },
    ],
    moves: [
      { id: 'sicilian', label: 'SICILIAN DEFENCE', type: 'GRAPH', power: 27, line: 'c5. The oldest reply to the oldest question.' }, // new
      { id: 'knight_fork', label: 'KNIGHT FORK', type: 'GRAPH', power: 15, hits: 2, line: 'A knight lands on two of your pieces at once.' }, // new
      { id: 'quiet_move', label: 'QUIET MOVE', type: 'GRAPH', power: 0, effect: 'guard', line: 'He nudges a pawn one square. Somehow everything is defended.' }, // new
      { id: 'espresso', label: 'ESPRESSO', type: 'SOUL', heal: 24, line: 'A tiny cup, a long sip.' }, // new
    ],
  },
  // The Duomo roof: Tower Ace has studied the whole trip. The spec is
  // finished at fight time by js/game/counterpick.js aceSpec(): typed as the
  // counter to Youssef's most-used type, with that type's move in the lead
  // (data/story/ch7.js ACE_COUNTER_MOVES).
  ace_spire: {
    id: 'ace_spire', name: 'TOWER ACE', title: 'DUOMO ROOF', type: 'SPEED', role: 'rival',
    level: 24, maxHp: 290, xp: 520, sprite: 'tower_ace',
    intro: 'TOWER ACE: I studied your whole trip. Brought the exact counter to your favourite type.',
    victoryLine: 'TOWER ACE: Four-zero. Okay, I\'m retiring from racing you. Take the MILAN magnet.',
    defeatLine: 'TOWER ACE: Three-one! Finally! ...Run it back, the stairs are right there.', // new
    rematchLine: 'TOWER ACE: Again? Love it.',
    barks: [
      { turn: 2, text: 'TOWER ACE: Every battle since Vancouver. I took notes.' }, // new
      { hp: 0.4, text: 'TOWER ACE: Saw that coming! Come on, hit me with something new!' },
    ],
    moves: [
      { id: 'quick_step', label: 'QUICK STEP', type: 'SPEED', power: 25, line: 'Ace is already behind you. How?' }, // Duels v2: 24 → 25
      { id: 'lean_back', label: 'LEAN BACK', type: 'SPEED', effect: 'boost', line: 'Ace leans back on a spire like he\'s 108 metres up. He is.' }, // new
      { id: 'skyline_glare', label: 'SKYLINE GLARE', type: 'GEAR', power: 15, effect: 'dazzle', chance: 0.3, line: 'Milan sun flashes off his visor!' }, // Duels v2: 14 → 15
    ],
  },

  // The Cinque Terre: five old friends, one short sprint each (two moves,
  // low HP: three or four turns). Their stamps are long earned.
  k27_tide: {
    id: 'k27_tide', name: 'TIDE WARDEN', title: 'VILLAGE ONE', type: 'WAVE', role: 'trainer',
    level: 20, maxHp: 110, xp: 120, sprite: 'tide_warden',
    intro: 'TIDE WARDEN: Warm water for once! Quick round before you swim?',
    victoryLine: 'TIDE WARDEN: Still a local! Next village is up the cliff.',
    defeatLine: 'Washed back to the gelato stand. The Warden waves you over again.', // new
    barks: [{ hp: 0.5, text: 'TIDE WARDEN: Still riding clean!' }],
    moves: [
      { id: 'cold_plunge', label: 'COLD PLUNGE', type: 'WAVE', power: 18, line: 'A wall of cold water - in July!' },
      { id: 'surf_slam', label: 'SURF SLAM', type: 'WAVE', power: 22, line: 'The Warden rides a wave straight at you.' },
    ],
  },
  k27_gale: {
    id: 'k27_gale', name: 'GALE CAPTAIN', title: 'VILLAGE TWO', type: 'WAVE', role: 'trainer',
    level: 20, maxHp: 110, xp: 120, sprite: 'gale_captain',
    intro: 'GALE CAPTAIN: Clear skies, zero fog. Let\'s test those rebuilt sea legs!',
    victoryLine: 'GALE CAPTAIN: Fair winds, sailor! Jump in the cove!',
    defeatLine: 'Back on the village lane. The Captain is waiting by the jetty.', // new
    barks: [{ hp: 0.5, text: 'GALE CAPTAIN: Steady footing!' }],
    moves: [
      { id: 'fundy_squall', label: 'FUNDY SQUALL', type: 'WAVE', power: 18, line: 'A squall straight off the Bay of Fundy, somehow.' },
      { id: 'noon_gun', label: 'NOON GUN', type: 'GRIT', power: 22, line: 'BOOM. Halifax\'s noon gun, from memory.' },
    ],
  },
  k27_racer: {
    id: 'k27_racer', name: 'CANAL RACER', title: 'VILLAGE THREE', type: 'SPEED', role: 'trainer',
    level: 20, maxHp: 105, xp: 120, sprite: 'canal_racer',
    intro: 'CANAL RACER: *TRING TRING!* No bikes on these stairs, so I\'m sprinting!',
    victoryLine: 'CANAL RACER: Still faster than a tram! Go on!',
    defeatLine: 'Back on the village lane. The Racer rings her bell twice.', // new
    barks: [{ hp: 0.5, text: 'CANAL RACER: Faster! Don\'t hold up traffic!' }],
    moves: [
      { id: 'tram_swerve', label: 'TRAM SWERVE', type: 'SPEED', power: 20, line: 'She swerves round you like you\'re a tram.' },
      { id: 'bell_ring', label: 'BELL RING', type: 'GEAR', power: 10, effect: 'dazzle', chance: 0.3, line: 'TRING TRING!' },
    ],
  },
  k27_gorge: {
    id: 'k27_gorge', name: 'GORGE GUARDIAN', title: 'VILLAGE FOUR', type: 'GRIT', role: 'trainer',
    level: 20, maxHp: 115, xp: 120, sprite: 'gorge_guardian',
    intro: 'GORGE GUARDIAN: Cliffs again. Narrow trail. Feeling steady?',
    victoryLine: 'GORGE GUARDIAN: Not even a wobble. One village left.',
    defeatLine: 'Back on the village lane. The Guardian is still clipped to the railing.', // new
    barks: [{ hp: 0.5, text: 'GORGE GUARDIAN: Eyes forward. Good.' }],
    moves: [
      { id: 'plank_walk', label: 'PLANK WALK', type: 'GRIT', power: 18, line: 'The Guardian strides along the cliff edge.' },
      { id: 'gorge_gust', label: 'GORGE GUST', type: 'SPEED', power: 20, line: 'A gust funnels up the cliff.' },
    ],
  },
  k27_mirage: {
    id: 'k27_mirage', name: 'ATLAS MIRAGE', title: 'VILLAGE FIVE', type: 'MIXED', role: 'trainer',
    level: 21, maxHp: 120, xp: 140, sprite: 'atlas_mirage',
    intro: 'ATLAS MIRAGE: Five cliffs, five friends. One last shimmer before the snow?',
    victoryLine: 'ATLAS MIRAGE: Marhba. The mountain is waiting. Take the LA SPEZIA magnet.',
    defeatLine: 'Back on the village lane. The heat shimmers where the Mirage stood.', // new
    barks: [{ hp: 0.5, text: 'ATLAS MIRAGE: You don\'t chase decoys anymore.' }],
    moves: [
      { id: 'sirocco', label: 'SIROCCO', type: 'GRIT', power: 18, line: 'A hot wind off the Sahara, all the way to Liguria.' },
      { id: 'strait_current', label: 'STRAIT CURRENT', type: 'WAVE', power: 20, line: 'The Strait\'s current, pulling sideways.' },
    ],
  },

  // The Jungfraujoch: RIVAL FATE, Summer '27. Three phases (js/game/fate.js):
  // the hourglass (a three-turn clock; time moves hit harder), the beat at
  // half HP (ACHILLES SNAP replayed: the bar drains as in 2026, then stops,
  // SCAR TISSUE holds), then GRIT and SOUL land super effective. Fate can't
  // be taken below half until the beat has fired. Recorded under its own
  // id; reads the 2026 opener from rival_fate's memory.
  fate_2027: {
    id: 'fate_2027', name: 'RIVAL FATE', title: "SUMMER '27", type: 'FATE', role: 'boss',
    level: 27, maxHp: 300, xp: 900, sprite: 'rival_fate', memoryOf: 'rival_fate', quietWin: true, // Duels v2: 380 → 300 (shorter, harder-hitting)
    intro: 'RIVAL FATE: A year. Do you stand any differently now?', // new
    victoryLine: 'The hourglass is empty. Nothing moves on the plateau.', // new
    defeatLine: 'Snow, silence, the station below. Fate has not moved from the summit.', // new
    rematchLine: 'RIVAL FATE: Again. Time is the one thing I have.', // new
    rememberOpener: { line: 'RIVAL FATE: Last time you opened with {move}.' },
    hourglassLine: 'RIVAL FATE: Three turns. Time runs one way.',
    countdown: { move: 'hourglass', turns: 3, repeat: true, label: 'HOURGLASS', only: true },
    favour: { ids: ['patience', 'slow_ferry', 'unfinished_minaret'], mul: 1.5 },
    moves: [
      { id: 'sand_fall', label: 'SAND FALL', type: 'FATE', power: 18, line: 'Sand pours down out of a clear sky.' }, // new; Duels v2: 16 → 18
      { id: 'wrong_turn', label: 'WRONG TURN', type: 'FATE', power: 19, effect: 'dazzle', chance: 0.8, line: 'Every path on the plateau looks the same for a moment.' }, // new; 13 → 19, dazzle 0.3 → 0.8 (2027 rules: the read before the HOURGLASS — guard with an attack while dazzled and the guard may never go up)
      { id: 'hourglass', label: 'HOURGLASS', type: 'FATE', power: 26, line: 'The last grain drops. Time lands all at once.' }, // new; Duels v2: 28 → 32; 2027 rules: 32 → 26 (at 32 two unguarded strikes ended an average player's fight before the snap: 10–19% wins)
    ],
    beat: {
      at: 0.5,
      move: { id: 'achilles_snap', label: 'ACHILLES SNAP', type: 'FATE', power: 0 },
      lines: ['The same crack, the same heel. Your strength drains... and stops.'],
      held: 'SCAR TISSUE. The tendon pulls tight, and holds. You don\'t step back.',
      then: {
        line: 'RIVAL FATE: Still standing. Then finish it.', // new
        countdown: null, favour: null, weakTo: ['GRIT', 'SOUL'], foeHp: 0.45, // the snap cost the hourglass too; 0.3 → 0.45 (2027 rules: the last stand is a real stand)
        weak: ['GRIT', 'SOUL'], composure: 6, // Duels v2: what lands now also rattles it
        moves: [
          { id: 'sand_fall', label: 'SAND FALL', type: 'FATE', power: 14, line: 'Sand pours down out of a clear sky.' }, // new; Duels v2: 12 → 14
          { id: 'long_way', label: 'THE LONG WAY', type: 'FATE', power: 18, line: 'Fate stretches the road out under your feet.' }, // new; Duels v2: 16 → 18
          { id: 'turned_glass', label: 'TURNED GLASS', type: 'FATE', power: 0, effect: 'guard', line: 'Fate turns the hourglass on its side. Nothing falls.' }, // new
        ],
      },
    },
  },
};

// ── Duels v2: composure and weak lists (js/game/battle.js) ──
// composure: pips a weak-type hit chips off; at 0 the foe is FLUSTERED
// (loses its next action, takes ×1.5). Ordinary 2–3, Keepers 4–5, bosses
// 6–8. weak: mostly the type chart; every Keeper and boss also has one
// surprise of their own, and weakWhy says why when it is revealed.
// Carry-On (the goose) brings her own when she joins a fight.
export const CARRY_ON_KIT = Object.freeze({ weak: ['DELAY', 'SOUL'], weakWhy: { SOUL: 'She will do anything for a bagel.' } });
const ACE_GEAR = { GEAR: 'He always stops for the photo.' };
export const FOE_KIT = {
  lab_mate: { composure: 2, weak: ['SPEED', 'GEAR'] },
  ace_warmup: { composure: 2, weak: ['DELAY', 'GEAR'], weakWhy: ACE_GEAR },
  dee_lay: { composure: 3, weak: ['GRAPH', 'SPEED'] },
  bar_judge: { composure: 4, weak: ['SPEED', 'GEAR'], weakWhy: { GEAR: 'He poses for every photo of a bar.' } },
  local_plunge: { composure: 3, weak: ['GEAR', 'GRIT'] },
  tide_warden_ch1: { composure: 4, weak: ['GEAR', 'GRIT'], weakWhy: { GRIT: 'She respects anyone who goes in at eleven degrees.' } },
  magnetist: { composure: 4, weak: ['GRIT', 'WAVE'], weakWhy: { WAVE: 'Water runs downhill. Even here.' } },
  dee_lay_cave: { composure: 3, weak: ['GRAPH', 'SPEED'] },
  old_lantern: { composure: 6, weak: ['GEAR', 'GRAPH'], weakWhy: { GRAPH: 'A map with true north on it. The lantern goes quiet.' } },
  gale_captain_ch2: { composure: 4, weak: ['GEAR', 'GRAPH'], weakWhy: { GRAPH: 'A plotted course leaves the gale nothing to argue with.' } },
  canal_racer_ch3: { composure: 4, weak: ['DELAY', 'SOUL'], weakWhy: { SOUL: 'Nobody in Amsterdam rides past a warm stroopwafel.' } },
  ace_paris: { composure: 4, weak: ['DELAY', 'GEAR'], weakWhy: ACE_GEAR },
  dee_lay_valet: { composure: 3, weak: ['GRAPH', 'SPEED'] },
  collector: { composure: 6, weak: ['SOUL', 'GRAPH'], weakWhy: { SOUL: 'He has never been there.' } },
  el_arquitecto: { composure: 4, weak: ['SPEED', 'GRIT'], weakWhy: { GRIT: 'He respects anything built slowly, by hand.' } },
  gorge_guardian_ch4: { composure: 4, weak: ['WAVE', 'SPEED'], weakWhy: { SPEED: 'Cross without stopping and there is nothing to guard.' } },
  atlas_mirage_ch4: { composure: 4, weak: ['GEAR', 'SOUL'], weakWhy: { SOUL: 'An old friend\'s tea. The mirage cannot fake that.' } },
  ushers_ny: { composure: 3, weak: ['GRAPH', 'SPEED'] },
  final_call: { composure: 6, weak: ['GRAPH', 'SPEED'], weakWhy: { SPEED: 'Run for the gate and the last call is just a call.' } },
  director_standby: { composure: 7, weak: ['GRAPH', 'SPEED'], weakWhy: { SPEED: 'She cannot reschedule someone already moving.' } },
  ace_chess: { composure: 4, weak: ['DELAY', 'SOUL'], weakWhy: { SOUL: 'He came for the company, not the board.' } },
  dr_sami: { composure: 6, weak: ['WAVE', 'DELAY'], weakWhy: { DELAY: 'Patience. The one thing a rehab test cannot rush.' } },
  sacre_painter: { composure: 3, weak: ['GRIT', 'SOUL'] },
  sacre_busker: { composure: 3, weak: ['SPEED', 'GEAR'] },
  grand_maitre: { composure: 4, weak: ['SPEED', 'DELAY'], weakWhy: { DELAY: 'He plays fast. Making him wait is the whole game.' } },
  ace_spire: { composure: 5, weak: ['DELAY', 'GRIT'], weakWhy: { GRIT: 'Marble does not hurry. Neither do you, up here.' } },
  k27_tide: { composure: 3, weak: ['GEAR', 'GRIT'] },
  k27_gale: { composure: 3, weak: ['GEAR', 'GRAPH'] },
  k27_racer: { composure: 3, weak: ['DELAY', 'SOUL'] },
  k27_gorge: { composure: 3, weak: ['WAVE', 'SPEED'] },
  k27_mirage: { composure: 3, weak: ['GEAR', 'SOUL'] },
  fate_2027: { composure: 8, weak: ['DELAY', 'SOUL'], weakWhy: { SOUL: 'Fate keeps time. It cannot keep company.' } },
};
for (const [id, kit] of Object.entries(FOE_KIT)) {
  const f = STORY_FOES[id];
  if (!f) continue;
  Object.assign(f, kit);
  for (const p of f.phases || []) if (p.name === 'CARRY-ON') Object.assign(p, CARRY_ON_KIT);
}

export const TURN_TEXT = {
  queued: move => `Queued · ${move}`,
  repeat: 'No repeat this turn',
  empty: 'No PP left',
};
