// Northern Italy and the Swiss lakes. The shared blank supplies the rim, band
// and lettering. All coordinates below are on its 320 × 256 master.
import { registerSouvenir, KIT, mix } from './souvenirs.js';

const { PAPER, BRASS, rr, poly, smooth, lit, form, vfill, ridge, spruce, foamStrokes } = KIT;
const TILE = ['#F38D57', '#CB5335', '#85372F'];
const FIR = ['#52915B', '#24614E', '#133F42'];

function panel(ctx, x, y, w, h, colour, radius = 0) {
  ctx.fillStyle = colour;
  if (radius) {
    rr(ctx, x, y, w, h, radius);
    ctx.fill();
  } else ctx.fillRect(x, y, w, h);
}

function shape(ctx, pts, colour) {
  poly(ctx, pts);
  ctx.fillStyle = colour;
  ctx.fill();
}

function line(ctx, pts, colour, width) {
  poly(ctx, pts, false);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = colour;
  ctx.stroke();
}

function disc(ctx, x, y, r, colour) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = colour;
  ctx.fill();
}

function sky(ctx, top, bottom, horizon) {
  panel(ctx, 5, 60, 310, horizon - 60, vfill(ctx, 60, horizon, [[0, top], [1, bottom]]));
}

function water(ctx, a, y, far, near) {
  panel(ctx, 5, y, 310, 242 - y, vfill(ctx, y, 242, [[0, far], [1, near]]));
  if (!a.small) {
    for (let i = 0; i < 24; i++) {
      panel(ctx, 6 + a.rnd() * 298, y + a.rnd() * (238 - y), 7 + a.rnd() * 22, 2,
        i % 3 ? 'rgba(178,233,228,.48)' : 'rgba(23,79,117,.25)', 1);
    }
  }
}

function contact(ctx, x, y, rx, ry) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, 'rgba(20,36,60,.48)');
  g.addColorStop(1, 'rgba(20,36,60,0)');
  disc(ctx, 0, 0, 1, g);
  ctx.restore();
}

