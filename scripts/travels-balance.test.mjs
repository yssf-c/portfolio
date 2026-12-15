// Balance pins for every story battle (Duels v2 — The Kit).
//
// Each fight is replayed at the player state a real playthrough reaches it
// with (level, the auto-packed six-technique carry-on + snack, technique
// ranks earned from the campaign's own use, traits, seated pack; auto mode
// packs for the duel, as main.js does at fight time), recorded
// from the scratch campaign harness for each Travel Style; "<style>+" is the
// same save with the style's other forgeable synergy as its signature (the
// auto pack rebuilt around it). Fights the straight playthrough skips
// (route_backpacker, layover_grunts, sacre_busker) are packed for that foe
// at the save of the story fight beside them (dee_lay, magnetist,
// sacre_painter). Re-recorded after the auto pack stopped spending a slot
// on a small heal the snack covers (carryon.autoPack / hitsHard). Packs
// are technique ids from data/techniques.js: "id:2" / "id:3" = Rank II / III,
// "id*" = the snack fed through Second Stomach. The foe is built from the
// live data files (data/story/foes.js, data/foes.js, config.duelists), so
// tuning a foe moves these numbers. The three players are battle.js POLICIES:
//   sensible  finishes, heals in time, guards a big HEAVY / CHARGE, reads a
//             DELAY before the clock, probes for hidden weaknesses, breaks
//             composure, spends and banks momentum (CATCH BREATH)
//   average   usually the hardest affordable hit, sometimes anything; heals
//             only when very low; reads nothing
//   careless  the first usable technique every turn
// Targets: sensible 85–100% everywhere; average wins most ordinary fights and
// roughly half to most Keepers and bosses; careless can lose to Keepers and
// bosses; nothing is a coin flip for a sensible player.
// Turns: ordinary 3–5, Keepers 6–9, bosses up to ~12 (a little slack here for
// seed noise). The Collector is easy by design; the Cinque Terre Keepers are
// short sprints by design; New York's Fate is scripted (not here).
// Changed for v2 (deliberately): packs are 6 + snack with ranks, packed for
// the duel at hand (carryon.resolveCarryOn({ foe })); the policies come from
// battle.js; the SUMMER '28 / road floor exception is gone (it clears 85%).
// The harness that produced the tables lives outside the repo; this file is
// self-contained. Rerun: node --test scripts/travels-balance.test.mjs
// (BALANCE_REPORT=1 prints the table).

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import config from "../public/travels/data/config.js";
import { FOES } from "../public/travels/data/foes.js";
import { TECH } from "../public/travels/data/techniques.js";
import { ACE_COUNTER_MOVES } from "../public/travels/data/story/ch7.js";
import {
  createBattle, startEvents, resolveTurn, playerLocked, scaleFoe, easierFoe, seededRng, POLICIES,
} from "../public/travels/js/game/battle.js";
import { SECOND_STOMACH_BATTLE } from "../public/travels/js/game/carryon.js";
import { fateSpec } from "../public/travels/js/game/fate.js";
import { aceSpec } from "../public/travels/js/game/counterpick.js";

const PASSIVE = {
  water: config.firstArcPassives.pacific,
  road: config.firstArcPassives.atlantic,
  table: config.firstArcPassives.med,
};

/** "id", "id:2", "paella_feast*" → the move the carry-on hands the duel. */
function techOf(pin) {
  const fed = pin.endsWith("*");
  const [id, r] = pin.replace("*", "").split(":");
  const t = TECH[id];
  assert.ok(t, `a technique called ${id}`);
  const m = { ...t, rank: Array.isArray(t.ranks) ? Number(r || 1) : 1 };
  return fed ? { ...m, heal: Math.round(m.heal * SECOND_STOMACH_BATTLE), stomach: true } : m;
}

