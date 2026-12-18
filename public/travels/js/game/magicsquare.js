// ═══════════════════════════════════════════════
// MAGIC SQUARE — El Arquitecto's façade puzzle (Chapter 4,
// Barcelona). The Passion façade's 4×4 square: every row,
// column and both diagonals sum to 33. Some cells are carved
// (given), the rest are blank; the player fills the blanks.
// Pure logic (no DOM): js/minigames/magicsquare.js draws it,
// the tests and the Node campaign driver solve it here.
//
// A grid is a flat array of 16 numbers (row-major), 0 = blank.
//
// API
//   FACADE                   the full square (sums to 33 everywhere)
//   FACADE_BLANKS            the cells the puzzle leaves blank
//   puzzleGrid(blanks?)      the starting grid (givens + zeros)
//   LINES                    the 10 lines: { id, kind, cells: [i, i, i, i] }
//   lineSum(grid, line)      sum of a line (blanks count 0)
//   lineState(grid, line)    'open' (has blanks) | 'ok' (33) | 'bad'
//   isSolved(grid)           every cell filled and every line = 33
//   badLines(grid)           full lines that miss 33
//   forced(grid)             { cell, value, line } — a line with one blank (the
//                            Lab Mate's "row with three numbers first"), or null
//   chainSolve(grid)         fill forced cells until none are left → a new grid
//                            (solved if the puzzle chains all the way)
// ═══════════════════════════════════════════════

export const TARGET = 33;
export const N = 4;

// Subirachs' square on the Passion façade (14 and 10 appear twice; no 12 or 16)
export const FACADE = Object.freeze([
  1, 14, 14, 4,
  11, 7, 6, 9,
  8, 10, 10, 5,
  13, 2, 3, 15,
]);

// Seven blanks that chain: each step there is a line with exactly one gap
export const FACADE_BLANKS = Object.freeze([1, 4, 6, 9, 11, 14, 15]);

const rows = [0, 1, 2, 3].map((r) => ({ id: `r${r}`, kind: 'row', cells: [0, 1, 2, 3].map((c) => r * N + c) }));
const cols = [0, 1, 2, 3].map((c) => ({ id: `c${c}`, kind: 'col', cells: [0, 1, 2, 3].map((r) => r * N + c) }));
export const LINES = Object.freeze([
  ...rows, ...cols,
  { id: 'd0', kind: 'diag', cells: [0, 5, 10, 15] },
  { id: 'd1', kind: 'diag', cells: [3, 6, 9, 12] },
]);

export function puzzleGrid(blanks = FACADE_BLANKS) {
  const g = FACADE.slice();
  for (const i of blanks) g[i] = 0;
  return g;
}

export const lineSum = (grid, line) => line.cells.reduce((s, i) => s + (Number(grid[i]) || 0), 0);

export function lineState(grid, line) {
  if (line.cells.some((i) => !grid[i])) return 'open';
  return lineSum(grid, line) === TARGET ? 'ok' : 'bad';
}

export const isFull = (grid) => grid.length === N * N && grid.every((v) => Number(v) > 0);
export const isSolved = (grid) => isFull(grid) && LINES.every((l) => lineSum(grid, l) === TARGET);
export const badLines = (grid) => LINES.filter((l) => lineState(grid, l) === 'bad');

/** A line with exactly one blank and the value that blank must take (1..16), or null. */
export function forced(grid) {
  for (const line of LINES) {
    const gaps = line.cells.filter((i) => !grid[i]);
    if (gaps.length !== 1) continue;
    const value = TARGET - lineSum(grid, line);
    if (value >= 1 && value <= 16) return { cell: gaps[0], value, line };
  }
  return null;
}

/** Fill forced cells one by one (the Lab Mate's chain). */
export function chainSolve(grid) {
  const g = grid.slice();
  for (let k = 0; k < N * N; k++) {
    const f = forced(g);
    if (!f) break;
    g[f.cell] = f.value;
  }
  return g;
}

/** Row/column of a flat index, and back. */
export const rc = (i) => ({ r: Math.floor(i / N), c: i % N });
export const idx = (r, c) => r * N + c;