// Milan · five bays in pale pink marble. Keep the open sky between the
// pinnacles so the roof still has teeth at the smallest grid size.
function duomo(ctx, a) {
  const marble = ['#FFFAE9', '#F3E2D5', '#C8AFA8'];
  const pier = (x, top, base, w, back = false) => {
    const half = w / 2;
    const tones = back ? ['#E4E1DB', '#C7BDCA', '#9A8790'] : marble;
    poly(ctx, [[x - half, base], [x - half, top + 26], [x, top], [x + half, top + 26], [x + half, base]]);
    ctx.fillStyle = lit(ctx, x - half, top, x + half, top + 1, tones);
    ctx.fill();
    if (!a.small) {
      panel(ctx, x - half - 1, top + 25, w + 2, 3, tones[0]);
      panel(ctx, x - 1.5, top + 31, 3, 9, '#99828B', 1.5);
      for (const dy of [12, 18]) {
        const edge = dy * half / 26;
        line(ctx, [[x - edge - 1, top + dy - 1], [x, top + dy + 1], [x + edge + 1, top + dy - 1]], tones[0], 1.8);
      }
    }
  };
  for (const sign of [-1, 1]) {
    for (const [dx, top] of [[16, 80], [51, 94], [88, 112]]) pier(160 + sign * dx, top, 170, 12, true);
  }
  pier(160, 68, 126, 19);
  if (!a.small) {
    // Gilded Madonnina on the crossing spire.
    disc(ctx, 160, 66, 2.6, '#FFCE58');
    shape(ctx, [[160, 66], [165, 77], [155, 77]], '#EDAD32');
    line(ctx, [[157, 72], [154, 68]], '#FFCE58', 2);
  }

  const roof = [[53, 151], [89, 139], [130, 115], [160, 98], [190, 115], [231, 139], [267, 151]];
  ridge(ctx, roof, 205);
  form(ctx, [53, 98, 214, 107], marble, { ret: 8 });
  line(ctx, roof, '#FFFAE9', 5);
  if (!a.small) {
    line(ctx, roof.map(([x, y]) => [x, y + 5]), '#BFA9A6', 2);
    panel(ctx, 54, 169, 212, 3, '#C0A7A0');
    panel(ctx, 54, 168, 212, 2, PAPER);
  }
  for (const [x, top] of [[53, 111], [89, 94], [130, 78], [190, 78], [231, 94], [267, 111]]) {
    panel(ctx, x + 4, top + 42, 6, 163 - top, 'rgba(89,58,80,.22)');
    pier(x, top, 205, 12);
    if (!a.small) {
      for (const y of [164, 195]) panel(ctx, x - 7, y, 14, 4, '#FFF3E0');
      panel(ctx, x - 3, 175, 5, 16, '#CFB8B1', 2.5);
    }
  }
  for (const [x, y, w] of [[71, 150, 12], [110, 137, 16], [160, 113, 26], [210, 137, 16], [249, 150, 12]]) {
    const mid = x === 160;
    const base = mid ? 145 : 165;
    const glass = lit(ctx, x, y, x + 5, base, ['#363248', '#475772', '#64899D']);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, base);
    ctx.lineTo(x - w / 2, y + w * .7);
    ctx.quadraticCurveTo(x - w / 2, y + w * .34, x, y);
    ctx.quadraticCurveTo(x + w / 2, y + w * .34, x + w / 2, y + w * .7);
    ctx.lineTo(x + w / 2, base);
    ctx.closePath();
    ctx.fillStyle = glass;
    ctx.fill();
    if (!a.small) {
      ctx.strokeStyle = '#BC9F98'; ctx.lineWidth = 2; ctx.stroke();
      const r = w * .21;
      disc(ctx, x, y + w * .49, r, '#EAD8CB');
      disc(ctx, x, y + w * .49, r * .63, '#6B5264');
      for (const dx of mid ? [-6, 0, 6] : [0]) {
        line(ctx, [[x + dx, base], [x + dx, y + w * .69]], '#F1DBCB', 1.8);
      }
      panel(ctx, x - w / 2 - 2, base, w + 4, 3, '#FFFAEA');
    }
    const door = mid ? 28 : w;
    const lintel = mid ? 171 : 182;
    panel(ctx, x - door / 2 - 3, lintel - 3, door + 6, 208 - lintel, '#CBAFA0');
    panel(ctx, x - door / 2, lintel, door, 205 - lintel, '#38404A');
    shape(ctx, [[x - door * .72, lintel - 2], [x, lintel - 12], [x + door * .72, lintel - 2]], '#FFF3DF');
    if (!a.small) {
      panel(ctx, x - 1, lintel, 2, 205 - lintel, '#1A2736');
      line(ctx, [[x - door * .7, lintel - 2], [x, lintel - 12], [x + door * .7, lintel - 2]], '#BFA299', 2);
    }
  }
  disc(ctx, 160, 154, 5, '#7C6270');
  panel(ctx, 47, 204, 226, 6, '#E0CFC0');
  panel(ctx, 41, 210, 238, 5, '#A38D87');
}

function tram(ctx, a) {
  contact(ctx, 78, 232, 70, 7);
  line(ctx, [[52, 188], [65, 174], [83, 181], [71, 188]], '#38404A', a.small ? 5 : 2.5);
  for (const x of [42, 106]) disc(ctx, x, 226, 8, '#272D39');
  rr(ctx, 20, 186, 116, 41, 7);
  form(ctx, [20, 186, 116, 41], ['#FFD14E', '#F59D21', '#C46020'], { ret: 6 });
  panel(ctx, 102, 187, 34, 40, '#CE6321', 6);
  panel(ctx, 18, 184, 119, 7, '#513B37', 3);
  panel(ctx, 25, 193, 72, 17, '#30465C', 2);
  for (let x = 36; x < 96; x += 15) panel(ctx, x, 193, a.small ? 5 : 3, 17, '#FFCE58');
  panel(ctx, 106, 193, 26, 17, '#253749', 3);
  panel(ctx, 102, 224, 35, 5, '#3B3233', 2);
  disc(ctx, 119, 218, 4.5, '#FFF1CB');
  if (!a.small) {
    panel(ctx, 21, 212, 81, 2, '#FFE4A4');
    panel(ctx, 118, 193, 2, 17, '#E49943');
    panel(ctx, 111, 181, 16, 8, '#292E3B', 2);
    for (const x of [26, 87]) panel(ctx, x, 191, 10, 34, 'rgba(87,41,33,.38)');
  }
}

