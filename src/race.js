/**
 * Balap Logika: anak dan orang tua balapan di satu layar. Tiap giliran, pemain menjawab satu soal logika;
 * benar berarti maju. Soal anak dan orang tua punya tingkat sendiri, supaya anak tetap bisa menang.
 * Tidak disimpan ke server.
 */

/** Keterangan permainan, juga dipakai di kartu daftar permainan. */
export const RACE = {
  id: "balap",
  title: "Balap Logika",
  example: "🐰-🏁-🐻",
  about: "Main berdua: anak balapan melawan orang tua. Jawab teka-teki, maju, dan buka kado kejutan!",
  goal: "Sampai di bendera 🏁 lebih dulu dengan menjawab teka-teki logika.",
  how: [
    ["🐰", "Anak dan orang tua memilih pembalap, lalu bergantian di satu layar."],
    ["🧩", "Tiap giliran ada satu teka-teki: pola, mana yang beda, mana yang banyak, timbangan, atau tebak angka."],
    ["✅", "Jawaban benar: maju 2 kotak. Salah: diam dulu, lihat penjelasannya."],
    ["⭐", "Berhenti di bintang: maju 1 lagi. Berhenti di kado 🎁: dapat kejutan!"],
    ["⚖️", "Tingkat soal anak dan orang tua diatur sendiri-sendiri, jadi balapannya seru dan adil."],
  ],
};

export const LENGTH = 12; // kotak dari start ke bendera
export const SPECIAL = { 3: "bintang", 6: "kado", 9: "bintang", 11: "kado" };
export const STEP = 2;
export const LEVELS = {
  mudah: { label: "Mudah", about: "4–5 tahun" },
  sedang: { label: "Sedang", about: "6–7 tahun" },
  sulit: { label: "Sulit", about: "8 tahun & dewasa" },
};
export const KID_FACES = ["🐰", "🦊", "🐯", "🐼", "🐸", "🦄", "🐶", "🐱"];
export const PARENT_FACES = ["🐻", "🦁", "🐨", "🐵", "🐮", "🐷"];
export const other = (player) => (player === "anak" ? "ortu" : "anak");

const rand = (n) => Math.floor(Math.random() * n);
const pick = (list) => list[rand(list.length)];
const shuffle = (list) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const sample = (list, n) => shuffle(list).slice(0, n);
const opts = (values) => shuffle([...new Set(values.map(String))]);

// ---------- Lanjutkan pola ----------

const SETS = [
  ["🔴", "🔵", "🟡", "🟢", "🟣"],
  ["⭐", "❤️", "🌙", "☀️", "🔷"],
  ["🐶", "🐱", "🐸", "🐵", "🐷"],
  ["🍎", "🍌", "🍇", "🍊", "🍓"],
];
const RULES = { mudah: ["AB"], sedang: ["ABC", "AAB", "ABB"], sulit: ["ABCD", "AABB", "ABBC", "AABC"] };

function pattern(level) {
  if (level === "sulit" && Math.random() < 0.5) {
    const doubling = Math.random() < 0.25;
    const start = doubling ? pick([1, 2, 3]) : 1 + rand(10);
    const diff = pick([2, 3, 5, 10]);
    const items = [start];
    while (items.length < 5) items.push(doubling ? items.at(-1) * 2 : items.at(-1) + diff);
    const answer = items.pop();
    const last = items.at(-1);
    const near = doubling ? [last + (last - items.at(-2)), answer + 2] : [answer + diff, answer + pick([-1, 1])];
    return {
      type: "pola",
      prompt: "Angka berapa yang berikutnya?",
      items: [...items, null],
      options: opts([answer, ...near]),
      answer: String(answer),
      explain: doubling ? "Setiap angka menjadi dua kali lipat." : `Setiap kali bertambah ${diff}.`,
    };
  }
  const rule = pick(RULES[level]);
  const letters = [...new Set(rule)];
  const set = pick(SETS);
  const chosen = sample(set, letters.length + 1);
  const map = Object.fromEntries(letters.map((l, i) => [l, chosen[i]]));
  const shown = level === "mudah" ? 5 : level === "sedang" ? 6 : 7;
  const seq = Array.from({ length: shown + 1 }, (_, i) => map[rule[i % rule.length]]);
  const answer = seq.pop();
  const unit = [...rule].map((l) => map[l]).join(" ");
  return {
    type: "pola",
    prompt: "Apa yang berikutnya?",
    items: [...seq, null],
    options: opts([answer, ...letters.map((l) => map[l]).filter((x) => x !== answer).slice(0, 1), chosen.at(-1)]),
    answer,
    explain: `Polanya berulang: ${unit}, ${unit}, …`,
  };
}

