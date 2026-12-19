import { formatSeconds } from "./ui.jsx";

export const SIGNS = { penjumlahan: "+", pengurangan: "−" };
/** Mengenal angka memakai soal (n, 0): jawabannya n sendiri. */
export const solve = (topic, { a, b }) => (topic === "angka" ? a : topic === "penjumlahan" ? a + b : a - b);

const ONES = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan"];
/** Nama angka 1 sampai 100 dalam bahasa Indonesia: 7 -> "tujuh", 47 -> "empat puluh tujuh". */
export function numberWord(n) {
  if (n === 100) return "seratus";
  if (n === 10) return "sepuluh";
  if (n === 11) return "sebelas";
  if (n < 10) return ONES[n];
  if (n < 20) return `${ONES[n - 10]} belas`;
  return `${ONES[Math.floor(n / 10)]} puluh${n % 10 ? ` ${ONES[n % 10]}` : ""}`;
}
/** Angka sebelum dan sesudah, untuk soal urutan. Angka 1 tidak punya sebelum: 1, 2, 3 dengan 1 ditanyakan. */
export const neighbours = (n) => (n === 1 ? ["?", 2, 3] : [n - 1, "?", n + 1]);
/**
 * Jawaban yang benar untuk bentuk soalnya. Harus sama dengan answer_of di BE/app/arithmetic.py.
 * hasil: 3 + 2 = ?   terbalik: ? = 3 + 2   kanan: 3 + ? = 5   kiri: ? + 2 = 5
 * gambar: 🍎🍎🍎 + 🍎🍎 tanpa angka   cerita: soal cerita   bersusun: atas-bawah
 */
export const answerOf = (topic, item) =>
  item.form === "kanan" ? item.b : item.form === "kiri" ? item.a : solve(topic, item);
export const isMissing = (item) => item.form === "kanan" || item.form === "kiri";
export const problem = (topic, { a, b }) => (topic === "angka" ? `${a}` : `${a} ${SIGNS[topic]} ${b}`);

/** Kalimat soal lengkap, dengan `value` di tempat yang ditanyakan. */
export function filled(topic, item, value) {
  const { a, b } = item;
  const sign = SIGNS[topic];
  if (item.form === "nama") return `"${numberWord(a)}" = ${value}`;
  if (item.form === "hitung") return `Ada ${value} benda`;
  if (item.form === "urutan") return neighbours(a).map((n) => (n === "?" ? value : n)).join(", ");
  if (topic === "angka") return `${value}`;
  if (item.form === "kanan") return `${a} ${sign} ${value} = ${solve(topic, item)}`;
  if (item.form === "kiri") return `${value} ${sign} ${b} = ${solve(topic, item)}`;
  if (item.form === "terbalik") return `${value} = ${a} ${sign} ${b}`;
  return `${a} ${sign} ${b} = ${value}`;
}

/** Untuk Blocks: "-" adalah pemisah balok, sedangkan tanda kurangnya memakai "−". */
export function problemBlocks(topic, item) {
  const { a, b } = item;
  const sign = SIGNS[topic];
  if (item.form === "urutan") return neighbours(a).join("-");
  if (topic === "angka") return `${a}`;
  if (item.form === "kanan") return `${a}-${sign}-?-=-${solve(topic, item)}`;
  if (item.form === "kiri") return `?-${sign}-${b}-=-${solve(topic, item)}`;
  if (item.form === "terbalik") return `?-=-${a}-${sign}-${b}`;
  return `${a}-${sign}-${b}`;
}

/** Kalimat yang dibacakan tombol Dengarkan. */
export function spoken(topic, item) {
  const { a, b } = item;
  const sign = topic === "penjumlahan" ? "ditambah" : "dikurangi";
  if (item.form === "nama") return `${numberWord(a)}. Angka ${numberWord(a)} yang mana?`;
  if (item.form === "hitung") return `Ada berapa ${a > 10 ? "semuanya" : item.story?.thing ?? "benda"}?`;
  if (item.form === "urutan") return a === 1 ? "Angka berapa sebelum dua?" : `Angka berapa sesudah ${numberWord(a - 1)}?`;
  if (item.form === "cerita") return item.story?.text ?? "";
  if (item.form === "gambar" && usesTens(item)) return "Satu batang sama dengan sepuluh, satu kotak sama dengan satu. Berapa semuanya?";
  if (item.form === "gambar") return `Ada berapa ${item.story?.thing ?? "benda"} semuanya?`;
  if (item.form === "kanan") return `${a} ${sign} berapa, sama dengan ${solve(topic, item)}?`;
  if (item.form === "kiri") return `Berapa ${sign} ${b}, sama dengan ${solve(topic, item)}?`;
  if (item.form === "terbalik") return `Berapa sama dengan ${a} ${sign} ${b}?`;
  return `${a} ${sign} ${b}, berapa?`;
}

