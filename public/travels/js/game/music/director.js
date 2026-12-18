// ═══════════════════════════════════════════════
// MUSIC DIRECTOR — which cue the moment calls for. Pure: a snapshot of the
// story (chapter, flags), the map and the place in, a cue request out, so
// every trigger in the music direction is testable in Node.
//
//   resolveField(s) → { id, variant?, at?, fade? } | SILENT | null
//     the field layer: local exception > active chapter > regional fallback
//   duelCue(foeId, opts) → { id, variant? } | SILENT
//     "Use actual foe id before role."
//
// Snapshot: { chapter, flag(k), map ('world' or an interior id), x, y,
//   city (city zone name, upper case), region (world region id),
//   fresh (a new game this session), legacy, side (active side quest ids) }
// ═══════════════════════════════════════════════

import { DAYS, dreamOf, dreamDone } from '../comeback.js';

// the five c6:dreaming ids (js/game/dreams.js DREAMS[id].music)
const DREAM_MUSIC = { coxbay: '17', hopewell: '18', amsterdam: '19', tangier: null, newyork: null };

export const SILENT = Object.freeze({ silent: true });
const cue = (id, variant = null, extra = {}) => ({ id, variant, ...extra });
const quiet = (fade = 0.04) => ({ silent: true, fade });

const inRect = (s, r) => s.map === 'world' && s.x >= r.x0 && s.x <= r.x1 && s.y >= r.y0 && s.y <= r.y1;
const GROVE = { x0: 14, y0: 76, x1: 28, y1: 84 };        // Cathedral Grove (js/story/ch1.js)
const HALIFAX = { x0: 196, y0: 138, x1: 228, y1: 160 };  // the c2_fog area (js/story/ch2.js)
const ARENA_MAPS = ['concourse', 'arena', 'tunnels', 'catwalk'];
const ITALY = ['MILANO', 'LA SPEZIA'];
const LAKES = ['LAKE COMO', 'LUCERNE'];

/** Regional fallback (postgame free roam, legacy / frontier): the trip's own places. */
export function regionalCue(s) {
  const c = s.city;
  const local = localInterior(s);
  if (local) return local;
  if (c === 'TORONTO' || s.map === 'cn_tower') return cue('27-toronto');
  if (c === 'PARIS') return cue('08', 'y2027');
  if (c === 'RABAT') return cue('25');
  if (LAKES.includes(c)) return cue('23');
  if (ITALY.includes(c)) return cue('22');
  switch (s.region) {
    case 'pacific': case 'rockies': return cue('02');
    case 'maritimes': case 'atlantic': return cue('04');
    case 'benelux': case 'france': return cue('07');
    case 'iberia': return cue('10');
    case 'morocco': return cue('11');
    case 'newyork': return cue('13');
    case 'alps': return cue('24');
    case 'ontario': return cue('39');
    default: return null; // unknown route keeps the last valid parent
  }
}
/** No opinion of its own: the controller keeps the last valid parent, or plays 01 cold. */
const WEAK = (id = '01') => ({ id, variant: null, weak: true });

/** Interiors that keep their local tune wherever the story is (marked `local`). */
function localInterior(s) {
  const r = localInteriorRaw(s);
  return r ? { ...r, local: true } : null;
}
function localInteriorRaw(s) {
  switch (s.map) {
    case 'tide_cave': return cue('05');
    case 'magnetic_hill': return cue('04', 'hill');
    case 'casino': return cue('09');
    case 'staff_corridor': return cue('09', 'corridor');
    case 'yacht': return cue('09', 'vault');
    case 'caminito': return cue('10', 'gorge');
    case 'frigiliana': case 'maro': return cue('10');
    case 'hercules': return cue('11', 'cave');
    case 'kasbah': return cue('11');
    case 'concourse': case 'arena': return cue('14', 'court');
    case 'tunnels': case 'catwalk': return cue('14', 'strip');
    case 'sacrecoeur': return cue('08', 'y2027');
    case 'duomo': return cue('22');
    case 'como': return cue('23');
    case 'cinque': return cue('22', 'cinque');
    case 'jungfrau': return cue('24');
    case 'cn_tower': return cue('27-toronto');
    default: return null;
  }
}

/** Chapter 6's week as a variant of 15 · One More Tile. */
function comebackVariant(s) {
  const f = s.flag;
  const n = Math.max(0, Math.min(DAYS.length - 1, Math.floor(Number(f('c6:day')) || 0)));
  const day = DAYS[n];
  const night = !!(f('c6:eve') || day.night);
  // the band the week has earned; at night only W is subtracted (order 12)
  let band = 'w0b';                                    // six days later: K alone with low roots
  if (day.week >= 2) band = 'w2';                      // P answers at w2
  if (day.week >= 6) band = 'w6';                      // S at w6
  if (f('c6:boot_off')) band = 'boot';                 // W takes B once the boot comes off
  if (night && band === 'boot') return 'boot-night';
  return band;
}

