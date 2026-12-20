/**
 * Ular Tangga Pintar: 2–3 pemain (anak dengan ayah, ibu, atau keduanya) di satu layar. Tidak disimpan ke server.
 * Papan 10 × 10 (100 kotak), kotak 1 di kiri bawah, berkelok seperti ular tangga biasa. Letak ular dan tangga
 * dipilih dengan pencarian supaya tidak saling bertumpuk. Kotak 100 harus dicapai pas; kelebihan langkah memantul.
 * Tangga dijaga teka-teki: jawab benar untuk naik. Ular bisa ditidurkan: jawab benar supaya tidak turun.
 * Pusaran menyeret mundur 3 kotak; lubang membuat pemain melewati giliran berikutnya.
 */

export const SNAKES_GAME = {
  id: "ular-tangga",
  title: "Ular Tangga Pintar",
  example: "🎲-🐍",
  about: "Main bertiga atau berdua: anak, ayah, dan ibu. Naik tangga dan tidurkan ular dengan menjawab teka-teki!",
  goal: "Sampai tepat di kotak 100 🏆 lebih dulu.",
  how: [
    ["👨‍👩‍👧", "Pilih siapa yang ikut: anak dengan ayah, ibu, atau keduanya. Main bergantian di satu layar."],
    ["🎲", "Ketuk dadu atau tekan Spasi, lalu pionmu berjalan sebanyak angka dadu."],
    ["🪜", "Berhenti di kaki tangga? Jawab teka-teki dengan benar untuk naik."],
    ["🐍", "Berhenti di kepala ular? Jawab benar supaya ular tertidur 😴. Kalau salah, kamu meluncur turun."],
    ["⭐", "Bintang: lempar dadu sekali lagi! 🌀 Pusaran: terseret mundur 3 kotak. 🕳️ Lubang: lewati 1 giliran."],
    ["🏆", "Kotak 100 harus dicapai pas. Kalau angka dadu kelebihan, pion memantul mundur."],
  ],
};

export const COLS = 10;
export const ROWS = 10;
export const LAST = COLS * ROWS;
export const LADDERS = { 8: 28, 11: 30, 20: 40, 26: 45, 43: 58, 51: 69, 61: 79, 64: 77, 73: 94 };
export const SNAKES = { 19: 2, 29: 12, 38: 4, 48: 31, 57: 44, 68: 54, 83: 63, 90: 71, 95: 75, 99: 81 };
export const STARS = [6, 34, 55, 72];
export const WHIRLS = [16, 39, 56, 70, 92]; // mundur 3 kotak, tidak pernah mendarat di kotak khusus
export const HOLES = [10, 27, 42, 97]; // lewati giliran berikutnya
export const WHIRL_BACK = 3;

export const PEOPLE = ["anak", "ayah", "ibu"];
export const FACES = ["🐰", "🦊", "🐯", "🐼", "🐸", "🦄", "🐶", "🐱", "🦁", "🐻", "🐨", "🐵", "🐮", "🐷"];
export const DEFAULT_SETUP = {
  anak: { on: true, face: "🐰", level: "mudah" },
  ayah: { on: true, face: "🦁", level: "sulit" },
  ibu: { on: true, face: "🐱", level: "sulit" },
};

/** Letak kotak n (1..50) di papan selebar `cols` kotak: kolom dan baris dari atas, dimulai 0. */
export function cellOf(n, cols = COLS) {
  const i = n - 1;
  const fromBottom = Math.floor(i / cols);
  const col = fromBottom % 2 === 0 ? i % cols : cols - 1 - (i % cols);
  return { col, row: LAST / cols - 1 - fromBottom };
}

/** Titik tengah kotak n, dalam satuan papan (100 per kotak). */
export function centerOf(n, cols = COLS) {
  const { col, row } = cellOf(n, cols);
  return [col * 100 + 50, row * 100 + 50];
}

/** Apa yang ada di kotak n: { kind: "tangga" | "ular" | "bintang" | "pusaran" | "lubang" | "selesai", to } atau null. */
export function squareAt(n) {
  if (n >= LAST) return { kind: "selesai" };
  if (LADDERS[n]) return { kind: "tangga", to: LADDERS[n] };
  if (SNAKES[n]) return { kind: "ular", to: SNAKES[n] };
  if (STARS.includes(n)) return { kind: "bintang" };
  if (WHIRLS.includes(n)) return { kind: "pusaran", to: n - WHIRL_BACK };
  if (HOLES.includes(n)) return { kind: "lubang" };
  return null;
}

/** Kotak-kotak yang diinjak pion dari `from` dengan angka dadu `value`; kelebihan dari kotak 100 memantul mundur. */
export function stepsFor(from, value) {
  const steps = [];
  let at = from, dir = 1;
  for (let i = 0; i < value; i++) {
    if (at === LAST) dir = -1;
    at += dir;
    steps.push(at);
  }
  return steps;
}

/** Pemain yang ikut, berurutan: anak dulu. Minimal anak dan satu orang tua. */
export const playersOf = (setup) => PEOPLE.filter((p) => p === "anak" || setup[p].on);
export const rollDie = () => 1 + Math.floor(Math.random() * 6);
