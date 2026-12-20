/**
 * Peran orang tua: seberapa sering dan seberapa lama Ayah dan Ibu bermain bersama anak di permainan keluarga
 * (Balap Logika, Ular Tangga, Catur), dan bagaimana anak berlatih saat ditemani. Catur melawan bot tidak dihitung
 * sebagai main bersama, tetapi ditampilkan sebagai pembanding.
 */
import { Link, useOutletContext, useParams } from "react-router-dom";
import { useRpc } from "../rpc.js";
import { formatTime } from "../games.js";
import ProgressTabs from "../ProgressTabs.jsx";
import { Failed, Loading } from "../ui.jsx";
import { FAMILY } from "./FamilyProgress.jsx";
import { Measure } from "./GamesProgress.jsx";

const DAY = 86400000;
const WINDOW = 28; // hari terakhir yang diringkas, dibanding 28 hari sebelumnya
const WEEKS = 8; // minggu di grafik
const TARGET_PER_WEEK = 3; // saran: main bersama 3 kali seminggu
const PARENTS = {
  ayah: { label: "Ayah", icon: "👨", tone: "role-ayah" },
  ibu: { label: "Ibu", icon: "👩", tone: "role-ibu" },
  ortu: { label: "Orang tua", icon: "🧑", tone: "role-ortu", about: "catatan lama, sebelum Ayah atau Ibu dipilih" },
};
const GAME_NAMES = { balap: "Balap Logika", ular: "Ular Tangga", catur: "Catur", ludo: "Ludo" };

/** Orang tua yang ikut main dalam satu permainan. */
const parentsOf = (r) => (r.opponent === "bot" ? [] : r.opponent === "ayah+ibu" ? ["ayah", "ibu"] : [r.opponent]);
const startOfDay = (t) => new Date(new Date(t).toDateString()).getTime();
/** Senin di minggu tanggal `t`. */
const weekOf = (t) => startOfDay(t) - ((new Date(t).getDay() + 6) % 7) * DAY;
const dayName = (t) => new Date(t).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
const minutes = (ms) => `${Math.round(ms / 60000)} menit`;

function longText(ms) {
  const total = Math.round(ms / 60000);
  if (total < 60) return `${total} menit`;
  return `${Math.floor(total / 60)} jam${total % 60 ? ` ${total % 60} menit` : ""}`;
}

function summarize(rows) {
  return {
    count: rows.length,
    time: rows.reduce((s, r) => s + r.duration_ms, 0),
    days: new Set(rows.map((r) => startOfDay(r.at))).size,
  };
}

/** Teka-teki benar yang dijawab anak di permainan-permainan ini. */
function solved(rows) {
  let right = 0, total = 0;
  for (const r of rows) for (const p of r.puzzles) (right += p.right), (total += p.total);
  return total ? { right, total, share: right / total } : null;
}

/** Kalimat penjelasan yang tidak menghakimi, dengan saran yang bisa langsung dilakukan. */
function reading(now, before, perParent, name) {
  if (!now.count && !before.count)
    return `Belum ada permainan bersama yang tercatat. Coba luangkan 15 menit untuk Balap Logika, Ular Tangga, atau Catur bersama ${name}.`;
  const parts = [];
  const perWeek = (now.count / WINDOW) * 7;
  if (perWeek >= TARGET_PER_WEEK)
    parts.push(`Luar biasa! Orang tua bermain bersama ${name} sekitar ${perWeek.toLocaleString("id-ID", { maximumFractionDigits: 1 })} kali seminggu. Kebersamaan seperti ini membuat anak lebih percaya diri dan senang berpikir.`);
  else if (now.count)
    parts.push(`Orang tua bermain bersama ${name} ${now.count} kali dalam ${WINDOW} hari terakhir. Saran kami ${TARGET_PER_WEEK} kali seminggu, cukup 15–20 menit tiap kali.`);
  else parts.push(`Dalam ${WINDOW} hari terakhir belum ada permainan bersama. Anak sangat menghargai waktu bermain dengan orang tuanya; mulai lagi dengan satu permainan singkat.`);
  if (before.count && now.count > before.count) parts.push("Lebih sering dibanding bulan sebelumnya. 👏");
  else if (before.count && now.count < before.count) parts.push("Sedikit lebih jarang dibanding bulan sebelumnya.");
  const ayah = perParent.ayah?.count ?? 0, ibu = perParent.ibu?.count ?? 0;
  if (ayah + ibu >= 4 && Math.min(ayah, ibu) === 0) parts.push(`Sejauh ini hanya ${ayah ? "Ayah" : "Ibu"} yang ikut bermain. Ajak ${ayah ? "Ibu" : "Ayah"} juga, misalnya main Ular Tangga bertiga.`);
  else if (ayah + ibu >= 4 && Math.max(ayah, ibu) >= 3 * Math.min(ayah, ibu))
    parts.push(`${ayah > ibu ? "Ayah" : "Ibu"} lebih sering menemani. Bergantian membuat anak belajar dari dua cara berpikir yang berbeda.`);
  return parts.join(" ");
}

