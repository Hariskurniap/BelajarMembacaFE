/**
 * Acuan perkembangan bahasa menurut umur (bulan).
 * Butir diambil dari "Tahapan perkembangan anak menurut umur", Permenkes No. 66 Tahun 2014;
 * hanya yang berkaitan dengan bicara dan bahasa. `to` = umur saat butir seharusnya sudah tercapai.
 */
export const BANDS = [
  { from: 18, to: 24, items: ["Menyebut 3–6 kata yang mempunyai arti"] },
  {
    from: 24,
    to: 36,
    items: [
      "Bicara dengan baik, menggunakan 2 kata",
      "Menunjuk 1 atau lebih bagian tubuhnya ketika diminta",
      "Melihat gambar dan menyebut dengan benar nama 2 benda atau lebih",
    ],
  },
  {
    from: 36,
    to: 48,
    items: [
      "Menyebut nama, umur, dan tempat",
      "Mengerti arti kata di atas, di bawah, di depan",
      "Mendengarkan cerita",
      "Mengenal 2–4 warna",
    ],
  },
  {
    from: 48,
    to: 60,
    items: [
      "Menyebut nama lengkap tanpa dibantu",
      "Bicaranya mudah dimengerti",
      "Menjawab pertanyaan dengan kata-kata yang benar",
      "Senang bertanya tentang sesuatu",
      "Senang menyebut kata-kata baru",
      "Menyebut nama-nama hari",
    ],
  },
  {
    from: 60,
    to: 72,
    items: [
      "Mengerti arti lawan kata",
      "Mengerti pembicaraan yang menggunakan 7 kata atau lebih",
      "Menjawab pertanyaan tentang benda terbuat dari apa dan kegunaannya",
    ],
  },
];

/** Butir bahasa dan literasi ECDI2030 (UNICEF), untuk umur 24–59 bulan. */
export const UNICEF_ITEMS = [
  "Mengucapkan 10 kata atau lebih",
  "Berbicara dengan kalimat 3 kata atau lebih",
  "Berbicara dengan kalimat 5 kata atau lebih",
  "Memakai kata ganti dengan benar, misalnya saya, kamu, dia",
  "Menyebut nama benda dengan konsisten",
  "Mengenali sedikitnya 5 huruf",
  "Menulis namanya sendiri",
];

export const SOURCES = {
  permenkes:
    "https://platform.who.int/docs/default-source/mca-documents/policy-documents/law/idn-ch-14-03-law-2014-ind-moh-regulation-66-2014---monitoring-of-growth--development--and-disorder-of-child-growth.pdf",
  unicef: "https://data.unicef.org/resources/early-childhood-development-index-2030-ecdi2030/",
  lancet: "https://repository.up.ac.za/handle/2263/64652",
};

/** Umur dalam bulan dari "YYYY-MM". Tanpa tanggal lahir, hasilnya bisa lebih tua hingga satu bulan. */
export function ageInMonths(birthMonth, now = new Date()) {
  const [year, month] = birthMonth.split("-").map(Number);
  return (now.getFullYear() - year) * 12 + now.getMonth() + 1 - month;
}

export function formatAge(birthMonth) {
  const total = ageInMonths(birthMonth);
  const years = Math.floor(total / 12);
  const months = total % 12;
  return [years && `${years} tahun`, (months || !years) && `${months} bulan`].filter(Boolean).join(" ");
}

/**
 * Yang dinilai adalah rentang umur yang sudah benar-benar terlewati, bukan yang sedang dijalani:
 * kemampuan di rentang yang sedang dijalani memang masih berkembang.
 */
export function bandsFor(birthMonth) {
  const certain = ageInMonths(birthMonth) - 1;
  return {
    expected: BANDS.findLast((b) => b.to <= certain) ?? null,
    growing: BANDS.find((b) => b.from <= certain && certain < b.to) ?? null,
  };
}
