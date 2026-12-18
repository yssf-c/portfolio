// ═══════════════════════════════════════════════
// PIXELART CHARACTERS — Style A (Classic DS Pokémon 32×40)
// Covers ALL ~45 humanoid LOOKS (with every accessory & walking boot)
// plus ALL 10 non-humanoid creatures (goose, raccoon, seal, cone,
// rack, velvet, car, cat, door, magnet).
// ═══════════════════════════════════════════════

import { makeCanvas, DIRS, LOOKS } from '../sprites.js';
import {
  HI_CHAR_W, HI_CHAR_H, painter, disc, pxLine, outline, hiTint, loTint,
} from './primitives.js';

function drawHatHi(p, L, dir, b) {
  const hat = L.hat;
  const hairH = hiTint(L.hair, 0.22);
  const hairD = loTint(L.hair, 0.25);
  if (hat === 'none' || hat === 'long') {
    p.R(8, 3 + b, 16, 6, L.hair);
    p.R(10, 2 + b, 12, 2, L.hair);
    p.R(7, 6 + b, 18, 5, L.hair);
    p.R(10, 3 + b, 6, 2, hairH);
    if (L.hairTop) { p.R(8, 0 + b, 16, 4, L.hair); p.R(10, 1 + b, 6, 1, hairH); }
    if (dir === 'down') {
      p.R(9, 8 + b, 3, 2, L.hair); p.R(14, 8 + b, 4, 2, L.hair); p.R(20, 8 + b, 3, 2, L.hair);
      p.R(7, 9 + b, 2, 5, hairD); p.R(23, 9 + b, 2, 5, hairD);
    } else if (dir === 'up') {
      p.R(7, 8 + b, 18, 9, L.hair); p.R(8, 14 + b, 16, 3, hairD);
    } else {
      p.R(13, 8 + b, 11, 8, L.hair); p.R(18, 12 + b, 6, 4, hairD);
    }
    if (hat === 'long') {
      if (dir === 'down') { p.R(6, 10 + b, 3, 12, L.hair); p.R(23, 10 + b, 3, 12, L.hair); }
      else if (dir === 'up') { p.R(7, 10 + b, 18, 13, L.hair); p.R(8, 20 + b, 16, 3, hairD); }
      else { p.R(15, 9 + b, 9, 14, L.hair); p.R(18, 19 + b, 6, 4, hairD); }
    }
    if (L.wildHair) {
      p.R(6, 1 + b, 3, 3, L.hair); p.R(14, 0 + b, 4, 3, L.hair); p.R(22, 1 + b, 3, 3, L.hair);
      p.R(4, 5 + b, 3, 2, L.hair); p.R(25, 5 + b, 3, 2, L.hair);
    }
    return;
  }
  if (hat === 'cap' || hat === 'captain') {
    if (dir === 'down') {
      p.R(8, 2 + b, 16, 6, L.cap); p.R(10, 1 + b, 12, 2, L.cap);
      p.R(10, 2 + b, 7, 2, L.capLight || hiTint(L.cap, 0.25));
      p.R(21, 3 + b, 3, 5, L.capDark || loTint(L.cap, 0.25));
      if (L.badge) { p.R(14, 4 + b, 4, 2, L.badge); p.P(15, 4 + b, '#fff8c8'); }
      p.R(6, 8 + b, 20, 2, L.capDark || loTint(L.cap, 0.25));
      p.R(8, 7 + b, 16, 2, L.cap);
      p.R(7, 9 + b, 18, 1, loTint(L.capDark || L.cap, 0.3));
    } else if (dir === 'up') {
      p.R(8, 2 + b, 16, 7, L.cap); p.R(10, 1 + b, 12, 2, L.cap);
      p.R(10, 2 + b, 7, 2, L.capLight || hiTint(L.cap, 0.25));
      p.R(12, 7 + b, 8, 2, L.capDark || loTint(L.cap, 0.25));
    } else {
      p.R(10, 2 + b, 14, 6, L.cap); p.R(12, 1 + b, 10, 2, L.cap);
      p.R(12, 2 + b, 6, 2, L.capLight || hiTint(L.cap, 0.25));
      p.R(4, 7 + b, 11, 2, L.capDark || loTint(L.cap, 0.25));
      p.R(5, 7 + b, 8, 1, L.cap);
      p.R(14, 7 + b, 10, 2, L.cap);
      if (L.badge) p.R(11, 4 + b, 2, 2, L.badge);
    }
    return;
  }
  if (hat === 'beanie') {
    p.R(8, 2 + b, 16, 6, L.cap); p.R(10, 1 + b, 12, 2, L.cap);
    p.R(14, 0 + b, 4, 2, L.capLight || hiTint(L.cap, 0.25));
    p.R(7, 7 + b, 18, 3, L.capDark || loTint(L.cap, 0.25));
    for (let x = 9; x < 23; x += 3) p.R(x, 7 + b, 1, 3, L.cap);
    return;
  }
  if (hat === 'bucket') {
    p.R(9, 2 + b, 14, 6, L.cap); p.R(10, 2 + b, 6, 2, L.capLight || hiTint(L.cap, 0.2));
    p.R(5, 8 + b, 22, 2, L.capDark || loTint(L.cap, 0.22));
    p.R(6, 7 + b, 20, 1, L.cap);
    return;
  }
  if (hat === 'helmet') {
    p.R(8, 2 + b, 16, 6, L.cap); p.R(6, 5 + b, 20, 4, L.cap);
    p.R(11, 2 + b, 3, 6, L.capLight || '#ffffff'); p.R(18, 2 + b, 3, 6, L.capLight || '#ffffff');
    p.R(6, 8 + b, 20, 1, L.capDark || loTint(L.cap, 0.25));
    return;
  }
  if (hat === 'beret') {
    p.R(8, 8 + b, 16, 2, L.hair);
    p.R(6, 3 + b, 20, 5, L.cap); p.R(8, 2 + b, 16, 2, L.cap);
    p.R(10, 3 + b, 7, 2, L.capLight || hiTint(L.cap, 0.2));
    p.R(6, 7 + b, 20, 1, L.capDark || loTint(L.cap, 0.25));
    p.R(15, 0 + b, 2, 2, L.capDark || L.cap);
    return;
  }
  if (hat === 'chef') {
    p.R(9, 0 + b, 14, 6, '#ffffff'); p.R(11, 0 + b, 10, 2, '#ffffff');
    p.R(8, 5 + b, 16, 4, '#eceef4'); p.R(8, 8 + b, 16, 1, '#c8ccd8');
    return;
  }
  if (hat === 'fez') {
    p.R(10, 2 + b, 12, 6, L.cap); p.R(10, 2 + b, 12, 2, L.capLight || hiTint(L.cap, 0.2));
    p.R(8, 8 + b, 16, 2, L.hair);
    p.R(dir === 'left' ? 10 : 20, 4 + b, 2, 6, '#1a1a22');
    return;
  }
  if (hat === 'flat') {
    p.R(8, 3 + b, 16, 5, L.cap); p.R(10, 3 + b, 8, 2, L.capLight || hiTint(L.cap, 0.2));
    p.R(dir === 'left' ? 5 : 8, 7 + b, dir === 'left' ? 10 : 16, 2, L.capDark || loTint(L.cap, 0.22));
    return;
  }
  if (hat === 'souwester') {
    p.R(9, 2 + b, 14, 5, L.cap); p.R(11, 2 + b, 6, 2, L.capLight || hiTint(L.cap, 0.2));
    p.R(4, 7 + b, 24, 2, L.capDark || loTint(L.cap, 0.2));
    if (dir !== 'down') p.R(dir === 'up' ? 6 : 16, 8 + b, dir === 'up' ? 20 : 10, 7, L.cap);
  }
}

