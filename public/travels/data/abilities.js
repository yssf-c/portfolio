// ═══════════════════════════════════════════════
// ABILITIES — field abilities are plain flags in
// the save (state.hasAbility(id)). Tiles, gates,
// the fly screen and the HUD check them through
// js/game/abilities.js. All player-facing text is
// here so an editor can rewrite it without code.
//
// `source` says where the story grants it (the
// chapter / stamp); `legacy: true` means the
// Phase 1 "legacy kit" hands it out while the
// story chapter that grants it is not built yet
// (see js/game/story.js → LEGACY KIT).
// ═══════════════════════════════════════════════

export const ABILITIES = [
  { id: 'flash', name: 'Flash', icon: '📸', source: 'The A7III, from the Prologue', legacy: true, start: true,
    desc: 'The A7III flash lights up dark places for a moment.',
    blocked: 'It is pitch black in there. The A7III flash could light the way.' },
  { id: 'min_cut', name: 'Min-Cut', icon: '✂', source: 'Lab Mate, Interlude "Delayed"',
    desc: 'Every wall of red tape is a graph. Cut the fewest edges and walk through.',
    blocked: 'A wall of red tape. Lab Mate would say it is just a graph with a small cut.' },
  { id: 'fly', name: 'Fly', icon: '✈', source: 'Prof. Atlas, Interlude "Delayed"', legacy: true,
    desc: 'Fly to any town you have already walked into.',
    blocked: 'You can only fly to towns you have walked into.' },
  { id: 'second_stomach', name: 'Second Stomach', icon: '🍰', source: 'Stamp 1 · The Bar Judge',
    desc: 'Snacks heal 25% more.' },
  { id: 'surf', name: 'Surf', icon: '🏄', source: 'Stamp 2 · Tide Warden',
    desc: 'Ride shallow water. Deep ocean is still too much.',
    blocked: 'The water is calm and shallow here. A board would get you across.' },
  { id: 'dowse', name: 'Dowse', icon: '🧲', source: 'Stamp 3 · The Magnetist',
    desc: 'The passport hums when something hidden is close.' },
  { id: 'ferry_pass', name: 'Ferry pass', icon: '⛴', source: 'Stamp 4 · Gale Captain', legacy: true,
    desc: 'Board the ferries and the long pier between Halifax and Lisbon.',
    blocked: 'HARBOUR GATE: ferry pass holders only.' },
  { id: 'bicycle', name: 'Bicycle', icon: '🚲', source: 'Stamp 5 · Canal Racer',
    desc: 'Double speed on roads and paths.' },
  { id: 'triangulate', name: 'Triangulate', icon: '📐', source: 'Stamp 6 · El Arquitecto',
    desc: 'The minimap pins the nearest thing you have not found yet.' },
  { id: 'clip_in', name: 'Clip-In', icon: '🧗', source: 'Stamp 7 · Gorge Guardian',
    desc: 'Climb the marked cliff ladders.',
    blocked: 'A bolted ladder runs up the rock. You would need to clip in to climb it.' },
];

export const ABILITY_IDS = ABILITIES.map((a) => a.id);
export const abilityById = (id) => ABILITIES.find((a) => a.id === id) || null;
