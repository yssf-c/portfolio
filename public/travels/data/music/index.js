// ═══════════════════════════════════════════════
// MUSIC CUES — every cue in the music direction by its number. Each entry
// is data (score.js arranges it); `31` is the scripted duel's silence.
// ═══════════════════════════════════════════════

import { ROUTE } from './route.js';
import { DUELS } from './duels.js';
import { FINALE } from './finale.js';

export const CUES = {
  ...ROUTE,
  ...DUELS,
  '31': { title: 'Not Yet', silence: true }, // the silence is the cue
  ...FINALE,
};
for (const [id, c] of Object.entries(CUES)) c.id = id;

/** Cue numbers the brief names (00–39). */
export const BRIEF_CUES = Array.from({ length: 40 }, (_, i) => String(i).padStart(2, '0'));
