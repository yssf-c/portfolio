// ═══════════════════════════════════════════════
// ART · SOUVENIRS (canada batch). One writer. Five Atlantic-road and Pacific
// magnets drawn with the kit in ./souvenirs.js (H owns the blank, band,
// lettering and baking). Order of drawing per gate-1: Nanaimo, Montréal,
// Québec City, Moncton, Halifax. Original vector drawings (§9): soft light
// from the upper left, amber lower returns, matte faces, no glints.
// Every draw() works in master A (320×256), illustration inside x 14–306,
// y 60–241; `a.small` (under 96 px) drops lettering and anything under 5 A.
// ═══════════════════════════════════════════════
import { registerSouvenir, KIT } from './souvenirs.js';

const { PAPER, rr, poly, smooth, lit, form, vfill, ridge, spruce, foamStrokes, rgba } = KIT;
const TAU = Math.PI * 2;

/** A soft contact shade along a baseline (the form sits on what is below it). */
function contact(ctx, x0, x1, y, h = 7, col = '#3A2A1E', alpha = 0.38) {
  const g = ctx.createLinearGradient(0, y - 1, 0, y + h);
  g.addColorStop(0, rgba(col, alpha)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x0, y - 1, x1 - x0, h + 1);
}
/** An elliptical contact under a round object. */
function blot(ctx, x, y, rx, ry, col = '#2A2018', alpha = 0.34) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, rgba(col, alpha)); g.addColorStop(0.48, rgba(col, alpha * 0.5)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill();
  ctx.restore();
}
/** Horizontal breaks on water: they cut reflected verticals (§2 water). */
function ripples(ctx, x0, x1, y0, y1, n, r, col, len = [10, 28]) {
  ctx.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const y = y0 + r() * (y1 - y0), l = len[0] + r() * (len[1] - len[0]);
    rr(ctx, x0 + r() * (x1 - x0 - l), y, l, 1.8, 0.9); ctx.fill();
  }
}
/** A rounded deciduous clump (lit upper left, shared shade low right). */
function clump(ctx, x, y, w, h, tones = ['#8CC46A', '#4E9A4E', '#2A6446']) {
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, h / 2, 0, 0, TAU);
  ctx.fillStyle = lit(ctx, x - w / 2, y - h / 2, x + w / 2, y + h / 2, tones);
  ctx.fill();
}