function drawAccessoriesHi(p, L, dir, b) {
  const side = dir === 'left';
  if (L.check) {
    for (let y = 18; y < 28; y += 2) {
      const o = (y >> 1) & 1;
      if (dir === 'down') {
        p.R(8 + o * 2, y + b, 2, 2, L.check); p.R(20 + o * 2, y + b, 2, 2, L.check);
        p.R(5, y + b, 2, 1, L.check); p.R(25, y + b, 2, 1, L.check);
      } else if (dir === 'up') {
        for (let x = 6 + o * 2; x < 26; x += 4) p.R(x, y + b, 2, 2, L.check);
      } else {
        for (let x = 14 + o * 2; x < 22; x += 4) p.R(x, y + b, 2, 2, L.check);
      }
    }
  }
  if (L.cuffs) {
    if (dir === 'down' || dir === 'up') { p.R(5, 24 + b, 3, 2, L.cuffs); p.R(24, 24 + b, 3, 2, L.cuffs); }
  }
  if (L.stripes) {
    for (const y of [20, 24]) {
      if (side) p.R(10, y + b, 12, 2, L.stripes);
      else { p.R(8, y + b, 16, 2, L.stripes); p.R(5, y + b, 3, 2, L.stripes); p.R(24, y + b, 3, 2, L.stripes); }
    }
  }
  if (L.apron) {
    if (dir === 'down') { p.R(10, 20 + b, 12, 10, L.apron); p.R(10, 18 + b, 2, 2, L.apron); p.R(20, 18 + b, 2, 2, L.apron); }
    else if (dir === 'up') p.R(8, 26 + b, 16, 2, L.apron);
    else p.R(8, 20 + b, 4, 10, L.apron);
  }
  if (L.scarf) {
    const hi = L.scarfLight || hiTint(L.scarf, 0.22);
    if (dir === 'down') { p.R(8, 17 + b, 16, 3, L.scarf); p.R(18, 20 + b, 4, 6, L.scarf); p.R(18, 23 + b, 3, 2, hi); }
    else if (dir === 'up') { p.R(8, 17 + b, 16, 3, L.scarf); p.R(10, 20 + b, 4, 4, L.scarf); }
    else { p.R(10, 17 + b, 12, 3, L.scarf); p.R(8, 20 + b, 4, 6, L.scarf); p.R(8, 23 + b, 2, 2, hi); }
  }
  if (L.beard) {
    const bd = loTint(L.beard, 0.22);
    if (dir === 'down') { p.R(10, 16 + b, 12, 3, L.beard); p.R(12, 19 + b, 8, 2, L.beard); p.R(13, 20 + b, 6, 1, bd); }
    else if (side) { p.R(8, 16 + b, 5, 3, L.beard); p.R(9, 19 + b, 3, 2, bd); }
  }
  if (L.glasses) {
    if (dir === 'down') {
      p.R(9, 12 + b, 5, 4, '#d2ecff'); p.R(18, 12 + b, 5, 4, '#d2ecff');
      p.R(9, 12 + b, 5, 1, L.glasses); p.R(18, 12 + b, 5, 1, L.glasses);
      p.R(14, 13 + b, 4, 1, L.glasses);
      p.R(11, 13 + b, 2, 2, '#181c2c'); p.R(19, 13 + b, 2, 2, '#181c2c');
      p.P(10, 13 + b, '#ffffff'); p.P(18, 13 + b, '#ffffff');
    } else if (side) {
      p.R(8, 12 + b, 4, 4, '#d2ecff'); p.R(8, 12 + b, 4, 1, L.glasses);
      p.R(9, 13 + b, 2, 2, '#181c2c'); p.R(12, 13 + b, 6, 1, L.glasses);
    }
  }
  if (L.shades) {
    if (dir === 'down') {
      p.R(9, 12 + b, 14, 2, L.shades); p.R(9, 14 + b, 5, 2, L.shades); p.R(18, 14 + b, 5, 2, L.shades);
      p.P(10, 13 + b, '#7ea4c4'); p.P(19, 13 + b, '#7ea4c4');
    } else if (side) {
      p.R(8, 12 + b, 6, 4, L.shades); p.P(9, 13 + b, '#7ea4c4'); p.R(14, 13 + b, 5, 1, L.shades);
    }
  }
  if (L.goggles) {
    const strap = L.gogglesStrap || '#182838';
    if (dir === 'down') {
      p.R(8, 6 + b, 16, 2, strap);
      p.R(9, 5 + b, 5, 4, L.goggles); p.R(18, 5 + b, 5, 4, L.goggles);
      p.R(10, 5 + b, 2, 1, '#ffffff'); p.R(19, 5 + b, 2, 1, '#ffffff');
    } else if (dir === 'up') {
      p.R(8, 6 + b, 16, 2, strap);
    } else {
      p.R(8, 5 + b, 6, 4, L.goggles); p.R(9, 5 + b, 2, 1, '#ffffff'); p.R(14, 6 + b, 10, 2, strap);
    }
  }
  if (L.headset) {
    const hs = L.headset;
    if (dir === 'down') {
      p.R(10, 0 + b, 12, 2, hs); p.R(6, 8 + b, 2, 6, hs); p.R(24, 8 + b, 2, 6, hs);
      p.R(8, 15 + b, 5, 2, hs); p.R(13, 15 + b, 2, 2, '#e83c3c');
    } else if (dir === 'up') {
      p.R(10, 0 + b, 12, 2, hs); p.R(6, 8 + b, 2, 6, hs); p.R(24, 8 + b, 2, 6, hs);
    } else {
      p.R(16, 0 + b, 6, 2, hs); p.R(20, 2 + b, 2, 6, hs); p.R(18, 8 + b, 4, 6, hs);
      p.R(10, 15 + b, 8, 2, hs); p.R(8, 15 + b, 2, 2, '#e83c3c');
    }
  }
  if (L.clipboard) {
    if (dir === 'down') {
      p.R(22, 20 + b, 8, 10, L.clipboard); p.R(24, 22 + b, 4, 6, '#f8f4ea');
      p.R(24, 20 + b, 4, 2, '#c8ccd4'); p.R(25, 24 + b, 2, 1, '#5a5e6a');
    } else if (side) {
      p.R(4, 20 + b, 7, 8, L.clipboard); p.R(5, 22 + b, 4, 5, '#f8f4ea');
    }
  }
  if (L.medal) {
    if (dir === 'down') { p.R(14, 18 + b, 2, 2, '#2f62b8'); p.R(16, 18 + b, 2, 2, '#c8283c'); p.R(14, 20 + b, 4, 4, L.medal); p.P(15, 21 + b, '#fff6c8'); }
    else if (side) { p.R(9, 20 + b, 4, 4, L.medal); p.P(10, 21 + b, '#fff6c8'); }
  }
  if (L.stethoscope) {
    const tube = L.stethoscope, bell = L.stethoscopeBell || '#c8ccd4';
    if (dir === 'down') {
      p.R(11, 18 + b, 2, 5, tube); p.R(19, 18 + b, 2, 5, tube);
      p.R(13, 23 + b, 6, 2, tube); p.R(16, 24 + b, 3, 3, bell); p.P(16, 24 + b, '#ffffff');
    } else if (dir === 'up') {
      p.R(10, 18 + b, 12, 2, tube);
    } else {
      p.R(10, 18 + b, 6, 2, tube); p.R(10, 20 + b, 2, 4, tube); p.R(10, 24 + b, 3, 2, bell);
    }
  }
  if (L.pendant) {
    if (dir === 'down') { p.R(14, 20 + b, 4, 4, L.pendant); p.P(15, 21 + b, '#e83c3c'); p.P(16, 22 + b, '#ffffff'); }
    else if (side) { p.R(9, 20 + b, 4, 4, L.pendant); p.P(10, 21 + b, '#e83c3c'); }
  }
  if (L.camera) {
    if (dir === 'down') { p.R(12, 21 + b, 8, 5, L.camera); p.R(14, 22 + b, 4, 3, '#587090'); p.P(15, 22 + b, '#cceeff'); }
    else if (side) { p.R(8, 21 + b, 6, 5, L.camera); p.R(9, 22 + b, 3, 3, '#587090'); }
  }
  if (L.map) {
    if (dir === 'down') { p.R(22, 22 + b, 7, 7, L.map); p.R(23, 24 + b, 5, 1, '#5894d4'); p.R(24, 26 + b, 3, 1, '#d8483c'); }
    else if (side) { p.R(4, 22 + b, 6, 7, L.map); p.R(5, 24 + b, 4, 1, '#5894d4'); }
  }
  if (L.rope) {
    const rd = L.ropeDark || loTint(L.rope, 0.25);
    if (dir === 'down') { p.R(22, 20 + b, 7, 8, L.rope); p.R(24, 22 + b, 3, 4, rd); }
    else if (dir === 'up') { p.R(22, 18 + b, 7, 9, L.rope); p.R(24, 20 + b, 3, 5, rd); }
    else { p.R(18, 19 + b, 7, 8, L.rope); p.R(20, 21 + b, 3, 4, rd); }
  }
  if (L.lantern) {
    const fr = '#343644';
    if (dir === 'down') {
      p.R(24, 28 + b, 6, 2, fr); p.R(24, 30 + b, 6, 5, L.lantern);
      p.R(26, 31 + b, 2, 3, '#fff8c8'); p.R(24, 35 + b, 6, 2, fr);
    } else if (side) {
      p.R(4, 26 + b, 6, 2, fr); p.R(4, 28 + b, 6, 5, L.lantern);
      p.R(6, 29 + b, 2, 3, '#fff8c8'); p.R(4, 33 + b, 6, 2, fr);
    }
  }
}