registerSouvenir('milan', {
  border: '#C73531', label: 'Milano',
  draw(ctx, a) {
    sky(ctx, '#3C84BD', '#B5D9E5', 205);
    for (const x of [5, 268]) {
      panel(ctx, x, 158, 48, 48, '#C38771');
      panel(ctx, x, 152, 48, 7, '#985448');
      for (let i = 0; i < 3; i++) panel(ctx, x + 5 + i * 16, 168, 9, 24, '#734854', 4);
    }
    panel(ctx, 5, 204, 310, 38, vfill(ctx, 204, 242, [[0, '#DFCCC2'], [1, '#B09991']]));
    duomo(ctx, a);
    if (!a.small) {
      line(ctx, [[6, 233], [313, 233]], '#77696A', 2);
      line(ctx, [[6, 238], [313, 238]], '#796D73', 2);
      contact(ctx, 264, 231, 46, 7);
      for (const [x, y, w, h, colour] of [[247, 190, 39, 39, '#13665B'], [222, 203, 32, 29, '#BA2B45'], [273, 208, 24, 24, '#E2A85A']]) {
        ctx.beginPath();
        ctx.moveTo(x + w * .28, y);
        ctx.bezierCurveTo(x + w * .28, y - 17, x + w * .72, y - 17, x + w * .72, y);
        ctx.lineWidth = 3; ctx.strokeStyle = '#53373D'; ctx.stroke();
        poly(ctx, [[x, y], [x + w, y], [x + w + 3, y + h], [x - 3, y + h]]);
        form(ctx, [x, y, w, h], [mix(colour, PAPER, .24), colour, mix(colour, '#241735', .4)], { ret: 4 });
        shape(ctx, [[x + w - 6, y], [x + w, y], [x + w + 3, y + h], [x + w - 5, y + h]], 'rgba(42,26,52,.32)');
      }
    }
    tram(ctx, a);
  },
});

// Como · let the lake run back into the gap between the mountain shoulders.
function cypress(ctx, x, base, h) {
  const w = h * .13;
  panel(ctx, x - 2.5, base - 15, 5, 15, '#463F36');
  smooth(ctx, [[x, base - h, 1], [x + w, base - h * .69], [x + w, base - 8],
    [x, base - 5], [x - w, base - 9], [x - w, base - h * .59]]);
  ctx.fillStyle = lit(ctx, x - w, base - h * .62, x + w, base - h * .53, FIR);
  ctx.fill();
}

