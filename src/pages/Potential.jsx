/**
 * Laporan potensi: linguistik (membaca + Bahasa kelas 1–3), logika (aritmatika + Matematika kelas 1–3 + permainan),
 * irisan keduanya, dan kebiasaan belajar dari semua kegiatan, supaya orang tua bisa mengarahkan anak dengan lebih tepat.
 */
import { useOutletContext, useParams } from "react-router-dom";
import { useRpc } from "../rpc.js";
import ProgressTabs from "../ProgressTabs.jsx";
import { Failed, Loading } from "../ui.jsx";

const BANDS = { mahir: "Menonjol", cakap: "Baik", berkembang: "Berkembang", bimbingan: "Perlu bimbingan" };
const CONFIDENCE = {
  awal: "Data masih sedikit, anggap sebagai gambaran awal.",
  cukup: "Datanya cukup untuk gambaran umum.",
  kuat: "Datanya banyak, gambarannya cukup kuat.",
};
const DOMAINS = {
  linguistik: { title: "Linguistik", about: "Membaca, Bahasa Indonesia kelas 1–3, dan permainan mengeja (Ketik nama gambar, Huruf yang hilang)", icon: "📖" },
  logika: {
    title: "Logika",
    about: "Aritmatika, Matematika kelas 1–3, permainan logika, teka-teki di Balap Logika dan Ular Tangga, memilih langkah di Ludo, dan strategi Catur",
    icon: "🧮",
  },
  irisan: { title: "Irisan keduanya", about: "Memahami bacaan dan petunjuk, soal matematika dan soal cerita yang harus dibaca", icon: "🔗" },
  fokus: { title: "Fokus dan daya ingat", about: "Tangkap fokus (perhatian, menahan diri, kestabilan reaksi) dan Cocokkan gambar (daya ingat)", icon: "🎯" },
  kebiasaan: { title: "Kebiasaan belajar", about: "Dari semua kegiatan: membaca, aritmatika, kelas 1–3, dan permainan", icon: "🌱" },
};

const WEAK_TIPS = {
  ketepatan_membaca: "Ketepatan membaca: latih suku kata yang sering diulang. Daftarnya ada di rapor membaca.",
  kelancaran_membaca: "Kelancaran membaca: baca ulang bacaan yang sama 2–3 kali sampai tanpa jeda, sebelum pindah ke yang baru.",
  bahasa: "Bahasa: bacakan cerita pendek, lalu tanya siapa, apa, di mana, dan mengapa.",
  mengeja: "Mengeja: ucapkan nama benda pelan-pelan bersama (k-u-e), lalu minta anak menunjuk atau mengetik hurufnya satu per satu.",
  ketepatan_berhitung: "Ketepatan berhitung: pakai benda nyata seperti kancing atau batu, lalu sebutkan hasilnya bersama.",
  kecepatan_berhitung: "Kecepatan berhitung: latihan singkat 5 menit sehari pada soal yang sama sampai hafal. Jangan memburu-buru anak.",
  matematika: "Matematika: ulang unit yang masih lemah di Kelas 1–3 sebelum maju.",
  memahami_bacaan: "Memahami bacaan: setelah membaca, minta anak menceritakan ulang urutan kejadiannya dengan kata-katanya sendiri.",
  mengenali_pola: "Mengenali pola: ajak anak menyebutkan polanya keras-keras (merah, biru, merah, …) sebelum memilih jawaban.",
  merencanakan_langkah: "Merencanakan langkah: sebelum menekan panah, minta anak menunjuk jalannya dengan jari dari awal sampai tujuan.",
  teka_teki: "Teka-teki logika: main Balap Logika atau Ular Tangga bersama, lalu minta anak menjelaskan kenapa jawabannya benar. Jenis teka-teki yang masih lemah terlihat di Perkembangan › Permainan.",
  strategi_catur: "Strategi catur: sebelum melangkah, ajak anak bertanya \"bidak mana yang diserang lawan?\" dan \"apakah kotak tujuanku aman?\". Mulai dari bot Mudah dan pakai tombol Saran langkah bila buntu.",
  pilihan_ludo: "Memilih langkah di Ludo: sebelum menjalankan bidak, tanyakan \"bidak mana yang bisa memakan, yang sedang dikejar, atau yang bisa ke bintang aman?\".",
  perhatian: "Perhatian: main Tangkap fokus sebentar setiap hari di tempat yang tenang, tanpa TV atau suara lain. Mulai dari level awal yang lambat.",
  menahan_diri: "Menahan diri: mainkan \"lampu merah, lampu hijau\" atau \"Simon berkata\". Di Tangkap fokus, ajak anak berkata \"lihat dulu\" sebelum mengetuk.",
  kestabilan: "Kestabilan fokus: buat sesi pendek (5–10 menit) dan beri istirahat. Fokus yang naik-turun sering tanda anak lelah atau mengantuk.",
  daya_ingat: "Daya ingat: main Cocokkan gambar dan ajak anak menyebut nama gambarnya keras-keras setiap kali kartu dibuka. Main tebak \"benda apa yang hilang?\" di meja juga membantu.",
  soal_cerita: "Soal cerita berhitung: bacakan ceritanya, lalu minta anak menggambar bendanya sebelum menghitung.",
  keteraturan: "Keteraturan: lebih baik 10 menit setiap hari daripada satu jam seminggu sekali. Pilih jam yang sama tiap hari.",
  ketekunan: "Ketekunan: saat anak gagal, ajak mencoba sekali lagi hari itu juga, lalu puji usahanya, bukan hasilnya.",
  berpikir_dulu: "Berpikir dulu: biasakan berhenti sebentar dan berkata \"aku lihat dulu\" sebelum menjawab atau melangkah.",
  keragaman: "Keragaman: gilir kegiatannya. Misalnya membaca, lalu berhitung, lalu satu permainan sebagai penutup.",
  soal_dibaca: "Soal yang harus dibaca: bacakan soal cerita, tabel, atau diagram bersama, lalu minta anak menunjuk angka yang dipakai.",
};