function drawBootHi(p, L, dir, frame) {
  const shell = L.bootColor || '#5c7a9e', light = L.bootLight || '#8aa8cc', sole = L.bootSole || '#2e3c52';
  const chunk = (x, bottom) => {
    const top = 30, h = bottom - top + 1;
    p.R(x, top, 8, h, shell);
    p.R(x, top, 8, 2, light);
    p.R(x, bottom - 3, 8, 2, light);
    p.R(x + 2, top, 2, h, light);
    p.R(x - 1, bottom - 1, 9, 2, sole);
  };
  if (dir === 'down') chunk(7, frame === 1 ? 37 : frame === 2 ? 33 : 35);
  else if (dir === 'up') chunk(17, frame === 2 ? 37 : frame === 1 ? 33 : 35);
  else chunk(frame === 1 ? 7 : frame === 2 ? 15 : 11, 35);
}

function drawCharHi(p, L, dir, frame) {
  const b = frame ? -1 : 0;
  const skinHi = hiTint(L.skin, 0.2);
  const vestHi = hiTint(L.vest, 0.2);
  const pantsD = loTint(L.pants, 0.25);
  const shoeHi = hiTint(L.shoe, 0.22);

  if (dir === 'down') {
    p.R(8, 9 + b, 16, 9, L.skin);
    p.R(9, 10 + b, 14, 7, skinHi);
    p.R(8, 16 + b, 16, 2, L.skinDark);
    p.R(7, 11 + b, 1, 4, L.skinDark); p.R(24, 11 + b, 1, 4, L.skinDark);
    p.R(7, 9 + b, 2, 5, L.hair); p.R(23, 9 + b, 2, 5, L.hair);
    p.R(11, 12 + b, 2, 3, '#181c2c'); p.R(19, 12 + b, 2, 3, '#181c2c');
    p.P(11, 12 + b, '#ffffff'); p.P(19, 12 + b, '#ffffff');
    p.R(14, 16 + b, 4, 1, loTint(L.skinDark, 0.12));

    p.R(8, 18 + b, 16, 10, L.vest);
    p.R(9, 18 + b, 4, 9, vestHi);
    p.R(19, 18 + b, 4, 9, L.vestDark);
    p.R(12, 18 + b, 8, 10, L.shirt);
    p.R(13, 18 + b, 6, 2, L.skinDark);
    p.R(11, 18 + b, 1, 10, L.vestDark); p.R(20, 18 + b, 1, 10, L.vestDark);
    p.R(9, 23 + b, 3, 2, L.vestDark); p.R(20, 23 + b, 3, 2, L.vestDark);
    if (L === LOOKS.youssef || L === LOOKS.youssef_boot) {
      pxLine(p, 11, 19 + b, 20, 27 + b, '#222634');
      p.R(19, 25 + b, 3, 2, '#181a24'); p.P(20, 25 + b, '#66a8e0');
    }
    p.R(8, 28 + b, 16, 2, L.belt); p.R(15, 28 + b, 2, 2, '#f2c23e');
    if (L.pack) { p.R(6, 19 + b, 2, 9, L.pack); p.R(24, 19 + b, 2, 9, L.pack); }

    const sw = frame === 1 ? 2 : frame === 2 ? -2 : 0;
    p.R(5, 19 + b, 3, 7 + sw, L.vest); p.R(5, 19 + b, 1, 6 + sw, vestHi);
    p.R(5, 26 + b + sw, 3, 2, L.skin);
    p.R(24, 19 + b, 3, 7 - sw, L.vest); p.R(26, 19 + b, 1, 6 - sw, L.vestDark);
    p.R(24, 26 + b - sw, 3, 2, L.skin);

    const lY = frame === 1 ? 35 : frame === 2 ? 32 : 34;
    const rY = frame === 2 ? 35 : frame === 1 ? 32 : 34;
    p.R(9, 30 + b, 6, lY - 30 - b, L.pants); p.R(13, 30 + b, 2, lY - 30 - b, pantsD);
    p.R(17, 30 + b, 6, rY - 30 - b, L.pants); p.R(21, 30 + b, 2, rY - 30 - b, pantsD);
    p.R(8, lY, 7, 3, L.shoe); p.R(9, lY, 3, 1, shoeHi); p.R(8, lY + 2, 7, 1, '#f0ece4');
    p.R(17, rY, 7, 3, L.shoe); p.R(18, rY, 3, 1, shoeHi); p.R(17, rY + 2, 7, 1, '#f0ece4');
  } else if (dir === 'up') {
    p.R(8, 9 + b, 16, 9, L.hair);
    p.R(7, 12 + b, 1, 3, L.skin); p.R(24, 12 + b, 1, 3, L.skin);
    p.R(8, 18 + b, 16, 10, L.vest);
    p.R(9, 18 + b, 4, 9, vestHi);
    p.R(15, 18 + b, 2, 10, L.vestDark);
    p.R(12, 18 + b, 8, 2, L.shirt);
    if (L.pack) { p.R(10, 19 + b, 12, 10, L.pack); p.R(11, 20 + b, 10, 2, hiTint(L.pack, 0.2)); p.R(12, 24 + b, 8, 2, loTint(L.pack, 0.25)); }
    p.R(8, 28 + b, 16, 2, L.belt);
    const sw = frame === 1 ? -2 : frame === 2 ? 2 : 0;
    p.R(5, 19 + b, 3, 7 + sw, L.vest); p.R(5, 26 + b + sw, 3, 2, L.skin);
    p.R(24, 19 + b, 3, 7 - sw, L.vest); p.R(24, 26 + b - sw, 3, 2, L.skin);
    const lY = frame === 1 ? 35 : frame === 2 ? 32 : 34;
    const rY = frame === 2 ? 35 : frame === 1 ? 32 : 34;
    p.R(9, 30 + b, 6, lY - 30 - b, L.pants); p.R(17, 30 + b, 6, rY - 30 - b, L.pants);
    p.R(8, lY, 7, 3, L.shoe); p.R(8, lY + 2, 7, 1, '#f0ece4');
    p.R(17, rY, 7, 3, L.shoe); p.R(17, rY + 2, 7, 1, '#f0ece4');
  } else {
    p.R(9, 9 + b, 14, 9, L.skin);
    p.R(9, 10 + b, 9, 7, skinHi);
    p.R(9, 16 + b, 13, 2, L.skinDark);
    p.R(16, 9 + b, 8, 8, L.hair);
    p.R(10, 12 + b, 2, 3, '#181c2c'); p.P(10, 12 + b, '#ffffff');
    p.R(10, 18 + b, 12, 10, L.vest);
    p.R(10, 18 + b, 4, 10, L.shirt);
    p.R(18, 18 + b, 4, 10, L.vestDark);
    p.R(10, 28 + b, 12, 2, L.belt);
    if (L.pack) { p.R(21, 19 + b, 5, 10, L.pack); p.R(22, 20 + b, 3, 2, hiTint(L.pack, 0.2)); }
    if (frame === 0) {
      p.R(12, 30 + b, 7, 5, L.pants);
      p.R(10, 34, 9, 3, L.shoe); p.R(10, 36, 9, 1, '#f0ece4');
    } else if (frame === 1) {
      p.R(9, 30 + b, 6, 5, L.pants); p.R(17, 30 + b, 6, 4, pantsD);
      p.R(7, 34, 8, 3, L.shoe); p.R(17, 33, 7, 3, L.shoe);
    } else {
      p.R(17, 30 + b, 6, 5, L.pants); p.R(9, 30 + b, 6, 4, pantsD);
      p.R(16, 34, 8, 3, L.shoe); p.R(8, 33, 7, 3, L.shoe);
    }
    const ax = frame === 1 ? 11 : frame === 2 ? 15 : 13;
    p.R(ax, 20 + b, 4, 7, vestHi); p.R(ax, 27 + b, 4, 2, L.skin);
  }

  drawHatHi(p, L, dir, b);
  drawAccessoriesHi(p, L, dir, b);
  if (L.boot) drawBootHi(p, L, dir, frame);
}