// ---------- Mana yang berbeda ----------

const KINDS = {
  buah: { name: "buah", items: ["🍎", "🍌", "🍇", "🍊", "🍓", "🍉", "🍐", "🍒"] },
  hewan: { name: "hewan", items: ["🐶", "🐱", "🐰", "🐸", "🐵", "🐼", "🐮", "🐷"] },
  kendaraan: { name: "kendaraan", items: ["🚗", "🚌", "🚲", "🚂", "✈️", "🚀", "🚁", "⛵"] },
  sayur: { name: "sayuran", items: ["🥕", "🥦", "🌽", "🥒", "🍆", "🥔"] },
  laut: { name: "hewan yang hidup di laut", items: ["🐟", "🐙", "🦀", "🐬", "🐳", "🦈"] },
  darat: { name: "hewan darat", items: ["🐶", "🐮", "🐴", "🦁", "🐘", "🐷"] },
  terbang: { name: "bisa terbang", items: ["🐦", "🦋", "🐝", "🦅", "🦉", "🦆"] },
  merayap: { name: "tidak bisa terbang", items: ["🐌", "🐢", "🐛", "🐍", "🐘", "🦔"] },
  merah: { name: "berwarna merah", items: ["🍎", "🍓", "🍒", "🌹", "🚒", "❤️"] },
  kuning: { name: "berwarna kuning", items: ["🍌", "🌻", "🐥", "🌽", "⭐", "🧀"] },
};
// [kelompok, asal gambar yang berbeda]: tidak ada gambar yang cocok untuk keduanya.
const PAIRS = {
  mudah: [["buah", "hewan"], ["hewan", "kendaraan"], ["kendaraan", "buah"], ["hewan", "buah"], ["buah", "kendaraan"]],
  sedang: [["buah", "sayur"], ["sayur", "buah"], ["hewan", "kendaraan"], ["kendaraan", "hewan"], ["laut", "kendaraan"]],
  sulit: [["laut", "darat"], ["darat", "laut"], ["terbang", "merayap"], ["merayap", "terbang"], ["merah", "kuning"], ["kuning", "merah"], ["buah", "sayur"]],
};

function oddOne(level) {
  const [base, from] = pick(PAIRS[level]).map((k) => KINDS[k]);
  const same = sample(base.items, level === "mudah" ? 3 : 4);
  const odd = pick(from.items.filter((x) => !base.items.includes(x)));
  return {
    type: "beda",
    prompt: "Mana yang berbeda?",
    options: opts([...same, odd]),
    answer: odd,
    explain: `${same.join(" ")} semuanya ${base.name}. ${odd} bukan.`,
  };
}

// ---------- Mana yang lebih banyak ----------

const THINGS = ["🍎", "🍌", "⭐", "🐟", "🌸", "🍪", "🎈", "🐞"];

function counting(level) {
  let counts;
  if (level === "mudah") {
    const a = 1 + rand(5);
    let b;
    do b = 1 + rand(5); while (Math.abs(a - b) < 2);
    counts = [a, b];
  } else if (level === "sedang") {
    const a = 2 + rand(7);
    const b = Math.max(1, a + pick([-2, -1, 1, 2]));
    counts = a === b ? [a, a + 1] : [a, b];
  } else {
    counts = sample([4, 5, 6, 7, 8, 9, 10, 11, 12], 3);
  }
  const most = level === "mudah" || Math.random() < 0.5;
  const things = sample(THINGS, counts.length);
  const groups = things.map((t, i) => t.repeat(counts[i]));
  const target = most ? Math.max(...counts) : Math.min(...counts);
  const word = counts.length > 2 ? (most ? "paling banyak" : "paling sedikit") : most ? "lebih banyak" : "lebih sedikit";
  return {
    type: "banyak",
    prompt: `Mana yang ${word}?`,
    options: shuffle(groups),
    answer: groups[counts.indexOf(target)],
    explain: things.map((t, i) => `${t} ada ${counts[i]}`).join(", ") + `. Jadi ${things[counts.indexOf(target)]} ${word}.`,
  };
}

// ---------- Timbangan ----------

const WEIGHTS = ["🍉", "🍍", "🍎", "🍓", "🍇", "🥥", "🎃", "🍋"];

