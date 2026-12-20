/**
 * Ludo Keluarga: aturan ludo klasik untuk anak dengan Ayah, Ibu, atau keduanya, di satu layar.
 *
 * Papan 15 × 15. Jalur bersama 52 kotak, searah jarum jam. Tiap pemain punya kandang di satu pojok,
 * kotak mulai, dan lorong rumah 5 kotak menuju tengah.
 * Posisi pion dihitung dari kotak mulai pemiliknya: -1 di kandang, 0–50 di jalur, 51–55 di lorong rumah, 56 sampai.
 *
 * Aturan: angka 6 untuk mengeluarkan pion. Angka 6, memakan pion lawan, atau memasukkan pion ke rumah
 * memberi lemparan lagi, tetapi tiga kali 6 berturut-turut menghanguskan giliran. Mendarat di kotak lawan
 * mengembalikan pion lawan ke kandangnya, kecuali di kotak aman (kotak mulai dan ⭐). Masuk rumah harus pas.
 */

export const LUDO_GAME = {
  title: "Ludo Keluarga",
  about: "Ludo klasik bersama Ayah dan Ibu: keluarkan pion dengan angka 6, kejar, makan, dan bawa semua pion pulang!",
  goal: "Bawa semua pionmu mengelilingi papan sampai ke rumah di tengah, sebelum pemain lain.",
  how: [
    ["🎲", "Lempar dadu dengan tombol atau Spasi. Angka 6 mengeluarkan pion dari kandang dan memberi lemparan lagi."],
    ["👆", "Kalau ada beberapa pion yang bisa jalan, ketuk pion yang ingin digerakkan. Lingkaran putih menunjukkan tujuannya."],
    ["💥", "Mendarat tepat di pion lawan mengembalikannya ke kandang, dan kamu dapat lemparan lagi. ⭐ dan kotak mulai aman."],
    ["🏠", "Masuk ke lorong warnamu, lalu ke rumah dengan angka yang pas. Yang semua pionnya sampai lebih dulu menang!"],
  ],
  benefit:
    "Melatih berhitung langkah, mengambil keputusan, dan memperkirakan bahaya: pion mana yang sebaiknya jalan supaya aman atau bisa memakan. " +
    "Di Perkembangan terlihat seberapa sering anak memilih pion dengan tepat. Ajak anak menjelaskan pilihannya: kenapa pion itu?",
  example: "🎲-🔵-🏠",
};

export const SIZE = 15;
export const LAST = 56; // sampai di rumah
export const HOME_START = 51; // kotak pertama lorong rumah
const TRACK_LENGTH = 52;

/** Jalur bersama: 52 kotak [baris, kolom], searah jarum jam, mulai dari kotak mulai merah. */
export const TRACK = [
  ...[1, 2, 3, 4, 5].map((c) => [6, c]),
  ...[5, 4, 3, 2, 1, 0].map((r) => [r, 6]),
  [0, 7],
  ...[0, 1, 2, 3, 4, 5].map((r) => [r, 8]),
  ...[9, 10, 11, 12, 13, 14].map((c) => [6, c]),
  [7, 14],
  ...[14, 13, 12, 11, 10, 9].map((c) => [8, c]),
  ...[9, 10, 11, 12, 13, 14].map((r) => [r, 8]),
  [14, 7],
  ...[14, 13, 12, 11, 10, 9].map((r) => [r, 6]),
  ...[5, 4, 3, 2, 1, 0].map((c) => [8, c]),
  [7, 0],
  [6, 0],
];

/**
 * Empat tempat duduk. `start`: indeks jalur kotak mulai. `home`: lorong rumah. `yard`: pojok kandang [baris, kolom].
 * `finish`: titik di tengah tempat pion yang sudah sampai.
 */
export const SEATS = {
  merah: { start: 0, color: "#e8453c", light: "#ffd5d1", yard: [0, 0], home: [1, 2, 3, 4, 5].map((c) => [7, c]), finish: [7.5, 6.55] },
  hijau: { start: 13, color: "#2fa84f", light: "#cdf1d6", yard: [0, 9], home: [1, 2, 3, 4, 5].map((r) => [r, 7]), finish: [6.55, 7.5] },
  kuning: { start: 26, color: "#f2b705", light: "#fff0bf", yard: [9, 9], home: [13, 12, 11, 10, 9].map((c) => [7, c]), finish: [7.5, 8.45] },
  biru: { start: 39, color: "#2f6fe0", light: "#d3e2ff", yard: [9, 0], home: [13, 12, 11, 10, 9].map((r) => [r, 7]), finish: [8.45, 7.5] },
};
export const SEAT_ORDER = ["biru", "merah", "hijau", "kuning"]; // urutan giliran, searah jarum jam
export const SAFE = [0, 8, 13, 21, 26, 34, 39, 47]; // kotak mulai dan bintang

export const PEOPLE = ["anak", "ayah", "ibu"];
export const DEFAULT_SETUP = {
  anak: { on: true, face: "🐰" },
  ayah: { on: true, face: "🦁" },
  ibu: { on: true, face: "🐱" },
  tokens: 4,
};

