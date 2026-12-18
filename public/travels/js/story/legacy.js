// ═══════════════════════════════════════════════
// LEGACY TRACKER — the pre-story campaign guide, used by the
// story engine while the current chapter is not built.
// Wraps combat.getNextCampaignStep so the HUD shows exactly
// what it showed before the story engine existed.
// ═══════════════════════════════════════════════

import { getNextCampaignStep } from '../game/combat.js';

/** () => { title, text, target } | null */
export function createLegacyTracker({ state, config, world }) {
  return () => {
    const step = getNextCampaignStep({ state, config, world });
    if (!step) return null;
    return {
      title: step.arc?.name || 'CAMPAIGN',
      text: step.label || '',
      target: step.targetX != null ? { x: step.targetX, y: step.targetY, name: step.targetName } : null,
      step,
    };
  };
}