// ═══ NANAIMO #EDAD32 · the ferry under the flag fort, a custard bar cut in section ═══
registerSouvenir('nanaimo', {
  border: '#EDAD32', label: 'Nanaimo',
  draw(ctx, a) {
    const r = a.rnd;
    ctx.fillStyle = vfill(ctx, 60, 168, [[0, '#9ED0E2'], [1, '#EEF0E2']]);
    ctx.fillRect(5, 60, 310, 112);
    // the Coast Mountains far across the strait, cool and low
    ridge(ctx, [[150, 146], [178, 128], [204, 138], [232, 118], [262, 132], [290, 122], [316, 134]], 160);
    ctx.fillStyle = lit(ctx, 150, 118, 316, 160, ['#B4C8D6', '#9DB4C6', '#869FB4']); ctx.fill();
    if (!a.small) {
      ctx.fillStyle = '#EEF4F6';
      poly(ctx, [[226, 124], [232, 118], [239, 125], [234, 124], [231, 127]]); ctx.fill();
      poly(ctx, [[284, 127], [290, 122], [296, 128], [291, 127]]); ctx.fill();
    }
    // the sea
    ctx.fillStyle = vfill(ctx, 156, 242, [[0, '#4FAFC0'], [1, '#1D6584']]);
    ctx.fillRect(5, 156, 310, 86);
    if (!a.small) ripples(ctx, 150, 312, 164, 236, 14, r, 'rgba(170,228,230,0.6)');
    // the bluff on the left: grass over a rock face, a few spruce behind
    if (!a.small) spruce(ctx, 26, 142, 40, ['#4F8A6C', '#2A5E4C', '#173E33']);
    spruce(ctx, 140, 150, 44, ['#4F8A6C', '#2A5E4C', '#173E33']);
    smooth(ctx, [[5, 196, 1], [5, 140, 1], [40, 134], [100, 132], [150, 138], [170, 150], [182, 170], [176, 196, 1]]);
    form(ctx, [5, 132, 178, 64], ['#A99A84', '#857664', '#5A4E44'], { ret: 8 });
    smooth(ctx, [[5, 152, 1], [5, 138, 1], [44, 132], [104, 130], [150, 136], [172, 150], [150, 152], [100, 148], [44, 150]]);
    form(ctx, [5, 130, 168, 22], ['#9CCB6A', '#6BA453', '#43783E']);
    if (!a.small) { // strata in the sandstone
      ctx.strokeStyle = 'rgba(70,58,48,0.35)'; ctx.lineWidth = 1.6;
      for (const [y, x0, x1] of [[164, 12, 150], [176, 20, 166], [186, 8, 140]]) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo((x0 + x1) / 2, y + 3, x1, y - 1); ctx.stroke(); }
    }
    // the Bastion: a white hexagonal blockhouse, upper storey overhanging, low hipped roof, the flag
    const bx = 84, base = 142;
    contact(ctx, bx - 38, bx + 40, base, 6, '#28401E', 0.4);
    // lower storey: left face lit, front face, right face in shade
    poly(ctx, [[bx - 30, base], [bx - 30, 108], [bx - 18, 104], [bx - 18, base + 2]]);
    ctx.fillStyle = lit(ctx, bx - 30, 104, bx - 18, base, ['#FFFDF2', '#F4EEDE', '#D8D0BC']); ctx.fill();
    poly(ctx, [[bx - 18, base + 2], [bx - 18, 104], [bx + 18, 104], [bx + 18, base + 2]]);
    form(ctx, [bx - 18, 104, 36, base - 102], ['#F6F1E2', '#E6DEC8', '#C9BFA6'], { ret: 6 });
    poly(ctx, [[bx + 18, base + 2], [bx + 18, 104], [bx + 30, 108], [bx + 30, base]]);
    ctx.fillStyle = lit(ctx, bx + 18, 104, bx + 30, base, ['#CFC6B0', '#B8AE96', '#9A907A']); ctx.fill();
    // upper storey, wider, with its shade line underneath
    const uy = 86;
    poly(ctx, [[bx - 38, 108], [bx - 38, uy + 4], [bx - 22, uy], [bx - 22, 110]]);
    ctx.fillStyle = lit(ctx, bx - 38, uy, bx - 22, 110, ['#FFFDF2', '#F4EEDE', '#DCD4C0']); ctx.fill();
    poly(ctx, [[bx - 22, 110], [bx - 22, uy], [bx + 22, uy], [bx + 22, 110]]);
    form(ctx, [bx - 22, uy, 44, 24], ['#F8F3E6', '#E8E0CC', '#CCC2AA']);
    poly(ctx, [[bx + 22, 110], [bx + 22, uy], [bx + 38, uy + 4], [bx + 38, 108]]);
    ctx.fillStyle = lit(ctx, bx + 22, uy, bx + 38, 108, ['#D2C9B4', '#BBB19A', '#9C927C']); ctx.fill();
    const eave = ctx.createLinearGradient(0, 108, 0, 116);
    eave.addColorStop(0, 'rgba(36,32,62,0.32)'); eave.addColorStop(1, 'rgba(36,32,62,0)');
    ctx.fillStyle = eave; ctx.fillRect(bx - 30, 108, 60, 8);
    // gun ports, dark, with a sill
    ctx.fillStyle = '#2E2A30';
    for (const x of [bx - 12, bx + 4]) { rr(ctx, x, 94, 8, 7, 1.5); ctx.fill(); }
    rr(ctx, bx - 33, 95, 6, 6, 1.5); ctx.fill();
    rr(ctx, bx - 4, 118, 8, 7, 1.5); ctx.fill();
    // door, the oxblood of the trim
    rr(ctx, bx - 6, 128, 12, base - 126, 2); ctx.fillStyle = lit(ctx, bx - 6, 128, bx + 6, base, ['#B04A3C', '#8E3428', '#62221C']); ctx.fill();
    // low hipped roof, dark shingle, lit on its left pitch
    poly(ctx, [[bx - 42, uy + 2], [bx - 24, uy - 8], [bx + 24, uy - 8], [bx + 42, uy + 2], [bx + 24, uy - 1], [bx - 24, uy - 1]]);
    ctx.fillStyle = '#5A4A48'; ctx.fill();
    poly(ctx, [[bx - 42, uy + 2], [bx - 24, uy - 8], [bx + 24, uy - 8], [bx + 42, uy + 2]]);
    ctx.fillStyle = lit(ctx, bx - 42, uy - 8, bx + 42, uy + 2, ['#8A7672', '#6A5856', '#463A3C']); ctx.fill();
    // flagpole and the red-and-white flag, lifting in the strait wind
    ctx.fillStyle = '#4A4A50'; ctx.fillRect(bx - 1.2, 63, 2.4, uy - 70);
    ctx.save();
    ctx.translate(bx + 1, 65);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(14, -3, 30, 1); ctx.lineTo(30, 17); ctx.quadraticCurveTo(14, 13, 0, 16); ctx.closePath();
    ctx.fillStyle = '#D23A30'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(8, -0.6); ctx.quadraticCurveTo(15, -1.6, 22, -0.4); ctx.lineTo(22, 15); ctx.quadraticCurveTo(15, 13.6, 8, 15.2); ctx.closePath();
    ctx.fillStyle = PAPER; ctx.fill();
    if (!a.small) { ctx.fillStyle = '#D23A30'; ctx.beginPath(); ctx.moveTo(15, 3); ctx.lineTo(18, 8); ctx.lineTo(15, 12); ctx.lineTo(12, 8); ctx.closePath(); ctx.fill(); }
    ctx.restore();

    // the ferry, broadside, heading right across the strait
    ctx.save();
    ctx.translate(-12, -4);
    const fy = 196; // waterline
    // hull: white topsides, dark blue band at the waterline, raked bow at right
    smooth(ctx, [[24, fy - 18, 1], [206, fy - 18, 1], [222, fy - 20], [214, fy - 6], [204, fy + 4, 1], [34, fy + 4, 1], [26, fy - 4]]);
    form(ctx, [24, fy - 20, 198, 24], ['#FFFDF2', '#ECE7D8', '#BDB6A4'], { ret: 6 });
    smooth(ctx, [[30, fy - 2, 1], [214, fy - 6, 1], [208, fy + 4, 1], [34, fy + 4, 1]]);
    ctx.fillStyle = lit(ctx, 30, fy - 6, 214, fy + 4, ['#3664A0', '#24477C', '#16305A']); ctx.fill();
    if (!a.small) { ctx.fillStyle = '#C8483C'; ctx.fillRect(34, fy - 8, 172, 2.2); }
    // superstructure: two decks of windows, set back from the bow, then the bridge
    rr(ctx, 40, fy - 34, 148, 17, 3);
    form(ctx, [40, fy - 34, 148, 17], ['#FFFDF2', '#EDE8DA', '#C4BDAB']);
    rr(ctx, 58, fy - 47, 112, 14, 3);
    form(ctx, [58, fy - 47, 112, 14], ['#FFFDF2', '#EDE8DA', '#C4BDAB']);
    rr(ctx, 148, fy - 57, 22, 11, 2.5);
    form(ctx, [148, fy - 57, 22, 11], ['#FFFDF2', '#EDE8DA', '#C4BDAB']);
    // shade under each deck edge
    ctx.fillStyle = 'rgba(36,32,62,0.22)';
    ctx.fillRect(40, fy - 18, 148, 2.5); ctx.fillRect(58, fy - 33, 112, 2); ctx.fillRect(148, fy - 46, 22, 1.6);
    // window bands (navy glass)
    ctx.fillStyle = '#2C4A6E';
    rr(ctx, 46, fy - 29, 136, 6, 2); ctx.fill();
    rr(ctx, 64, fy - 43, 100, 5, 2); ctx.fill();
    rr(ctx, 151, fy - 54, 16, 4, 1.5); ctx.fill();
    if (!a.small) { // mullions break the bands into panes
      ctx.fillStyle = '#ECE7D8';
      for (let x = 54; x < 180; x += 9) ctx.fillRect(x, fy - 29, 1.6, 6);
      for (let x = 72; x < 162; x += 9) ctx.fillRect(x, fy - 43, 1.4, 5);
      // portholes on the car deck
      ctx.fillStyle = '#5D6C7C';
      for (let x = 48; x < 200; x += 14) { ctx.beginPath(); ctx.arc(x, fy - 11, 2, 0, TAU); ctx.fill(); }
    }
    // the funnel, white with the blue and red bands, behind the bridge
    rr(ctx, 128, fy - 64, 17, 18, 3);
    form(ctx, [128, fy - 64, 17, 18], ['#FFFDF2', '#E6E0D0', '#B8B09C']);
    ctx.fillStyle = '#24477C'; ctx.fillRect(128, fy - 58, 17, 4.5);
    ctx.fillStyle = '#C8483C'; ctx.fillRect(128, fy - 53, 17, 2.5);
    // wake and bow foam (foam tips only reach the near-white)
    foamStrokes(ctx, 26, 72, fy + 4, a.small ? 2 : 5, r, [12, 26]);
    ctx.fillStyle = PAPER;
    smooth(ctx, [[206, fy + 2], [222, fy - 2], [234, fy + 3], [218, fy + 6]]); ctx.fill();
    ctx.restore();

    // the Nanaimo bar, cut to show its section: crumb base, custard, a hard chocolate top
    const X = 206, Y = 184, W = 72, D = 20, hB = 17, hC = 14, hT = 7;
    blot(ctx, X + W / 2 + 8, Y + hB + hC + hT + 8, 56, 9, '#102A3C', 0.42);
    // a small plate under it so it sits in the scene rather than floating on the water
    const py = Y + hB + hC + hT + 2;
    ctx.beginPath(); ctx.ellipse(X + W / 2 + 8, py + 2, 54, 11, 0, 0, TAU);
    ctx.fillStyle = '#A9A496'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(X + W / 2 + 8, py, 54, 10, 0, 0, TAU);
    ctx.fillStyle = lit(ctx, X - 20, py - 10, X + W + 40, py + 10, ['#FFFDF2', '#ECE9E0', '#C2BDB0']); ctx.fill();
    ctx.beginPath(); ctx.ellipse(X + W / 2 + 8, py, 40, 6.5, 0, 0, TAU);
    ctx.fillStyle = '#E4E0D4'; ctx.fill();
    const top = Y - D * 0.45; // the top face recedes up and to the right
    const yb = Y + hT + hC + hB; // bottom front edge
    // right return (the uncut side, darker)
    poly(ctx, [[X + W, Y], [X + W + D * 0.8, top], [X + W + D * 0.8, top + hT + hC + hB], [X + W, yb]]);
    ctx.fillStyle = lit(ctx, X + W, top, X + W + D, yb, ['#4A3226', '#3A261C', '#281810']); ctx.fill();
    if (!a.small) {
      poly(ctx, [[X + W, Y + hT], [X + W + D * 0.8, top + hT], [X + W + D * 0.8, top + hT + hC], [X + W, Y + hT + hC]]);
      ctx.fillStyle = '#C79A3A'; ctx.fill();
      poly(ctx, [[X + W, Y + hT + hC], [X + W + D * 0.8, top + hT + hC], [X + W + D * 0.8, top + hT + hC + hB], [X + W, yb]]);
      ctx.fillStyle = '#4E3624'; ctx.fill();
    }
    // the cut front: three layers
    rr(ctx, X, Y + hT + hC, W, hB, 2);
    form(ctx, [X, Y + hT + hC, W, hB], ['#8A6440', '#6A4A2E', '#46301E'], { ret: 4 });
    if (!a.small) { // coconut and crumb in the base
      for (let i = 0; i < 26; i++) {
        const cx = X + 3 + r() * (W - 6), cy = Y + hT + hC + 3 + r() * (hB - 6);
        ctx.fillStyle = r() < 0.55 ? 'rgba(244,232,206,0.75)' : 'rgba(40,24,14,0.5)';
        ctx.beginPath(); ctx.ellipse(cx, cy, 1.6 + r(), 1 + r() * 0.6, r() * 3, 0, TAU); ctx.fill();
      }
    }
    ctx.beginPath(); ctx.rect(X, Y + hT, W, hC);
    form(ctx, [X, Y + hT, W, hC], ['#FFE9A0', '#F6D56E', '#D8AE44']);
    ctx.beginPath(); ctx.rect(X, Y, W, hT);
    form(ctx, [X, Y, W, hT], ['#6A4632', '#4C3022', '#301C14']);
    // the glossless top of the chocolate, receding
    poly(ctx, [[X, Y], [X + D * 0.8, top], [X + W + D * 0.8, top], [X + W, Y]]);
    ctx.fillStyle = lit(ctx, X, top, X + W + D, Y, ['#7A5440', '#5E3E2E', '#432A1E']); ctx.fill();
    // knife marks where the top cracked when it was cut
    if (!a.small) {
      ctx.strokeStyle = 'rgba(30,16,10,0.45)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(X + 1, Y + 1); ctx.lineTo(X + 6, Y + 5); ctx.moveTo(X + 44, Y + 1); ctx.lineTo(X + 41, Y + 6); ctx.stroke();
      // the custard meets the base with a shallow contact
      ctx.fillStyle = 'rgba(70,40,20,0.3)'; ctx.fillRect(X, Y + hT + hC - 2, W, 2);
      ctx.fillStyle = 'rgba(40,20,10,0.35)'; ctx.fillRect(X, Y + hT, W, 1.6);
    }
  },
});

