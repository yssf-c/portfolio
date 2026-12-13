// ═══════════════════════════════════════════════
// ART · PROPS — Owner C (scenery). Contract: contracts.md §C.
//
// registerObject(O.CODE, ArtSpec)  — benches, lamps, fences, signs, hoop,
//   fire, crates, furniture, scoreboard… (ArtSpec: see plants.js header).
// registerCue(id, ArtSpec)         — gameplay cues drawn above the lighting:
//   'prompt' (talk bubble), 'prompt_photo', 'duel' (challenge ticket corners),
//   'duel_done' (check), 'item' (luggage tag pickup), 'capsule_visited',
//   'capsule_planned', 'marker' (tap target), 'photo_spot', 'sign'.
//   Pivot = the point it stands on (ground for item / sign / capsule; for a
//   badge, the point above the head it hangs from).
// Light sources (lamps, fires, windows) are declared in light.js; here you
// only paint the object and, for night, its emissive mask (glass, flame).
// Special anchors:
//   O.SCOREBOARD → return { anchors: { boardOrigin: [xA, yA] } } from draw(),
//     pivot-relative: the point matching the legacy 48 px sprite's top-left.
//     The live board (scores, clock, hourglass) is drawn by the renderer from
//     there with the legacy offsets ×4 A until a new board face is supplied.
//   O.FRIDGE / O.FRIDGE_BARE: the bare door is a separate code (world.fridgeBare).
// ═══════════════════════════════════════════════

import { O } from '../tiles.js';
import { registerObject } from './core.js';

// ── Worked example: the street lamp (§4 Small props) ──
// "Lamp 25×93, flared 15 foot, 5 post, 19×21 tapered glass with two ribs,
//  peaked cap." The glass is repeated as the emissive mask, so at night the
// renderer lays it over the grade at full strength; the pool of light on
// the pavement is light.js's job (registerLightSource(O.LAMP, 'lamp')).
const METAL_L = '#82A5B0', METAL_D = '#344F68', METAL_M = '#4F6A80';

function glassPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(6.5, 14); ctx.lineTo(25.5, 14); ctx.lineTo(23, 35); ctx.lineTo(9, 35); ctx.closePath();
}

registerObject(O.LAMP, {
  size: [32, 100],
  pivot: [16, 97],
  shadow: { contact: [9, 3], cast: true },
  draw(ctx) {
    // foot: flared 15 A, cylinder-lit (shade · light · middle · shade)
    const foot = ctx.createLinearGradient(8.5, 0, 23.5, 0);
    foot.addColorStop(0, METAL_D); foot.addColorStop(0.24, METAL_L); foot.addColorStop(0.35, METAL_M); foot.addColorStop(0.78, METAL_D); foot.addColorStop(1, METAL_M);
    ctx.fillStyle = foot;
    ctx.beginPath(); ctx.moveTo(8.5, 97); ctx.quadraticCurveTo(13, 92, 13.5, 84); ctx.lineTo(18.5, 84); ctx.quadraticCurveTo(19, 92, 23.5, 97); ctx.closePath(); ctx.fill();
    // post 5 A
    const post = ctx.createLinearGradient(13.5, 0, 18.5, 0);
    post.addColorStop(0, METAL_M); post.addColorStop(0.3, METAL_L); post.addColorStop(1, METAL_D);
    ctx.fillStyle = post;
    ctx.fillRect(13.5, 38, 5, 47);
    // glass 19×21 tapered, sky reflection in the top third, two ribs
    const glass = ctx.createLinearGradient(0, 14, 0, 35);
    glass.addColorStop(0, '#D7FAFA'); glass.addColorStop(0.34, '#70B5C9'); glass.addColorStop(1, '#345776');
    ctx.fillStyle = glass; glassPath(ctx); ctx.fill();
    ctx.strokeStyle = METAL_D; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(13, 14); ctx.lineTo(13.8, 35); ctx.moveTo(19, 14); ctx.lineTo(18.2, 35); ctx.stroke();
    // collar + peaked cap with a 2 A glint
    ctx.fillStyle = METAL_D; ctx.fillRect(10, 35, 12, 3);
    ctx.fillStyle = METAL_M;
    ctx.beginPath(); ctx.moveTo(4, 15); ctx.lineTo(16, 5); ctx.lineTo(28, 15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = METAL_L; ctx.beginPath(); ctx.moveTo(6, 14); ctx.lineTo(16, 6); ctx.lineTo(14, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#F0FAF5'; ctx.fillRect(14.5, 5, 2, 2);
  },
  emissive(ctx) {
    const core = ctx.createLinearGradient(0, 14, 0, 35);
    core.addColorStop(0, '#FFF6B0'); core.addColorStop(1, '#FFBB58');
    ctx.fillStyle = core; glassPath(ctx); ctx.fill();
  },
});
