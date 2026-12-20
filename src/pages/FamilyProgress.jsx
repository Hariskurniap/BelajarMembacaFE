import { Link } from "react-router-dom";
import { formatTime } from "../games.js";
import { Measure } from "./GamesProgress.jsx";

/** Permainan bersama di halaman perkembangan, dengan tautan untuk memainkannya. */
export const FAMILY = {
  balap: { title: "Balap Logika", path: "main-bersama" },
  ular: { title: "Ular Tangga", path: "ular-tangga" },
  catur: { title: "Catur", path: "catur" },
  ludo: { title: "Ludo", path: "ludo" },
};
const RECENT = 10; // permainan terakhir yang dibandingkan dengan 10 sebelumnya
const PUZZLES = {
  pola: "Melanjutkan pola",
  beda: "Mencari yang berbeda",
  banyak: "Membandingkan banyak",
  timbangan: "Timbangan",
  angka: "Pola angka",
};
const OPPONENTS = { ortu: "Orang tua", ayah: "Ayah", ibu: "Ibu", "ayah+ibu": "Ayah dan Ibu", bot: "Bot" };
const LEVEL_NAMES = { mudah: "Mudah", sedang: "Sedang", sulit: "Sulit" };
const MEDALS = ["🥇", "🥈", "🥉"];
const VALUES = { menang: 1, seri: 0.5, kalah: 0 };

const average = (list, f) => (list.length ? list.reduce((sum, x) => sum + f(x), 0) / list.length : null);
const percent = (x) => `${Math.round(100 * x)}%`;
const count = (x) => x.toLocaleString("id-ID", { maximumFractionDigits: 1 });
const when = (iso) => new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Teka-teki benar dibanding semua teka-teki yang dijawab anak di daftar permainan ini. */
function solved(rows) {
  const right = rows.reduce((s, r) => s + r.puzzles.reduce((a, p) => a + p.right, 0), 0);
  const total = rows.reduce((s, r) => s + r.puzzles.reduce((a, p) => a + p.total, 0), 0);
  return total ? right / total : null;
}

/** Pertukaran bidak: nilai bidak lawan yang dimakan dibanding semua bidak yang dimakan kedua pihak. */
const trade = (r) => (r.captured + r.lost ? r.captured / (r.captured + r.lost) : 0.5);
const thinkPerMove = (r) => (r.moves ? r.think_ms / r.moves : 0);

/** Kalimat untuk orang tua dan guru. */
function puzzleReading(recent, older, name) {
  if (recent.length < 3) return `Mainkan beberapa kali bersama ${name} dulu. Perkembangannya terlihat setelah ada 3 permainan atau lebih.`;
  const now = solved(recent);
  const parts = [];
  if (now >= 0.85) parts.push(`${name} sudah sangat lancar memecahkan teka-teki logika. Coba naikkan tingkat soalnya.`);
  else if (now >= 0.6) parts.push(`${name} sudah memecahkan sebagian besar teka-teki.`);
  else parts.push(`${name} masih sering keliru. Ajak membaca soalnya pelan-pelan, lalu tanya "kenapa jawabannya itu?".`);
  const before = solved(older);
  if (before !== null && now > before + 0.05) parts.push("Ketepatannya naik dibanding permainan sebelumnya.");
  else if (before !== null && now < before - 0.05) parts.push("Ketepatannya turun dibanding sebelumnya, wajar bila tingkat soalnya baru naik.");
  return parts.join(" ");
}

function chessReading(recent, older, name) {
  if (recent.length < 3) return `Mainkan beberapa kali dulu. Perkembangan strategi ${name} terlihat setelah ada 3 permainan atau lebih.`;
  const parts = [];
  const swap = average(recent, trade);
  if (swap >= 0.6) parts.push(`${name} pandai bertukar bidak: lebih banyak memakan daripada kehilangan.`);
  else if (swap < 0.4) parts.push(`${name} masih sering kehilangan bidak. Biasakan bertanya "apakah bidak ini aman di kotak itu?" sebelum melangkah.`);
  else parts.push(`Pertukaran bidak ${name} seimbang dengan lawannya.`);
  const undos = average(recent, (r) => r.undos);
  if (undos > 2) parts.push("Sering membatalkan langkah: ajak berpikir lebih lama sebelum memindahkan bidak.");
  const before = average(older, (r) => VALUES[r.result]);
  const now = average(recent, (r) => VALUES[r.result]);
  if (older.length && now > before + 0.1) parts.push("Hasilnya makin baik dibanding permainan sebelumnya.");
  return parts.join(" ");
}

/** Pilihan bidak yang tepat dibanding semua giliran yang punya lebih dari satu pilihan. */
function goodChoices(rows) {
  const choices = rows.reduce((s, r) => s + r.choices, 0);
  return choices ? rows.reduce((s, r) => s + r.good_choices, 0) / choices : null;
}