// ═══════════════════════════════════════════════
// NON-HUMANOID 32×40 CREATURES & STORY ACTORS
// ═══════════════════════════════════════════════

function drawGooseHi(p, L, dir, frame) {
  const b = frame ? -1 : 0, lA = frame === 1, lB = frame === 2;
  const neck = '#1a1a22', chin = '#f4f0e8', back = L.vest, backD = L.vestDark, belly = L.shirt;
  const foot = '#2a2a32', cord = L.lanyard || '#c8283c', pass = L.pass || '#f4f4f4', stripe = L.passStripe || '#2f62b8';
  if (dir === 'left') {
    p.R(lA ? 10 : 12, 31, 2, 5, foot); p.R(lB ? 18 : 16, 31, 2, 5, foot);
    p.R(lA ? 8 : 10, 35, 5, 2, foot); p.R(lB ? 16 : 14, 35, 5, 2, foot);
    disc(p, 16, 26 + b, 9, 6, back);
    p.R(9, 25 + b, 13, 5, hiTint(back, 0.14)); p.R(12, 29 + b, 9, 3, belly);
    p.R(22, 22 + b, 6, 4, backD); p.R(24, 21 + b, 4, 2, chin); // tail
    p.R(7, 8 + b, 4, 16, neck); p.R(5, 5 + b, 8, 6, neck);
    p.R(7, 8 + b, 4, 3, chin); p.R(1, 7 + b, 5, 3, '#2c2c34'); // bill
    p.P(7, 6 + b, '#ffffff');
    // Airport lanyard badge
    p.R(6, 20 + b, 5, 2, cord); p.R(7, 22 + b, 4, 6, pass); p.R(7, 22 + b, 4, 2, stripe);
  } else if (dir === 'down') {
    p.R(lA ? 10 : 12, 32, 2, 4, foot); p.R(lB ? 20 : 18, 32, 2, 4, foot);
    p.R(lA ? 8 : 10, 35, 6, 2, foot); p.R(lB ? 18 : 16, 35, 6, 2, foot);
    disc(p, 16, 26 + b, 9, 6, back);
    p.R(10, 24 + b, 12, 7, belly); p.R(6, 23 + b, 3, 7, backD); p.R(23, 23 + b, 3, 7, backD);
    p.R(14, 7 + b, 4, 15, neck); p.R(12, 3 + b, 8, 7, neck);
    p.R(12, 8 + b, 8, 2, chin); p.R(14, 10 + b, 4, 3, '#2c2c34');
    p.P(13, 5 + b, '#ffffff'); p.P(18, 5 + b, '#ffffff');
    p.R(12, 18 + b, 8, 2, cord); p.R(14, 20 + b, 4, 6, pass); p.R(14, 20 + b, 4, 2, stripe);
  } else {
    p.R(12, 32, 2, 4, foot); p.R(18, 32, 2, 4, foot);
    disc(p, 16, 26 + b, 9, 6, back);
    p.R(11, 29 + b, 10, 3, chin);
    p.R(14, 6 + b, 4, 16, neck); p.R(12, 3 + b, 8, 6, neck);
    p.R(12, 17 + b, 8, 2, cord);
  }
}

