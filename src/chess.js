/**
 * Catur Pintar: aturan catur lengkap dan bot sederhana. Tidak disimpan ke server.
 * Papan: array 64 kotak, indeks baris * 8 + kolom, baris 0 = baris 8 (sisi hitam). Huruf besar = putih, kecil = hitam:
 * P pion, N kuda, B gajah, R benteng, Q menteri, K raja. Pion yang sampai ujung otomatis menjadi menteri.
 */

export const CHESS_GAME = {
  id: "catur",
  title: "Catur Pintar",
  example: "♟️-👑",
  about: "Lawan bot atau orang tua. Ketuk bidak, lihat ke mana saja ia boleh jalan, lalu pilih langkah terbaik!",
  goal: "Skakmat raja lawan: raja diserang dan tidak bisa lolos lagi.",
  how: [
    ["🤖", "Pilih lawan: bot (Mudah, Sedang, Sulit) atau orang tua di satu layar."],
    ["👆", "Ketuk bidakmu. Titik hijau menunjukkan kotak yang boleh dituju, lingkaran merah berarti bisa memakan."],
    ["♞", "Ketuk kotak tujuan untuk melangkah. Penjelasan cara jalan bidak muncul di samping papan."],
    ["⚠️", "Skak berarti raja diserang. Selamatkan raja: pindahkan, tutup, atau makan penyerangnya."],
    ["💡", "Bingung? Tekan Saran langkah untuk melihat langkah yang bagus."],
  ],
};

export const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";
export const GLYPHS = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
export const NAMES = { k: "Raja", q: "Menteri", r: "Benteng", b: "Gajah", n: "Kuda", p: "Pion" };
export const HOW_MOVES = {
  p: "Pion maju 1 kotak (2 kotak di langkah pertama). Pion memakan miring 1 kotak ke depan. Sampai ujung, pion menjadi Menteri!",
  n: "Kuda melompat berbentuk huruf L: 2 kotak lurus lalu 1 kotak ke samping. Kuda boleh melompati bidak lain.",
  b: "Gajah berjalan miring sejauh jalannya kosong. Gajah selalu tetap di warna kotak yang sama.",
  r: "Benteng berjalan lurus mendatar atau tegak sejauh jalannya kosong.",
  q: "Menteri bidak terkuat: berjalan lurus dan miring ke segala arah sejauh jalannya kosong.",
  k: "Raja berjalan 1 kotak ke segala arah. Raja tidak boleh masuk ke kotak yang diserang lawan.",
};
export const LEVELS = {
  mudah: { label: "Mudah", about: "Bot masih belajar" },
  sedang: { label: "Sedang", about: "Bot cukup pintar" },
  sulit: { label: "Sulit", about: "Bot berpikir 3 langkah" },
};

export const colorOf = (p) => (!p ? null : p === p.toUpperCase() ? "w" : "b");
export const kindOf = (p) => p?.toLowerCase();
export const squareName = (sq) => "abcdefgh"[sq & 7] + (8 - (sq >> 3));
const enemy = (color) => (color === "w" ? "b" : "w");

export function newGame() {
  const board = [];
  for (const ch of START.replaceAll("/", "")) {
    if (/\d/.test(ch)) board.push(...Array(Number(ch)).fill(null));
    else board.push(ch);
  }
  return { board, turn: "w", castling: { K: true, Q: true, k: true, q: true }, ep: null, half: 0 };
}

const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const KING = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const ROOK = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const BISHOP = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