// ═══ MONTRÉAL #D96920 · the paired basilica towers, the dome on the mountain, a sesame bagel in front ═══
registerSouvenir('montreal', {
  border: '#D96920', label: 'Montréal',
  draw(ctx, a) {
    const r = a.rnd;
    ctx.fillStyle = vfill(ctx, 60, 190, [[0, '#9CCAE0'], [1, '#F3E8D4']]);
    ctx.fillRect(5, 60, 310, 140);
    // Mount Royal on the right, autumn-flecked, with the cross on its crest
    smooth(ctx, [[176, 200, 1], [200, 140], [240, 112], [282, 108], [318, 122, 1], [318, 200, 1]]);
    form(ctx, [176, 106, 142, 94], ['#88B860', '#5E9446', '#3A6A36']);
    if (!a.small) {
      // a continuous canopy, back rows first, each crown overlapping the one behind
      for (let row = 0; row < 6; row++) for (let i = 0; i < 10; i++) {
        const x = 196 + i * 13 + (row % 2) * 6 + r() * 5;
        const crest = 108 + Math.abs(x - 270) * 0.32 + (x < 230 ? (230 - x) * 0.9 : 0);
        const y = crest + 6 + row * 11 + r() * 4;
        if (y > 196) continue;
        const fall = r() < 0.12;
        clump(ctx, x, y, 22 + r() * 6, 15 + r() * 4, fall ? ['#D2A45E', '#AE7E40', '#7A5634'] : ['#84B862', '#5C9246', '#3A6A38']);
      }
      // the cross: an open steel frame, upright and arms
      ctx.fillStyle = '#E8ECEE';
      ctx.fillRect(276, 80, 3.4, 30); ctx.fillRect(268, 88, 19, 3.2);
      ctx.fillStyle = '#9AA6B0';
      ctx.fillRect(279, 80, 1.4, 30); ctx.fillRect(268, 91, 19, 1.2);
    }
    // the oratory dome on the left: copper gone green over a stone drum and a columned front
    const dx = 62;
    rr(ctx, dx - 42, 150, 84, 50, 2);
    form(ctx, [dx - 42, 150, 84, 50], ['#F0E8D8', '#D2C6B0', '#9C8E78'], { ret: 6 });
    ctx.fillStyle = 'rgba(70,60,50,0.4)';
    for (let i = 0; i < 6; i++) ctx.fillRect(dx - 34 + i * 13.6, 162, 4, 34);
    poly(ctx, [[dx - 46, 152], [dx, 138], [dx + 46, 152]]);
    form(ctx, [dx - 46, 138, 92, 14], ['#F6F0E2', '#DCD2BE', '#A89A84']);
    rr(ctx, dx - 30, 116, 60, 26, 2);
    form(ctx, [dx - 30, 116, 60, 26], ['#F0E8D8', '#D4C8B2', '#A0927C']);
    if (!a.small) { ctx.fillStyle = 'rgba(70,60,50,0.35)'; for (let i = 0; i < 7; i++) ctx.fillRect(dx - 26 + i * 8.4, 121, 3, 16); }
    ctx.beginPath(); ctx.moveTo(dx - 32, 118); ctx.bezierCurveTo(dx - 32, 80, dx - 10, 72, dx, 72); ctx.bezierCurveTo(dx + 10, 72, dx + 32, 80, dx + 32, 118); ctx.closePath();
    form(ctx, [dx - 32, 72, 64, 46], ['#A8DCC0', '#62A88C', '#2F6E5C'], { k: 0.9 });
    if (!a.small) { // ribs on the dome
      ctx.strokeStyle = 'rgba(30,80,66,0.45)'; ctx.lineWidth = 1.5;
      for (const t of [-0.6, -0.2, 0.2, 0.6]) { ctx.beginPath(); ctx.moveTo(dx + t * 30, 117); ctx.quadraticCurveTo(dx + t * 26, 84, dx, 73); ctx.stroke(); }
    }
    rr(ctx, dx - 6, 62, 12, 12, 2); form(ctx, [dx - 6, 62, 12, 12], ['#A8DCC0', '#62A88C', '#2F6E5C']);
    ctx.fillStyle = '#E8B44A'; ctx.fillRect(dx - 0.9, 56, 1.8, 7);

    // Notre-Dame: the paired towers and the arcaded front between them, grey limestone
    const stone = ['#F0ECE2', '#CFC8BA', '#8E8778'];
    const L = 112, T = 30, gap = 46, R = L + T + gap; // tower lefts
    const tTop = 80, base = 202;
    contact(ctx, L - 6, R + T + 8, base, 7, '#3A3428', 0.4);
    // the front between the towers, set back a little, with its gable
    poly(ctx, [[L + T, base], [L + T, 136], [L + T + gap / 2, 120], [R, 136], [R, base]]);
    form(ctx, [L + T, 120, gap, base - 120], ['#E6E1D4', '#C6BFAF', '#8A8272']);
    // the rose of three tall pointed windows and three portal arches
    const pointed = (x, y, w, h, col) => {
      ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + w * 0.6); ctx.quadraticCurveTo(x, y, x + w / 2, y - w * 0.1); ctx.quadraticCurveTo(x + w, y, x + w, y + w * 0.6); ctx.lineTo(x + w, y + h); ctx.closePath();
      ctx.fillStyle = col; ctx.fill();
    };
    pointed(L + T + gap / 2 - 6, 140, 12, 22, '#46566A');
    if (!a.small) { pointed(L + T + 5, 146, 7, 16, '#55657A'); pointed(R - 12, 146, 7, 16, '#55657A'); }
    // the three-arch portico across the foot of all three bays
    rr(ctx, L - 2, 174, T * 2 + gap + 4, 28, 1.5);
    form(ctx, [L - 2, 174, T * 2 + gap + 4, 28], ['#F4F0E6', '#D6D0C2', '#968E7E'], { ret: 5 });
    for (let i = 0; i < 3; i++) {
      const ax = L + 6 + i * ((T * 2 + gap - 12) / 3), aw = (T * 2 + gap - 12) / 3 - 8;
      ctx.beginPath(); ctx.moveTo(ax, base); ctx.lineTo(ax, 186); ctx.arc(ax + aw / 2, 186, aw / 2, Math.PI, 0); ctx.lineTo(ax + aw, base); ctx.closePath();
      ctx.fillStyle = lit(ctx, ax, 178, ax + aw, base, ['#5E6676', '#3E4656', '#262C3A']); ctx.fill();
    }
    // the two towers: front face, slim right return, corner pinnacles, belfry openings
    for (const x of [L, R]) {
      poly(ctx, [[x + T, tTop + 2], [x + T + 6, tTop + 6], [x + T + 6, 174], [x + T, 174]]);
      ctx.fillStyle = lit(ctx, x + T, tTop, x + T + 6, 174, ['#B2AB9C', '#9A9384', '#7A7466']); ctx.fill();
      rr(ctx, x, tTop, T, 176 - tTop, 1);
      form(ctx, [x, tTop, T, 176 - tTop], stone, { ret: 4 });
      // buttress lines down the corners
      ctx.fillStyle = 'rgba(90,84,72,0.3)'; ctx.fillRect(x + 3, tTop + 8, 2, 166 - tTop); ctx.fillRect(x + T - 5, tTop + 8, 2, 166 - tTop);
      // belfry: a tall louvred pointed opening
      pointed(x + 9, tTop + 12, 12, 30, '#3E4A5C');
      if (!a.small) {
        ctx.fillStyle = 'rgba(200,196,186,0.6)';
        for (let y = tTop + 22; y < tTop + 42; y += 4) ctx.fillRect(x + 10, y, 10, 1.3);
        pointed(x + 10, tTop + 58, 10, 22, '#56667A');
        // clock-stage band
        ctx.fillStyle = 'rgba(90,84,72,0.35)'; ctx.fillRect(x, tTop + 50, T, 2);
      }
      // the flat top with its balustrade and four pinnacles
      ctx.fillStyle = '#F4F0E6'; ctx.fillRect(x - 2, tTop - 4, T + 4, 5);
      for (const px of [x + 1, x + T / 2, x + T - 1]) {
        if (a.small && px === x + T / 2) continue;
        poly(ctx, [[px - 3.5, tTop - 3], [px, tTop - 20], [px + 3.5, tTop - 3]]);
        ctx.fillStyle = lit(ctx, px - 3.5, tTop - 20, px + 3.5, tTop - 3, stone); ctx.fill();
      }
    }
    // the street in front
    ctx.fillStyle = vfill(ctx, 200, 242, [[0, '#C7BCA8'], [1, '#A2957E']]);
    ctx.fillRect(5, 200, 310, 42);
    if (!a.small) { // setts
      ctx.fillStyle = 'rgba(110,96,76,0.35)';
      for (let y = 208; y < 242; y += 8) for (let x = 8 + ((y / 8) % 2) * 7; x < 312; x += 14) ctx.fillRect(x, y, 10, 1.4);
    }
    contact(ctx, 5, 315, 200, 6, '#3A3428', 0.35);

    // the bagel: wood-fired, thin and wide-holed, sesame all over, lying on brown paper
    const bx = 160, by = 220;
    ctx.beginPath(); ctx.ellipse(bx + 2, by + 6, 74, 20, 0, 0, TAU);
    ctx.fillStyle = '#7A5232'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(bx, by + 2, 74, 19, 0, 0, TAU);
    ctx.fillStyle = lit(ctx, bx - 74, by - 18, bx + 74, by + 22, ['#E8BE86', '#C99A62', '#9C7046']); ctx.fill();
    if (!a.small) { ctx.strokeStyle = 'rgba(120,80,46,0.35)'; ctx.lineWidth = 1.5; for (const k of [0.45, 0.75]) { ctx.beginPath(); ctx.ellipse(bx, by + 2, 74 * k, 19 * k, 0, 0.3, 2.6); ctx.stroke(); } }
    blot(ctx, bx + 4, by + 9, 52, 12, '#3A2410', 0.45);
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(1, 0.46);
    // the ring: outer ellipse minus the hole
    ctx.beginPath(); ctx.arc(0, 0, 46, 0, TAU); ctx.arc(0, -6, 16, 0, TAU, true);
    const g = ctx.createRadialGradient(-14, -26, 8, 0, 0, 52);
    g.addColorStop(0, '#E8B062'); g.addColorStop(0.54, '#C27A34'); g.addColorStop(1, '#7E4620');
    ctx.fillStyle = g; ctx.fill('evenodd');
    // the inner wall of the hole, in shade
    ctx.beginPath(); ctx.arc(0, -6, 16, Math.PI, TAU); ctx.arc(0, 2, 16, 0, Math.PI, true); ctx.closePath();
    ctx.fillStyle = '#8A4E22'; ctx.fill();
    ctx.restore();
    // the paper seen through the hole
    ctx.save(); ctx.translate(bx, by); ctx.scale(1, 0.46);
    ctx.beginPath(); ctx.ellipse(0, -1, 14, 11, 0, 0, TAU); ctx.fillStyle = '#B48A58'; ctx.fill();
    ctx.restore();
    // a darker fire mark around the outside
    if (!a.small) {
      ctx.save(); ctx.translate(bx, by); ctx.scale(1, 0.46);
      ctx.strokeStyle = 'rgba(90,40,14,0.35)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, 42, 0.1, Math.PI - 0.1); ctx.stroke();
      ctx.restore();
      // sesame: small cream seeds scattered over the top surface
      for (let i = 0; i < 46; i++) {
        const ang = r() * TAU, rad = 20 + r() * 24;
        const sx = bx + Math.cos(ang) * rad, sy = by + Math.sin(ang) * rad * 0.46 - 2;
        if (Math.sin(ang) > 0.55 && r() < 0.6) continue; // fewer on the far underside
        ctx.fillStyle = r() < 0.8 ? '#FFF2D0' : '#E6CC94';
        ctx.beginPath(); ctx.ellipse(sx, sy, 2.2, 1.1, r() * 3, 0, TAU); ctx.fill();
      }
    } else {
      ctx.fillStyle = '#FFF2D0';
      for (let i = 0; i < 10; i++) { const ang = i * 0.63; ctx.beginPath(); ctx.ellipse(bx + Math.cos(ang) * 32, by + Math.sin(ang) * 14 - 2, 3, 1.6, 0, 0, TAU); ctx.fill(); }
    }
  },
});