function villa(ctx, a) {
  const plaster = ['#FFE0AB', '#F8AC7B', '#C86949'];
  const trim = '#FFEBCD';
  // Hipped roof, chimneys and a higher central pediment over the loggia.
  panel(ctx, 47, 113, 130, 65, lit(ctx, 47, 113, 177, 178, plaster));
  for (const x of [60, 155]) {
    panel(ctx, x, 88, 9, 20, trim);
    panel(ctx, x - 2, 86, 13, 5, '#A54231');
  }
  poly(ctx, [[40, 114], [67, 96], [156, 96], [184, 114]]);
  form(ctx, [40, 96, 144, 18], TILE, { ret: 5 });
  panel(ctx, 47, 114, 130, 7, 'rgba(100,44,38,.36)');
  panel(ctx, 44, 112, 136, 5, trim);
  for (const x of [56, 75, 141, 160]) {
    for (const y of [123, 150]) {
      panel(ctx, x, y, 9, y === 123 ? 15 : 22, '#194A48');
      if (!a.small) {
        for (const dx of [-4, 10]) panel(ctx, x + dx, y, 3, 15, '#377155');
        panel(ctx, x - 2, y - 3, 13, 3, trim);
        panel(ctx, x - 2, y + 15, 13, 2, trim);
      }
    }
  }
  panel(ctx, 46, 141, 132, 5, trim);
  panel(ctx, 90, 109, 48, 68, 'rgba(88,44,47,.32)');
  panel(ctx, 89, 104, 46, 71, lit(ctx, 89, 104, 135, 175, plaster));
  shape(ctx, [[84, 107], [112, 85], [140, 107]], trim);
  line(ctx, [[84, 106], [112, 85], [140, 106]], '#B4452F', 5);
  disc(ctx, 112, 99, 4, '#985244');
  for (const x of [96, 108, 120]) panel(ctx, x, 114, 8, 22, '#25504D', 4);
  panel(ctx, 85, 136, 54, 6, trim);
  panel(ctx, 91, 142, 42, 34, '#81493D');
  for (const x of [93, 106, 119]) panel(ctx, x, 145, 12, 32, '#233D3D', 6);
  for (const x of [88, 102, 116, 130]) panel(ctx, x, 142, 6, 35, trim);
  if (!a.small) {
    for (let x = 89; x <= 135; x += 5) panel(ctx, x, 130, 2, 7, trim);
    panel(ctx, 87, 129, 50, 2, trim);
    panel(ctx, 88, 142, 48, 7, vfill(ctx, 142, 149, [[0, 'rgba(55,27,34,.48)'], [1, 'transparent']]));
  }

  // A clipped hedge on the retaining wall and a flight of widening steps.
  for (const [x, w] of [[5, 84], [135, 74]]) {
    panel(ctx, x, 166, w, 17, lit(ctx, x, 166, x + 6, 183, ['#A6C951', '#628F3E', '#22533C']), 8);
    panel(ctx, x, 179, w, 15, '#887870');
    panel(ctx, x, 178, w, 5, trim);
    if (!a.small) {
      for (let i = 0; i < 18; i++) disc(ctx, x + a.rnd() * w, 167 + a.rnd() * 9, 2.5, i % 2 ? '#EF7272' : '#C33757');
      for (let px = x + 5; px < x + w; px += 23) panel(ctx, px, 174, 6, 19, '#D1BBA3');
    }
  }
  const count = a.small ? 3 : 6;
  for (let i = 0; i < count; i++) {
    const h = 24 / count, y = 176 + i * h, dx = 20 + i * h * .62;
    panel(ctx, 112 - dx, y, 2 * dx, h, '#90867F');
    panel(ctx, 112 - dx, y, 2 * dx, h * .55, '#F3E4CE');
  }
  for (const side of [-1, 1]) line(ctx, [[112 + side * 23, 176], [112 + side * 36, 198]], trim, 6);
}

function launch(ctx, a) {
  contact(ctx, 217, 231, 74, 7);
  if (!a.small) {
    foamStrokes(ctx, 87, 155, 229, 7, a.rnd, [16, 34], '#B9E5E5');
    line(ctx, [[183, 215], [177, 196]], '#5B3B31', 2);
    for (const [i, col] of ['#CF3931', PAPER, '#248360'].entries()) panel(ctx, 160 + i * 6, 197, 6, 7, col);
  }
  panel(ctx, 170, 205, 37, 12, '#FFDC9E', 5);
  shape(ctx, [[207, 214], [214, 195], [236, 212]], '#2A5266');
  shape(ctx, [[212, 211], [216, 199], [231, 211]], '#9DD3DB');
  ctx.beginPath();
  ctx.moveTo(144, 212);
  ctx.quadraticCurveTo(240, 214, 297, 204);
  ctx.quadraticCurveTo(279, 228, 253, 231);
  ctx.lineTo(151, 231);
  ctx.closePath();
  form(ctx, [144, 204, 153, 27], ['#E9A454', '#9D4B29', '#572B27'], { ret: 7 });
  shape(ctx, [[149, 225], [254, 225], [275, 222], [253, 231], [151, 231]], '#FFE5BB');
  if (!a.small) {
    line(ctx, [[144, 212], [221, 212], [295, 204]], '#FAD098', 3);
    for (const x of [165, 176, 187]) disc(ctx, x, 219, 2.5, '#492F2A');
    foamStrokes(ctx, 254, 274, 229, 4, a.rnd, [9, 21]);
  }
}