export default function ParentRole() {
  const { childId } = useParams();
  const { child } = useOutletContext().data;
  const { data, error, reload } = useRpc("listFamilyGames", { child_id: childId, limit: 500 });

  const now = Date.now();
  const rows = (data ?? []).map((r) => ({ ...r, at: new Date(r.created_at).getTime() }));
  const together = rows.filter((r) => parentsOf(r).length);
  const alone = rows.filter((r) => !parentsOf(r).length);
  const recent = together.filter((r) => r.at > now - WINDOW * DAY);
  const older = together.filter((r) => r.at <= now - WINDOW * DAY && r.at > now - 2 * WINDOW * DAY);
  const sumNow = summarize(recent), sumBefore = summarize(older);

  // Per orang tua, dari semua catatan. Main bertiga dihitung untuk Ayah dan Ibu.
  const perParent = {};
  for (const key of Object.keys(PARENTS)) {
    const mine = together.filter((r) => parentsOf(r).includes(key));
    if (!mine.length && key === "ortu") continue;
    const recentMine = mine.filter((r) => r.at > now - WINDOW * DAY);
    const games = Object.keys(GAME_NAMES).map((g) => [g, mine.filter((r) => r.game === g).length]).filter(([, n]) => n);
    perParent[key] = {
      ...summarize(mine),
      recent: summarize(recentMine),
      last: mine[0]?.at ?? null,
      games: games.sort((a, b) => b[1] - a[1]),
      solved: solved(mine),
      wins: mine.filter((r) => r.rank === 1 && r.result !== "seri").length,
    };
  }

  // Grafik mingguan: menit bermain per orang tua; main bertiga punya warnanya sendiri.
  const thisWeek = weekOf(now);
  const weeks = Array.from({ length: WEEKS }, (_, i) => {
    const start = thisWeek - (WEEKS - 1 - i) * 7 * DAY;
    const inWeek = together.filter((r) => weekOf(r.at) === start);
    const part = (f) => inWeek.filter(f).reduce((s, r) => s + r.duration_ms, 0);
    return {
      start,
      count: inWeek.length,
      ayah: part((r) => r.opponent === "ayah"),
      ibu: part((r) => r.opponent === "ibu"),
      both: part((r) => r.opponent === "ayah+ibu"),
      ortu: part((r) => r.opponent === "ortu"),
    };
  });
  const tallest = Math.max(1, ...weeks.map((w) => w.ayah + w.ibu + w.both + w.ortu));

  return (
    <>
      <ProgressTabs childId={childId} />
      <h1>Peran orang tua dalam bermain bersama {child.name}</h1>
      {error && <Failed error={error} retry={reload} />}
      {!data && !error && <Loading />}
      {data && (
        <div className="dash">
          <section className="card full">
            <h2>{WINDOW} hari terakhir</h2>
            <p>{reading(sumNow, sumBefore, perParent, child.name)}</p>
            <ul className="measures">
              <Measure
                label="Main bersama"
                now={sumNow.count}
                before={older.length ? sumBefore.count : null}
                format={(x) => `${x} kali`}
                better="naik"
                about={`Balap Logika, Ular Tangga, dan Catur bersama Ayah atau Ibu. Sarannya ${TARGET_PER_WEEK} kali seminggu.`}
              />
              <Measure
                label="Waktu bersama"
                now={sumNow.time}
                before={older.length ? sumBefore.time : null}
                format={longText}
                better="naik"
                about="Jumlah lama bermain bersama, dari mulai sampai permainan selesai."
              />
              <Measure
                label="Hari bermain bersama"
                now={sumNow.days}
                before={older.length ? sumBefore.days : null}
                format={(x) => `${x} hari`}
                better="naik"
                about="Sering tetapi singkat lebih baik daripada lama tetapi jarang."
              />
              <Measure
                label="Main sendiri lawan bot"
                now={alone.filter((r) => r.at > now - WINDOW * DAY).length}
                before={null}
                format={(x) => `${x} kali`}
                better="naik"
                about="Catur melawan bot, sebagai pembanding. Tidak dihitung sebagai main bersama."
              />
            </ul>
          </section>

          <section className="card full">
            <h2>Waktu bermain bersama per minggu</h2>
            <p className="role-legend">
              <span><i className="role-ayah" /> Ayah</span>
              <span><i className="role-ibu" /> Ibu</span>
              <span><i className="role-both" /> Bertiga</span>
              {weeks.some((w) => w.ortu) && <span><i className="role-ortu" /> Orang tua</span>}
              <span>⭐ = {TARGET_PER_WEEK} kali atau lebih dalam seminggu</span>
            </p>
            <div className="role-weeks" role="img" aria-label={weeks.map((w) => `Minggu ${dayName(w.start)}: ${w.count} kali, ${minutes(w.ayah + w.ibu + w.both + w.ortu)}`).join("; ")}>
              {weeks.map((w) => (
                <div key={w.start} className="role-week">
                  <span className="role-count">{w.count ? `${w.count}×${w.count >= TARGET_PER_WEEK ? " ⭐" : ""}` : ""}</span>
                  <span className="role-bar">
                    {["ortu", "both", "ibu", "ayah"].map((k) => w[k] > 0 && (
                      <span key={k} className={k === "both" ? "role-both" : PARENTS[k].tone} style={{ height: `${(100 * w[k]) / tallest}%` }} title={`${k === "both" ? "Bertiga" : PARENTS[k].label}: ${minutes(w[k])}`} />
                    ))}
                  </span>
                  <small>{w.start === thisWeek ? "minggu ini" : dayName(w.start)}</small>
                </div>
              ))}
            </div>
            <p><small>Tinggi batang = lama bermain. Angka di atasnya = berapa kali bermain bersama dalam minggu itu.</small></p>
          </section>

          {Object.entries(perParent).map(([key, p]) => (
            <section key={key} className={`card role-parent ${PARENTS[key].tone}-card`}>
              <div className="potential-head">
                <span className="potential-icon" aria-hidden="true">{PARENTS[key].icon}</span>
                <div>
                  <h2>{PARENTS[key].label}</h2>
                  <small>{PARENTS[key].about ?? (p.last ? `terakhir main ${dayName(p.last)}` : "belum pernah main bersama")}</small>
                </div>
                <p className="potential-score">
                  <strong>{p.recent.count}</strong>
                  <small>kali dalam {WINDOW} hari</small>
                </p>
              </div>
              {p.count ? (
                <ul className="role-facts">
                  <li><span>Semua permainan bersama</span><b>{p.count} kali · {longText(p.time)}</b></li>
                  <li><span>{WINDOW} hari terakhir</span><b>{longText(p.recent.time)} · {p.recent.days} hari</b></li>
                  <li><span>Permainan</span><b>{p.games.map(([g, n]) => `${GAME_NAMES[g]} ${n}×`).join(", ")}</b></li>
                  {p.solved && (
                    <li>
                      <span>Teka-teki {child.name} benar saat ditemani</span>
                      <b>{Math.round(100 * p.solved.share)}% <small>({p.solved.right} dari {p.solved.total})</small></b>
                    </li>
                  )}
                  <li><span>{child.name} juara 1 atau menang</span><b>{p.wins} dari {p.count}</b></li>
                </ul>
              ) : (
                <p>
                  Belum ada catatan. Pilih <b>{PARENTS[key].label}</b> sebagai pemain di{" "}
                  <Link to={`/anak/${childId}/${FAMILY.ular.path}`}>Ular Tangga</Link>,{" "}
                  <Link to={`/anak/${childId}/${FAMILY.balap.path}`}>Balap Logika</Link>, atau{" "}
                  <Link to={`/anak/${childId}/${FAMILY.catur.path}`}>Catur</Link>.
                </p>
              )}
            </section>
          ))}

          <section className="card full">
            <h2>Tips menemani anak bermain</h2>
            <ol className="skill-advice">
              <li>Biarkan anak menjawab teka-tekinya sendiri. Tanyakan &ldquo;kenapa kamu pilih itu?&rdquo; daripada langsung memberi tahu jawabannya.</li>
              <li>Pilih tingkat soal orang tua yang lebih sulit supaya balapannya seimbang dan anak tetap punya peluang menang.</li>
              <li>Saat anak kalah, puji usahanya dan ajak main sekali lagi. Saat anak menang, ajak ia menjelaskan caranya.</li>
              <li>Bergantian antara Ayah dan Ibu, atau main bertiga di Ular Tangga, supaya anak merasakan perhatian dari keduanya.</li>
            </ol>
            <p>
              <small>
                Dihitung dari permainan keluarga yang selesai di aplikasi ini. Main bertiga dihitung untuk Ayah dan Ibu.
                Waktu bermain di luar aplikasi tentu tidak tercatat, jadi angka ini adalah gambaran, bukan penilaian.
              </small>
            </p>
          </section>
        </div>
      )}
    </>
  );
}
