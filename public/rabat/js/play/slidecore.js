// Ice that does not negotiate: you go until something stops you.
// '#': rock, '.': ice, 'S': where you step on, 'E': the gap you leave by (top row, going up).
export const DIRS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
export const FIELDS = [
  ['E...#..', '......#', '.......', '#.....#', '...#...', '.......', '...S.#.'],
  ['.E....#..', '#.....#..', '.....#...', '.......#.', '....#....', '.#.......', '#........', '....S.#..'],
  ['..#E...#..', '.....##...', '..........', '.......##.', '.#.......#', '...##.....', '#.........', '.....#....', '.....S.##.'],
];
export function read(rows) { const h = rows.length, w = rows[0].length; let s = null, e = null; const rock = rows.map((r, y) => [...r].map((c, x) => { if (c === 'S') s = [x, y]; if (c === 'E') e = [x, y]; return c === '#'; })); return { w, h, rock, s, e }; }
/** Where a push from (x,y) ends: {x,y,out} — out means through the gap. */
export function push(m, x, y, d) { const [dx, dy] = DIRS[d]; for (;;) { const nx = x + dx, ny = y + dy; if (ny < 0 && x === m.e[0] && y === m.e[1]) return { x: nx, y: ny, out: true }; if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h || m.rock[ny][nx]) return { x, y, out: false }; x = nx; y = ny; } }
/** Shortest list of pushes to the gap, or null. */
export function solve(m, x = m.s[0], y = m.s[1]) { const seen = new Set([x + ',' + y]); let q = [{ x, y, p: [] }]; while (q.length) { const n = []; for (const c of q) for (const d in DIRS) { const r = push(m, c.x, c.y, d); if (r.out) return [...c.p, d]; const k = r.x + ',' + r.y; if (!seen.has(k)) { seen.add(k); n.push({ ...r, p: [...c.p, d] }); } } q = n; } return null; }
