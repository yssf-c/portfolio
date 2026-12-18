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
    desc: 'A quick burst from the A7III flash — enough to read a pitch-black cave.',
    blocked: 'Pitch black past the mouth. A camera flash would show where the floor goes.' },
  { id: 'min_cut', name: 'Min-Cut', icon: '✂', source: 'Lab Mate, Interlude "Delayed"',
    desc: 'Every wall of red tape is a flow network. Snip the bottleneck and walk through.',
    blocked: 'Red tape, layered thick. Lab Mate would call it a graph with a narrow cut.' },
  { id: 'fly', name: 'Fly', icon: '✈', source: 'Prof. Atlas, Interlude "Delayed"', legacy: true,
    desc: 'Fly straight to any town your own shoes have already walked into.',
    blocked: 'Only towns you have already walked into.' },
  { id: 'second_stomach', name: 'Second Stomach', icon: '🍰', source: 'Stamp 1 · The Bar Judge',
    desc: 'Room for one more layer. Snacks heal 25% more.' },
  { id: 'surf', name: 'Surf', icon: '🏄', source: 'Stamp 2 · Tide Warden',
    desc: 'Paddle across shallow water. Deep ocean is still out of bounds.',
    blocked: 'Calm, shallow water. With a board, you could paddle straight across.' },
  { id: 'dowse', name: 'Dowse', icon: '🧲', source: 'Stamp 3 · The Magnetist',
    desc: 'The passport warms in your pocket when something hidden is nearby.' },
  { id: 'ferry_pass', name: 'Ferry pass', icon: '⛴', source: 'Stamp 4 · Gale Captain', legacy: true,
    desc: 'Clearance for the ferries and the long pier from Halifax to Lisbon.',
    blocked: 'HARBOUR GATE: Ferry pass required. Earn Gale Captain\'s stamp first.' },
  { id: 'bicycle', name: 'Bicycle', icon: '🚲', source: 'Stamp 5 · Canal Racer',
    desc: 'Red-lane cadence. Double speed on roads and paths.' },
  { id: 'triangulate', name: 'Triangulate', icon: '📐', source: 'Stamp 6 · El Arquitecto',
    desc: 'The radar pins the nearest sight you have not found yet.' },
  { id: 'clip_in', name: 'Clip-In', icon: '🧗', source: 'Stamp 7 · Gorge Guardian',
    desc: 'Carabiner ready. Climb bolted cliff ladders.',
    blocked: 'Iron rungs bolted into sheer rock. Too exposed without a clip-in.' },
];

export const ABILITY_IDS = ABILITIES.map((a) => a.id);
export const abilityById = (id) => ABILITIES.find((a) => a.id === id) || null;
