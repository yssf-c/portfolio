// ═══════════════════════════════════════════════
// ART · ANIMALS — Owner D (cast). Contract: contracts.md §D.
//
// registerAnimal(kind, LookSpec) — matched on the LOOKS entry's `kind`
// (goose, raccoon, seal, cat, magnet, cone, car, rack, velvet, door…) after a
// registerLook() for the exact key, so one animal spec serves every look
// that shares the kind (several geese). LookSpec as in people.js; the cell
// may be any size, pivot = the ground point under the body's centre. Three
// poses (columns 0–2: stand / step / turn-or-surface), contacts tied to
// movement. Eyes follow the action: 'left' and 'right' are drawn, not mirrored,
// unless mirrorRight is set.
// ═══════════════════════════════════════════════

import { registerAnimal } from './core.js';

// ── Worked example: the airport goose (§6) ──
// "Goose 46×39, brown pear body, white chinstrap, black hooked neck, dark
//  bill, airport lanyard and two offset feet."
registerAnimal('goose', {
  cell: [64, 80],
  pivot: [32, 80],
  frames: 3,
  shadow: { contact: [16, 4], cast: true },
  draw(ctx, a) {
    const side = a.dir === 'left' || a.dir === 'right';
    const flip = a.dir === 'right' ? -1 : 1;
    const step = a.frame === 1 ? 2 : a.frame === 2 ? -2 : 0;
    ctx.save();
    ctx.translate(32, 0);
    ctx.scale(flip, 1);
    // feet, offset
    ctx.fillStyle = '#2A2A2A';
    ctx.beginPath(); ctx.ellipse(-5 + step, 78, 5, 2, 0, 0, Math.PI * 2); ctx.ellipse(6 - step, 77, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
    // pear body, lit upper left
    const body = ctx.createRadialGradient(-6, 54, 3, 0, 62, 24);
    body.addColorStop(0, '#C2A98C'); body.addColorStop(0.54, '#8A7A68'); body.addColorStop(1, '#5A4A3E');
    ctx.fillStyle = body;
    ctx.beginPath();
    if (side) ctx.ellipse(3, 63, 23, 13, -0.12, 0, Math.PI * 2);
    else ctx.ellipse(0, 63, 15, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F2EBDD'; ctx.beginPath(); ctx.ellipse(side ? 6 : 0, 71, side ? 14 : 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    // black hooked neck and head
    ctx.strokeStyle = '#1A1A1E'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath();
    if (side) { ctx.moveTo(-12, 56); ctx.quadraticCurveTo(-20, 44, -14, 34); }
    else { ctx.moveTo(0, 52); ctx.lineTo(0, 36); }
    ctx.stroke();
    ctx.fillStyle = '#1A1A1E'; ctx.beginPath(); ctx.ellipse(side ? -15 : 0, 32, 7, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFDF2'; ctx.beginPath(); ctx.ellipse(side ? -13 : 0, 35, side ? 4 : 6, 2.5, 0.3, 0, Math.PI * 2); ctx.fill(); // chinstrap
    ctx.fillStyle = '#2A2A2A'; ctx.beginPath(); ctx.moveTo(side ? -21 : -3, 31); ctx.lineTo(side ? -28 : 0, 33); ctx.lineTo(side ? -21 : 3, 34); ctx.closePath(); ctx.fill(); // bill
    if (a.dir !== 'up') { ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(side ? -16 : -3, 30, 1, 0, Math.PI * 2); ctx.fill(); }
    // the lanyard: a red strap and a small card
    ctx.strokeStyle = '#C8283C'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(side ? -16 : -5, 44); ctx.quadraticCurveTo(side ? -8 : 0, 52, side ? -4 : 5, 46); ctx.stroke();
    ctx.fillStyle = '#FFFDF2'; ctx.fillRect(side ? -12 : -3, 50, 6, 7);
    ctx.restore();
  },
});