// Recorded from the scratch campaign harness (one save per style).
const FIGHTS = [
  {id:"lab_mate",key:"lab_mate",level:1,packs:{"water":"graph_shortcut trail_dash shutter_burst a7iii_flash second_wind paella_feast*","road":"graph_shortcut trail_dash shutter_burst a7iii_flash second_wind paella_feast*","table":"graph_shortcut trail_dash shutter_burst a7iii_flash second_wind paella_feast*"}},
  {id:"ace_warmup",key:"ace_warmup",level:1,packs:{"water":"graph_shortcut trail_dash shutter_burst a7iii_flash second_wind paella_feast*","road":"graph_shortcut trail_dash shutter_burst a7iii_flash second_wind paella_feast*","table":"graph_shortcut trail_dash shutter_burst a7iii_flash second_wind paella_feast*"}},
  {id:"dee_lay",key:"dee_lay",level:2,packs:{"water":"graph_shortcut trail_dash shutter_burst a7iii_flash stair_count second_wind paella_feast*","road":"graph_shortcut trail_dash shutter_burst a7iii_flash stair_count second_wind paella_feast*","table":"graph_shortcut trail_dash shutter_burst a7iii_flash stair_count second_wind paella_feast*"}},
  {id:"route_backpacker",key:"route_backpacker",level:2,packs:{"water":"graph_shortcut trail_dash shutter_burst a7iii_flash stair_count second_wind paella_feast*","road":"graph_shortcut trail_dash shutter_burst a7iii_flash stair_count second_wind paella_feast*","table":"graph_shortcut trail_dash shutter_burst a7iii_flash stair_count second_wind paella_feast*"}},
  {id:"bar_judge",key:"bar_judge",level:3,packs:{"water":"graph_shortcut trail_dash shutter_burst a7iii_flash seawall_sprint stair_count paella_feast*","road":"graph_shortcut trail_dash shutter_burst a7iii_flash seawall_sprint stair_count paella_feast*","table":"graph_shortcut trail_dash shutter_burst a7iii_flash seawall_sprint stair_count paella_feast*"}},
  {id:"local_plunge",key:"local_plunge",level:5,packs:{"water":"clean_finish graph_shortcut trail_dash shutter_burst a7iii_flash seawall_sprint paella_feast*","road":"clean_finish graph_shortcut trail_dash shutter_burst a7iii_flash seawall_sprint paella_feast*","table":"clean_finish graph_shortcut trail_dash shutter_burst a7iii_flash seawall_sprint paella_feast*"}},
  {id:"tide_warden",key:"tide_warden_ch1",level:6,packs:{"water":"clean_finish graph_shortcut trail_dash shutter_burst a7iii_flash seawall_sprint paella_feast*","road":"clean_finish graph_shortcut trail_dash shutter_burst a7iii_flash seawall_sprint paella_feast*","table":"clean_finish graph_shortcut trail_dash shutter_burst a7iii_flash seawall_sprint paella_feast*"}},
  {id:"magnetist",key:"magnetist",level:8,packs:{"water":"cox_bay_swell graph_shortcut trail_dash shutter_burst:2 a7iii_flash read_the_set paella_feast*","road":"cox_bay_swell graph_shortcut trail_dash shutter_burst:2 a7iii_flash read_the_set paella_feast*","table":"cox_bay_swell graph_shortcut:2 trail_dash shutter_burst:2 a7iii_flash read_the_set paella_feast*"}},
  {id:"layover_grunts",key:"layover_grunts",level:8,packs:{"water":"cox_bay_swell graph_shortcut trail_dash shutter_burst:2 a7iii_flash read_the_set paella_feast*","road":"cox_bay_swell graph_shortcut trail_dash shutter_burst:2 a7iii_flash read_the_set paella_feast*","table":"cox_bay_swell graph_shortcut:2 trail_dash shutter_burst:2 a7iii_flash read_the_set paella_feast*"}},
  {id:"dee_lay_cave",key:"dee_lay_cave",level:9,packs:{"water":"cox_bay_swell graph_shortcut trail_dash shutter_burst:2 a7iii_flash read_the_set paella_feast*","road":"cox_bay_swell graph_shortcut trail_dash shutter_burst:2 a7iii_flash read_the_set paella_feast*","table":"cox_bay_swell graph_shortcut:2 trail_dash shutter_burst:2 a7iii_flash read_the_set paella_feast*"}},
  {id:"old_lantern",key:"old_lantern",level:10,packs:{"water":"cox_bay_swell graph_shortcut:2 trail_dash shutter_burst:2 a7iii_flash read_the_set paella_feast*","road":"cox_bay_swell graph_shortcut:2 trail_dash shutter_burst:2 a7iii_flash read_the_set paella_feast*","table":"cox_bay_swell graph_shortcut:2 trail_dash shutter_burst:2 a7iii_flash read_the_set paella_feast*"}},
  {id:"gale_captain",key:"gale_captain_ch2",level:11,packs:{"water":"cox_bay_swell graph_shortcut:2 trail_dash shutter_burst:2 a7iii_flash read_the_set paella_feast*","road":"cox_bay_swell graph_shortcut:2 trail_dash shutter_burst:2 a7iii_flash read_the_set paella_feast*","table":"cox_bay_swell graph_shortcut:2 a7iii_flash:2 fundy_tidebreak read_the_set clean_finish paella_feast*"}},
  {id:"canal_racer",key:"canal_racer_ch3",level:12,packs:{"water":"cox_bay_swell graph_shortcut:2 a7iii_flash:2 fundy_tidebreak read_the_set clean_finish paella_feast*","road":"cox_bay_swell graph_shortcut:2 trail_dash shutter_burst:2 a7iii_flash read_the_set paella_feast*","table":"cox_bay_swell graph_shortcut:2 a7iii_flash:2 fundy_tidebreak read_the_set:2 clean_finish paella_feast*"}},
  {id:"ace_paris",key:"ace_paris",level:13,packs:{"water":"cox_bay_swell graph_shortcut:2 a7iii_flash:2 fundy_tidebreak read_the_set:2 canal_cadence paella_feast*","road":"cox_bay_swell graph_shortcut:2 trail_dash shutter_burst:2 a7iii_flash read_the_set:2 paella_feast*","table":"cox_bay_swell graph_shortcut:2 a7iii_flash:2 fundy_tidebreak read_the_set:2 canal_cadence paella_feast*"}},
  {id:"dee_lay_valet",key:"dee_lay_valet",level:14,packs:{"water":"cox_bay_swell graph_shortcut:2 a7iii_flash:2 red_carpet read_the_set:2 canal_cadence paella_feast*","road":"cox_bay_swell:2 clean_finish graph_shortcut:2 a7iii_flash:2 red_carpet read_the_set:2 paella_feast*","table":"cox_bay_swell graph_shortcut:2 a7iii_flash:2 red_carpet read_the_set:2 canal_cadence paella_feast*"}},
  {id:"collector",key:"collector",level:15,packs:{"water":"cox_bay_swell graph_shortcut:2 a7iii_flash:2 red_carpet read_the_set:2 canal_cadence paella_feast*","road":"cox_bay_swell:2 clean_finish graph_shortcut:2 a7iii_flash:2 red_carpet read_the_set:2 paella_feast*","table":"cox_bay_swell graph_shortcut:2 a7iii_flash:2 red_carpet read_the_set:2 canal_cadence paella_feast*"}},
  {id:"el_arquitecto",key:"el_arquitecto",level:16,packs:{"water":"cox_bay_swell:2 clean_finish graph_shortcut:2 a7iii_flash:2 red_carpet canal_cadence paella_feast*","road":"cox_bay_swell:2 clean_finish graph_shortcut:2 a7iii_flash:2 red_carpet canal_cadence paella_feast*","table":"cox_bay_swell:2 clean_finish graph_shortcut:3 a7iii_flash:2 red_carpet canal_cadence paella_feast*"}},
  {id:"gorge_guardian",key:"gorge_guardian_ch4",level:17,packs:{"water":"cox_bay_swell:2 clean_finish graph_shortcut:2 a7iii_flash:2 red_carpet read_the_set:2 paella_feast*","road":"cox_bay_swell:2 clean_finish graph_shortcut:2 a7iii_flash:2 red_carpet read_the_set:2 paella_feast*","table":"cox_bay_swell:2 clean_finish graph_shortcut:3 a7iii_flash:2 red_carpet read_the_set:2 paella_feast*"}},
  {id:"atlas_mirage",key:"atlas_mirage_ch4",level:18,packs:{"water":"cox_bay_swell:2 one_plank_wide graph_shortcut:2 a7iii_flash:2 red_carpet read_the_set:2 larache_atay*","road":"cox_bay_swell:2 one_plank_wide graph_shortcut:2 a7iii_flash:2 red_carpet read_the_set:2 larache_atay*","table":"cox_bay_swell:2 one_plank_wide graph_shortcut:3 a7iii_flash:2 red_carpet read_the_set:2 larache_atay*"}},
  {id:"ushers_ny",key:"ushers_ny",level:19,packs:{"water":"double_ocean graph_shortcut:2 a7iii_flash:2 read_the_set:2 canal_cadence cox_bay_swell:2 larache_atay*","water+":"solar_riptide graph_shortcut:2 a7iii_flash:2 red_carpet read_the_set:2 canal_cadence larache_atay*","road":"road_rush graph_shortcut:3 a7iii_flash:2 fundy_tidebreak read_the_set:2 cox_bay_swell:2 larache_atay*","road+":"strait_breaker graph_shortcut:3 a7iii_flash:2 fundy_tidebreak read_the_set:2 cox_bay_swell:2 larache_atay*","table":"medina_tempest graph_shortcut:3 a7iii_flash:2 fundy_tidebreak read_the_set:2 canal_cadence:2 larache_atay*","table+":"horizon_gambit graph_shortcut:3 a7iii_flash:2 fundy_tidebreak read_the_set:2 canal_cadence:2 larache_atay*"}},
  {id:"final_call",key:"final_call",level:19,packs:{"water":"double_ocean graph_shortcut:3 a7iii_flash:2 read_the_set:2 canal_cadence:2 cox_bay_swell:2 larache_atay*","water+":"solar_riptide graph_shortcut:3 a7iii_flash:2 red_carpet read_the_set:2 canal_cadence:2 larache_atay*","road":"road_rush graph_shortcut:3 a7iii_flash:2 fundy_tidebreak read_the_set:2 cox_bay_swell:2 larache_atay*","road+":"strait_breaker graph_shortcut:3 a7iii_flash:2 fundy_tidebreak read_the_set:2 cox_bay_swell:2 larache_atay*","table":"medina_tempest graph_shortcut:3 a7iii_flash:2 fundy_tidebreak read_the_set:2 canal_cadence:2 larache_atay*","table+":"horizon_gambit graph_shortcut:3 a7iii_flash:2 fundy_tidebreak read_the_set:2 canal_cadence:2 larache_atay*"}},
  {id:"director_standby",key:"director_standby",level:20,packs:{"water":"double_ocean graph_shortcut:3 a7iii_flash:2 read_the_set:3 canal_cadence:2 cox_bay_swell:2 larache_atay*","water+":"solar_riptide graph_shortcut:3 a7iii_flash:2 red_carpet read_the_set:3 canal_cadence:2 larache_atay*","road":"road_rush graph_shortcut:3 a7iii_flash:2 fundy_tidebreak read_the_set:2 cox_bay_swell:2 larache_atay*","road+":"strait_breaker graph_shortcut:3 a7iii_flash:2 fundy_tidebreak read_the_set:2 cox_bay_swell:2 larache_atay*","table":"medina_tempest graph_shortcut:3 a7iii_flash:2 fundy_tidebreak read_the_set:3 canal_cadence:2 larache_atay*","table+":"horizon_gambit graph_shortcut:3 a7iii_flash:2 fundy_tidebreak read_the_set:3 canal_cadence:2 larache_atay*"}},
  {id:"ace_chess",key:"ace_chess",level:21,packs:{"water":"exact_change graph_shortcut:3 a7iii_flash:2 high_roller magic_square measure_twice larache_atay*","water+":"exact_change graph_shortcut:3 a7iii_flash:2 red_carpet high_roller magic_square larache_atay*","road":"exact_change graph_shortcut:3 a7iii_flash:2 high_roller magic_square measure_twice larache_atay*","road+":"exact_change graph_shortcut:3 a7iii_flash:2 high_roller magic_square measure_twice larache_atay*","table":"medina_tempest graph_shortcut:3 a7iii_flash:2 exact_change high_roller magic_square larache_atay*","table+":"exact_change graph_shortcut:3 a7iii_flash:2 high_roller magic_square measure_twice larache_atay*"},blockTypes:["WAVE","GRIT","SPEED"]},
  {id:"dr_sami",key:"dr_sami",level:21,packs:{"water":"double_ocean graph_shortcut:3 a7iii_flash:2 heel_drop canal_cadence:2 cox_bay_swell:2 larache_atay*","water+":"solar_riptide graph_shortcut:3 cox_bay_swell:2 red_carpet heel_drop canal_cadence:2 larache_atay*","road":"road_rush graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop cox_bay_swell:2 larache_atay*","road+":"strait_breaker graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop cox_bay_swell:2 larache_atay*","table":"medina_tempest graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop canal_cadence:2 larache_atay*","table+":"horizon_gambit graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop canal_cadence:2 larache_atay*"},traits:["lucid"]},
  {id:"sacre_painter",key:"sacre_painter",level:22,packs:{"water":"double_ocean graph_shortcut:3 a7iii_flash:2 heel_drop canal_cadence:2 cox_bay_swell:2 larache_atay*","water+":"solar_riptide graph_shortcut:3 a7iii_flash:2 red_carpet heel_drop canal_cadence:2 larache_atay*","road":"road_rush graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop cox_bay_swell:2 larache_atay*","road+":"strait_breaker graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop cox_bay_swell:2 larache_atay*","table":"medina_tempest graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop canal_cadence:2 larache_atay*","table+":"horizon_gambit graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop canal_cadence:2 larache_atay*"},traits:["scar_tissue","lucid"],year:"2027"},
  {id:"sacre_busker",key:"sacre_busker",level:22,packs:{"water":"double_ocean graph_shortcut:3 a7iii_flash:2 heel_drop canal_cadence:2 cox_bay_swell:2 larache_atay*","water+":"solar_riptide graph_shortcut:3 a7iii_flash:2 red_carpet heel_drop canal_cadence:2 larache_atay*","road":"road_rush graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop cox_bay_swell:2 larache_atay*","road+":"strait_breaker graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop cox_bay_swell:2 larache_atay*","table":"medina_tempest graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop canal_cadence:2 larache_atay*","table+":"horizon_gambit graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop canal_cadence:2 larache_atay*"},traits:["scar_tissue","lucid"],year:"2027"},
  {id:"grand_maitre",key:"grand_maitre",level:22,packs:{"water":"double_ocean graph_shortcut:3 a7iii_flash:2 heel_drop canal_cadence:2 cox_bay_swell:2 larache_atay*","water+":"solar_riptide graph_shortcut:3 a7iii_flash:2 red_carpet heel_drop canal_cadence:2 larache_atay*","road":"road_rush graph_shortcut:3 a7iii_flash:2 canal_cadence heel_drop cox_bay_swell:2 larache_atay*","road+":"strait_breaker graph_shortcut:3 a7iii_flash:2 fundy_tidebreak canal_cadence cox_bay_swell:2 larache_atay*","table":"medina_tempest graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop canal_cadence:2 larache_atay*","table+":"horizon_gambit graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop canal_cadence:2 larache_atay*"},traits:["scar_tissue","lucid"],year:"2027"},
  {id:"ace_spire",key:"ace_spire",level:23,packs:{"water":"double_ocean graph_shortcut:3 a7iii_flash:2 heel_drop canal_cadence:2 cox_bay_swell:2 larache_atay*","water+":"solar_riptide graph_shortcut:3 a7iii_flash:2 red_carpet heel_drop canal_cadence:2 larache_atay*","road":"road_rush graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop cox_bay_swell:2 larache_atay*","road+":"strait_breaker graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop cox_bay_swell:2 larache_atay*","table":"medina_tempest graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop canal_cadence:2 larache_atay*","table+":"horizon_gambit graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop canal_cadence:2 larache_atay*"},traits:["scar_tissue","lucid"],year:"2027",favourite:"WAVE"},
  {id:"k27_tide",key:"k27_tide",level:24,packs:{"water":"double_ocean graph_shortcut:3 a7iii_flash:2 heel_drop:2 canal_cadence:2 cox_bay_swell:2 larache_atay*","water+":"solar_riptide graph_shortcut:3 a7iii_flash:2 red_carpet heel_drop:2 canal_cadence:2 larache_atay*","road":"road_rush graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop:2 cox_bay_swell:2 larache_atay*","road+":"strait_breaker graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop:2 cox_bay_swell:2 larache_atay*","table":"medina_tempest graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop:2 canal_cadence:2 larache_atay*","table+":"horizon_gambit graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop:2 canal_cadence:2 larache_atay*"},traits:["scar_tissue","lucid"],year:"2027"},
  {id:"k27_gale",key:"k27_gale",level:24,packs:{"water":"double_ocean graph_shortcut:3 a7iii_flash:2 heel_drop:2 canal_cadence:2 cox_bay_swell:2 larache_atay*","water+":"solar_riptide graph_shortcut:3 a7iii_flash:2 red_carpet heel_drop:2 canal_cadence:2 larache_atay*","road":"road_rush graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop:2 cox_bay_swell:2 larache_atay*","road+":"strait_breaker graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop:2 cox_bay_swell:2 larache_atay*","table":"medina_tempest graph_shortcut:3 a7iii_flash:3 fundy_tidebreak heel_drop:2 canal_cadence:2 larache_atay*","table+":"horizon_gambit graph_shortcut:3 a7iii_flash:3 fundy_tidebreak heel_drop:2 canal_cadence:2 larache_atay*"},traits:["scar_tissue","lucid"],year:"2027"},
  {id:"k27_racer",key:"k27_racer",level:24,packs:{"water":"double_ocean graph_shortcut:3 a7iii_flash:2 heel_drop:2 canal_cadence:2 patience larache_atay*","water+":"solar_riptide graph_shortcut:3 patience red_carpet heel_drop:2 canal_cadence:2 larache_atay*","road":"road_rush graph_shortcut:3 a7iii_flash:2 patience heel_drop:2 cox_bay_swell:2 larache_atay*","road+":"strait_breaker graph_shortcut:3 a7iii_flash:2 fundy_tidebreak patience cox_bay_swell:2 larache_atay*","table":"medina_tempest graph_shortcut:3 patience fundy_tidebreak heel_drop:2 canal_cadence:2 larache_atay*","table+":"horizon_gambit graph_shortcut:3 a7iii_flash:3 fundy_tidebreak heel_drop:2 patience larache_atay*"},traits:["scar_tissue","lucid"],year:"2027"},
  {id:"k27_gorge",key:"k27_gorge",level:25,packs:{"water":"double_ocean graph_shortcut:3 a7iii_flash:2 heel_drop:2 canal_cadence:2 cox_bay_swell:2 larache_atay*","water+":"solar_riptide graph_shortcut:3 cox_bay_swell:2 red_carpet heel_drop:2 canal_cadence:2 larache_atay*","road":"road_rush graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop:2 cox_bay_swell:2 larache_atay*","road+":"strait_breaker graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop:2 cox_bay_swell:2 larache_atay*","table":"medina_tempest graph_shortcut:3 a7iii_flash:3 fundy_tidebreak heel_drop:2 canal_cadence:2 larache_atay*","table+":"horizon_gambit graph_shortcut:3 a7iii_flash:3 fundy_tidebreak heel_drop:2 canal_cadence:2 larache_atay*"},traits:["scar_tissue","lucid"],year:"2027"},
  {id:"k27_mirage",key:"k27_mirage",level:25,packs:{"water":"double_ocean graph_shortcut:3 a7iii_flash:2 heel_drop:2 canal_cadence:2 cox_bay_swell:2 larache_atay*","water+":"solar_riptide graph_shortcut:3 a7iii_flash:2 red_carpet heel_drop:2 canal_cadence:2 larache_atay*","road":"road_rush graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop:2 cox_bay_swell:2 larache_atay*","road+":"strait_breaker graph_shortcut:3 a7iii_flash:2 fundy_tidebreak heel_drop:2 cox_bay_swell:2 larache_atay*","table":"medina_tempest graph_shortcut:3 a7iii_flash:3 fundy_tidebreak:2 heel_drop:2 canal_cadence:2 larache_atay*","table+":"horizon_gambit graph_shortcut:3 a7iii_flash:3 fundy_tidebreak:2 heel_drop:2 canal_cadence:2 larache_atay*"},traits:["scar_tissue","lucid"],year:"2027"},
  {id:"fate_2027",key:"fate_2027",level:25,packs:{"water":"double_ocean graph_shortcut:3 a7iii_flash:2 heel_drop:2 five_villages canal_cadence:2 larache_atay*","water+":"solar_riptide graph_shortcut:3 a7iii_flash:2 five_villages heel_drop:2 canal_cadence:2 larache_atay*","road":"road_rush graph_shortcut:3 a7iii_flash:2 five_villages heel_drop:2 cox_bay_swell:2 larache_atay*","road+":"strait_breaker graph_shortcut:3 a7iii_flash:2 five_villages heel_drop:2 cox_bay_swell:2 larache_atay*","table":"medina_tempest graph_shortcut:3 a7iii_flash:3 five_villages heel_drop:2 fundy_tidebreak:2 larache_atay*","table+":"horizon_gambit graph_shortcut:3 a7iii_flash:3 five_villages heel_drop:2 fundy_tidebreak:2 larache_atay*"},traits:["scar_tissue","lucid"],year:"2027",memory:{"opener":"flight","openerLabel":"BOOK FLIGHT"}},
];