const THINGS = [
  ["apel", "🍎"], ["bola", "⚽"], ["kue", "🧁"], ["bunga", "🌸"],
  ["balon", "🎈"], ["pensil", "✏️"], ["permen", "🍬"], ["jeruk", "🍊"],
];
const NAMES = ["Ani", "Budi", "Sari", "Dodi", "Rina", "Tono", "Lala", "Bima"];
const STORIES = [
  (n, t, a, b) => `${n} punya ${a} ${t}. Lalu ${n} diberi ${b} ${t} lagi. Sekarang ${t} ${n} ada berapa?`,
  (n, t, a, b) => `Di meja ada ${a} ${t}. ${n} menaruh ${b} ${t} lagi. Semuanya ada berapa ${t}?`,
  (n, t, a, b) => `${n} membeli ${a} ${t}, lalu membeli ${b} ${t} lagi. Berapa ${t} yang dibeli ${n}?`,
  (n, t, a, b) => `Ibu memberi ${n} ${a} ${t}. Ayah memberi ${b} ${t}. Berapa ${t} ${n} sekarang?`,
];
const anyOf = (list) => list[Math.floor(Math.random() * list.length)];

/** Cerita acak untuk soal cerita penjumlahan. Dibuat sekali per soal, jadi tetap sama saat diulang. */
export function makeStory({ a, b }) {
  const [thing, icon] = anyOf(THINGS);
  return { text: anyOf(STORIES)(anyOf(NAMES), thing, a, b), icon, thing };
}

/** Alamat latihan atau ujian satu tahap, atau satu bagiannya. */
export const sessionPath = (childId, topic, number, section, kind) =>
  `/anak/${childId}/aritmatika/${topic}/${number}/${kind}${section ? `?bagian=${section}` : ""}`;

/** Warna tiap tahap, sama di daftar, sesi, dan hasil. Ada 8 warna, jadi berputar. */
const TONE_OFFSET = { angka: 6, penjumlahan: 1, pengurangan: 3 };
export const toneOf = (topic, number) => `tone-${((number + (TONE_OFFSET[topic] ?? 0)) % 8) + 1}`;
/** Gambar benda hanya masuk akal untuk angka kecil. Mengenal angka punya gambarnya sendiri. */
export const canDraw = (topic, { a, b }) => topic !== "angka" && (topic === "penjumlahan" ? a + b : a) <= 20;

/** Benar dan tidak melewati batas. Harus sama dengan is_clean di BE/app/arithmetic.py. */
export const isClean = (topic, item, slowMs) => item.answer === answerOf(topic, item) && item.duration_ms <= slowMs;

/** Angka puluhan digambar sebagai batang sepuluhan dan kotak satuan, bukan benda satu per satu. */
export const usesTens = ({ a, b }) => a >= 10 || b >= 10;

/** Bilangan sebagai batang sepuluhan dan kotak satuan. */
export function TenBlocks({ n, small }) {
  return (
    <span className={`tens ${small ? "tens-small" : ""}`}>
      {Array.from({ length: Math.floor(n / 10) }, (_, i) => <i key={`r${i}`} className="rod" />)}
      {n % 10 > 0 && (
        <span className="units">{Array.from({ length: n % 10 }, (_, i) => <i key={i} className="unit" />)}</span>
      )}
    </span>
  );
}

const FORM_LABELS = { cerita: "Cerita: ", gambar: "Gambar: ", bersusun: "Bersusun: ", hitung: "Hitung: ", urutan: "Urutan: " };

/**
 * Soal bersusun: bilangan pertama di atas, kedua di bawah, satuan di bawah satuan.
 * Tiap angka satu kolom, tanda di kanan seperti di buku latihan. `answer` di bawah garis, atau "?".
 */
export function Stacked({ topic, a, b, answer, small }) {
  const width = Math.max(String(a).length, String(b).length, String(solve(topic, { a, b })).length);
  const digits = (n) => String(n).padStart(width, " ").split("");
  const row = (n, sign, className = "") => (
    <>
      {digits(n).map((d, i) => <span key={i} className={className}>{d.trim()}</span>)}
      <span className="stacked-sign">{sign}</span>
    </>
  );
  return (
    <div className={`stacked ${small ? "stacked-small" : ""}`} style={{ "--cols": width }} aria-label={`${a} ${SIGNS[topic]} ${b} bersusun`}>
      {row(a, "")}
      {row(b, SIGNS[topic])}
      <span className="stacked-line" />
      {answer === undefined ? (
        <>
          <span className="stacked-ask">?</span>
          <span className="stacked-sign" />
        </>
      ) : (
        row(answer, "", "stacked-answer")
      )}
    </div>
  );
}

/** Satu soal beserta jawaban anak dan lamanya. Waktu yang melewati `slowMs` ditulis merah. */
export function AnswerChip({ topic, slowMs, ...item }) {
  const right = item.answer === answerOf(topic, item);
  return (
    <li className={`chip chip-${right ? "lancar" : "belum"}`}>
      <span>{FORM_LABELS[item.form]}{filled(topic, item, item.answer)}</span>
      <b aria-hidden="true">{right ? "✓" : "✕"}</b>
      <span className="sr-only">{right ? ": benar" : ": salah"}</span>
      {!right && <small>harusnya {answerOf(topic, item)}</small>}
      <small className={item.duration_ms > slowMs ? "slow" : ""}>
        <span className="sr-only">, dijawab dalam </span>{formatSeconds(item.duration_ms)}
      </small>
    </li>
  );
}
