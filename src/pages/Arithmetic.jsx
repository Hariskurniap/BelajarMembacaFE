import { Link, Navigate, useParams } from "react-router-dom";
import { useRpc } from "../rpc.js";
import { neighbours, numberWord, problemBlocks, sessionPath, Stacked, TenBlocks, toneOf, usesTens } from "../arithmetic.jsx";
import ChoiceCards from "../ChoiceCards.jsx";
import { Blocks, Failed, Loading, Meter, STATUS } from "../ui.jsx";

const exampleOf = (topic, [a, b]) => problemBlocks(topic.id, { a, b });

/** Pilih jenis hitungannya dulu: penjumlahan atau pengurangan. */
export default function Arithmetic() {
  const { childId } = useParams();
  const { data, error, reload } = useRpc("getArithmetic", { child_id: childId });
  if (error) return <Failed error={error} retry={reload} />;
  if (!data) return <Loading />;

  return (
    <>
      <h1>Mau berhitung apa?</h1>
      <ChoiceCards
        choices={data.topics.map((topic) => {
          const passed = topic.stages.filter((s) => s.status === "lulus").length;
          return {
            to: `/anak/${childId}/aritmatika/${topic.id}`,
            title: topic.title,
            example: exampleOf(topic, topic.stages[0].example),
            tone: toneOf(topic.id, 1),
            about: (
              <>
                <Meter value={passed} total={topic.stages.length} label={`Tahap ${topic.title.toLowerCase()} lulus`} />
                <small>{passed} dari {topic.stages.length} tahap lulus</small>
              </>
            ),
          };
        })}
      />
    </>
  );
}

function summary(s) {
  if (s.status === "lulus") return "Ujiannya sudah lulus.";
  if (s.unfinished.length) return `${s.unfinished.length} soal masih salah atau terlalu lama. Latihan dulu sebelum ujian.`;
  if (s.exam_count) return "Ujian terakhir belum lulus, wajib diulang.";
  return s.can_exam ? "Sudah boleh ujian." : "Ujian terbuka setelah latihan.";
}

/** Contoh kecil tiap bentuk soal, di kepala kartu bagian. */
function exampleText(topic, unit) {
  const [a, b] = unit.example;
  const sign = topic === "penjumlahan" ? "+" : "−";
  if (unit.form === "nama") return numberWord(a);
  if (unit.form === "hitung") return a > 10 ? `🍎 × ${a}` : "🍎🍎🍎";
  if (unit.form === "urutan") return neighbours(a).join(", ");
  if (unit.form === "gambar") return "🍎🍎 + 🍎";
  if (unit.form === "cerita") return "📖 🍎";
  if (unit.form === "kanan" || unit.form === "kiri") return `? ${sign} ${b} = ${topic === "penjumlahan" ? a + b : a - b}`;
  return `${a} ${sign} ${b}`;
}

/** Tombol latihan dan ujian. Yang perlu dikerjakan sekarang dibuat menonjol. */
function Actions({ childId, topic, unit }) {
  if (unit.status === "terkunci") return null;
  const to = (kind) => sessionPath(childId, topic, unit.number, unit.section, kind);
  return (
    <div className="actions">
      <Link className={`btn ${unit.can_exam ? "" : "btn-main"}`} to={to("latihan")}>Latihan</Link>
      {unit.can_exam ? (
        <Link className={`btn ${unit.status === "lulus" ? "" : "btn-main"}`} to={to("ujian")}>Ujian</Link>
      ) : (
        <button className="btn" disabled>Ujian</button>
      )}
    </div>
  );
}

/** Satu kartu yang bisa dikerjakan: satu bagian, atau tahapnya sendiri bila tidak dibagi. */
function Part({ childId, topic, unit, mark, title, locked }) {
  return (
    <li className={`part-${unit.status}`}>
      <div className="part-head" aria-hidden="true">
        <span className="part-mark">{unit.status === "lulus" ? "✓" : unit.status === "terkunci" ? "🔒" : mark}</span>
        {unit.form === "bersusun" ? (
          <Stacked topic={topic} a={unit.example[0]} b={unit.example[1]} small />
        ) : unit.form === "gambar" && usesTens({ a: unit.example[0], b: unit.example[1] }) ? (
          <span className="part-example">
            <TenBlocks n={unit.example[0]} small /> + <TenBlocks n={unit.example[1]} small />
          </span>
        ) : (
          <span className="part-example">{exampleText(topic, unit)}</span>
        )}
      </div>
      <div className="part-body">
        <div className="part-title">
          <h3>{title}</h3>
          <span className={`status status-${unit.status}`}>{STATUS[unit.status]}</span>
        </div>
        {unit.status === "terkunci" ? (
          <p className="part-note">{locked}</p>
        ) : (
          <>
            <Meter value={unit.mastered} total={unit.total} label={`Soal dikuasai, ${title}`} />
            <p className="part-note">
              <strong>{unit.mastered} dari {unit.total}</strong> soal dikuasai · batas {unit.slow_ms / 1000} detik
              <br />{summary(unit)}
            </p>
          </>
        )}
        <Actions childId={childId} topic={topic} unit={unit} />
      </div>
    </li>
  );
}