/** Tempat duduk tiap pemain: anak selalu biru (pojok kiri bawah, dekat anak). Berdua: orang tua di seberang. */
export function seatsOf(players) {
  if (players.length === 2) return { anak: "biru", [players[1]]: "hijau" };
  return { anak: "biru", ayah: "merah", ibu: "hijau" };
}

export const rollDie = () => 1 + Math.floor(Math.random() * 6);

/** Indeks jalur bersama untuk pion `seat` di posisi `pos` (hanya 0–50). */
export const trackIndex = (seat, pos) => (SEATS[seat].start + pos) % TRACK_LENGTH;

/** Titik tengah pion di papan, dalam satuan kotak [baris, kolom]. `slot` dipakai untuk kandang. */
export function pointOf(seat, pos, slot = 0) {
  const s = SEATS[seat];
  if (pos < 0) {
    const [r, c] = s.yard;
    return [r + 2 + 2 * Math.floor(slot / 2), c + 2 + 2 * (slot % 2)];
  }
  if (pos >= LAST) return s.finish;
  const [r, c] = pos >= HOME_START ? s.home[pos - HOME_START] : TRACK[trackIndex(seat, pos)];
  return [r + 0.5, c + 0.5];
}

/** Semua posisi yang dilewati pion dari `from` ke `to`, untuk animasi lompat. */
export const pathOf = (from, to) => (from < 0 ? [0] : Array.from({ length: to - from }, (_, i) => from + i + 1));

/**
 * Langkah yang boleh untuk `seat` dengan angka `roll`.
 * `state`: { [seat]: [posisi tiap pion] }. Hasilnya [{ token, from, to, captures: [[seat, token]] }].
 */
export function legalMoves(state, seat, roll) {
  const moves = [];
  state[seat].forEach((from, token) => {
    let to;
    if (from < 0) {
      if (roll !== 6) return;
      to = 0;
    } else {
      to = from + roll;
      if (from >= LAST || to > LAST) return;
    }
    moves.push({ token, from, to, captures: capturesAt(state, seat, to) });
  });
  return moves;
}

/** Pion lawan yang termakan bila pion `seat` mendarat di posisi `to`. */
function capturesAt(state, seat, to) {
  if (to > 50) return [];
  const square = trackIndex(seat, to);
  if (SAFE.includes(square)) return [];
  const caught = [];
  for (const [other, tokens] of Object.entries(state)) {
    if (other === seat) continue;
    tokens.forEach((pos, token) => {
      if (pos >= 0 && pos <= 50 && trackIndex(other, pos) === square) caught.push([other, token]);
    });
  }
  return caught;
}

/** Keadaan baru setelah langkah `move` oleh `seat`. */
export function applyMove(state, seat, move) {
  const next = Object.fromEntries(Object.entries(state).map(([s, tokens]) => [s, [...tokens]]));
  next[seat][move.token] = move.to;
  for (const [other, token] of move.captures) next[other][token] = -1;
  return next;
}

/** Apakah pion `seat` di posisi `pos` bisa dimakan lawan pada lemparan berikutnya (1–6 kotak di belakangnya). */
export function inDanger(state, seat, pos) {
  if (pos < 0 || pos > 50) return false;
  const square = trackIndex(seat, pos);
  if (SAFE.includes(square)) return false;
  for (const [other, tokens] of Object.entries(state)) {
    if (other === seat) continue;
    for (const p of tokens) {
      if (p < 0 || p > 50) continue;
      const gap = (square - trackIndex(other, p) + TRACK_LENGTH) % TRACK_LENGTH;
      if (gap >= 1 && gap <= 6 && p + gap <= 50) return true;
    }
    // Pion lawan di kandang bisa keluar ke kotak mulainya, tetapi kotak mulai aman, jadi tidak berbahaya.
  }
  return false;
}

/**
 * Nilai sebuah langkah dari sisi pemain yang melangkah, untuk menilai pilihan anak dan memberi saran.
 * Memakan, masuk rumah, keluar kandang, dan menyelamatkan pion yang terancam bernilai tinggi;
 * mendarat di tempat berbahaya bernilai rendah.
 */
export function scoreMove(state, seat, move) {
  let score = move.to / 10;
  score += 100 * move.captures.length;
  if (move.to === LAST) score += 70;
  if (move.from < 0) score += 60;
  if (move.from <= 50 && move.to >= HOME_START) score += 45;
  if (move.to <= 50 && SAFE.includes(trackIndex(seat, move.to))) score += 25;
  const after = applyMove(state, seat, move);
  if (inDanger(state, seat, move.from) && !inDanger(after, seat, move.to)) score += 40;
  if (inDanger(after, seat, move.to)) score -= 50;
  return score;
}

/** Langkah-langkah yang benar-benar berbeda hasilnya (pion di kandang semuanya sama). */
export function distinctMoves(moves) {
  const seen = new Set();
  return moves.filter((m) => {
    const key = `${m.from}>${m.to}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Pilihan dianggap tepat bila nilainya hampir sama dengan langkah terbaik. */
export const GOOD_MARGIN = 10;
export function isGoodChoice(state, seat, moves, chosen) {
  const best = Math.max(...moves.map((m) => scoreMove(state, seat, m)));
  return scoreMove(state, seat, chosen) >= best - GOOD_MARGIN;
}

export const finishedAll = (tokens) => tokens.every((p) => p >= LAST);