/**
 * The field cue for a snapshot. `null` = no opinion (keep the last valid parent).
 */
export function resolveField(s) {
  const f = (k) => !!s.flag(k);
  const map = s.map || 'world';
  const city = s.city || null;
  if (s.legacy) return regionalCue(s) || WEAK();
  // the EdgeWalk dare: Toronto keeps its field version of 27 until the Toronto exit,
  // even after the quest's completion clears it from the active side quests
  const inToronto = city === 'TORONTO' || map === 'cn_tower';
  if ((s.side || []).includes('side_toronto') && inToronto) return cue('27-toronto');
  const r = resolveChapter(s, f, map, city);
  return inToronto && r && !r.silent ? { ...r, keepIf: '27-toronto' } : r;
}

function resolveChapter(s, f, map, city) {
  switch (s.chapter) {
    case 'prologue':
      // the title on a fresh save, handing to 01 at the first fridge open (never on Continue)
      if (s.fresh && !f('p:fridge')) return cue('00', null, { then: map === 'house' ? '01:inside' : '01' });
      return cue('01', map === 'house' ? 'inside' : null);
    case 'ch1':
      // the fire: eight P bars from the bonfire night (before its first line), once; then quiet until walking or flying
      if (f('c1:warden') && !f('c1:walk') && !f('c1:home') && (s.atmo === 'bonfire_night' || f('c1:fire_locals'))) return cue('02', 'bonfire');
      if (f('c1:warden') && !f('c1:walk') && !f('c1:home')) return quiet(1.2);   // the walk from the Warden stays bare
      if (map === 'house') return cue('01', 'inside');
      if (inRect(s, GROVE)) return cue('02', 'grove'); // Grove drops drums throughout the rectangle
      return cue('02');
    case 'int1':
      return cue('03');
    case 'ch2': {
      if (!f('c2:depart')) return cue('03');              // 03 holds until the car actually leaves
      const local = localInterior(s);
      if (local) return local;
      if (f('c2:home')) return quiet(0.04); // cut on return to the driveway
      if (inRect(s, HALIFAX) && f('c2:aya') && !f('c2:lantern')) return cue('05'); // the fog, until it lifts
      if (map === 'house') return cue('01', 'inside');
      return cue('04');
    }
    case 'int2':
      if (f('ticket:ams')) return quiet(2.5);             // fade at the ticket handoff
      if (f('i2:fridge')) return cue('06', 'feather', { at: 'B', once: '06:feather' }); // on the feather enter B
      return cue('06');
    case 'ch3': {
      if (!f('c3:fly')) return quiet(0.04);                // silence after the Amsterdam ticket until the flight
      const local = localInterior(s);
      if (local) return local;
      if (city === 'PARIS') return cue('08');
      if (city === 'NICE' && f('c3:cannes') && !f('c3:stakeout')) return cue('07', 'stakeout'); // lose the kit
      return cue('07');
    }
    case 'ch4': {
      if (!f('c4:train')) return cue('07');                // the Riviera keeps 07 until the train
      const local = localInterior(s);
      if (local) return local;
      if (s.region === 'morocco' || city === 'TANGIER' || city === 'LARACHE' || city === 'RABAT') return cue('11');
      return cue('10');
    }
    case 'int3':
      return f('synergy_key') ? cue('12', 'synergy', { at: 'B', once: '12:synergy' }) : cue('12'); // the forged key lands on B
    case 'ch5': {
      if (!f('c5:fly')) return cue('12', 'synergy');      // Ottawa keeps 12:synergy until the flight
      // the screens cut out (quarter → lockdown), and from Standby's fall through the clinic
      if (f('c5:quarter') && !f('c5:lockdown')) return quiet(0.04);
      if (f('c5:standby')) return quiet(0.04);
      if (ARENA_MAPS.includes(map)) {
        if (map === 'tunnels' || map === 'catwalk') return cue('14', 'strip');
        // at lockdown return on B; the court restores O
        return f('c5:lockdown') ? cue('14', 'court', { at: 'B', once: '14:lockdown' }) : cue('14');
      }
      return cue('13');
    }
    case 'ch6': {
      if (f('trip:2027')) return cue('16');                // the rebooking: once, then rest
      const dreamId = typeof s.flag('c6:dreaming') === 'string' ? s.flag('c6:dreaming') : null;
      if (dreamId) {
        // inside a dream (and on a reload into one): its own cue, or its silence
        const m = DREAM_MUSIC[dreamId];
        return m ? cue(m) : quiet(0.06);
      }
      if (!(Math.floor(Number(s.flag('c6:day')) || 0) > 0)) return quiet(0.04); // day zero: only the boot
      if (map === 'house' && f('c6:eve')) {
        // the last two dreams start in the house when the fridge first glows that evening
        const n = Math.floor(Number(s.flag('c6:day')) || 0);
        const d = dreamOf(n);
        if (d && !dreamDone(Number(s.flag('c6:dreams')) || 0, d)) {
          if (d === 'tangier') return cue('20');
          if (d === 'newyork') return cue('21');
        }
      }
      return cue('15', comebackVariant(s));
    }
    case 'ch7': {
      if (!f('c7:paris')) return cue('16');                // the spent 16 carries under the platform
      if (f('c7:rabat')) return quiet(1.5);                // the tower shutter, then the bench
      if (f('c7:summit') && !f('c7:down')) return quiet(0.04); // the summit wait, the answer, the descent
      if (f('c7:down') && !f('c7:larache')) return cue('23', 'lucerne', { at: 'B', once: '23:lucerne' }); // Lucerne, the bridge, until the steamer
      if (f('c7:rabat_in')) return cue('25', 'rabat', { at: 'B', once: '25:rabat' }); // Rabat: B with K, no drum
      if (f('c7:larache')) return cue('25');                // the road south from Larache: 25 from A
      const local = localInterior(s);
      if (local) return local;
      if (LAKES.includes(city)) return cue('23');
      // the Alps only from the approach itself: an Italian road with no city name stays 22
      if (f('c7:alps') || city === 'INTERLAKEN') return cue('24');
      return cue('22');
    }
    case 'epilogue':
      if (f('ep:done')) return regionalCueHome(s);
      return quiet(0.25);
    case 'postgame':
      return regionalCueHome(s);
    default:
      return regionalCue(s) || WEAK();
  }
}