// ═══ QUÉBEC CITY #AD2941 · the copper château above the rampart, the blue lily, a riverboat ═══
registerSouvenir('quebec_city', {
  border: '#AD2941', label: 'Québec City',
  draw(ctx, a) {
    const r = a.rnd;
    ctx.fillStyle = vfill(ctx, 60, 180, [[0, '#A2C8E0'], [1, '#EEE8DA']]);
    ctx.fillRect(5, 60, 310, 130);
    // the far shore at Lévis, low and blue
    ridge(ctx, [[5, 170], [70, 164], [140, 168], [220, 162], [315, 166]], 182);
    ctx.fillStyle = '#9AB2C2'; ctx.fill();
    // the river
    ctx.fillStyle = vfill(ctx, 206, 242, [[0, '#5E9AB8'], [1, '#2C5E80']]);
    ctx.fillRect(5, 206, 310, 36);
    if (!a.small) ripples(ctx, 8, 312, 212, 238, 12, r, 'rgba(176,214,228,0.6)');
    // Cap Diamant: the cliff, then the stone rampart along its top
    smooth(ctx, [[5, 210, 1], [5, 170, 1], [315, 168, 1], [315, 210, 1]]);
    form(ctx, [5, 168, 310, 42], ['#9E9888', '#7C7668', '#565248']);
    if (!a.small) {
      ctx.strokeStyle = 'rgba(60,56,48,0.4)'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 16; i++) { const x = 10 + i * 19 + r() * 8; ctx.beginPath(); ctx.moveTo(x, 172); ctx.lineTo(x + 4 + r() * 6, 206); ctx.stroke(); }
      for (let i = 0; i < 9; i++) clump(ctx, 14 + i * 36 + r() * 12, 194 + r() * 10, 20 + r() * 8, 11 + r() * 4, ['#7EA85C', '#557E48', '#34583A']);
    }
    // the rampart wall with its embrasures
    const wy = 168;
    rr(ctx, 5, wy - 16, 310, 22, 1);
    form(ctx, [5, wy - 16, 310, 22], ['#E8DCC4', '#C4B496', '#8E7E66'], { ret: 6 });
    ctx.fillStyle = '#ECE2CC'; ctx.fillRect(5, wy - 19, 310, 4);
    if (!a.small) {
      ctx.fillStyle = 'rgba(96,82,64,0.4)';
      for (let x = 14; x < 312; x += 26) ctx.fillRect(x, wy - 14, 8, 6);
      ctx.fillStyle = 'rgba(110,96,76,0.28)';
      for (let y = wy - 8; y < wy + 6; y += 5) for (let x = 6 + ((y / 5) % 2) * 6; x < 314; x += 12) ctx.fillRect(x, y, 1.2, 4);
    }
    // the château: brick-brown walls, steep copper roofs gone green, the central tower highest
    const brick = ['#D89A78', '#B56E52', '#7A4236'];
    const copper = ['#9CD8BA', '#5AA588', '#2C6654'];
    const wall = (x, y, w, h) => { rr(ctx, x, y, w, h, 1); form(ctx, [x, y, w, h], brick, { ret: 5 }); };
    const roof = (x, y, w, h, peak = 0) => { // a steep hipped roof, lit left pitch, a slim right return
      poly(ctx, [[x - 3, y + h], [x + w * 0.22, y + peak], [x + w * 0.78, y + peak], [x + w + 3, y + h]]);
      ctx.fillStyle = lit(ctx, x, y, x + w, y + h, copper); ctx.fill();
      poly(ctx, [[x + w * 0.78, y + peak], [x + w + 3, y + h], [x + w * 0.9, y + h]]);
      ctx.fillStyle = 'rgba(28,70,58,0.45)'; ctx.fill();
    };
    const turret = (x, y, w, h, rh) => { // a round corner tower with a conical cap
      rr(ctx, x, y, w, h, w / 2.6); form(ctx, [x, y, w, h], brick, { ret: 4 });
      poly(ctx, [[x - 2, y + 2], [x + w / 2, y - rh], [x + w + 2, y + 2]]);
      ctx.fillStyle = lit(ctx, x - 2, y - rh, x + w + 2, y + 2, copper); ctx.fill();
      ctx.fillStyle = '#3E4A44'; ctx.fillRect(x + w / 2 - 0.8, y - rh - 5, 1.6, 6);
    };
    const windows = (x, y, w, rows, cols) => {
      if (a.small) return;
      ctx.fillStyle = '#4A3A3C';
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) rr(ctx, x + 3 + j * ((w - 6) / cols) + 1, y + i * 9, Math.max(2.5, (w - 6) / cols - 3), 5, 1), ctx.fill();
    };
    // a stepped mass, highest at the centre: low wings, taller middle blocks, the tower
    const dormer = (x, y) => { if (a.small) return; ctx.fillStyle = '#EADFC8'; poly(ctx, [[x, y], [x, y - 7], [x + 3, y - 10], [x + 6, y - 7], [x + 6, y]]); ctx.fill(); ctx.fillStyle = '#4A3A3C'; ctx.fillRect(x + 1.6, y - 6, 2.8, 5); };
    const base = wy - 19;
    wall(34, 122, 62, base - 122); roof(34, 100, 62, 24, 3); windows(34, 128, 62, 2, 6);
    wall(222, 122, 62, base - 122); roof(222, 100, 62, 24, 3); windows(222, 128, 62, 2, 6);
    turret(24, 116, 18, base - 116, 26);
    wall(88, 104, 50, base - 104); roof(88, 80, 50, 26, 2); windows(88, 112, 50, 4, 4);
    wall(180, 104, 50, base - 104); roof(180, 80, 50, 26, 2); windows(180, 112, 50, 4, 4);
    for (const x of [46, 66, 232, 256]) dormer(x, 112);
    for (const x of [100, 120, 190, 212]) dormer(x, 96);
    // the central tower, a tall block under its steep pavilion roof
    const cx = 159, cw = 44;
    wall(cx - cw / 2, 90, cw, base - 90);
    poly(ctx, [[cx - cw / 2 - 4, 92], [cx - 10, 62], [cx + 10, 62], [cx + cw / 2 + 4, 92]]);
    ctx.fillStyle = lit(ctx, cx - cw / 2, 60, cx + cw / 2, 92, copper); ctx.fill();
    poly(ctx, [[cx + 10, 62], [cx + cw / 2 + 4, 92], [cx + cw / 2 - 5, 92]]);
    ctx.fillStyle = 'rgba(28,70,58,0.45)'; ctx.fill();
    ctx.fillStyle = '#3E4A44'; ctx.fillRect(cx - 0.9, 55, 1.8, 8);
    windows(cx - cw / 2, 98, cw, 6, 4);
    dormer(cx - 12, 88); dormer(cx + 6, 88);
    // two corner turrets on the tower, the château's signature
    turret(cx - cw / 2 - 7, 96, 12, 40, 16);
    turret(cx + cw / 2 - 5, 96, 12, 40, 16);
    // shade where the roofs meet the walls, and where the tower stands in front of the blocks
    ctx.fillStyle = 'rgba(36,32,62,0.25)';
    for (const [x, y, w] of [[34, 124, 62], [222, 124, 62], [88, 106, 50], [180, 106, 50], [cx - cw / 2, 92, cw]]) ctx.fillRect(x, y, w, 3);
    ctx.fillStyle = 'rgba(60,30,24,0.22)';
    ctx.fillRect(cx + cw / 2, 106, 5, base - 106); ctx.fillRect(138, 124, 5, base - 124); ctx.fillRect(230, 124, 4, base - 124);
    contact(ctx, 10, 310, wy - 19, 5, '#3A2A20', 0.35);

    // the flag of the blue lily, on its pole at the end of the terrace
    const fx = 300, fy = 118;
    ctx.fillStyle = '#4A4A50'; ctx.fillRect(fx - 1.2, fy - 50, 2.4, 50 + (wy - 19 - fy));
    ctx.save();
    ctx.translate(fx - 1, fy - 50);
    const fw = -50, fh = 34;
    const flagPath = () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(fw * 0.5, 4, fw, -1); ctx.lineTo(fw, fh - 1); ctx.quadraticCurveTo(fw * 0.5, fh + 4, 0, fh); ctx.closePath(); };
    flagPath();
    ctx.fillStyle = lit(ctx, fw, 0, 0, fh, ['#3A72C8', '#1D54A8', '#123A7A']); ctx.fill();
    ctx.save(); flagPath(); ctx.clip();
    ctx.fillStyle = PAPER; ctx.fillRect(fw / 2 - 3.5, -4, 7, fh + 8); ctx.fillRect(fw, fh / 2 - 3.5 + 1, -fw, 7);
    ctx.restore();
    // the fleurs-de-lis, one in each quarter (two on the small piece)
    const lily = (x, y, s) => {
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      ctx.beginPath();
      ctx.moveTo(0, -10); ctx.bezierCurveTo(4, -6, 4, -1, 0, 3); ctx.bezierCurveTo(-4, -1, -4, -6, 0, -10);
      ctx.moveTo(-1, 2); ctx.bezierCurveTo(-4, -6, -12, -5, -9, 1); ctx.bezierCurveTo(-8, -2, -5, -1, -3, 4);
      ctx.moveTo(1, 2); ctx.bezierCurveTo(4, -6, 12, -5, 9, 1); ctx.bezierCurveTo(8, -2, 5, -1, 3, 4);
      ctx.rect(-6, 3, 12, 2.4);
      ctx.moveTo(-2, 5); ctx.lineTo(0, 10); ctx.lineTo(2, 5);
      ctx.fillStyle = PAPER; ctx.fill();
      ctx.restore();
    };
    const q = [[fw * 0.75, fh * 0.26], [fw * 0.25, fh * 0.26], [fw * 0.75, fh * 0.76], [fw * 0.25, fh * 0.76]];
    for (const [x, y] of a.small ? q.slice(0, 2) : q) lily(x, y + 1, a.small ? 0.62 : 0.58);
    ctx.restore();

    // the riverboat crossing to Lévis
    const rx = 196, ry = 226;
    smooth(ctx, [[rx - 46, ry - 8, 1], [rx + 46, ry - 8, 1], [rx + 52, ry - 10], [rx + 44, ry + 4, 1], [rx - 42, ry + 4, 1], [rx - 48, ry - 6]]);
    form(ctx, [rx - 48, ry - 10, 100, 14], ['#FFFDF2', '#E8E2D2', '#B8B09C'], { ret: 4 });
    ctx.fillStyle = '#2B3A52'; ctx.fillRect(rx - 44, ry, 88, 4);
    rr(ctx, rx - 32, ry - 18, 62, 11, 2); form(ctx, [rx - 32, ry - 18, 62, 11], ['#FFFDF2', '#EAE4D4', '#BEB6A2']);
    ctx.fillStyle = '#2C4A6E'; rr(ctx, rx - 28, ry - 15, 54, 4, 1.5); ctx.fill();
    rr(ctx, rx - 6, ry - 28, 12, 11, 2); form(ctx, [rx - 6, ry - 28, 12, 11], ['#FFFDF2', '#E6E0D0', '#B8B09C']);
    ctx.fillStyle = '#AD2941'; ctx.fillRect(rx - 6, ry - 25, 12, 3);
    foamStrokes(ctx, rx - 70, rx - 40, ry + 4, a.small ? 1 : 4, r, [10, 22]);
  },
});