/** Tahapan satu jenis hitungan. Tiap tahap dibuka dulu, lalu latihan dan ujiannya ada di dalam. */
export function ArithmeticTopic() {
  const { childId, topic: id } = useParams();
  const { data, error, reload } = useRpc("getArithmetic", { child_id: childId });
  if (error) return <Failed error={error} retry={reload} />;
  if (!data) return <Loading />;
  const topic = data.topics.find((t) => t.id === id);
  if (!topic) return <Navigate to={`/anak/${childId}/aritmatika`} replace />;

  return (
    <>
      <h1>{topic.title}</h1>
      <p>Pilih tahapnya. Latihan dan ujian ada di dalam tiap tahap.</p>
      <ol className="stages">
        {topic.stages.map((s) => {
          const locked = s.status === "terkunci";
          const passed = s.sections?.filter((p) => p.status === "lulus").length;
          const body = (
            <>
              <Blocks text={exampleOf(topic, s.example)} />
              <div className="stage-body">
                <h2>{s.number}. {s.title}</h2>
                {locked ? (
                  <p>Terbuka setelah lulus ujian tahap {s.number - 1}.</p>
                ) : s.sections ? (
                  <>
                    <Meter value={passed} total={s.sections.length} label={`Bagian lulus, tahap ${s.number}`} />
                    <small>{passed} dari {s.sections.length} bagian lulus: {s.sections.map((p) => p.title.toLowerCase()).join(", ")}.</small>
                  </>
                ) : (
                  <>
                    <Meter value={s.mastered} total={s.total} label={`Soal dikuasai, tahap ${s.number}`} />
                    <small>{s.mastered} dari {s.total} soal dikuasai. {summary(s)}</small>
                  </>
                )}
                <span className={`status status-${s.status}`}>{STATUS[s.status]}</span>
              </div>
            </>
          );
          return (
            <li key={s.number} className={`${toneOf(topic.id, s.number)} stage-${s.status}`}>
              {locked ? (
                <div className="stage-card">{body}</div>
              ) : (
                <Link className="stage-card" to={`/anak/${childId}/aritmatika/${topic.id}/${s.number}`}>{body}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** Isi satu tahap: bagian-bagiannya, atau latihan dan ujian tahap itu bila tidak dibagi. */
export function ArithmeticStage() {
  const { childId, topic: id, number } = useParams();
  const { data, error, reload } = useRpc("getArithmetic", { child_id: childId });
  if (error) return <Failed error={error} retry={reload} />;
  if (!data) return <Loading />;
  const topic = data.topics.find((t) => t.id === id);
  const stage = topic?.stages.find((s) => s.number === Number(number));
  if (!stage || stage.status === "terkunci") return <Navigate to={`/anak/${childId}/aritmatika/${id ?? ""}`} replace />;

  return (
    <>
      <section className={`hero ${toneOf(topic.id, stage.number)}`}>
        <div>
          <h1>Tahap {stage.number}: {stage.title}</h1>
          <p>
            {stage.sections
              ? `Ada ${stage.sections.length} bagian, dikerjakan berurutan. Bagian berikutnya terbuka setelah ujian bagian sebelumnya lulus. `
              : ""}
            Di latihan, yang salah atau melewati batas waktu ditanyakan lagi. Ujian lulus bila semua jawabannya benar.
          </p>
        </div>
        <Blocks text={exampleOf(topic, stage.example)} />
      </section>
      <h2>{stage.sections ? "Pilih bagian" : "Latihan dan ujian"}</h2>
      <ol className={`parts ${toneOf(topic.id, stage.number)} ${stage.sections ? "" : "single-part"}`}>
        {stage.sections ? (
          stage.sections.map((p) => (
            <Part
              key={p.section}
              childId={childId}
              topic={topic.id}
              unit={p}
              mark={p.section}
              title={p.title}
              locked={`Terbuka setelah lulus ujian bagian ${p.section - 1}.`}
            />
          ))
        ) : (
          <Part childId={childId} topic={topic.id} unit={stage} mark={stage.number} title={stage.title} />
        )}
      </ol>
    </>
  );
}