function signalText(s) {
  switch (s.key) {
    case "lambat_keduanya":
      return `Membaca (${s.reading}% dalam batas waktu) dan berhitung (${s.counting}%) sama-sama masih perlu waktu. Ini biasanya soal kecepatan memproses secara umum, bukan kelemahan satu bidang. Utamakan ketepatan, buat sesi pendek, dan beri cukup istirahat.`;
    case "cepat_keduanya":
      return `Cepat di kedua bidang: membaca ${s.reading}% dan berhitung ${s.counting}% dalam batas waktu. Anak siap ditantang materi berikutnya.`;
    case "kurang_teliti":
      return `${s.reading}% bacaan masih diulang dan ${s.counting}% jawaban hitung meleset satu angka. Ini tanda terburu-buru atau kurang teliti di kedua bidang. Biasakan menunjuk dengan jari dan memeriksa ulang sebelum menjawab.`;
    case "bacaan_menghambat_matematika":
      return `Matematika biasa benar ${s.plain}%, tetapi soal yang harus dibaca hanya ${s.reading}%. Kemungkinan bacaannya yang menghambat, bukan kemampuan hitungnya. Bacakan soalnya dulu sambil terus melatih membaca.`;
    case "cerita_menghambat_hitung":
      return `Soal hitung biasa benar ${s.plain}%, tetapi soal cerita hanya ${s.reading}%. Anak bisa berhitung, tetapi belum menangkap maksud ceritanya. Bacakan ceritanya pelan-pelan dan tanyakan "berapa awalnya, berapa yang ditambah?".`;
    case "terburu_buru":
      return `Di permainan hanya ${s.calm}% level tanpa banyak menabrak, dan ${s.counting}% jawaban hitung meleset satu angka. Anak cenderung terburu-buru. Ajak berhenti sejenak dan memeriksa sebelum menjawab.`;
    default:
      return null;
  }
}

function direction(report, name) {
  const tips = [];
  if (report.tendency === "linguistik")
    tips.push(
      `${name} cenderung lebih kuat di linguistik. Kembangkan lewat buku cerita, mendongeng ulang, dan permainan kata. ` +
        "Pakai kekuatan ini untuk logika: soal cerita berhitung, cerita tentang belanja, dan membaca resep sambil menakar.",
    );
  else if (report.tendency === "logika")
    tips.push(
      `${name} cenderung lebih kuat di logika. Kembangkan lewat puzzle, permainan pola, balok susun, dan berhitung saat belanja. ` +
        "Pakai kekuatan ini untuk bahasa: membaca petunjuk permainan, lalu menjelaskan langkah penyelesaiannya dengan kata-kata.",
    );
  else if (report.tendency === "seimbang")
    tips.push(
      `Kemampuan linguistik dan logika ${name} seimbang. Pilih kegiatan yang memadukan keduanya: membaca resep lalu memasak bersama, ` +
        "permainan papan dengan kartu bertulisan, atau bercerita sambil menghitung benda di dalam cerita.",
    );
  const weak = ["linguistik", "logika", "irisan", "fokus", "kebiasaan"]
    .flatMap((d) => report[d]?.dimensions ?? [])
    .filter((d) => d.score != null && d.score < 70)
    .sort((a, b) => a.score - b.score);
  for (const d of weak.slice(0, 3)) tips.push(WEAK_TIPS[d.key]);
  return tips;
}

function Dimension({ d, min }) {
  const needed = d.needed ?? min;
  return (
    <li className="potential-dim">
      <span>
        <b>{d.label}</b>
        <small>{d.source}</small>
      </span>
      {d.score == null ? (
        <small className="potential-wait">Data belum cukup ({d.evidence} dari {needed}{d.unit ? ` ${d.unit}` : ""})</small>
      ) : (
        <span className="potential-bar" role="img" aria-label={`${d.score} dari 100`}>
          <span style={{ width: `${d.score}%` }} className={d.score >= 85 ? "high" : d.score >= 70 ? "mid" : "low"} />
          <b>{d.score}</b>
        </span>
      )}
    </li>
  );
}