function drawRaccoonHi(p, L, dir, frame) {
  const fur = L.vest, furL = L.shirt, furD = L.vestDark, mask = '#181822', face = L.skin;
  const b = frame ? -1 : 0, lA = frame === 1, lB = frame === 2;
  if (dir === 'left') {
    for (let i = 0; i < 5; i++) p.R(23 + (i >> 1), 15 + i * 3 + b, 6, 3, i % 2 ? '#242430' : '#9696a2');
    p.R(lA ? 8 : 10, 30, 4, 6, furD); p.R(lB ? 20 : 18, 30, 4, 6, furD);
    disc(p, 16, 25 + b, 9, 6, fur); p.R(10, 21 + b, 12, 3, furL); p.R(8, 28 + b, 16, 3, furD);
    disc(p, 8, 21 + b, 6, 5, fur); p.R(1, 22 + b, 5, 4, face); p.R(1, 22 + b, 2, 2, mask);
    p.R(3, 19 + b, 9, 3, mask); p.P(6, 20 + b, '#ffffff');
    p.R(8, 13 + b, 4, 4, fur); p.R(9, 14 + b, 2, 2, furD);
  } else if (dir === 'down') {
    for (let i = 0; i < 4; i++) p.R(24, 16 + i * 3 + b, 5, 3, i % 2 ? '#242430' : '#9696a2');
    p.R(8, lA ? 30 : 28, 4, 7, furD); p.R(20, lB ? 30 : 28, 4, 7, furD);
    disc(p, 16, 25 + b, 10, 7, fur); p.R(8, 29 + b, 16, 3, furD);
    disc(p, 16, 17 + b, 8, 6, fur);
    p.R(8, 10 + b, 4, 4, fur); p.R(20, 10 + b, 4, 4, fur);
    p.R(10, 14 + b, 12, 2, face); p.R(8, 16 + b, 16, 4, mask);
    p.R(11, 17 + b, 2, 2, '#ffffff'); p.R(19, 17 + b, 2, 2, '#ffffff');
    p.R(12, 20 + b, 8, 3, face); p.R(14, 20 + b, 4, 2, mask);
  } else {
    p.R(8, 29, 4, 6, furD); p.R(20, 29, 4, 6, furD);
    disc(p, 16, 24 + b, 10, 7, fur); disc(p, 16, 14 + b, 7, 5, fur);
    for (let i = 0; i < 4; i++) p.R(14, 26 + i * 3 + b, 4, 3, i % 2 ? '#9696a2' : '#242430');
  }
}