export function foeOf(f, { easier = false } = {}) {
  let spec = FOES[f.key] || config.duelists[f.key];
  assert.ok(spec, `a spec for ${f.key}`);
  if (f.key === "ace_spire") spec = aceSpec(spec, { usage: { [f.favourite || "WAVE"]: 5 }, moves: ACE_COUNTER_MOVES });
  if (f.key === "fate_2027") spec = fateSpec(spec);
  spec = scaleFoe(spec, f.level);
  return easier ? easierFoe(spec) : spec;
}
const playerOf = (f, tag) => ({
  name: "YOUSSEF", level: f.level, hp: 100, maxHp: 100,
  moves: f.packs[tag].split(" ").map(techOf),
  passive: { ...PASSIVE[tag.replace("+", "")] },
  traits: f.traits || [], blockTypes: f.blockTypes || [],
});
export function odds(f, tag, policy, n, { easier = false } = {}) {
  const foe = foeOf(f, { easier });
  let won = 0, turns = 0;
  for (let k = 1; k <= n; k++) {
    const b = createBattle({ player: playerOf(f, tag), foe, rng: seededRng(k * 7919 + 13), memory: f.memory || {}, year: f.year || "2026" });
    startEvents(b);
    let guard = 0;
    while (!b.over && b.turns < 40 && guard++ < 200) resolveTurn(b, playerLocked(b) ? -1 : POLICIES[policy](b));
    if (b.over === "won") { won++; turns += b.turns; }
  }
  return { win: won / n, turns: won ? turns / won : 0 };
}

