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
// Types: WAVE GRIT GEAR SPEED GRAPH DELAY SOUL FATE MIXED.
// ═══════════════════════════════════════════════

import { STORY_FOES } from './story/foes.js';
import { POSTGAME_FOES } from './story/postgameFoes.js';

export const FOES = {
  // Wild encounter on the roads between cities. Never too hard, never trivial.
  route_backpacker: {
    id: 'route_backpacker', name: 'BACKPACKER', title: '70-LITRE PACK', type: 'GRIT', role: 'wild',
    level: 6, maxHp: 70, xp: 60,
    scale: { min: 5, max: 18, offset: -1 },
    intro: 'A backpacker blocks the trail, map upside down. "Hostel’s this way, right? Fight me for it."',
    victoryLine: 'The backpacker shrugs the pack back on. "Fair. You clearly know the road."',
    defeatLine: 'Flattened by seventy litres of laundry. Catch your breath and try again.',
    rematchLine: '"Still lost. Still up for it."',
    moves: [
      { id: 'pack_swing', label: 'PACK SWING', type: 'GRIT', power: 16, line: 'Seventy litres of wet socks swing at you!' },
      { id: 'trail_mix', label: 'TRAIL MIX', type: 'SOUL', power: 0, heal: 14, line: 'A fistful of raisins and regret. Refreshed!' },
      { id: 'flip_flops', label: 'FLIP-FLOP DASH', type: 'SPEED', power: 11, hits: 2, line: 'Slap-slap-slap down the trail!' },
    ],
  },

  // Team Layover: an airport double act, then the goose joins in.
  layover_grunts: {
    id: 'layover_grunts', name: 'DEE & LAY', title: 'TEAM LAYOVER', type: 'DELAY', role: 'rival',
    level: 10, maxHp: 130, xp: 180,
    scale: { min: 8, max: 22, offset: 0 },
    intro: 'DEE: Now boarding: none of your luggage.',
    introLines: ['DEE: Now boarding: none of your luggage.', 'LAY: Please proceed to Carousel Zero. Indefinitely.'],
    victoryLine: 'DEE: Gate change! Run for Terminal B!',
    afterDefeat: 'LAY: We don\'t even HAVE a Terminal B!',
    defeatLine: 'Stuck at the gate with Team Layover. Grab a coffee and re-check in.',
    rematchLine: 'LAY: Your connection has been… cancelled.',
    moves: [
      { id: 'hold_music', label: 'HOLD MUSIC', type: 'DELAY', power: 8, inflict: 'delayed', line: 'DEE: Your call is important to us. Please hold.' },
      { id: 'red_tape', label: 'RED TAPE', type: 'GRAPH', power: 6, inflict: 'redtape', line: 'LAY: Form 27-B. In triplicate. Same move? Denied.' },
      { id: 'gate_change', label: 'GATE CHANGE', type: 'DELAY', power: 16, line: 'DEE: Gate change! Run to B-forty-two!' },
    ],
    phases: [
      {
        at: 0.5, name: 'CARRY-ON', type: 'SPEED', line: 'CARRY-ON: HONK.',
        moves: [
          { id: 'honk', label: 'HONK', type: 'SPEED', power: 20, line: 'CARRY-ON: HONK!' },
          { id: 'wing_flap', label: 'WING FLAP', type: 'SPEED', power: 9, hits: 2, effect: 'dazzle', chance: 0.4, line: 'Feathers everywhere. You can’t see the departures board!' },
          { id: 'jet_lag', label: 'OVERNIGHT FLIGHT', type: 'DELAY', power: 8, inflict: 'jetlag', line: 'LAY: Enjoy your red-eye. Body clock: Tokyo.' },
          { id: 'red_tape', label: 'RED TAPE', type: 'GRAPH', power: 6, inflict: 'redtape', line: 'DEE: The goose has filed a complaint.' },
        ],
      },
    ],
    phaseLines: [['DEE: Goose, NOW!', 'LAY: He has priority boarding.']],
  },
};

Object.assign(FOES, STORY_FOES, POSTGAME_FOES);

export const foeSpec = (id) => FOES[id] || null;