function ludoReading(recent, older, name) {
  if (recent.length < 3) return `Mainkan beberapa kali bersama ${name} dulu. Perkembangannya terlihat setelah ada 3 permainan atau lebih.`;
  const now = goodChoices(recent);
  const parts = [];
  if (now === null) parts.push(`${name} belum banyak memilih sendiri bidak yang dijalankan.`);
  else if (now >= 0.75) parts.push(`${name} pandai memilih bidak: sering memakan, menuju kotak aman, atau menyelamatkan bidak yang terancam.`);
  else if (now >= 0.5) parts.push(`${name} mulai menimbang bidak mana yang paling baik dijalankan.`);
  else parts.push(`${name} masih sering memilih bidak sembarangan. Tanyakan "bidak mana yang bisa memakan atau sedang dikejar?" sebelum memilih.`);
  const before = goodChoices(older);
  if (now !== null && before !== null && now > before + 0.05) parts.push("Pilihannya makin tepat dibanding sebelumnya.");
  return parts.join(" ");
}

function Result({ r }) {
  if (r.game === "catur") return <>{r.result === "menang" ? "🏆 Menang" : r.result === "seri" ? "🤝 Seri" : "Kalah"}</>;
  return <>{MEDALS[r.rank - 1]} Juara {r.rank}<small>dari {r.players} pemain</small></>;
}

const opponentOf = (r) => (r.opponent === "bot" ? `Bot ${LEVEL_NAMES[r.level]}` : OPPONENTS[r.opponent]);