// ── roles and bands ──
const ORDINARY = new Set(["lab_mate", "ace_warmup", "route_backpacker", "local_plunge", "layover_grunts", "sacre_painter", "sacre_busker"]);
const SPRINTS = new Set(["k27_tide", "k27_gale", "k27_racer", "k27_gorge", "k27_mirage"]);
const KEEPERS = new Set(["bar_judge", "tide_warden_ch1", "magnetist", "gale_captain_ch2", "canal_racer_ch3", "el_arquitecto", "gorge_guardian_ch4", "atlas_mirage_ch4"]);
// Known floor below 85%: Tower Ace on the Duomo counters the trip's favourite
// type (WAVE here: he comes typed GEAR), and the water Travel Style leans on
// WAVE (Saltwater Grit). Repacking a slot fixes it; three losses offer the
// easier attempt (pinned below).
const SENSIBLE_FLOOR = { "ace_spire/water": 0.7 };
// Dee & Lay at Carousel 2 are the first real fight (Lv 2): an average player
// is meant to win it; spamming the first move still loses.
const FIRST = new Set(["dee_lay"]);
const N = 48;
const rows = [];

describe("balance: every story battle at the state a real save reaches it", () => {
  for (const f of FIGHTS) {
    const ordinary = ORDINARY.has(f.key), sprint = SPRINTS.has(f.key), keeper = KEEPERS.has(f.key);
    const collector = f.key === "collector";
    test(`${f.id} (Lv ${f.level})`, () => {
      const tags = Object.keys(f.packs);
      const r = Object.fromEntries(tags.map((t) => [t, {
        s: odds(f, t, "sensible", N), a: odds(f, t, "average", N), c: odds(f, t, "careless", N),
      }]));
      rows.push([f.id, r]);
      const mean = (k) => tags.reduce((x, t) => x + r[t][k].win, 0) / tags.length;
      for (const t of tags) {
        const floor = SENSIBLE_FLOOR[`${f.key}/${t}`] ?? (ordinary || sprint ? 0.95 : 0.85);
        assert.ok(r[t].s.win >= floor, `${t}: a sensible player wins ${r[t].s.win} (floor ${floor})`);
        const [lo, hi] = sprint ? [1, 4] : ordinary ? [1.5, 5.5] : keeper ? [4.5, 10] : [3.5, 12.5];
        assert.ok(r[t].s.turns >= lo && r[t].s.turns <= hi, `${t}: ${r[t].s.turns.toFixed(1)} turns (${lo}–${hi})`);
      }
      if (collector) {
        assert.ok(mean("c") >= 0.8, `the Collector stays easy by design: careless wins ${mean("c").toFixed(2)}`);
      } else if (ordinary || sprint) {
        assert.ok(mean("a") >= 0.85, `an average player wins most ordinary fights (${mean("a").toFixed(2)})`);
      } else {
        assert.ok(mean("a") >= 0.45 && (FIRST.has(f.key) || mean("a") <= 0.97), `average player ${mean("a").toFixed(2)} (a real fight, not a wall)`);
        assert.ok(tags.some((t) => r[t].c.win < 0.95), "first-move-every-turn can lose");
        for (const t of tags) {
          const e = odds(f, t, "sensible", 24, { easier: true });
          assert.ok(e.win >= 0.9, `${t}: the easier attempt (three losses) wins ${e.win}`);
        }
      }
    });
  }
  test("report", { skip: !process.env.BALANCE_REPORT }, () => {
    const p = (x) => String(Math.round(x * 100)).padStart(3);
    for (const [id, r] of rows) console.log(id.padEnd(18), Object.entries(r).map(([t, v]) => `${t} ${p(v.s.win)}/${p(v.a.win)}/${p(v.c.win)} t${v.s.turns.toFixed(1)}`).join(" | "));
  });
});