function scales(level) {
  const n = { mudah: 2, sedang: 3, sulit: 4 }[level];
  const chain = sample(WEIGHTS, n); // dari yang paling berat
  const shown = [];
  for (let i = 0; i + 1 < n; i++) {
    const heavyLeft = Math.random() < 0.5;
    shown.push(heavyLeft ? { left: chain[i], right: chain[i + 1], heavy: "left" } : { left: chain[i + 1], right: chain[i], heavy: "right" });
  }
  const heavy = level === "mudah" || Math.random() < 0.5;
  const answer = heavy ? chain[0] : chain.at(-1);
  const word = n === 2 ? (heavy ? "lebih berat" : "lebih ringan") : heavy ? "paling berat" : "paling ringan";
  const facts = chain.slice(0, -1).map((x, i) => `${x} lebih berat dari ${chain[i + 1]}`).join(", ");
  return {
    type: "timbangan",
    prompt: `Mana yang ${word}?`,
    scales: shuffle(shown),
    options: opts(chain),
    answer,
    explain: `Timbangan turun di sisi yang lebih berat. ${facts}. Jadi ${answer} ${word}.`,
  };
}

// ---------- Tebak angka gambar ----------

function algebra(level) {
  const [a, b] = sample(["🍎", "🍌", "🍩", "⭐", "🐟", "🎈"], 2);
  if (level !== "sulit") {
    const x = 1 + rand(5);
    const times = level === "mudah" ? 2 : pick([2, 3]);
    return {
      type: "angka",
      prompt: `${a} itu angka berapa?`,
      lines: [`${Array(times).fill(a).join(" + ")} = ${x * times}`],
      options: opts([x, x * times, x + 1, Math.max(1, x - 1) === x ? x + 2 : x - 1]).slice(0, 4),
      answer: String(x),
      explain: `${Array(times).fill(x).join(" + ")} = ${x * times}, jadi ${a} = ${x}.`,
    };
  }
  const x = 1 + rand(6);
  const y = 1 + rand(6);
  return {
    type: "angka",
    prompt: `${b} itu angka berapa?`,
    lines: [`${a} + ${a} + ${a} = ${3 * x}`, `${a} + ${b} = ${x + y}`],
    options: opts([y, x, x + y, y + 1, y > 1 ? y - 1 : y + 2]).slice(0, 4),
    answer: String(y),
    explain: `${a} = ${x} (karena ${x} + ${x} + ${x} = ${3 * x}). Lalu ${x} + ${b} = ${x + y}, jadi ${b} = ${y}.`,
  };
}

const MAKERS = { pola: pattern, beda: oddOne, banyak: counting, timbangan: scales, angka: algebra };
const POOLS = {
  mudah: ["pola", "beda", "banyak", "timbangan"],
  sedang: ["pola", "beda", "banyak", "timbangan", "angka"],
  sulit: ["pola", "beda", "banyak", "timbangan", "angka"],
};

/** Soal baru untuk tingkat ini, berbeda jenis dari soal sebelumnya. Jawaban selalu ada di options. */
export function puzzle(level, lastType) {
  const type = pick(POOLS[level].filter((t) => t !== lastType));
  const made = MAKERS[type](level);
  if (!made.options.includes(made.answer)) made.options = shuffle([made.answer, ...made.options.slice(0, -1)]);
  return made;
}

/**
 * Akibat jawaban untuk pemain `who` di posisi `pos` ({ anak, ortu }).
 * Hasilnya { moved (posisi setelah maju), final (posisi akhir), effect, again }.
 */
export function advance(pos, who, right) {
  if (!right) return { moved: pos, final: pos, effect: null, again: false };
  const rival = other(who);
  const at = Math.min(LENGTH, pos[who] + STEP);
  const moved = { ...pos, [who]: at };
  const kind = at < LENGTH ? SPECIAL[at] : null;
  if (kind === "bintang") return { moved, final: { ...moved, [who]: Math.min(LENGTH, at + 1) }, effect: "bintang", again: false };
  if (kind === "kado") {
    const gift = pick(["roket", "pisang", "lagi"]);
    if (gift === "roket") return { moved, final: { ...moved, [who]: Math.min(LENGTH, at + 2) }, effect: "roket", again: false };
    if (gift === "pisang") return { moved, final: { ...moved, [rival]: Math.max(0, pos[rival] - 1) }, effect: "pisang", again: false };
    return { moved, final: moved, effect: "lagi", again: true };
  }
  return { moved, final: moved, effect: null, again: false };
}