registerSouvenir('lake_como', {
  border: '#226341', label: 'Lago di Como',
  draw(ctx, a) {
    sky(ctx, '#70C0E6', '#F8EACD', 156);
    ridge(ctx, [[5, 76], [50, 89], [79, 78], [149, 112], [178, 94], [209, 117], [222, 110], [230, 101], [237, 100], [245, 89], [282, 105], [315, 80]], 159);
    ctx.fillStyle = '#8BA6BA'; ctx.fill();
    ridge(ctx, [[5, 84], [35, 96], [124, 127], [166, 109], [193, 130], [211, 134], [232, 143], [259, 128], [278, 111], [315, 93]], 160);
    ctx.fillStyle = lit(ctx, 124, 106, 255, 150, ['#719996', '#4B817F', '#3B6575']); ctx.fill();
    shape(ctx, [[223, 157], [268, 129], [288, 107], [315, 96], [315, 157]], '#285853');
    water(ctx, a, 156, '#439DC4', '#105083');
    for (const [x, h] of [[14, 65], [33, 91], [188, 69], [203, 51]]) cypress(ctx, x, 179, h);
    villa(ctx, a);
    shape(ctx, [[268, 177], [290, 157], [315, 144], [315, 188]], '#2C614C');
    if (!a.small) {
      cypress(ctx, 302, 175, 58);
      panel(ctx, 279, 158, 23, 20, '#FFDA9F');
      shape(ctx, [[275, 158], [289, 148], [302, 149], [307, 158]], '#C75839');
      panel(ctx, 286, 163, 8, 15, '#2C524B', 4);
    }
    launch(ctx, a);
  },
});