/** Perkembangan satu permainan bersama. `rows`: hasil permainan itu, yang terbaru lebih dulu. */
export default function FamilyProgress({ game, rows, childId, name }) {
  const recent = rows.slice(0, RECENT);
  const older = rows.slice(RECENT, 2 * RECENT);
  const chess = game === "catur";
  const ludo = game === "ludo";
  const board = chess || ludo; // tanpa teka-teki
  const types = Object.keys(PUZZLES)
    .map((type) => {
      const mine = recent.flatMap((r) => r.puzzles.filter((p) => p.type === type));
      const right = mine.reduce((s, p) => s + p.right, 0);
      const total = mine.reduce((s, p) => s + p.total, 0);
      return { text: PUZZLES[type], right, total, score: total ? right / total : 0 };
    })
    .filter((t) => t.total);

  return (
    <div className="dash">
      <section className="card full">
        <h2>{RECENT} permainan terakhir</h2>
        <p>{chess ? chessReading(recent, older, name) : ludo ? ludoReading(recent, older, name) : puzzleReading(recent, older, name)}</p>
        <ul className="measures">
          {chess ? (
            <>
              <Measure
                label="Hasil"
                now={average(recent, (r) => VALUES[r.result])}
                before={average(older, (r) => VALUES[r.result])}
                format={percent}
                better="naik"
                about={`Menang ${recent.filter((r) => r.result === "menang").length}, seri ${recent.filter((r) => r.result === "seri").length}, kalah ${recent.filter((r) => r.result === "kalah").length}. Menang bernilai 1, seri ½.`}
              />
              <Measure
                label="Pertukaran bidak"
                now={average(recent, trade)}
                before={average(older, trade)}
                format={percent}
                better="naik"
                about="Nilai bidak lawan yang dimakan dibanding semua bidak yang dimakan (pion 1, kuda dan gajah 3, benteng 5, menteri 9). Di atas 50% berarti lebih banyak memakan daripada kehilangan."
              />
              <Measure
                label="Berpikir per langkah"
                now={average(recent, thinkPerMove)}
                before={average(older, thinkPerMove)}
                format={formatTime}
                better="turun"
                about="Rata-rata waktu anak di gilirannya. Berpikir dulu itu baik; makin cepat dengan hasil tetap baik berarti makin mahir."
              />
              <Measure
                label="Saran dan batal"
                now={average(recent, (r) => r.hints + r.undos)}
                before={average(older, (r) => r.hints + r.undos)}
                format={(x) => `${count(x)} kali`}
                better="turun"
                about="Rata-rata per permainan: tombol 💡 Saran langkah dan ↶ Batalkan. Makin jarang berarti makin mandiri."
              />
            </>
          ) : ludo ? (
            <>
              <Measure
                label="Juara 1"
                now={average(recent, (r) => (r.rank === 1 ? 1 : 0))}
                before={average(older, (r) => (r.rank === 1 ? 1 : 0))}
                format={percent}
                better="naik"
                about="Berapa kali anak memasukkan semua bidaknya paling dulu. Dipengaruhi juga oleh dadu."
              />
              <Measure
                label="Pilihan tepat"
                now={goodChoices(recent)}
                before={goodChoices(older)}
                format={percent}
                better="naik"
                about="Saat ada beberapa bidak yang bisa jalan: seberapa sering anak memilih yang terbaik (memakan, ke kotak aman, kabur dari bahaya, atau maju ke rumah). Ini ukuran utamanya, karena tidak bergantung pada dadu."
              />
              <Measure
                label="Memakan / dimakan"
                now={average(recent, (r) => r.captured - r.lost)}
                before={average(older, (r) => r.captured - r.lost)}
                format={(x) => `${x > 0 ? "+" : ""}${count(x)}`}
                better="naik"
                about="Rata-rata bidak lawan yang dimakan dikurangi bidak anak yang dimakan, per permainan."
              />
              <Measure
                label="Lama bermain"
                now={average(recent, (r) => r.duration_ms)}
                before={average(older, (r) => r.duration_ms)}
                format={formatTime}
                better="turun"
                about="Dari mulai sampai permainan selesai."
              />
            </>
          ) : (
            <>
              <Measure
                label="Juara 1"
                now={average(recent, (r) => (r.rank === 1 ? 1 : 0))}
                before={average(older, (r) => (r.rank === 1 ? 1 : 0))}
                format={percent}
                better="naik"
                about="Berapa kali anak sampai paling dulu. Dipengaruhi juga oleh dadu dan tingkat soal orang tua."
              />
              <Measure
                label="Teka-teki benar"
                now={solved(recent)}
                before={solved(older)}
                format={percent}
                better="naik"
                about="Teka-teki logika yang dijawab anak sendiri dengan benar. Ini ukuran utamanya, karena tidak bergantung pada keberuntungan."
              />
              <Measure
                label="Teka-teki per permainan"
                now={average(recent, (r) => r.puzzles.reduce((a, p) => a + p.total, 0))}
                before={average(older, (r) => r.puzzles.reduce((a, p) => a + p.total, 0))}
                format={(x) => `${count(x)} soal`}
                better="naik"
                about="Banyaknya teka-teki yang dijawab anak dalam satu permainan."
              />
              <Measure
                label="Lama bermain"
                now={average(recent, (r) => r.duration_ms)}
                before={average(older, (r) => r.duration_ms)}
                format={formatTime}
                better="turun"
                about="Dari mulai sampai permainan selesai."
              />
            </>
          )}
        </ul>
      </section>

      {!board && types.length > 0 && (
        <section className="card full">
          <h2>Jenis teka-teki</h2>
          <p>Teka-teki yang paling sering benar menunjukkan kekuatan logikanya; yang masih rendah bisa dilatih bersama.</p>
          <ul className="potential-dims">
            {types.map((t) => {
              const score = Math.round(100 * t.score);
              return (
                <li key={t.text} className="potential-dim">
                  <span>
                    <b>{t.text}</b>
                    <small>benar {t.right} dari {t.total}</small>
                  </span>
                  <span className="potential-bar" role="img" aria-label={`${score}% benar`}>
                    <span style={{ width: `${score}%` }} className={score >= 85 ? "high" : score >= 70 ? "mid" : "low"} />
                    <b>{score}%</b>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="card full">
        <h2>Riwayat permainan</h2>
        {rows.length ? (
          <table className="table">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Lawan</th>
                <th>Hasil</th>
                {chess ? (
                  <>
                    <th>Bidak dimakan / hilang</th>
                    <th>Berpikir per langkah</th>
                    <th>Saran / batal</th>
                  </>
                ) : ludo ? (
                  <>
                    <th>Pilihan tepat</th>
                    <th>Memakan / dimakan</th>
                  </>
                ) : (
                  <th>Teka-teki benar</th>
                )}
                <th>Lama</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 30).map((r, i) => {
                const right = r.puzzles.reduce((a, p) => a + p.right, 0);
                const total = r.puzzles.reduce((a, p) => a + p.total, 0);
                return (
                  <tr key={i}>
                    <td>{when(r.created_at)}</td>
                    <td>
                      {opponentOf(r)}
                      {!board && <small>soal {LEVEL_NAMES[r.level]}</small>}
                    </td>
                    <td><Result r={r} /></td>
                    {chess ? (
                      <>
                        <td>{r.captured} / {r.lost}<small>{r.moves} langkah</small></td>
                        <td>{formatTime(thinkPerMove(r))}</td>
                        <td>{r.hints} / {r.undos}</td>
                      </>
                    ) : ludo ? (
                      <>
                        <td>{r.choices ? `${r.good_choices} / ${r.choices}` : "–"}{r.choices > 0 && <small>{percent(r.good_choices / r.choices)}</small>}</td>
                        <td>{r.captured} / {r.lost}<small>{r.moves} langkah</small></td>
                      </>
                    ) : (
                      <td>{total ? `${right} / ${total}` : "–"}{total > 0 && <small>{percent(right / total)}</small>}</td>
                    )}
                    <td>{formatTime(r.duration_ms)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p>
            Belum ada permainan yang tercatat. <Link to={`/anak/${childId}/${FAMILY[game].path}`}>Mulai main {FAMILY[game].title}</Link>
          </p>
        )}
      </section>
    </div>
  );
}