// ═══ MONCTON #B5603E · a red train crossing three arches over brown tidal water ═══
registerSouvenir('moncton', {
  border: '#B5603E', label: 'Moncton',
  draw(ctx, a) {
    const r = a.rnd;
    ctx.fillStyle = vfill(ctx, 60, 190, [[0, '#94C6E0'], [1, '#EEEBDC']]);
    ctx.fillRect(5, 60, 310, 140);
    if (!a.small) { // two flat fair-weather clouds
      ctx.fillStyle = 'rgba(255,253,242,0.8)';
      smooth(ctx, [[36, 84], [52, 74], [72, 76], [86, 70], [104, 78], [110, 86]]); ctx.fill();
      smooth(ctx, [[224, 72], [240, 64], [258, 66], [272, 62], [288, 70], [292, 76]]); ctx.fill();
    }
    // the far bank: fields and a tree line
    smooth(ctx, [[5, 176, 1], [5, 150], [80, 146], [160, 150], [240, 144], [315, 148, 1], [315, 176, 1]]);
    form(ctx, [5, 144, 310, 32], ['#9CCB6A', '#6BA453', '#43783E']);
    if (!a.small) for (let i = 0; i < 14; i++) clump(ctx, 10 + i * 22 + r() * 8, 146 + r() * 4, 20 + r() * 8, 14 + r() * 4);
    // the Petitcodiac: brown with silt, mud banks shining dull where the tide has gone out
    ctx.fillStyle = vfill(ctx, 168, 242, [[0, '#B08A62'], [0.54, '#94704C'], [1, '#664A34']]);
    ctx.fillRect(5, 168, 310, 74);
    // near mud flats, left and right, cut by the channel
    smooth(ctx, [[5, 242, 1], [5, 212, 1], [40, 214], [72, 222], [96, 232], [110, 242, 1]]);
    form(ctx, [5, 212, 106, 30], ['#C8A47C', '#AA8862', '#80644A']);
    smooth(ctx, [[220, 242, 1], [236, 232], [262, 220], [292, 214], [315, 212, 1], [315, 242, 1]]);
    form(ctx, [220, 212, 96, 30], ['#C8A47C', '#AA8862', '#80644A']);
    if (!a.small) { // the wet edge of each bank, darker where the water just left
      ctx.strokeStyle = 'rgba(80,56,36,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(5, 213); ctx.quadraticCurveTo(70, 216, 108, 240); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(222, 240); ctx.quadraticCurveTo(262, 216, 315, 213); ctx.stroke();
    }
    if (!a.small) {
      ripples(ctx, 90, 240, 196, 238, 10, r, 'rgba(206,176,138,0.7)', [14, 30]);
      // the tidal bore: a low brown wave rolling up the channel, its crest breaking
      smooth(ctx, [[96, 236], [130, 226], [170, 223], [210, 226], [236, 234], [210, 238], [160, 236], [120, 239]]);
      ctx.fillStyle = lit(ctx, 96, 222, 236, 240, ['#C49C70', '#A27C56', '#6E523A']); ctx.fill();
      ctx.strokeStyle = 'rgba(240,228,204,0.95)'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(104, 233); ctx.quadraticCurveTo(170, 218, 232, 232); ctx.stroke();
      ctx.fillStyle = 'rgba(240,228,204,0.95)';
      for (let i = 0; i < 9; i++) { const t = 0.1 + i * 0.1, x = (1 - t) ** 2 * 104 + 2 * (1 - t) * t * 170 + t * t * 232, y = (1 - t) ** 2 * 233 + 2 * (1 - t) * t * 218 + t * t * 232; ctx.beginPath(); ctx.arc(x, y - 1.5, 2.4 + r() * 1.4, Math.PI, 0); ctx.fill(); }
    }
    // the bridge: three concrete arches, piers standing in the river, a deck on top
    const deck = 128, foot = 202;
    const conc = ['#EEE8DA', '#CBC2B0', '#8C8270'];
    contact(ctx, 5, 315, deck + 10, 6, '#2A2A30', 0.28);
    ctx.save();
    ctx.beginPath();
    ctx.rect(5, deck, 310, foot - deck);
    const spans = [[5, 112], [112, 208], [208, 315]];
    for (const [x0, x1] of spans) { // carve each arch out of the spandrel (even-odd)
      const cx = (x0 + x1) / 2, rx = (x1 - x0) / 2 - 9, top = deck + 18;
      ctx.moveTo(cx - rx, foot); ctx.lineTo(cx - rx, top + rx * 0.55); ctx.ellipse(cx, top + rx * 0.55, rx, rx * 0.55, 0, Math.PI, TAU); ctx.lineTo(cx + rx, foot); ctx.closePath();
    }
    ctx.fillStyle = lit(ctx, 5, deck, 200, foot, conc);
    ctx.fill('evenodd');
    ctx.restore();
    // shade under each arch soffit, on the far side (the arch is a vault, not a hole in paper)
    for (const [x0, x1] of spans) {
      const cx = (x0 + x1) / 2, rx = (x1 - x0) / 2 - 9, top = deck + 18;
      ctx.save();
      ctx.beginPath(); ctx.moveTo(cx - rx, foot); ctx.lineTo(cx - rx, top + rx * 0.55); ctx.ellipse(cx, top + rx * 0.55, rx, rx * 0.55, 0, Math.PI, TAU); ctx.lineTo(cx + rx, foot); ctx.closePath();
      ctx.clip();
      ctx.beginPath(); ctx.moveTo(cx - rx, foot); ctx.lineTo(cx - rx, top + rx * 0.55); ctx.ellipse(cx, top + rx * 0.55, rx, rx * 0.55, 0, Math.PI, TAU); ctx.lineTo(cx + rx, foot);
      ctx.lineTo(cx + rx - 7, foot); ctx.lineTo(cx + rx - 7, top + rx * 0.55 + 4); ctx.ellipse(cx, top + rx * 0.55 + 4, rx - 7, rx * 0.55 - 4, 0, 0, Math.PI, true); ctx.lineTo(cx - rx + 7, foot); ctx.closePath();
      ctx.fillStyle = '#7A7262'; ctx.fill();
      ctx.restore();
      // pier feet in the water: a dark line where they meet the river
      ctx.fillStyle = 'rgba(60,40,26,0.45)'; ctx.fillRect(x0 - 2, foot - 3, 13, 3);
    }
    // pier faces: slim right returns for depth
    if (!a.small) {
      for (const x of [112, 208]) {
        rr(ctx, x - 6, deck + 4, 12, foot - deck - 4, 1); form(ctx, [x - 6, deck + 4, 12, foot - deck - 4], ['#F4EEE2', '#D6CEBE', '#A49A86']);
        ctx.fillStyle = 'rgba(100,92,78,0.45)'; ctx.fillRect(x + 6, deck + 6, 3, foot - deck - 6);
      }
      // board marks on the concrete
      ctx.fillStyle = 'rgba(120,110,94,0.25)';
      for (let y = deck + 10; y < foot; y += 10) ctx.fillRect(5, y, 310, 1.2);
    }
    // the deck: a cornice and a railing
    rr(ctx, 3, deck - 6, 314, 10, 1.5);
    form(ctx, [3, deck - 6, 314, 10], ['#F6F2E8', '#D8D0C0', '#9A907E'], { ret: 4 });
    ctx.fillStyle = 'rgba(36,32,62,0.3)'; ctx.fillRect(5, deck + 4, 310, 3);

    // the red train: engine leading right, three coaches
    const ty = deck - 6, th = 22;
    const red = ['#F07A62', '#D2412F', '#8A2620'];
    const car = (x, w, nose) => {
      if (nose) { smooth(ctx, [[x, ty - th, 1], [x + w - 12, ty - th], [x + w, ty - th + 10], [x + w + 2, ty - 2, 1], [x, ty - 2, 1]]); }
      else rr(ctx, x, ty - th, w, th - 2, 3);
      form(ctx, [x, ty - th, w, th], red, { ret: 4 });
      ctx.fillStyle = '#2E2A30'; ctx.fillRect(x, ty - 6, w, 2.5); // underframe
      if (!a.small) {
        ctx.fillStyle = '#F4E6C8'; ctx.fillRect(x + 2, ty - 10, w - 4, 1.8); // cream stripe
        ctx.fillStyle = '#2C3A50';
        const n = Math.floor((w - (nose ? 24 : 8)) / 11);
        for (let i = 0; i < n; i++) rr(ctx, x + 6 + i * 11, ty - th + 5, 7, 6, 1.5), ctx.fill();
        if (nose) { poly(ctx, [[x + w - 12, ty - th + 3], [x + w - 4, ty - th + 9], [x + w - 12, ty - th + 9]]); ctx.fill(); }
      }
    };
    car(34, 58, false);
    car(96, 58, false);
    car(158, 58, false);
    car(220, 66, true);
    // wheels and couplers
    ctx.fillStyle = '#2A2830';
    for (const x of [44, 80, 106, 142, 168, 204, 232, 272]) { ctx.beginPath(); ctx.arc(x, ty - 3, 3.6, 0, TAU); ctx.fill(); }
    ctx.fillRect(92, ty - 12, 4, 3); ctx.fillRect(154, ty - 12, 4, 3); ctx.fillRect(216, ty - 12, 4, 3);
    if (!a.small) { // the engine's headlamp (unlit by day) and a thin trail of exhaust
      ctx.fillStyle = '#F4E6C8'; ctx.beginPath(); ctx.arc(286, ty - 10, 2.2, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(220,214,204,0.55)';
      smooth(ctx, [[238, ty - th - 2], [222, ty - th - 10], [196, ty - th - 12], [176, ty - th - 8], [200, ty - th - 6], [226, ty - th - 4]]); ctx.fill();
    }
  },
});

// ═══ HALIFAX #244D75 · the Citadel star, the Town Clock and a two-masted schooner ═══
registerSouvenir('halifax', {
  border: '#244D75', label: 'Halifax',
  draw(ctx, a) {
    const r = a.rnd;
    ctx.fillStyle = vfill(ctx, 60, 180, [[0, '#98C2DC'], [1, '#E8EAE0']]);
    ctx.fillRect(5, 60, 310, 130);
    // Citadel Hill: a broad green mound, the star fort on its crown
    smooth(ctx, [[5, 214, 1], [5, 140], [40, 118], [100, 96], [190, 96], [250, 120], [300, 150], [315, 160, 1], [315, 214, 1]]);
    form(ctx, [5, 96, 310, 118], ['#A2D070', '#6CA854', '#3E7A40']);
    // the star: eight points, seen low so it flattens; a stone rampart round a green glacis and pale parade
    const sx = 146, sy = 104;
    const star = (R, ri, k, dy = 0) => {
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI) / 8 + 0.2;
        const rad = i % 2 ? ri : R;
        const x = sx + Math.cos(ang) * rad, y = sy + dy + Math.sin(ang) * rad * k;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
    };
    const K = 0.4;
    star(94, 64, K, 3); // the ditch around the walls, a darker green
    ctx.fillStyle = '#3E7A40'; ctx.fill();
    star(84, 56, K, 6); // the stone face of the walls, seen on the near side
    ctx.fillStyle = lit(ctx, sx - 84, sy - 30, sx + 84, sy + 40, ['#C4BAA6', '#9C927E', '#6E6656']); ctx.fill();
    star(84, 56, K); // the rampart top, grassed, with a pale stone coping
    ctx.fillStyle = '#E6DCC6'; ctx.fill();
    star(80, 53, K);
    ctx.fillStyle = lit(ctx, sx - 80, sy - 32, sx + 80, sy + 32, ['#A6D47A', '#78B05A', '#4E8A46']); ctx.fill();
    star(62, 41, K); // the inner wall, a second stone line
    ctx.fillStyle = '#B2A894'; ctx.fill();
    // the parade ground inside
    star(58, 38, K, 1);
    ctx.fillStyle = lit(ctx, sx - 58, sy - 22, sx + 58, sy + 22, ['#F0E6CC', '#E0D2B2', '#C4B494']); ctx.fill();
    if (!a.small) { // the long barracks and the cavalier building across the parade
      rr(ctx, sx - 26, sy - 6, 52, 9, 1.5); form(ctx, [sx - 26, sy - 6, 52, 9], ['#D8CCB4', '#B8A88C', '#8A7C66']);
      ctx.fillStyle = '#8A7466'; ctx.fillRect(sx - 27, sy - 8, 54, 3); ctx.fillStyle = 'rgba(60,50,40,0.3)'; ctx.fillRect(sx - 24, sy + 3, 52, 2);
    }
    // the signal mast and its flag
    ctx.fillStyle = '#4A4A50'; ctx.fillRect(sx + 20, sy - 40, 2, 36);
    if (!a.small) { ctx.fillRect(sx + 13, sy - 32, 16, 1.4); }
    ctx.beginPath(); ctx.moveTo(sx + 22, sy - 40); ctx.quadraticCurveTo(32 + sx, sy - 42, 44 + sx, sy - 38); ctx.lineTo(sx + 44, sy - 28); ctx.quadraticCurveTo(sx + 32, sy - 31, sx + 22, sy - 29); ctx.closePath();
    ctx.fillStyle = '#C8483C'; ctx.fill();
    // harbour water across the foot
    ctx.fillStyle = vfill(ctx, 196, 242, [[0, '#3E8AAE'], [1, '#18466C']]);
    ctx.fillRect(5, 196, 310, 46);
    if (!a.small) ripples(ctx, 8, 312, 204, 238, 14, r, 'rgba(160,210,228,0.55)');
    // the waterfront quay under the clock
    rr(ctx, 176, 190, 139, 12, 1);
    form(ctx, [176, 190, 139, 12], ['#CFC6B4', '#A89E8A', '#766C5C'], { ret: 4 });
    contact(ctx, 176, 315, 202, 6, '#0E2236', 0.45);

    // the Town Clock: white clapboard house, the clock stage, the belfry and its little dome
    const cx = 252;
    contact(ctx, cx - 40, cx + 42, 192, 5, '#2A3A20', 0.4);
    // the house, with its pediment and green roof
    rr(ctx, cx - 36, 152, 72, 40, 1);
    form(ctx, [cx - 36, 152, 72, 40], ['#FFFDF2', '#ECE6D6', '#BDB4A0'], { ret: 5 });
    poly(ctx, [[cx - 40, 154], [cx - 24, 140], [cx + 24, 140], [cx + 40, 154]]);
    ctx.fillStyle = lit(ctx, cx - 40, 140, cx + 40, 154, ['#7CB49C', '#4E8C74', '#2E6050']); ctx.fill();
    poly(ctx, [[cx - 14, 152], [cx, 140], [cx + 14, 152]]);
    ctx.fillStyle = '#F6F1E2'; ctx.fill();
    if (!a.small) {
      ctx.fillStyle = 'rgba(140,130,110,0.3)';
      for (let y = 158; y < 190; y += 4) ctx.fillRect(cx - 34, y, 68, 1);
      ctx.fillStyle = '#3C4A5C';
      for (const x of [cx - 28, cx - 14, cx + 6, cx + 20]) { rr(ctx, x, 160, 8, 12, 1); ctx.fill(); }
      rr(ctx, cx - 5, 176, 10, 16, 1.5); ctx.fillStyle = '#2E5A48'; ctx.fill();
    }
    // the octagonal clock stage: front face lit, two slim returns
    const sw = 34, st = 104, sb = 142;
    poly(ctx, [[cx - sw / 2 - 7, sb], [cx - sw / 2 - 7, st + 3], [cx - sw / 2, st], [cx - sw / 2, sb]]);
    ctx.fillStyle = '#FFFDF2'; ctx.fill();
    rr(ctx, cx - sw / 2, st, sw, sb - st, 0.5);
    form(ctx, [cx - sw / 2, st, sw, sb - st], ['#FBF7EC', '#EAE3D2', '#C6BCA6']);
    poly(ctx, [[cx + sw / 2, sb], [cx + sw / 2, st], [cx + sw / 2 + 7, st + 3], [cx + sw / 2 + 7, sb]]);
    ctx.fillStyle = lit(ctx, cx + sw / 2, st, cx + sw / 2 + 7, sb, ['#CEC6B2', '#B6AC96', '#9A907A']); ctx.fill();
    // the clock face, ten past ten, dark hands on cream
    ctx.beginPath(); ctx.arc(cx, 123, 13.5, 0, TAU); ctx.fillStyle = '#2E3A4E'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, 123, 11.5, 0, TAU); ctx.fillStyle = '#FFF8E4'; ctx.fill();
    ctx.strokeStyle = '#1E2632'; ctx.lineCap = 'round';
    ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(cx, 123); ctx.lineTo(cx - 6, 119); ctx.stroke();
    ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(cx, 123); ctx.lineTo(cx + 8, 118); ctx.stroke();
    if (!a.small) { ctx.fillStyle = '#1E2632'; for (let i = 0; i < 12; i++) { const t = (i * TAU) / 12; ctx.fillRect(cx + Math.cos(t) * 9.5 - 0.7, 123 + Math.sin(t) * 9.5 - 0.7, 1.4, 1.4); } }
    // a cornice and a balustrade above the clock stage
    rr(ctx, cx - sw / 2 - 9, st - 6, sw + 18, 6, 1);
    form(ctx, [cx - sw / 2 - 9, st - 6, sw + 18, 6], ['#FFFDF2', '#E6E0D0', '#B6AE9A']);
    if (!a.small) { ctx.fillStyle = '#E6E0D0'; for (let x = cx - sw / 2 - 6; x < cx + sw / 2 + 8; x += 5) ctx.fillRect(x, st - 13, 2, 7); ctx.fillRect(cx - sw / 2 - 8, st - 14, sw + 16, 2); }
    // the belfry: a smaller round stage with openings, then the little dome and finial
    const bw = 22, bt = 76;
    rr(ctx, cx - bw / 2, bt, bw, st - 6 - bt, 3);
    form(ctx, [cx - bw / 2, bt, bw, st - 6 - bt], ['#FFFDF2', '#ECE6D6', '#BDB4A0']);
    ctx.fillStyle = '#3C4A5C';
    rr(ctx, cx - 3.5, bt + 5, 7, 12, 3.5); ctx.fill();
    if (!a.small) { rr(ctx, cx - bw / 2 + 1, bt + 6, 3.5, 10, 1.7); ctx.fill(); rr(ctx, cx + bw / 2 - 4.5, bt + 6, 3.5, 10, 1.7); ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(cx - bw / 2 - 2, bt + 1); ctx.bezierCurveTo(cx - bw / 2, bt - 12, cx - 4, bt - 16, cx, bt - 16); ctx.bezierCurveTo(cx + 4, bt - 16, cx + bw / 2, bt - 12, cx + bw / 2 + 2, bt + 1); ctx.closePath();
    form(ctx, [cx - bw / 2 - 2, bt - 16, bw + 4, 17], ['#7CB49C', '#4E8C74', '#2E6050']);
    ctx.fillStyle = '#C89A3C'; ctx.fillRect(cx - 0.9, bt - 25, 1.8, 10);
    ctx.beginPath(); ctx.arc(cx, bt - 25, 2, 0, TAU); ctx.fill();
    // shade under the eaves of each stage
    ctx.fillStyle = 'rgba(36,32,62,0.22)';
    ctx.fillRect(cx - sw / 2, st, sw, 3); ctx.fillRect(cx - bw / 2, bt + 1, bw, 2.5); ctx.fillRect(cx - 36, 154, 72, 3);

    // the schooner: black hull, red boot-top, two masts and four tanned sails, heeling a touch
    ctx.save();
    ctx.translate(76, 216);
    ctx.rotate(-0.04);
    ctx.scale(0.86, 0.86);
    // sails first (behind the rigging), the foresail and mainsail with their gaffs
    const sail = (pts, x0, y0, x1, y1) => { poly(ctx, pts); ctx.fillStyle = lit(ctx, x0, y0, x1, y1, ['#FFF4DA', '#EAD7B0', '#B9A27A']); ctx.fill(); };
    sail([[-44, -12], [-44, -96], [-8, -86], [-6, -12]], -44, -96, -6, -12); // main, aft
    sail([[2, -12], [2, -86], [32, -78], [34, -12]], 2, -86, 34, -12); // fore
    sail([[40, -14], [6, -96], [62, -14]], 6, -96, 62, -14); // jib
    if (!a.small) {
      sail([[-42, -100], [-42, -120], [-22, -100]], -42, -120, -22, -100); // main topsail
      sail([[4, -90], [4, -112], [22, -90]], 4, -112, 22, -90); // fore topsail
      // seams across the canvas
      ctx.strokeStyle = 'rgba(150,120,80,0.35)'; ctx.lineWidth = 1.2;
      for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(-44, -12 - k * 16); ctx.lineTo(-7, -12 - k * 14.6); ctx.moveTo(2, -12 - k * 14.6); ctx.lineTo(33, -12 - k * 13.2); ctx.stroke(); }
    }
    // masts and booms
    ctx.fillStyle = '#5A4030';
    ctx.fillRect(-47, -124, 3, 114); ctx.fillRect(-1, -114, 3, 104);
    ctx.fillRect(-50, -14, 46, 2.4); ctx.fillRect(0, -14, 36, 2.4);
    ctx.save(); ctx.translate(-44, -96); ctx.rotate(0.27); ctx.fillRect(0, -1, 38, 2.2); ctx.restore();
    ctx.save(); ctx.translate(2, -86); ctx.rotate(0.26); ctx.fillRect(0, -1, 32, 2.2); ctx.restore();
    // bowsprit and a forestay to it
    ctx.fillRect(56, -12, 30, 2.4);
    if (!a.small) { ctx.strokeStyle = 'rgba(60,44,32,0.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -112); ctx.lineTo(84, -11); ctx.moveTo(-46, -122); ctx.lineTo(-74, -8); ctx.stroke(); }
    // the hull: sheer rising to the bow, a long counter at the stern
    smooth(ctx, [[-78, -14], [-40, -10, 1], [40, -10, 1], [70, -16], [62, -2], [40, 8, 1], [-50, 8, 1], [-70, 0]]);
    form(ctx, [-78, -16, 150, 24], ['#4A5460', '#262E3A', '#10161E'], { ret: 4 });
    smooth(ctx, [[-62, 4, 1], [56, 3, 1], [40, 9, 1], [-50, 9, 1]]);
    ctx.fillStyle = '#B83B31'; ctx.fill();
    if (!a.small) { ctx.fillStyle = '#E8D7A8'; ctx.fillRect(-60, -9, 112, 1.6); } // the gold cove line
    ctx.restore();
    foamStrokes(ctx, 20, 150, 226, a.small ? 2 : 6, r, [10, 22]);
  },
});
