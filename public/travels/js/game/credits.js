// ═══════════════════════════════════════════════
// CREDITS REEL — the end credits run over the player's
// own A7III postcards, in the order they were taken
// (Epilogue). Pure (no DOM): js/ui/credits.js plays it.
//
//   buildReel({ photos, magnets, cityOf, lines, min, max })
//     photos   state.data.photos ({ spotId, title, city, caption, at, thumb })
//     magnets  magnet ids the player holds, in the order the trip earned them
//              (fallback frames: the fridge magnet's art, never an empty frame)
//     cityOf   id → { city, image } for a magnet
//     lines    the credit lines (one per frame; the last frames get none)
//     min      the reel is padded with magnets up to this many frames
//     max      at most this many frames (the oldest photos and the first
//              magnets win; a photo of a city stands in for its magnet)
//   → [{ kind: 'photo' | 'magnet' | 'card', src, title, caption, line }]
//   Every frame has a picture: a photo with no thumbnail uses its city's
//   magnet art, and a city with neither is a title card. Never empty.
// ═══════════════════════════════════════════════

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');

export function buildReel({ photos = [], magnets = [], cityOf = () => null, lines = [], min = 8, max = 24 } = {}) {
  const byCity = new Map();
  for (const id of magnets) { const c = cityOf(id); if (c) byCity.set(norm(c.city), { id, ...c }); }
  const seen = new Set();
  const frames = [];
  const shots = [...photos].filter(Boolean).sort((a, b) => (Number(a.at) || 0) - (Number(b.at) || 0));
  for (const p of shots) {
    const k = p.spotId || `${p.title}|${p.at}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const mag = byCity.get(norm(p.city));
    if (p.thumb && /^data:image\//.test(p.thumb)) frames.push({ kind: 'photo', src: p.thumb, title: p.title || '', caption: p.caption || '' });
    else if (mag) frames.push({ kind: 'magnet', src: `assets/${mag.image}`, title: p.title || mag.city, caption: p.caption || '' });
    else frames.push({ kind: 'card', src: null, title: p.title || p.city || '', caption: p.caption || '' });
    if (mag) mag.used = true;
  }
  // pad with the fridge: magnets whose city no postcard has shown yet, in trip order
  for (const id of magnets) {
    if (frames.length >= max) break;
    const c = cityOf(id);
    if (!c || byCity.get(norm(c.city))?.used) continue;
    frames.push({ kind: 'magnet', src: `assets/${c.image}`, title: c.city, caption: '' });
    byCity.get(norm(c.city)).used = true;
  }
  const out = frames.slice(0, max);
  // every credit line gets a frame; a short reel is padded with plain cards
  while (out.length < Math.max(1, Math.min(lines.length, max), Math.min(min, lines.length || 1))) out.push({ kind: 'card', src: null, title: '', caption: '' });
  return out.map((f, i) => ({ ...f, line: lines[i] || '' }));
}
