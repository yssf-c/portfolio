// ═══════════════════════════════════════════════
// FOES — battle specs beyond the six arc trainers in
// config.duelists. Same shape (id, name, title, type,
// level, maxHp, xp, intro, victoryLine, defeatLine,
// rematchLine, moves) plus the battle.js extras:
//   scale  { min, max, offset }  level follows the player (scaleFoe)
//   phases [{ at, name?, type?, moves?, line, heal? }]
//   hooks  '<id>' | ['<id>']      registerBattleHook ids
//   countdown { turns, move, line } · copyLoadout { factor }
//   rememberOpener true | { line } · phaseLines [[...], ...]
//   afterDefeat  line shown once the foe is beaten
//   composure n · weak [TYPE…] · weakWhy { TYPE: line }   Duels v2 break layer
//     (ordinary 2–3 pips, Keepers 4–5, bosses 6–8; a phase or a beat's
//     `then` may set its own weak / composure)
// Types: WAVE GRIT GEAR SPEED GRAPH DELAY SOUL FATE MIXED.
// ═══════════════════════════════════════════════

import { STORY_FOES, CARRY_ON_KIT } from './story/foes.js';
import { POSTGAME_FOES } from './story/postgameFoes.js';

export const FOES = {
  // Wild encounter on the roads between cities. Never too hard, never trivial.
  route_backpacker: {
    id: 'route_backpacker', name: 'BACKPACKER', title: '70-LITRE PACK', type: 'GRIT', role: 'wild',
    composure: 2, weak: ['WAVE', 'SPEED'],
    level: 6, maxHp: 70, xp: 60,
    scale: { min: 5, max: 18, offset: -1 },
    intro: 'A backpacker blocks the trail, map upside down. "Hostel\'s this way? Wait. Duel first, map after."',
    victoryLine: 'The backpacker hoists seventy litres back up. "Fair. Which way is north, by the way?"',
    defeatLine: 'Flattened by seventy litres of damp laundry. Sit, breathe, try again.',
    rematchLine: '"Still lost. Feeling lucky, though."',
    moves: [
      { id: 'pack_swing', label: 'PACK SWING', type: 'GRIT', power: 16, line: 'Seventy litres of damp socks swing round like a wrecking ball.' },
      { id: 'trail_mix', label: 'TRAIL MIX', type: 'SOUL', power: 0, heal: 14, line: 'A fistful of warm raisins and one suspicious peanut. Back on track.' },
      { id: 'flip_flops', label: 'FLIP-FLOP DASH', type: 'SPEED', power: 11, hits: 2, line: 'Slap, slap, slap. Flip-flops on gravel, somehow at full speed.' },
    ],
  },

  // Team Layover: an airport double act, then Carry-On (the goose) joins in.
  layover_grunts: {
    id: 'layover_grunts', name: 'DEE & LAY', title: 'TEAM LAYOVER', type: 'DELAY', role: 'rival',
    composure: 3, weak: ['GRAPH', 'SPEED'],
    level: 10, maxHp: 130, xp: 180,
    scale: { min: 8, max: 22, offset: 0 },
    intro: 'DEE: Now boarding: none of your luggage.',
    introLines: ['DEE: Now boarding: none of your luggage.', 'LAY: Please proceed to Carousel Zero. Indefinitely.'],
    victoryLine: 'DEE: Gate change! Everybody to Terminal B!',
    afterDefeat: 'LAY: We don\'t even HAVE a Terminal B!',
    defeatLine: 'Bumped to standby by Team Layover. Get a coffee. Check in again.',
    rematchLine: 'LAY: Your connection has been… involuntarily rescheduled. Again.',
    moves: [
      { id: 'hold_music', label: 'HOLD MUSIC', type: 'DELAY', power: 8, inflict: 'delayed', line: 'DEE: Your wait is very important to us. Please continue waiting.' },
      { id: 'red_tape', label: 'RED TAPE', type: 'GRAPH', power: 6, inflict: 'redtape', line: 'LAY: Form 27-B, in triplicate. Same move twice? Denied.' },
      { id: 'gate_change', label: 'GATE CHANGE', type: 'DELAY', power: 16, line: 'DEE: Gate change! B-forty-two. It is a long way. Run.' },
    ],
    phases: [
      {
        at: 0.5, name: 'CARRY-ON', type: 'SPEED', line: 'CARRY-ON: HONK.', ...CARRY_ON_KIT,
        moves: [
          { id: 'honk', label: 'HONK', type: 'SPEED', power: 20, line: 'CARRY-ON: HONK. It rattles every screen on the concourse.' },
          { id: 'wing_flap', label: 'WING FLAP', type: 'SPEED', power: 9, hits: 2, effect: 'dazzle', chance: 0.4, line: 'Grey feathers everywhere. The departures board disappears.' },
          { id: 'jet_lag', label: 'OVERNIGHT FLIGHT', type: 'DELAY', power: 8, inflict: 'jetlag', line: 'LAY: Enjoy the red-eye. Your body clock now lives in Tokyo.' },
          { id: 'red_tape', label: 'RED TAPE', type: 'GRAPH', power: 6, inflict: 'redtape', line: 'DEE: Carry-On has filed a formal grievance. With the goose union.' },
        ],
      },
    ],
    phaseLines: [['DEE: Carry-On, show him the sizer!', 'LAY: He has priority boarding. Nobody knows why.']],
  },
};

Object.assign(FOES, STORY_FOES, POSTGAME_FOES);

export const foeSpec = (id) => FOES[id] || null;