// La Spezia · the stone fort and the coloured houses step down to the gulf.
registerSouvenir('la_spezia', {
  border: '#AC4C20', label: 'La Spezia',
  draw(ctx, a) {
    sky(ctx, '#60B9DA', '#FFE3AE', 178);
    disc(ctx, 159, 99, 23, '#FFF0BE');
    ridge(ctx, [[5, 103], [80, 116], [144, 153], [197, 126], [236, 129], [315, 74]], 181);
    form(ctx, [5, 102, 310, 79], ['#93BCA0', '#588F83', '#326981']);
    water(ctx, a, 174, '#31B6BE', '#15568A');
    ridge(ctx, [[5, 85], [65, 102], [110, 135], [143, 163], [154, 180]], 181);
    form(ctx, [5, 85, 149, 96], FIR);
    for (const [x, h] of [[17, 45], [102, 43], [115, 27]]) cypress(ctx, x, 138, h);
    const masonry = ['#FFE4A2', '#D5985D', '#935538'];
    for (const [x, y, w] of [[29, 97, 42], [59, 113, 38], [14, 123, 53]]) {
      panel(ctx, x, y, w, 37, lit(ctx, x, y, x + w, y + 37, masonry));
      panel(ctx, x + w - 9, y, 9, 37, '#9B5E41');
      for (let j = x; j <= x + w - 7; j += 11) panel(ctx, j, y - 6, 7, 7, '#E5B476');
      panel(ctx, x - 1, y, w + 2, 5, '#F5CB89');
      for (let j = x + 6; j < x + w - 10; j += 12) panel(ctx, j, y + 10, 5, 10, '#653D32', 2);
    }
    shape(ctx, [[5, 149], [48, 145], [109, 141], [128, 162], [151, 180], [5, 188]], '#396848');
    shape(ctx, [[5, 163], [46, 154], [83, 160], [113, 152], [124, 170], [147, 180], [5, 189]], '#A87558');
    shape(ctx, [[5, 163], [46, 154], [32, 183], [5, 189]], '#D9AA78');
    ridge(ctx, [[172, 174], [210, 137], [252, 108], [315, 77]], 181);
    form(ctx, [172, 77, 143, 104], FIR);
    const plaster = ['#F69377', '#FFCE66', '#E66B4D', '#FFE1AC', '#F4A16A'];
    for (const [x, y, i] of [[277, 94, 1], [245, 111, 0], [212, 132, 3], [295, 123, 2],
      [263, 137, 3], [230, 151, 1], [198, 159, 2], [285, 157, 0]]) {
      const col = plaster[i];
      panel(ctx, x, y, 32, 181 - y, lit(ctx, x, y, x + 20, y + 39, [col, col, mix(col, '#92403B', .4)]));
      panel(ctx, x + 25, y, 7, 181 - y, mix(col, '#693837', .5));
      shape(ctx, [[x - 3, y], [x + 6, y - 9], [x + 26, y - 9], [x + 34, y]], '#B94935');
      for (let row = y + 6; row < 174; row += a.small ? 16 : 13) {
        for (const dx of [4, 15]) panel(ctx, x + dx, row, 6, 8, '#254B50');
      }
    }
    shape(ctx, [[179, 177], [258, 171], [315, 175], [315, 197], [180, 181]], '#734C40');
    // Raked funnel, stepped decks and a deep navy bow.
    contact(ctx, 143, 229, 119, 9);
    shape(ctx, [[94, 178], [87, 149], [114, 149], [123, 178]], '#DB4832');
    shape(ctx, [[87, 149], [114, 149], [116, 156], [89, 156]], '#233249');
    if (!a.small) {
      line(ctx, [[163, 166], [163, 138]], '#374961', 3);
      shape(ctx, [[164, 138], [183, 143], [164, 149]], '#E94832');
      disc(ctx, 139, 162, 8, PAPER);
    }
    for (let i = 0; i < 3; i++) {
      const x = 123 - 35 * i, y = 161 + i * 13, w = 63 + 51 * i;
      panel(ctx, x, y, w, 16, lit(ctx, x, y, x, y + 16, [PAPER, '#FFF1D4', '#BDAE97']), 3);
      panel(ctx, x + 6, y + 4, w - 12, 6, '#224664', 2);
      if (!a.small) for (let j = x + 17; j < x + w - 8; j += 13) panel(ctx, j, y + 4, 3, 6, PAPER);
    }
    ctx.beginPath(); ctx.moveTo(36, 198); ctx.quadraticCurveTo(182, 203, 253, 189);
    ctx.quadraticCurveTo(240, 222, 208, 229); ctx.lineTo(52, 229); ctx.closePath();
    form(ctx, [36, 189, 217, 40], ['#315278', '#162E50', '#101E35'], { ret: 7 });
    shape(ctx, [[48, 221], [208, 221], [229, 219], [208, 229], [52, 229]], '#EF5539');
    if (!a.small) {
      for (let x = 68; x < 226; x += 16) disc(ctx, x, 211 - Math.max(0, x - 157) * .09, 3, '#FFCE79');
      foamStrokes(ctx, 13, 58, 229, 6, a.rnd);
    }
  },
});

function snowPeak(ctx, x, y, scale) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  ridge(ctx, [[-100, 98], [-48, 43], [-35, 39], [-14, 9], [0, 0], [29, 28], [37, 29], [96, 99]], 105);
  form(ctx, [-100, 0, 196, 105], ['#B0CFE2', '#6386A9', '#39587F']);
  shape(ctx, [[0, 0], [29, 28], [37, 29], [96, 99], [32, 77], [24, 55], [7, 49]], '#45618C');
  shape(ctx, [[-61, 57], [-48, 43], [-35, 39], [-14, 9], [0, 0], [29, 28], [37, 29],
    [55, 51], [25, 38], [19, 44], [3, 25], [-12, 53], [-14, 34], [-39, 57], [-35, 47]], PAPER);
  shape(ctx, [[0, 0], [29, 28], [37, 29], [55, 51], [25, 38], [19, 44], [3, 25]], '#B8DBED');
  ctx.restore();
}