/** Apakah kotak sq diserang bidak berwarna `by`. */
export function attacked(board, sq, by) {
  const r = sq >> 3, c = sq & 7;
  const mine = (p, kind) => p && colorOf(p) === by && kindOf(p) === kind;
  const pr = by === "w" ? r + 1 : r - 1; // pion putih menyerang ke atas
  for (const dc of [-1, 1]) if (on(pr, c + dc) && mine(board[pr * 8 + c + dc], "p")) return true;
  for (const [dr, dc] of KNIGHT) if (on(r + dr, c + dc) && mine(board[(r + dr) * 8 + c + dc], "n")) return true;
  for (const [dr, dc] of KING) if (on(r + dr, c + dc) && mine(board[(r + dr) * 8 + c + dc], "k")) return true;
  for (const [dirs, kinds] of [[ROOK, ["r", "q"]], [BISHOP, ["b", "q"]]]) {
    for (const [dr, dc] of dirs) {
      let [nr, nc] = [r + dr, c + dc];
      while (on(nr, nc)) {
        const p = board[nr * 8 + nc];
        if (p) {
          if (colorOf(p) === by && kinds.includes(kindOf(p))) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  }
  return false;
}

const kingOf = (board, color) => board.indexOf(color === "w" ? "K" : "k");
export const inCheck = (state, color = state.turn) => attacked(state.board, kingOf(state.board, color), enemy(color));

function pseudoMoves(state) {
  const { board, turn, ep, castling } = state;
  const moves = [];
  const add = (from, to, extra) => moves.push({ from, to, piece: board[from], captured: board[to], ...extra });
  for (let from = 0; from < 64; from++) {
    const p = board[from];
    if (!p || colorOf(p) !== turn) continue;
    const r = from >> 3, c = from & 7, kind = kindOf(p);
    if (kind === "p") {
      const dir = turn === "w" ? -1 : 1, last = turn === "w" ? 0 : 7, home = turn === "w" ? 6 : 1;
      const one = (r + dir) * 8 + c;
      if (on(r + dir, c) && !board[one]) {
        add(from, one, r + dir === last ? { promo: true } : {});
        const two = (r + 2 * dir) * 8 + c;
        if (r === home && !board[two]) add(from, two, { double: true });
      }
      for (const dc of [-1, 1]) {
        if (!on(r + dir, c + dc)) continue;
        const to = (r + dir) * 8 + c + dc;
        if (board[to] && colorOf(board[to]) !== turn) add(from, to, r + dir === last ? { promo: true } : {});
        else if (to === ep) moves.push({ from, to, piece: p, captured: board[r * 8 + c + dc], enPassant: true });
      }
    } else if (kind === "n" || kind === "k") {
      for (const [dr, dc] of kind === "n" ? KNIGHT : KING) {
        if (!on(r + dr, c + dc)) continue;
        const to = (r + dr) * 8 + c + dc;
        if (!board[to] || colorOf(board[to]) !== turn) add(from, to);
      }
      if (kind === "k") {
        const base = turn === "w" ? 60 : 4, them = enemy(turn);
        const [K, Q] = turn === "w" ? ["K", "Q"] : ["k", "q"];
        if (from === base && !attacked(board, base, them)) {
          if (castling[K] && !board[base + 1] && !board[base + 2] && !attacked(board, base + 1, them) && !attacked(board, base + 2, them))
            add(from, base + 2, { castle: "K" });
          if (castling[Q] && !board[base - 1] && !board[base - 2] && !board[base - 3] && !attacked(board, base - 1, them) && !attacked(board, base - 2, them))
            add(from, base - 2, { castle: "Q" });
        }
      }
    } else {
      const dirs = kind === "r" ? ROOK : kind === "b" ? BISHOP : [...ROOK, ...BISHOP];
      for (const [dr, dc] of dirs) {
        let [nr, nc] = [r + dr, c + dc];
        while (on(nr, nc)) {
          const to = nr * 8 + nc;
          if (board[to]) {
            if (colorOf(board[to]) !== turn) add(from, to);
            break;
          }
          add(from, to);
          nr += dr;
          nc += dc;
        }
      }
    }
  }
  return moves;
}

/** Posisi baru setelah langkah m. */
export function makeMove(state, m) {
  const board = [...state.board];
  const castling = { ...state.castling };
  const white = colorOf(m.piece) === "w";
  board[m.to] = m.promo ? (white ? "Q" : "q") : m.piece;
  board[m.from] = null;
  if (m.enPassant) board[(m.from & ~7) + (m.to & 7)] = null;
  if (m.castle) {
    const base = white ? 60 : 4;
    const [rookFrom, rookTo] = m.castle === "K" ? [base + 3, base + 1] : [base - 4, base - 1];
    board[rookTo] = board[rookFrom];
    board[rookFrom] = null;
  }
  if (kindOf(m.piece) === "k") {
    if (white) castling.K = castling.Q = false;
    else castling.k = castling.q = false;
  }
  for (const [sq, right] of [[63, "K"], [56, "Q"], [7, "k"], [0, "q"]]) if (m.from === sq || m.to === sq) castling[right] = false;
  return {
    board,
    turn: enemy(state.turn),
    castling,
    ep: m.double ? (m.from + m.to) / 2 : null,
    half: kindOf(m.piece) === "p" || m.captured ? 0 : state.half + 1,
  };
}

/** Semua langkah sah untuk pemain yang sedang giliran. */
export function legalMoves(state) {
  return pseudoMoves(state).filter((m) => {
    const next = makeMove(state, m);
    return !attacked(next.board, kingOf(next.board, state.turn), state.turn === "w" ? "b" : "w");
  });
}

export const positionKey = (s) => s.board.map((p) => p ?? ".").join("") + s.turn + Object.values(s.castling).map(Number).join("") + (s.ep ?? "-");

/**
 * Keadaan permainan: { over, winner, reason }. `keys`: kunci semua posisi sejauh ini, untuk remis karena posisi berulang.
 */
export function outcome(state, keys = []) {
  const moves = legalMoves(state);
  if (!moves.length) {
    if (inCheck(state)) return { over: true, winner: enemy(state.turn), reason: "skakmat" };
    return { over: true, winner: null, reason: "pat" };
  }
  const rest = state.board.filter((p) => p && kindOf(p) !== "k");
  if (!rest.length || (rest.length === 1 && "nb".includes(kindOf(rest[0])))) return { over: true, winner: null, reason: "bidak kurang" };
  if (state.half >= 100) return { over: true, winner: null, reason: "50 langkah" };
  const key = positionKey(state);
  if (keys.filter((k) => k === key).length >= 3) return { over: true, winner: null, reason: "posisi berulang" };
  return { over: false, check: inCheck(state) };
}

// ---------- Bot ----------

const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
// Nilai letak dari sisi putih (baris 0 = baris 8). Hitam memakai cermin baris.
const PST = {
  p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
};

/** Nilai posisi dari sudut pandang pemain yang giliran. */
function evaluate(state) {
  let score = 0;
  state.board.forEach((p, sq) => {
    if (!p) return;
    const kind = kindOf(p);
    const white = colorOf(p) === "w";
    const v = VALUE[kind] + PST[kind][white ? sq : (7 - (sq >> 3)) * 8 + (sq & 7)];
    score += white ? v : -v;
  });
  return state.turn === "w" ? score : -score;
}

const MATE = 100000;
const order = (moves) => moves.sort((a, b) => (b.captured ? VALUE[kindOf(b.captured)] * 10 - VALUE[kindOf(b.piece)] : 0) + (b.promo ? 800 : 0) - ((a.captured ? VALUE[kindOf(a.captured)] * 10 - VALUE[kindOf(a.piece)] : 0) + (a.promo ? 800 : 0)));

function quiet(state, alpha, beta, depth) {
  const stand = evaluate(state);
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;
  if (depth === 0) return alpha;
  for (const m of order(legalMoves(state).filter((x) => x.captured || x.promo))) {
    const score = -quiet(makeMove(state, m), -beta, -alpha, depth - 1);
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function search(state, depth, alpha, beta, ply) {
  const moves = legalMoves(state);
  if (!moves.length) return inCheck(state) ? -MATE + ply : 0;
  if (depth === 0) return quiet(state, alpha, beta, 4);
  for (const m of order(moves)) {
    const score = -search(makeMove(state, m), depth - 1, -beta, -alpha, ply + 1);
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

/** Langkah terbaik menurut pencarian sedalam `depth`; `noise` menambah acak supaya bot tidak selalu sama. */
export function bestMove(state, depth = 2, noise = 0) {
  let best = null, bestScore = -Infinity;
  for (const m of order(legalMoves(state))) {
    const score = -search(makeMove(state, m), depth - 1, -MATE - 1, MATE + 1, 1) + Math.random() * noise;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

/** Langkah bot sesuai tingkat. Mudah: kebanyakan acak; Sedang: 2 langkah ke depan dengan sedikit acak; Sulit: 3 langkah. */
export function botMove(state, level) {
  const moves = legalMoves(state);
  if (level === "mudah") return Math.random() < 0.35 ? bestMove(state, 1, 30) : moves[Math.floor(Math.random() * moves.length)];
  if (level === "sedang") return bestMove(state, 2, 40);
  return bestMove(state, 3, 8);
}
