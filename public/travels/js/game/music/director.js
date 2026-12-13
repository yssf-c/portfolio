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

/** Interiors that keep their local tune wherever the story is. */
function localInterior(s) {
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
  if (f('c6:eve') || day.night) return 'night';       // at night subtract W
  if (f('c6:boot_off')) return 'boot';                 // W takes B once the boot comes off
  if (day.week >= 6) return 'w6';                      // S at w6
  if (day.week >= 2) return 'w2';                      // P answers at w2
  return 'w0b';                                        // six days later: K alone with low roots
}

/**
 * The field cue for a snapshot. `null` = no opinion (keep the last valid parent).
 */
export function resolveField(s) {
  const f = (k) => !!s.flag(k);
  const map = s.map || 'world';
  const city = s.city || null;
  if (s.legacy) return regionalCue(s) || cue('01');
  // the EdgeWalk dare: Toronto keeps its field version of 27 until the Toronto exit
  if ((s.side || []).includes('side_toronto') && (city === 'TORONTO' || map === 'cn_tower')) return cue('27-toronto');
  switch (s.chapter) {
    case 'prologue':
      // the title on a fresh save, handing to 01 at the first fridge open (never on Continue)
      if (s.fresh && !f('p:fridge')) return cue('00', null, { then: '01' });
      return cue('01', map === 'house' ? 'inside' : null);
    case 'ch1':
      if (f('c1:warden') && !f('c1:fire_locals')) return quiet(1.2);   // the walk to the fire stays bare
      if (f('c1:fire_locals') && !f('c1:bonfire')) return cue('02', 'bonfire'); // A a on P, once, then rest
      if (f('c1:bonfire') && !f('c1:walk') && !f('c1:home')) return quiet(1.2);
      if (map === 'house') return cue('01', 'inside');
      if (inRect(s, GROVE) && !f('c1:grove')) return cue('02', 'grove'); // Grove drops drums
      return cue('02');
    case 'int1':
      return cue('03');
    case 'ch2': {
      const local = localInterior(s);
      if (local) return local;
      if (f('c2:home')) return quiet(0.04); // cut on return to the driveway
      if (inRect(s, HALIFAX) && f('c2:aya') && !f('c2:lantern')) return cue('05'); // the fog, until it lifts
      if (map === 'house') return cue('01', 'inside');
      return cue('04');
    }
    case 'int2':
      if (f('ticket:ams')) return quiet(2.5);             // fade at the ticket handoff
      if (f('i2:fridge')) return cue('06', 'feather', { at: 'B' }); // on the feather enter B
      return cue('06');
    case 'ch3': {
      const local = localInterior(s);
      if (local) return local;
      if (city === 'PARIS') return cue('08');
      if (city === 'NICE' && f('c3:cannes') && !f('c3:stakeout')) return cue('07', 'stakeout'); // lose the kit
      return cue('07');
    }
    case 'ch4': {
      const local = localInterior(s);
      if (local) return local;
      if (s.region === 'morocco' || city === 'TANGIER' || city === 'LARACHE' || city === 'RABAT') return cue('11');
      return cue('10');
    }
    case 'int3':
      return cue('12', f('synergy_key') ? 'synergy' : null);
    case 'ch5': {
      if (ARENA_MAPS.includes(map)) {
        if (map === 'tunnels' || map === 'catwalk') return cue('14', 'strip');
        // at lockdown return on B; the court restores O
        return f('c5:lockdown') ? cue('14', 'court', { at: 'B' }) : cue('14');
      }
      return cue('13');
    }
    case 'ch6': {
      if (f('trip:2027')) return cue('16');                // the rebooking: once, then rest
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
      if (!f('c7:paris')) return cue('16');                // carry 16 under the platform
      if (f('c7:rabat')) return quiet(1.5);                // the tower shutter, then the bench
      if (f('c7:summit') && !(f('c7:down') && city === 'LUCERNE')) return quiet(1.2); // summit wait, aftermath, descent
      if (city === 'LUCERNE') return cue('23', 'lucerne');
      if (f('c7:rabat_in')) return cue('25', 'rabat', { at: 'B' });
      if (s.region === 'morocco' || city === 'LARACHE' || city === 'RABAT') return cue('25');
      const local = localInterior(s);
      if (local) return local;
      if (city === 'LAKE COMO') return cue('23');
      if (city === 'INTERLAKEN' || s.region === 'alps' && !ITALY.includes(city) && city !== 'LAKE COMO') return cue('24');
      return cue('22');
    }
    case 'epilogue':
      if (f('ep:done')) return regionalCueHome(s);
      return quiet(0.25);
    case 'postgame':
      return regionalCueHome(s);
    default:
      return regionalCue(s) || cue('01');
  }
}

/** After the trip: home is 39, the places restore their own tunes on arrival. */
function regionalCueHome(s) {
  const r = regionalCue(s);
  if (!r || (r.id === '39')) return cue('39');
  return r;
}

// ── Duels ──
// Keepers play 28 with their home chapter's lead on A
const KEEPER_LEAD = {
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
  if (scripted) return { ...SILENT, scripted: true, noLossJingle: true };
  const id = String(foeId || '');
  if (id === 'fate_2027') return cue('32');
  if (id === 'fate_2028') return cue('32', 'y2028');
  if (id === 'old_lantern') return cue('28-lantern');
  if (id === 'collector') return cue('29');
  if (id === 'pg_collector') return cue('29', 'pg');
  if (id === 'director_standby') return cue('30', null, { noLossJingle: true }); // her win cuts to silence
  if (id === 'final_call') return cue('30');
  if (id === 'pg_standby') return cue('30', 'pg');
  if (LAYOVER.some((x) => id === x || id.startsWith('dee_lay'))) return cue('30-dee');
  if (id === 'ace_chess') return cue('27-chess');
  if (id.startsWith('ace_')) return cue('27');
  if (id in KEEPER_LEAD || id.startsWith('k27_') || id.startsWith('pg_')) {
    const lead = KEEPER_LEAD[id];
    return cue('28', lead ? `lead-${lead}` : null);
  }
  if (id === 'local_plunge' || id.startsWith('local')) return cue('26', 'locals');
  return cue('26'); // ordinary travellers, Lab Mate and unlisted trainers
}

export const keyOf = (r) => (!r ? 'none' : r.silent ? 'SILENT' : `${r.id}|${r.variant || ''}`);
