// The credits, over the pictures you actually took.
import { $, esc } from './ui.js';

// [text, small line, photographs that belong with it]
const LINES = [
  ['The Long Way to Rabat', '', ['parliament', 'hill']],
  ['A game by Youssef Chouay', '', ['van:lap', 'surf']],
  ['Story, code, maps', 'Youssef Chouay', ['surf', 'delaunay']],
  ['Every postcard', 'shot on the A7III, by you', ['mtl:bagels', 'africa']],
  ['Prof. Atlas', 'Keeper of the map', ['hopewell', 'whales']],
  ['Tower Ace', 'Skyline scoreboard', ['milan_two', 'ace_paris', 'duel:ace']],
  ['Lab Mate', 'Proofs and croissants', ['delaunay', 'duel:lab', 'green']],
  ['The Crew', 'Five friends, one car', ['bonfire', 'mtl:bagels']],
  ['Dee, Lay and Carry-On', 'Unlicensed baggage audit', ['duel:dee', 'duel:dee2']],
  ['CONCIERGE-9', 'Grandmaster of the ninth file', ['promenade', 'door']],
  ['The keepers', 'Bar Judge · Tide Warden · Magnetist · Gale Captain', ['cinque', 'duel:warden', 'duel:magnetist', 'duel:gale']],
  ['The keepers', 'Canal Racer · El Arquitecto · Gorge Guardian · Atlas Mirage', ['racer', 'duel:arq', 'duel:gorge', 'camino']],
  ['Dr. Sami', 'Fourteen weeks, no shortcuts', ['summit', 'cleared', 'chess6']],
  ['The Collector · Lt. Final Call · Director Standby', '', ['duel:collector', 'duel:finalcall', 'duel:standby']],
  ['Le Grand Maître · Storyteller of Rabat · Rival Fate', '', ['paris_top', 'duel:fate27']],
  ['Instruments', 'FluidR3 GM by Frank Wen, CC BY 3.0', ['nerja', 'cove']],
  ['Twenty-two cities. Two summers. One tendon.', '', ['hassan', 'rebook']],
  ['Thank you for playing.', '', ['bench']],
];
/** Rolls over everything; resolves when it is done or held through. */
export async function credits(g, s, { each = 4.3 } = {}) {
  const all = (await g.photosAll()).filter((p) => p.url); const used = new Set(); const last = (k) => { for (let i = all.length - 1; i >= 0; i--) if (all[i].key === k) return all[i]; return null; };
  const want = LINES.map(([, , ks]) => { for (const k of ks) { const p = last(k); if (p && !used.has(p)) { used.add(p); return p; } } return null; }); const rest = all.filter((p) => !used.has(p)); const step = rest.length / Math.max(1, want.filter((p) => !p).length); let ri = 0; want.forEach((p, i) => { if (!p && rest.length) { want[i] = rest[Math.min(rest.length - 1, Math.floor(ri))]; ri += Math.max(step, 0.0001); } });
  const E = $('<div id="credits"><div class="pile"></div><div class="tx"><b></b><small></small></div><div class="sk"></div></div>'); document.getElementById('ui').appendChild(E); const pile = E.querySelector('.pile'), b = E.querySelector('b'), sm = E.querySelector('small'), sk = E.querySelector('.sk'); void E.offsetWidth; E.classList.add('on'); let held = 0; const rot = [-3.2, 2.1, -1.2, 3.4, -2.4, 1.3];
  const wait = (t) => { let k = 0; return s.until((dt) => { k += dt; held = g.input.down('act') || g.input.down('skip') ? held + dt : 0; sk.style.width = Math.min(1, held / 1.4) * 100 + '%'; if (held > 1.4) return 'skip'; return k > t ? 'ok' : false; }); };
  try {
    if ((await wait(1.4)) === 'skip') return;
    for (const [i, [t, u]] of LINES.entries()) { const p = want[i]; E.classList.remove('say'); await wait(0.35); if (p) { const c = $(`<figure><img src="${p.url}" alt=""><figcaption><span>${esc(p.cap)}</span><i>${String(i + 1).padStart(2, '0')}</i></figcaption></figure>`); c.style.setProperty('--r', rot[i % 6] + 'deg'); c.style.setProperty('--x', ((i * 7) % 5 - 2) * 0.35 + 'em'); pile.appendChild(c); g.audio.sfx('page', { v: 0.35 }); while (pile.children.length > 6) pile.firstChild.remove(); } b.textContent = t; sm.textContent = u; E.classList.toggle('solo', !p && !pile.children.length); E.classList.add('say'); if ((await wait(i === LINES.length - 1 ? each + 2 : i === 0 ? each + 0.8 : each - 0.35)) === 'skip') break; }
  } finally { E.classList.remove('on'); setTimeout(() => E.remove(), 900); }
}