registerSouvenir('interlaken', {
  border: '#147DA4', label: 'Interlaken',
  draw(ctx, a) {
    sky(ctx, '#57B5DA', '#CAEBED', 170);
    snowPeak(ctx, 24, 96, .88); snowPeak(ctx, 178, 96, .78); snowPeak(ctx, 117, 68, 1.1);
    ridge(ctx, [[5, 119], [59, 151], [116, 159], [184, 142], [242, 161], [315, 133]], 185);
    form(ctx, [5, 119, 310, 66], ['#599B80', '#27716A', '#234960']);
    water(ctx, a, 163, '#6BEBDA', '#0588A5');
    // The strip of land between Thun and Brienz widens towards the railway.
    ridge(ctx, [[5, 207], [67, 199], [123, 181], [78, 163], [150, 154], [232, 163],
      [182, 183], [240, 198], [315, 206]], 244);
    form(ctx, [5, 154, 310, 90], ['#D0DC62', '#73A749', '#225B48']);
    if (!a.small) {
      for (const [x, y] of [[121, 163], [140, 169], [161, 162], [151, 175]]) {
        panel(ctx, x, y, 16, 10, '#FFE7BF');
        shape(ctx, [[x - 3, y], [x + 7, y - 7], [x + 19, y]], '#A84234');
      }
    }
    for (const [x, h] of [[16, 49], [35, 36], [269, 45], [290, 65], [306, 54]]) spruce(ctx, x, 229, h, FIR);
    // Broad orange canopy with the pilot suspended below its two risers.
    const cord = '#1C3449';
    for (const x of [207, 289]) line(ctx, [[x, 104], [247, 129]], cord, a.small ? 3 : 1.6);
    ctx.beginPath(); ctx.moveTo(201, 110); ctx.bezierCurveTo(204, 59, 284, 53, 296, 108);
    ctx.quadraticCurveTo(248, 81, 201, 110);
    form(ctx, [201, 66, 95, 44], ['#FFCE47', '#FF8821', '#D7441E']);
    if (!a.small) {
      shape(ctx, [[218, 102], [225, 76], [235, 72], [229, 98]], '#E65523');
      shape(ctx, [[266, 97], [257, 70], [268, 73], [278, 100]], '#E65523');
    }
    disc(ctx, 245, 120, 5, cord);
    line(ctx, [[246, 126], [251, 134], [240, 135], [235, 140]], cord, 6);
    panel(ctx, 5, 225, 310, 7, '#393746');
    contact(ctx, 150, 225, 123, 9);
    for (const x of [63, 112, 170, 218]) disc(ctx, x, 219, 8, '#233143');
    panel(ctx, 130, 194, 10, 23, '#283345');
    for (const x of [39, 137]) {
      rr(ctx, x, 188, 94, 33, 5);
      form(ctx, [x, 188, 94, 33], ['#FF6C49', '#DA252E', '#922533'], { ret: 6 });
      panel(ctx, x, 186, 94, 5, '#F9EFD9', 2);
      for (let j = 0; j < 5; j++) panel(ctx, x + 7 + j * 17, 194, 12, 13, '#203A54', 2);
      panel(ctx, x, 210, 94, 5, '#FFE9BD');
    }
    shape(ctx, [[229, 188], [241, 188], [259, 210], [259, 221], [229, 221]], '#CF2630');
    shape(ctx, [[232, 193], [241, 193], [252, 207], [232, 207]], '#1C354D');
    panel(ctx, 249, 211, 9, 5, '#FFDB74', 2);
  },
});

