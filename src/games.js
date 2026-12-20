/** Permainan logika. Aturannya harus sama dengan play() di BE/app/games.py. */

export const DIRS = { atas: [-1, 0], bawah: [1, 0], kiri: [0, -1], kanan: [0, 1] };
export const ARROWS = { atas: "⬆", bawah: "⬇", kiri: "⬅", kanan: "➡" };
export const DIR_NAMES = { atas: "ke atas", bawah: "ke bawah", kiri: "ke kiri", kanan: "ke kanan" };
export const KEYS = { ArrowUp: "atas", ArrowDown: "bawah", ArrowLeft: "kiri", ArrowRight: "kanan" };

/** Posisi kelinci dan wortel di peta. Peta ditulis per baris: K kelinci, W wortel, # batu, . jalan. */
export function parse(grid) {
  let start = null;
  const carrots = [];
  grid.forEach((row, r) =>
    [...row].forEach((ch, c) => {
      if (ch === "K") start = [r, c];
      if (ch === "W") carrots.push(`${r},${c}`);
    }),
  );
  return { start, carrots, rows: grid.length, cols: Math.max(...grid.map((row) => row.length)) };
}

/**
 * Satu lompatan. Batu atau tepi peta: kelinci tetap di tempat (bumped). Hasilnya { pos, bumped }.
 */
export function hop(grid, [r, c], dir) {
  const [dr, dc] = DIRS[dir];
  const [nr, nc] = [r + dr, c + dc];
  const open = nr >= 0 && nr < grid.length && nc >= 0 && nc < grid[nr].length && grid[nr][nc] !== "#";
  return open ? { pos: [nr, nc], bumped: false } : { pos: [r, c], bumped: true };
}

/** Milidetik menjadi "12,5 detik" atau "1 menit 5 detik". */
export function formatTime(ms) {
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toLocaleString("id-ID", { maximumFractionDigits: 1 })} detik`;
  return `${Math.floor(seconds / 60)} menit ${Math.round(seconds % 60)} detik`;
}

/**
 * Ketik nama gambar: satu tombol untuk kata `word` yang sudah terisi `filled` huruf.
 * Hasilnya true bila huruf itu benar dan mengisi kotak berikutnya. Aturannya sama dengan type_word() di BE/app/games.py.
 */
export const typeKey = (word, filled, key) => word[filled] === key;

/** Huruf a–z dari tombol keyboard, selain itu null (Shift, angka, spasi, dan lain-lain tidak dihitung). */
export const letterOf = (key) => (/^[a-z]$/i.test(key) ? key.toLowerCase() : null);
