// ═══════════════════════════════════════════════
// CURIOSITY — the NOTES log's logic (pure, no DOM).
//
// Five optional mysteries (data/story/curiosity.js). A clue is
// "found" when the world shows it to you (ui.note(id) from a story
// module); its `leads` turn other clues into faint LEAD cards. Nothing
// is ever gated on a clue except other clue scenes: knowledge is the key.
//
// Saved in story flags so the save format does not change:
//   cu:<clueId>     1 = found, not yet read in NOTES · 2 = read
//   cu-solved:<mystery>  true once the mystery is solved
//
//   createNotes({ story, mysteries?, clues? }) → notes
//     notes.found(id) / notes.learn(id) → { first, solved, leads[] }
//     notes.board()  → the NOTES tab model
//     notes.markRead(mysteryId)
// ═══════════════════════════════════════════════

import { MYSTERIES, CLUES } from '../../data/story/curiosity.js';

export const clueFlag = (id) => `cu:${id}`;
export const solvedFlag = (id) => `cu-solved:${id}`;

export function createNotes({ story, mysteries = MYSTERIES, clues = CLUES } = {}) {
  const byId = new Map(clues.map((c) => [c.id, c]));
  const mById = new Map(mysteries.map((m) => [m.id, m]));
  const flag = (k) => story.flag(k);
  const found = (id) => !!flag(clueFlag(id));
  // A thread's seeds show once its chapter has started (a side quest: once it is live or done)
  function opened(m) {
    if (!m?.opens) return true;
    if (story.currentId === m.opens || story.isComplete?.(m.opens) || story.sideActive?.(m.opens)) return true;
    const line = story.mainLine || [];
    const at = line.indexOf(m.opens);
    return at >= 0 && line.indexOf(story.currentId) > at;
  }
  const isKey = (c) => c.key !== false;
  const keysOf = (mid) => clues.filter((c) => c.mystery === mid && isKey(c));
  const solved = (mid) => !!flag(solvedFlag(mid));

  /** A clue shows as a LEAD: some found clue points at it, or it seeds an open thread. */
  function isLead(c) {
    if (found(c.id)) return false;
    if (c.seed && opened(mById.get(c.mystery))) return true;
    for (const o of clues) if (o.leads?.includes(c.id) && found(o.id)) return true;
    return false;
  }

  const api = {
    found,
    solved,
    clue: (id) => byId.get(id) || null,
    mystery: (id) => mById.get(id) || null,
    /** Write a clue down. Safe to call again: only the first call counts. */
    learn(id) {
      const c = byId.get(id);
      if (!c) return { first: false, solved: false, leads: [] };
      const first = !found(id);
      if (first) story.setFlag(clueFlag(id), 1);
      let nowSolved = false;
      if (first && !solved(c.mystery) && keysOf(c.mystery).every((k) => found(k.id))) {
        story.setFlag(solvedFlag(c.mystery), true);
        nowSolved = true;
      }
      const leads = first ? (c.leads || []).filter((l) => !found(l)) : [];
      return { first, solved: nowSolved, leads, mystery: c.mystery };
    },
    /** Everything the player has seen of a thread yet. */
    progress(mid) {
      const keys = keysOf(mid);
      return { found: keys.filter((k) => found(k.id)).length, total: keys.length, solved: solved(mid) };
    },
    /** True if anything found has not been read in NOTES yet. */
    get unread() { return clues.some((c) => flag(clueFlag(c.id)) === 1); },
    markRead(mid) {
      for (const c of clues) if (c.mystery === mid && flag(clueFlag(c.id)) === 1) story.setFlag(clueFlag(c.id), 2);
    },
    /**
     * The NOTES tab: only threads with at least one found clue or lead.
     * → [{ id, title, teaser, solvedText, solved, found, total, unread,
     *      cards: [{ id, state:'found'|'lead', title, place, text, rumor, isNew }] }]
     */
    board() {
      const out = [];
      for (const m of mysteries) {
        const cards = [];
        let unread = false;
        for (const c of clues) {
          if (c.mystery !== m.id) continue;
          const v = flag(clueFlag(c.id));
          if (v) {
            const isNew = v === 1;
            unread ||= isNew;
            cards.push({ id: c.id, state: 'found', title: c.title, place: c.place, text: c.text, isNew });
          } else if (isLead(c)) {
            cards.push({ id: c.id, state: 'lead', rumor: c.rumor });
          }
        }
        if (!cards.length) continue;
        const p = api.progress(m.id);
        out.push({ id: m.id, title: m.title, teaser: m.teaser, solvedText: m.solved, solved: p.solved, found: p.found, total: p.total, unread, cards });
      }
      return out;
    },
  };
  return api;
}