function drawSealHi(p, L, dir, frame) {
  const coat = L.vest, coatD = L.vestDark, spot = L.skinDark, belly = L.shirt, eye = '#101016';
  const lift = frame === 1 ? -2 : 0, wave = frame === 2;
  if (dir === 'left') {
    disc(p, 17, 29, 11, 6, coat); p.R(8, 31, 18, 3, belly);
    p.R(26, 28, 5, 4, coatD); p.R(28, 26, 3, 2, coatD); p.R(wave ? 10 : 12, 33, 6, 2, coatD);
    disc(p, 8, 23 + lift, 5, 5, coat); p.R(3, 22 + lift, 3, 3, eye); p.P(3, 22 + lift, '#ffffff');
    for (const [x, y] of [[12, 26], [18, 28], [22, 25], [16, 31]]) p.R(x, y, 2, 2, spot);
  } else if (dir === 'down') {
    disc(p, 16, 29, 11, 6, coat); p.R(9, 31, 14, 4, belly);
    p.R(wave ? 1 : 3, 28, 4, 4, coatD); p.R(wave ? 27 : 25, 28, 4, 4, coatD);
    disc(p, 16, 18 + lift, 8, 7, coat); p.R(10, 22 + lift, 12, 3, '#a8aeb6');
    p.R(11, 16 + lift, 3, 3, eye); p.R(18, 16 + lift, 3, 3, eye);
    p.P(11, 16 + lift, '#ffffff'); p.P(18, 16 + lift, '#ffffff');
    p.R(15, 20 + lift, 2, 2, eye);
    for (const [x, y] of [[7, 27], [23, 27], [9, 31], [21, 31]]) p.R(x, y, 2, 2, spot);
  } else {
    disc(p, 16, 25, 9, 9, coat); disc(p, 16, 13 + lift, 6, 5, coat);
    p.R(10, 33, 4, 4, coatD); p.R(18, 33, 4, 4, coatD);
  }
}

