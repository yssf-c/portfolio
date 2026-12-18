// ═══════════════════════════════════════════════
// CHESS — just enough real chess for Chapter 3: the
// Café Regular's opening lesson in Paris and the
// position CONCIERGE-9 plays in the Monaco casino
// (where it plays an illegal knight move and Youssef
// has to call it). Pure (no DOM).
//
// A board is a plain object { 'e4': 'P', 'g8': 'n', … }: uppercase is
// White, lowercase Black; K Q R B N P. Squares are 'a1'…'h8'; anything
// else ('h9') is off the board. Castling and en passant are left out
// (no position here needs them); promotion makes a queen.
//
// API
//   parse(sq) → { f, r } (0-based; may be off-board) · name(f, r) · onBoard(sq)
//   colorOf(piece) → 'w' | 'b' | null
//   START, fromList({ e1: 'K', … })
//   knightTargets(sq)            on-board L-jumps from sq (occupancy ignored)
//   pseudoMoves(board, from)     where the piece on `from` may go (no check test)
//   attacked(board, sq, by)      is sq attacked by colour `by`
//   inCheck(board, color)
//   isLegal(board, { from, to }, color) → true | false
//   whyIllegal(board, move, color) → null | 'off_board' | 'no_piece' | 'not_yours'
//                                   | 'shape' (that piece can't move like that) | 'check'
//   legalMoves(board, color)     → [{ from, to }]
//   applyMove(board, move)       → a new board
//   moveLabel(board, move)       'KNIGHT TO G7'
// ═══════════════════════════════════════════════

const FILES = 'abcdefgh';

export function parse(sq) {
  const s = String(sq || '').toLowerCase();
  const f = FILES.indexOf(s[0]);
  const r = Number.parseInt(s.slice(1), 10) - 1;
  return { f: f < 0 ? -99 : f, r: Number.isFinite(r) ? r : -99 };
}
export const name = (f, r) => `${FILES[f]}${r + 1}`;
export function onBoard(sq) {
  const { f, r } = parse(sq);
  return f >= 0 && f < 8 && r >= 0 && r < 8 && String(sq).length === 2;
}
export const colorOf = (p) => (!p ? null : p === p.toUpperCase() ? 'w' : 'b');
const other = (c) => (c === 'w' ? 'b' : 'w');

export function fromList(list) { return { ...list }; }

export const START = (() => {
  const b = {};
  const back = 'RNBQKBNR';
  for (let f = 0; f < 8; f++) {
    b[name(f, 0)] = back[f]; b[name(f, 1)] = 'P';
    b[name(f, 7)] = back[f].toLowerCase(); b[name(f, 6)] = 'p';
  }
  return Object.freeze(b);
})();

const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const KING = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const inside = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;

export function knightTargets(sq) {
  const { f, r } = parse(sq);
  return KNIGHT.map(([df, dr]) => [f + df, r + dr]).filter(([a, b]) => inside(a, b)).map(([a, b]) => name(a, b));
}

/** Where the piece on `from` may move, ignoring whether its own king ends in check. */
export function pseudoMoves(board, from) {
  const p = board[from];
  if (!p) return [];
  const c = colorOf(p);
  const { f, r } = parse(from);
  const out = [];
  const free = (a, b) => !board[name(a, b)];
  const enemy = (a, b) => colorOf(board[name(a, b)]) === other(c);
  const steps = (dirs, slide) => {
    for (const [df, dr] of dirs) {
      let a = f + df, b = r + dr;
      while (inside(a, b)) {
        if (free(a, b)) out.push(name(a, b));
        else { if (enemy(a, b)) out.push(name(a, b)); break; }
        if (!slide) break;
        a += df; b += dr;
      }
    }
  };
  switch (p.toUpperCase()) {
    case 'N': steps(KNIGHT, false); break;
    case 'K': steps(KING, false); break;
    case 'R': steps(ROOK, true); break;
    case 'B': steps(BISHOP, true); break;
    case 'Q': steps([...ROOK, ...BISHOP], true); break;
    case 'P': {
      const dir = c === 'w' ? 1 : -1, home = c === 'w' ? 1 : 6;
      if (inside(f, r + dir) && free(f, r + dir)) {
        out.push(name(f, r + dir));
        if (r === home && free(f, r + 2 * dir)) out.push(name(f, r + 2 * dir));
      }
      for (const df of [-1, 1]) if (inside(f + df, r + dir) && enemy(f + df, r + dir)) out.push(name(f + df, r + dir));
      break;
    }
    default: break;
  }
  return out;
}

export function attacked(board, sq, by) {
  const { f, r } = parse(sq);
  for (const [s, p] of Object.entries(board)) {
    if (colorOf(p) !== by) continue;
    if (p.toUpperCase() === 'P') {
      const { f: pf, r: pr } = parse(s);
      if (pr + (by === 'w' ? 1 : -1) === r && Math.abs(pf - f) === 1) return true;
      continue;
    }
    if (pseudoMoves(board, s).includes(sq)) return true;
  }
  return false;
}

export function inCheck(board, color) {
  const k = Object.keys(board).find((s) => board[s] === (color === 'w' ? 'K' : 'k'));
  return !!k && attacked(board, k, other(color));
}

export function applyMove(board, { from, to }) {
  const b = { ...board };
  let p = b[from];
  delete b[from];
  if (p && p.toUpperCase() === 'P' && (parse(to).r === 7 || parse(to).r === 0)) p = colorOf(p) === 'w' ? 'Q' : 'q';
  if (p) b[to] = p;
  return b;
}

export function whyIllegal(board, move, color) {
  const { from, to } = move || {};
  if (!onBoard(from) || !onBoard(to)) return 'off_board';
  const p = board[from];
  if (!p) return 'no_piece';
  if (colorOf(p) !== color) return 'not_yours';
  if (!pseudoMoves(board, from).includes(to)) return 'shape';
  if (inCheck(applyMove(board, move), color)) return 'check';
  return null;
}

export const isLegal = (board, move, color) => whyIllegal(board, move, color) === null;

export function legalMoves(board, color) {
  const out = [];
  for (const s of Object.keys(board)) {
    if (colorOf(board[s]) !== color) continue;
    for (const to of pseudoMoves(board, s)) if (isLegal(board, { from: s, to }, color)) out.push({ from: s, to });
  }
  return out;
}

const PIECE_NAME = { K: 'KING', Q: 'QUEEN', R: 'ROOK', B: 'BISHOP', N: 'KNIGHT', P: 'PAWN' };
export function moveLabel(board, { from, to }) {
  const p = board[from];
  return `${PIECE_NAME[p?.toUpperCase()] || 'PIECE'} TO ${String(to).toUpperCase()}`;
}
