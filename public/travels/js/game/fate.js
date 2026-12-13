// ═══════════════════════════════════════════════
// RIVAL FATE, SUMMER '27 — the Jungfraujoch rematch
// (Chapter 7). Pure (no DOM). The fight is data
// (data/story/foes.js fate_2027) played by the battle
// engine's generic pieces (js/game/battle.js):
//
//   phase 1  the hourglass: a clock that counts three foe turns and strikes
//            hard (countdown, repeat), while the player's time moves —
//            PATIENCE, SLOW FERRY, UNFINISHED MINARET — hit harder (favour)
//   phase 2  at half HP: ACHILLES SNAP (spec.beat). Until it has gone off
//            Fate can't be taken below half, so no win skips it; the strike
//            replays 2026 and stops at a quarter: SCAR TISSUE, the repaired
//            tendon held
//   phase 3  "Still standing. Then finish it.": GRIT and SOUL always land
//            super effective (weakTo), the clock stops
//
// This module registers the fight's hook (the hourglass line at the start)
// and the helpers the story, the tests and the campaign driver share:
//   FATE_HOOK                     the hook id
//   fateSpec(base, { easier })    the spec as fought (the easier attempt keeps
//                                 every beat: same phases, lower level and HP)
//   tendonHeld(events)            did the beat fire and SCAR TISSUE hold?
//   snapOf(events)                the snap event, if any
// ═══════════════════════════════════════════════

import { registerBattleHook, easierFoe } from './battle.js';

export const FATE_HOOK = 'fate_2027';

registerBattleHook(FATE_HOOK, {
  // the hourglass is turned at the start: one line, after "Last time you opened with …"
  onStart(ctx) {
    const line = ctx.b.spec.hourglassLine;
    if (line) ctx.emit({ kind: 'line', who: 'foe', text: String(line) });
  },
});

/** The rematch as fought. The easier attempt (three losses) keeps every phase. */
export function fateSpec(base, { easier = false } = {}) {
  if (!base) return base;
  const spec = { ...base, hooks: [...new Set([...(base.hooks || []), FATE_HOOK])] };
  return easier ? easierFoe(spec) : spec;
}

export const snapOf = (events) => (events || []).find((e) => e.kind === 'snap') || null;

/** The beat fired, and right after it SCAR TISSUE held Youssef above zero. */
export function tendonHeld(events) {
  const list = events || [];
  const i = list.findIndex((e) => e.kind === 'snap');
  if (i < 0) return false;
  const snap = list[i];
  const held = list.slice(i + 1).find((e) => e.kind === 'trait' && e.trait === 'scar_tissue');
  return !!held && snap.stop >= 1 && held.hp === snap.stop;
}