function drawConeHi(p, L) {
  p.R(4, 32, 24, 5, L.pants); p.R(4, 32, 24, 2, '#ee702c');
  for (let y = 8; y < 32; y++) {
    const half = 2 + Math.floor((y - 8) * 0.42);
    p.R(16 - half, y, half * 2, 1, L.vest);
    p.R(16 - half, y, 2, 1, '#ffa858');
    p.R(16 + half - 2, y, 2, 1, L.vestDark);
  }
  p.R(10, 18, 12, 4, L.shirt); p.R(10, 18, 3, 4, '#ffffff');
  p.R(8, 25, 16, 3, L.shirt);
}

function drawRackHi(p, L) {
  p.R(8, 35, 16, 3, L.vestDark); p.R(10, 33, 12, 2, L.vest);
  p.R(14, 4, 4, 31, L.vest); p.R(14, 4, 1, 31, '#ffffff'); p.R(17, 4, 1, 31, L.vestDark);
  p.R(12, 2, 8, 2, L.vest);
  for (const y of [8, 16, 24]) {
    p.R(4, y, 24, 2, L.vestDark);
    for (let x = 5; x < 27; x += 6) p.R(x, y + 2, 2, 4, L.shirt);
  }
  p.R(21, 25, 7, 7, L.belt); p.R(23, 27, 3, 2, '#ffffff');
}

function drawVelvetHi(p, L) {
  if (L.magnet !== false) {
    p.R(8, 10, 16, 8, L.belt); p.R(10, 12, 12, 4, '#9cf0fa'); p.R(11, 12, 3, 2, '#ffffff');
  }
  for (const x of [3, 25]) {
    p.R(x, 14, 4, 21, L.vest); p.R(x + 3, 14, 1, 21, L.vestDark);
    p.R(x - 2, 34, 8, 4, L.vestDark); p.R(x - 1, 11, 6, 4, L.vest);
  }
  p.R(7, 18, 18, 2, L.shirt); p.R(9, 20, 14, 2, L.shirt); p.R(12, 22, 8, 2, L.pants);
}

function drawCarHi(p, L, dir) {
  const body = L.vest, bodyL = '#52d2c8', bodyD = L.vestDark, glass = L.shirt, tyre = L.pants, chrome = L.belt;
  const board = '#f6ead0', boardS = '#f06848', box = '#363848', boxL = '#5c6074';
  if (dir === 'left') {
    disc(p, 7, 33, 4, 4, tyre); disc(p, 25, 33, 4, 4, tyre);
    p.R(6, 32, 2, 2, chrome); p.R(24, 32, 2, 2, chrome);
    p.R(1, 22, 30, 10, body); p.R(1, 22, 30, 2, bodyL); p.R(1, 30, 30, 2, bodyD);
    p.R(6, 13, 22, 9, body); p.R(8, 12, 18, 2, bodyL);
    p.R(7, 15, 8, 6, glass); p.R(17, 15, 9, 6, glass); p.R(8, 16, 2, 2, '#ffffff');
    p.R(15, 15, 2, 14, bodyD); p.R(18, 25, 4, 2, chrome);
    p.R(1, 24, 2, 3, '#fff6c8'); p.R(29, 24, 2, 3, '#e83c3c');
    p.R(8, 8, 17, 4, box); p.R(8, 8, 17, 2, boxL);
    p.R(1, 4, 30, 4, board); p.R(2, 4, 28, 2, '#fffaf0'); p.R(5, 6, 22, 2, boardS);
    return;
  }
  const front = dir === 'down';
  p.R(3, 32, 6, 6, tyre); p.R(23, 32, 6, 6, tyre);
  p.R(3, 20, 26, 14, body); p.R(3, 20, 26, 2, bodyL); p.R(3, 32, 26, 2, bodyD);
  p.R(5, 12, 22, 8, body); p.R(7, 10, 18, 2, bodyL);
  p.R(7, 12, 18, 7, glass); p.R(7, 18, 18, 2, '#6aa8c8');
  if (front) {
    p.R(9, 13, 3, 2, '#ffffff');
    p.R(5, 24, 5, 4, '#fff6c8'); p.R(22, 24, 5, 4, '#fff6c8');
    p.R(12, 26, 8, 4, '#242632'); p.R(14, 27, 4, 2, chrome);
    p.R(3, 30, 26, 2, chrome);
  } else {
    p.R(5, 22, 4, 6, '#e83c3c'); p.R(23, 22, 4, 6, '#e83c3c');
    p.R(11, 26, 10, 4, '#f4f4f4'); p.R(12, 27, 8, 2, '#2a2c38');
    p.R(3, 30, 26, 2, chrome);
  }
  p.R(8, 4, 16, 6, box); p.R(8, 4, 16, 2, boxL);
  p.R(12, 1, 8, 10, board); p.R(14, 1, 4, 10, boardS);
}