describe("balance: no Travel Style is a free win", () => {
  test("from Bar Judge on, each style meets at least one Keeper or boss a careless player can lose", () => {
    for (const tag of ["water", "road", "table"]) {
      const hard = FIGHTS.filter((f) => KEEPERS.has(f.key) || ["dee_lay_cave", "old_lantern", "ushers_ny", "final_call", "director_standby", "dr_sami", "fate_2027"].includes(f.key));
      const lost = hard.filter((f) => odds(f, tag, "careless", 24).win < 0.75);
      assert.ok(lost.length >= 2, `${tag}: careless loses often to ${lost.map((f) => f.id).join(", ") || "nothing"}`);
    }
  });
  test("every Keeper's turn count sits in the Keeper band on average (6–9)", () => {
    const ks = FIGHTS.filter((f) => KEEPERS.has(f.key));
    const avg = ks.reduce((x, f) => x + odds(f, "road", "sensible", 24).turns, 0) / ks.length;
    assert.ok(avg >= 6 && avg <= 9, `Keepers average ${avg.toFixed(1)} turns`);
  });
});

// ── the postgame (Phase 6): optional fights at the end-of-story save ──
// Each is fought with the carry-on the story ends on (the Fate '27 record,
// one level up). Keepers at home are proper Keeper fights; SUMMER '28 is the
// optional superboss; the easier attempt always opens after three losses.
// (v1 let SUMMER '28 / road sit at 0.72; v2 clears 85% there.)
const POSTGAME = ["pg_bar_judge", "pg_tide_warden", "pg_magnetist", "pg_gale_captain", "pg_canal_racer", "pg_el_arquitecto", "pg_gorge_guardian", "pg_atlas_mirage", "pg_standby", "pg_collector", "fate_2028"];
// Known floor below 85%: these fights reuse the Fate '27 pack, which on a
// water+ save answers Fate's DELAY weakness with CANAL CADENCE instead of
// a big WAVE hit (0.825 here). Auto mode repacks for each postgame foe;
// the campaign harness, which does, has a sensible player clearing the
// Collector at 96% and SUMMER '28 at 98%.
const PG_FLOOR = { "pg_collector/water": 0.8, "fate_2028/water": 0.8 };
describe("balance: the postgame at the end-of-story save", () => {
  const end = FIGHTS.find((f) => f.key === "fate_2027");
  for (const key of POSTGAME) {
    test(`${key}`, () => {
      const f = { ...end, id: key, key, level: end.level + 1, memory: {} };
      const tags = Object.keys(f.packs);
      for (const t of tags) {
        const s = odds(f, t, "sensible", 40);
        const floor = PG_FLOOR[`${key}/${t.replace("+", "")}`] ?? 0.85;
        assert.ok(s.win >= floor, `${t}: a sensible player wins ${s.win} (floor ${floor})`);
        assert.ok(s.turns >= 3 && s.turns <= 12.5, `${t}: ${s.turns.toFixed(1)} turns`);
        assert.ok(odds(f, t, "sensible", 16, { easier: true }).win >= 0.9, `${t}: the easier attempt`);
      }
      if (key !== "pg_collector") assert.ok(tags.some((t) => odds(f, t, "careless", 40).win < 0.95), "first-move-every-turn can lose");
    });
  }
});