// Luzern · the Kapellbrücke recedes towards the octagonal Wasserturm.
registerSouvenir('lucerne', {
  border: '#236C42', label: 'Luzern',
  draw(ctx, a) {
    sky(ctx, '#77C4DF', '#FDE4BF', 175);
    snowPeak(ctx, 171, 88, .92); snowPeak(ctx, 236, 107, .72);
    ridge(ctx, [[5, 106], [84, 146], [141, 138], [201, 160], [315, 120]], 182);
    form(ctx, [5, 110, 310, 72], FIR);
    water(ctx, a, 177, '#42ABAF', '#135585');
    for (let x = 8; x < 310; x += 26) {
      const y = 148 + a.rnd() * 12;
      panel(ctx, x, y, 25, 178 - y, '#F9D6A3');
      shape(ctx, [[x - 1, y], [x + 12, y - 14], [x + 26, y]], '#994735');
      if (!a.small) for (const dx of [5, 15]) panel(ctx, x + dx, y + 5, 5, 9, '#375964');
    }
    contact(ctx, 85, 214, 67, 10);
    const stone = ['#FAE0AE', '#D5AA7C', '#996B53'];
    shape(ctx, [[45, 117], [125, 117], [125, 206], [105, 215], [65, 215], [45, 206]],
      lit(ctx, 45, 120, 125, 204, stone));
    shape(ctx, [[45, 117], [65, 122], [65, 215], [45, 206]], '#EACC9E');
    shape(ctx, [[105, 122], [125, 117], [125, 206], [105, 215]], '#91614C');
    for (const x of [52, 81, 110]) {
      panel(ctx, x, 132, 8, 17, '#412F30', 4);
      if (!a.small) panel(ctx, x + 2, 161, 4, 10, '#513C38');
    }
    if (!a.small) {
      for (let i = 0; i < 26; i++) panel(ctx, 47 + a.rnd() * 49, 174 + a.rnd() * 29, 7, 3, '#B78866');
      line(ctx, [[85, 77], [85, 65]], '#3F3A39', 3);
    }
    shape(ctx, [[40, 112], [130, 112], [123, 129], [48, 129]], '#643B30');
    poly(ctx, [[34, 115], [85, 71], [136, 115], [108, 122], [62, 122]]);
    form(ctx, [34, 71, 102, 51], TILE, { ret: 7 });
    shape(ctx, [[85, 71], [136, 115], [108, 122]], '#8E392D');
    shape(ctx, [[34, 115], [85, 71], [62, 122]], '#EE824A');
    // Wooden piles, open gallery and flower boxes.
    for (const x of [128, 183, 244, 302]) {
      line(ctx, [[x, 186], [x - 6, 217 + (x - 128) * .1]], '#50372F', 8);
      line(ctx, [[x, 217], [x + 17, 188]], '#825235', 5);
    }
    shape(ctx, [[99, 161], [315, 134], [315, 204], [99, 193]], '#482D2A');
    for (let i = 0; i < 7; i++) {
      const x = 107 + i * 30, y = 166 - i * 3.5;
      panel(ctx, x, y, 23, 16 + 4 * i, '#986342');
      line(ctx, [[x, y], [x + 23, 182 + i * .5]], '#563632', 5);
    }
    shape(ctx, [[95, 178], [315, 182], [315, 198], [95, 189]], '#BB7746');
    poly(ctx, [[88, 167], [112, 149], [315, 110], [315, 144]]);
    form(ctx, [88, 110, 227, 57], TILE);
    line(ctx, [[92, 167], [315, 144]], '#64322A', 5);
    if (!a.small) {
      for (let i = 0; i < 7; i++) {
        const x = 106 + i * 30, y = 181 + i;
        panel(ctx, x, y, 24, 7, '#326442', 3);
        for (let j = 0; j < 5; j++) disc(ctx, x + 3 + j * 4, y + a.rnd() * 4, 3, j % 2 ? '#F74E55' : '#FFAAA0');
      }
      foamStrokes(ctx, 18, 109, 218, 7, a.rnd, [9, 23], '#8BD2D0');
    }
    // Station clock suspended from an iron bracket.
    const ink = '#213449';
    line(ctx, [[316, 73], [260, 73], [260, 84]], ink, 6);
    line(ctx, [[286, 73], [315, 92]], ink, 5);
    disc(ctx, 260, 109, 30, ink);
    disc(ctx, 260, 109, 26, lit(ctx, 240, 88, 277, 135, BRASS));
    disc(ctx, 260, 109, 22, PAPER);
    if (!a.small) for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      disc(ctx, 260 + 18 * Math.cos(angle), 109 + 18 * Math.sin(angle), 1.6, ink);
    }
    line(ctx, [[250, 103], [260, 109], [269, 97]], ink, 4);
  },
});