/** After the trip: Ottawa and the house are 39; the places restore their own tunes on arrival;
 * an unknown road keeps the last valid parent (01 only when nothing has played yet). */
function regionalCueHome(s) {
  if (s.map === 'house') return cue('39');
  const r = regionalCue(s);
  if (r) return r;
  return WEAK();
}

// ── Duels ──
// Keepers play 28 with their home chapter's lead on A
const KEEPER_LEAD = {
  // the unsuffixed config.duelists ids (data/config.js) first
  tide_warden: 'W', gale_captain: 'R', canal_racer: 'P', gorge_guardian: 'Pgut', atlas_mirage: 'Poud',
  bar_judge: 'W', tide_warden_ch1: 'W', k27_tide: 'W', pg_bar_judge: 'W', pg_tide_warden: 'W',
  magnetist: 'R', gale_captain_ch2: 'R', k27_gale: 'R', pg_magnetist: 'R', pg_gale_captain: 'R',
  canal_racer_ch3: 'P', k27_racer: 'P', pg_canal_racer: 'P',
  el_arquitecto: 'Pgut', gorge_guardian_ch4: 'Pgut', k27_gorge: 'Pgut', pg_el_arquitecto: 'Pgut', pg_gorge_guardian: 'Pgut',
  atlas_mirage_ch4: 'Poud', k27_mirage: 'Poud', pg_atlas_mirage: 'Poud', // 11's P for Mirage
  dr_sami: 'K', // 15's K for Sami
  grand_maitre: null,
};
const LAYOVER = ['dee_lay', 'dee_lay_cave', 'dee_lay_valet', 'ushers_ny', 'layover_grunts'];

/**
 * The duel theme for a foe. `scripted` = the 2026 duel.run (31: silence).
 * @returns {{id:string, variant?:string|null, noLossJingle?:boolean, noWinJingle?:boolean}|typeof SILENT}
 */
export function duelCue(foeId, { scripted = false } = {}) {
  if (scripted) return { ...SILENT, scripted: true, noLossJingle: true, noWinJingle: true };
  const id = String(foeId || '');
  if (id === 'fate_2027') return cue('32');
  if (id === 'fate_2028') return cue('32', 'y2028');
  if (id === 'old_lantern') return cue('28-lantern');
  if (id === 'collector') return cue('29');
  if (id === 'pg_collector') return cue('29', 'pg');
  if (id === 'director_standby') return cue('30', null, { noWinJingle: true }); // beating her cuts straight to the buzzer
  if (id === 'final_call') return cue('30');
  if (id === 'pg_standby') return cue('30', 'pg');
  if (LAYOVER.some((x) => id === x || id.startsWith('dee_lay'))) return cue('30-dee');
  if (id === 'ace_chess') return cue('27-chess');
  if (id === 'tower_ace' || id.startsWith('ace_')) return cue('27');
  if (id in KEEPER_LEAD || id.startsWith('k27_') || id.startsWith('pg_')) {
    const lead = KEEPER_LEAD[id];
    return cue('28', lead ? `lead-${lead}` : null);
  }
  if (id === 'local_plunge' || id.startsWith('local')) return cue('26', 'locals');
  return cue('26'); // ordinary travellers, Lab Mate and unlisted trainers
}

export const keyOf = (r) => (!r ? 'none' : r.silent ? 'SILENT' : `${r.id}|${r.variant || ''}`);
