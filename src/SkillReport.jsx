/**
 * Rapor kemampuan membaca untuk orang tua: sudah sejauh apa, kelebihannya, dan yang perlu difokuskan.
 * Dihitung server dari tanda ✓ (tepat) dan ↻ (diulang) per suku kata atau kata.
 */
import { useRpc } from "./rpc.js";
import { Failed, formatSeconds, KINDS, Loading, Meter, useApp } from "./ui.jsx";

const SHOWN = 6;

const names = (rows) => rows.map((r) => `“${r.text}”`).join(", ");

function focusNote(row) {
  const notes = [];
  if (row.reasons.includes("diulang")) notes.push(`diulang ${row.repeats}× dalam ${row.readings} bacaan`);
  if (row.reasons.includes("belum_tepat") || row.right < row.readings) notes.push(`tepat ${row.right} dari ${row.readings}`);
  if (row.reasons.includes("lama"))
    notes.push(`berhenti rata-rata ${formatSeconds(row.average_pause_ms)} (wajar ≤ ${formatSeconds(row.budget_ms)})`);
  return [...new Set(notes)].join(", ");
}

function strengthNote(row) {
  const pause = row.average_pause_ms == null ? "" : `, jeda ${formatSeconds(row.average_pause_ms)}`;
  return `tepat ${row.right} dari ${row.readings}${pause}`;
}

/** Perubahan dibanding periode sebelumnya, dalam kalimat. */
function change(now, before, { unit, better, format }) {
  if (now == null) return "Belum ada latihan di periode ini.";
  if (before == null) return "Belum ada pembanding dari periode sebelumnya.";
  const diff = now - before;
  if (Math.abs(diff) < (unit === "poin" ? 3 : 150)) return "Stabil dibanding periode sebelumnya.";
  const improved = better === "naik" ? diff > 0 : diff < 0;
  const amount = format(Math.abs(diff));
  return `${improved ? "Membaik" : "Menurun"}: ${diff > 0 ? "naik" : "turun"} ${amount} dari periode sebelumnya.`;
}

/** Saran yang bisa langsung dilakukan orang tua, dari data rapor. */
function advice(report, stages, curriculum) {
  const tips = [];
  const repeated = report.focus.filter((r) => r.reasons.includes("diulang") || r.reasons.includes("belum_tepat"));
  const slow = report.focus.filter((r) => r.reasons.includes("lama") && !repeated.includes(r));
  if (repeated.length)
    tips.push(
      `Utamakan ${names(repeated.slice(0, 3))}. Bacakan contohnya, minta anak menirukan, lalu pakai dalam kata yang ia kenal. ` +
        "Di tahap 3 dan 4, latihan suku kata ulang di akhir sesi otomatis memakai bagian ini.",
    );
  if (slow.length)
    tips.push(
      `Anak sudah bisa ${names(slow.slice(0, 3))}, tetapi masih lama berhenti. Latih kecepatannya: tunjuk dan baca bersama beberapa kali sampai tanpa jeda.`,
    );
  if (report.focus.some((r) => r.kind === "huruf"))
    tips.push(`Masih ada huruf yang belum mantap (${names(report.focus.filter((r) => r.kind === "huruf").slice(0, 3))}). Ulang sebentar di tahap 1 sebelum latihan.`);
  const left = stages.filter((s) => s.status !== "terkunci" && s.pre_exam.length > 0);
  for (const s of left)
    tips.push(`Selesaikan pra ujian tahap ${s.number} (${curriculum.stages[s.number - 1].title.toLowerCase()}): masih ${s.pre_exam.length} materi.`);
  const { now, before } = report.accuracy;
  if (now != null && before != null && now < before - 3)
    tips.push("Ketepatan sedang menurun. Kurangi materi baru, ulang latihan yang sudah lulus, dan beri waktu istirahat bila anak lelah.");
  if (report.strengths.length)
    tips.push(`Puji anak untuk yang sudah dikuasai, misalnya ${names(report.strengths.slice(0, 3))}. Pujian menjaga semangat belajarnya.`);
  return tips;
}