function Items({ rows, empty, tone }) {
  if (!rows.length) return <p><small>{empty}</small></p>;
  return (
    <ul className={`potential-items ${tone}`}>
      {rows.map((r) => (
        <li key={r.text}><b>{r.text}</b> <small>{r.detail}</small></li>
      ))}
    </ul>
  );
}

function DomainCard({ id, domain, min }) {
  const info = DOMAINS[id];
  return (
    <section className={`card potential-domain potential-${id}`}>
      <div className="potential-head">
        <span className="potential-icon" aria-hidden="true">{info.icon}</span>
        <div>
          <h2>{info.title}</h2>
          <small>{info.about}</small>
        </div>
        <p className="potential-score">
          <strong>{domain.score ?? "–"}</strong>
          <small>{domain.band ? BANDS[domain.band] : "Belum dinilai"}</small>
        </p>
      </div>
      <ul className="potential-dims">
        {domain.dimensions.map((d) => <Dimension key={d.key} d={d} min={min} />)}
      </ul>
      <div className="potential-two">
        <div>
          <h3>Potensi</h3>
          <Items rows={domain.strengths} tone="good" empty="Belum terlihat. Perlu lebih banyak latihan." />
        </div>
        <div>
          <h3>Kekurangan</h3>
          <Items rows={domain.weaknesses} tone="weak" empty="Tidak ada yang menonjol." />
        </div>
      </div>
      {domain.evidence > 0 && <p><small>{CONFIDENCE[domain.confidence]}</small></p>}
    </section>
  );
}

/** Dua lingkaran yang saling beririsan, dengan nilai masing-masing. */
function Venn({ report }) {
  const value = (d) => (report[d].score == null ? "–" : report[d].score);
  return (
    <svg className="potential-venn" viewBox="0 0 320 190" role="img"
      aria-label={`Linguistik ${value("linguistik")}, logika ${value("logika")}, irisan ${value("irisan")}`}>
      <circle cx="115" cy="95" r="85" fill="#ff8fc6" fillOpacity="0.55" stroke="#d95f98" strokeWidth="3" />
      <circle cx="205" cy="95" r="85" fill="#73d5ee" fillOpacity="0.55" stroke="#2f9fbd" strokeWidth="3" />
      <g fontWeight="800" textAnchor="middle" fill="#14224d">
        <text x="80" y="88" fontSize="15">Linguistik</text>
        <text x="80" y="120" fontSize="30">{value("linguistik")}</text>
        <text x="240" y="88" fontSize="15">Logika</text>
        <text x="240" y="120" fontSize="30">{value("logika")}</text>
        <text x="160" y="88" fontSize="13">Irisan</text>
        <text x="160" y="118" fontSize="26">{value("irisan")}</text>
      </g>
    </svg>
  );
}

export default function Potential() {
  const { childId } = useParams();
  const { data } = useOutletContext();
  const name = data.child.name;
  const { data: report, error, reload } = useRpc("getPotential", { child_id: childId });

  let summary = "Latihan membaca, aritmatika, pelajaran kelas 1–3, dan permainan lebih banyak lagi supaya kecenderungannya terlihat.";
  if (report?.tendency === "linguistik") summary = `${name} cenderung lebih kuat di linguistik (bahasa dan membaca).`;
  if (report?.tendency === "logika") summary = `${name} cenderung lebih kuat di logika (berhitung dan matematika).`;
  if (report?.tendency === "seimbang") summary = `Kemampuan linguistik dan logika ${name} seimbang.`;

  return (
    <>
      <ProgressTabs childId={childId} />
      <h1>Potensi linguistik dan logika {name}</h1>
      {error && <Failed error={error} retry={reload} />}
      {!report && !error && <Loading />}
      {report && (
        <div className="dash">
          <section className="card full potential-summary">
            <Venn report={report} />
            <div>
              <h2>{summary}</h2>
              <p>
                Nilai 0–100 dari jawaban dan bacaan terakhir. 85 ke atas menonjol, 70–84 baik, 50–69 berkembang,
                di bawah 50 perlu bimbingan. Irisan adalah kemampuan yang memerlukan bahasa dan logika sekaligus.
                Semua kegiatan anak di aplikasi ikut dihitung, termasuk permainan, fokus dan daya ingat, serta kebiasaan belajarnya.
              </p>
              <h3>Cara mengarahkan</h3>
              <ol className="skill-advice">
                {direction(report, name).map((t) => <li key={t}>{t}</li>)}
                {report.signals.map((s) => <li key={s.key}>{signalText(s)}</li>)}
              </ol>
            </div>
          </section>
          {Object.keys(DOMAINS).map((id) => (
            report[id] && <DomainCard key={id} id={id} domain={report[id]} min={report.min_evidence} />
          ))}
          <p className="full">
            <small>
              Laporan ini adalah pengamatan dari data latihan di aplikasi, bukan tes bakat. Kemampuan anak terus berkembang,
              jadi lihat lagi setiap beberapa minggu. Sebuah ukuran baru dinilai setelah ada sekurang-kurangnya{" "}
              {report.min_evidence} bacaan atau jawaban; ukuran lain menyebutkan sendiri berapa yang diperlukan.
            </small>
          </p>
        </div>
      )}
    </>
  );
}