function drawCatHi(p, L, dir, frame) {
  const fur = L.vest, furD = L.vestDark, chest = L.shirt, eye = '#3ea044', nose = '#f09494';
  const b = frame ? -1 : 0, lA = frame === 1, lB = frame === 2;
  if (dir === 'left') {
    p.R(7, lA ? 33 : 31, 4, 6, furD); p.R(20, lB ? 33 : 31, 4, 6, furD);
    p.R(11, lB ? 33 : 31, 4, 6, fur); p.R(23, lA ? 33 : 31, 4, 6, fur);
    disc(p, 17, 27 + b, 10, 6, fur); p.R(9, 30 + b, 16, 3, chest);
    for (const x of [12, 18, 23]) p.R(x, 22 + b, 2, 5, furD);
    p.R(26, 12 + b, 4, 12, fur); p.R(27, 9 + b, 4, 5, fur);
    disc(p, 7, 21 + b, 6, 5, fur); p.R(3, 14 + b, 3, 4, fur); p.R(9, 14 + b, 3, 4, fur);
    p.R(3, 20 + b, 2, 2, eye); p.P(2, 23 + b, nose); p.R(3, 23 + b, 5, 3, chest);
  } else if (dir === 'down') {
    p.R(9, lA ? 33 : 31, 4, 6, fur); p.R(19, lB ? 33 : 31, 4, 6, fur);
    disc(p, 16, 27 + b, 8, 6, fur); p.R(12, 24 + b, 8, 9, chest);
    p.R(24, 14 + b, 4, 10, fur);
    disc(p, 16, 17 + b, 8, 6, fur);
    p.R(8, 9 + b, 4, 4, fur); p.R(20, 9 + b, 4, 4, fur);
    p.R(11, 16 + b, 3, 2, eye); p.R(18, 16 + b, 3, 2, eye); p.R(15, 19 + b, 2, 2, nose);
  } else {
    p.R(9, 32, 4, 6, furD); p.R(19, 32, 4, 6, furD);
    disc(p, 16, 26 + b, 8, 7, fur); disc(p, 16, 15 + b, 6, 5, fur);
    p.R(14, 7 + b, 4, 14, fur);
  }
}

function drawDoorHi(p, L) {
  const frameC = L.shirt, frameD = L.skinDark, paint = L.vest, paintD = L.vestDark, knock = L.belt;
  p.R(2, 2, 28, 37, frameC); p.R(2, 37, 28, 2, frameD);
  p.R(6, 8, 20, 30, paint); p.R(8, 6, 16, 2, paint); p.R(10, 4, 12, 2, paint);
  if (L.painted) {
    p.R(6, 8, 20, 30, 'rgba(244,240,230,0.22)');
    p.R(8, 20, 16, 2, paintD);
    p.R(20, 22, 2, 2, knock);
    return;
  }
  p.R(6, 8, 2, 30, paintD); p.R(24, 8, 2, 30, paintD);
  p.R(10, 10, 12, 10, paintD); p.R(10, 24, 12, 10, paintD);
  p.R(12, 12, 8, 6, paint); p.R(12, 26, 8, 6, paint);
  p.R(20, 20, 4, 4, knock); p.P(21, 21, '#ffffff');
  p.R(6, 36, 20, 2, '#c8bca4');
}

function drawMagnetCapsuleHi(p, L, dir, frame) {
  const b = frame === 1 ? -2 : 0;
  p.R(6, 34, 20, 4, 'rgba(0,0,0,0.24)');
  p.R(6, 16 + b, 20, 16, L.skin); p.R(6, 16 + b, 20, 2, L.hair); p.R(6, 30 + b, 20, 2, L.skinDark);
  p.R(8, 18 + b, 16, 6, L.belt); p.R(10, 20 + b, 4, 2, L.skin); p.R(18, 20 + b, 4, 2, L.skin);
  p.R(10, 24 + b, 12, 4, L.vest); p.R(8, 18 + b, 2, 2, '#ffffff');
  if (frame === 2) { p.R(26, 11, 2, 2, '#ffffff'); p.R(24, 9, 2, 2, '#9cf0fa'); }
}

const CREATURES_HI = {
  goose: drawGooseHi,
  magnet: drawMagnetCapsuleHi,
  raccoon: drawRaccoonHi,
  seal: drawSealHi,
  cone: drawConeHi,
  car: drawCarHi,
  rack: drawRackHi,
  velvet: drawVelvetHi,
  cat: drawCatHi,
  door: drawDoorHi,
};

export function makeCharacterSheetHi(lookKey) {
  const L = LOOKS[lookKey] || LOOKS.youssef;
  const creature = L.kind ? CREATURES_HI[L.kind] : null;
  const [sheet, sctx] = makeCanvas(HI_CHAR_W * 3, HI_CHAR_H * 4);
  DIRS.forEach((dir, row) => {
    for (let f = 0; f < 3; f++) {
      const [fc, fctx] = makeCanvas(HI_CHAR_W, HI_CHAR_H);
      const drawDir = dir === 'right' ? 'left' : dir;
      if (creature) creature(painter(fctx), L, drawDir, f);
      else drawCharHi(painter(fctx, 0, L.short ? 2 : 0), L, drawDir, f);
      outline(fc, [24, 26, 40]);
      if (dir === 'right') {
        sctx.save();
        sctx.translate(f * HI_CHAR_W + HI_CHAR_W, row * HI_CHAR_H);
        sctx.scale(-1, 1);
        sctx.drawImage(fc, 0, 0);
        sctx.restore();
      } else {
        sctx.drawImage(fc, f * HI_CHAR_W, row * HI_CHAR_H);
      }
    }
  });
  return sheet;
}