function Rows({ rows, total, note, tone, empty }) {
  if (!rows.length) return <p>{empty}</p>;
  return (
    <>
      <ul className={`skill-list skill-${tone}`}>
        {rows.slice(0, SHOWN).map((r) => (
          <li key={`${r.kind}-${r.text}`}>
            <b>{r.text}</b>
            <span>
              <small className="skill-kind">{KINDS[r.kind]}</small>
              <small>{note(r)}</small>
            </span>
          </li>
        ))}
      </ul>
      {total > SHOWN && <p><small>Dan {total - SHOWN} lainnya.</small></p>}
    </>
  );
}

export default function SkillReport({ childId, child, stages }) {
  const { curriculum } = useApp();
  const { data: report, error, reload } = useRpc("getSkillReport", { child_id: childId });

  const current = stages.find((s) => s.status !== "lulus");
  const passed = stages.filter((s) => s.status === "lulus").length;
  const stage = current && curriculum.stages[current.number - 1];

  return (
    <section className="card full skill-report">
      <h2>Rapor kemampuan membaca {child.name}</h2>
      <div className="skill-stats">
        <div>
          <small>Sudah sejauh apa</small>
          {current ? (
            <>
              <strong>Tahap {current.number} dari {stages.length}</strong>
              <span>{stage.title}: {current.mastered} dari {current.total} materi lancar</span>
              <Meter value={current.mastered} total={current.total} label={`Materi lancar tahap ${current.number}`} />
            </>
          ) : (
            <>
              <strong>Semua tahap lulus</strong>
              <span>Saatnya membaca buku cerita bersama.</span>
            </>
          )}
          <small>{passed} dari {stages.length} tahap lulus</small>
        </div>
        {report && report.readings > 0 && (
          <>
            <div>
              <small>Ketepatan {report.trend_days} hari terakhir</small>
              <strong>{report.accuracy.now == null ? "–" : `${report.accuracy.now}%`}</strong>
              <span>bagian yang langsung dibaca tepat</span>
              <small>{change(report.accuracy.now, report.accuracy.before, { unit: "poin", better: "naik", format: (n) => `${n} poin` })}</small>
            </div>
            <div>
              <small>Jeda rata-rata per bagian</small>
              <strong>{report.pause_ms.now == null ? "–" : formatSeconds(report.pause_ms.now)}</strong>
              <span>sebelum suku kata atau kata dibaca tepat</span>
              <small>{change(report.pause_ms.now, report.pause_ms.before, { unit: "ms", better: "turun", format: formatSeconds })}</small>
            </div>
          </>
        )}
      </div>

      {error && <Failed error={error} retry={reload} />}
      {!report && !error && <Loading />}
      {report && report.readings === 0 && (
        <p>
          Kelebihan dan kekurangan anak muncul di sini setelah latihan memakai tanda ✓ (tepat) dan ↻ (diulang)
          pada setiap suku kata atau kata.
        </p>
      )}
      {report && report.readings > 0 && (
        <>
          <div className="skill-columns">
            <div>
              <h3><span aria-hidden="true">⭐</span> Kelebihan <small>({report.strength_count})</small></h3>
              <Rows
                rows={report.strengths}
                total={report.strength_count}
                note={strengthNote}
                tone="good"
                empty="Belum ada. Bagian disebut dikuasai setelah dibaca tepat tanpa diulang, sekurang-kurangnya 3 kali."
              />
            </div>
            <div>
              <h3><span aria-hidden="true">🎯</span> Perlu difokuskan <small>({report.focus_count})</small></h3>
              <Rows
                rows={report.focus}
                total={report.focus_count}
                note={focusNote}
                tone="focus"
                empty="Tidak ada. Semua bagian yang dilatih akhir-akhir ini dibaca tepat dan tidak terlalu lama."
              />
            </div>
          </div>
          <h3>Saran untuk orang tua</h3>
          <ol className="skill-advice">
            {advice(report, stages, curriculum).map((tip) => <li key={tip}>{tip}</li>)}
          </ol>
          <p>
            <small>
              Dihitung dari tanda ✓ dan ↻ di 5 bacaan terakhir tiap bagian, jadi yang sudah dikuasai akan pindah sendiri
              ke kelebihan. Jeda wajar adalah batas waktu materinya dibagi banyak suku kata atau katanya.
            </small>
          </p>
        </>
      )}
    </section>
  );
}
