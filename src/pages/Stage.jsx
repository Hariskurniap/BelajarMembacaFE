import { Link, Navigate, useOutletContext, useParams } from "react-router-dom";
import { Blocks, ItemChip, RESULTS, useApp } from "../ui.jsx";

export default function Stage() {
  const { childId, number } = useParams();
  const { curriculum } = useApp();
  const { data } = useOutletContext();

  const stage = curriculum.stages.find((s) => s.number === Number(number));
  const p = data.stages.find((s) => s.number === Number(number));
  if (!stage || p.status === "terkunci") return <Navigate to={`/anak/${childId}`} replace />;

  const passed = p.status === "lulus";
  const locked = p.pre_exam.length > 0; // ujian menunggu pra ujian lulus
  const practiced = Object.keys(p.results).length > 0;

  let advice = `Baru ${p.mastered} dari ${p.total} materi yang lancar. Sebaiknya latihan dulu.`;
  if (locked) advice = `Terkunci. Luluskan dulu pra ujian, masih ada ${p.pre_exam.length} materi.`;
  else if (passed) advice = `Sudah lulus dengan nilai terbaik ${p.exam_best}.`;
  else if (p.ready_for_exam) advice = "Latihannya sudah cukup. Siap ujian!";

  return (
    <>
      <section className={`hero tone-${stage.number}`}>
        <div>
          <h1>Tahap {stage.number}: {stage.title}</h1>
          <p><strong>Cara mendampingi.</strong> {stage.tip}</p>
        </div>
        <Blocks text={stage.example} />
      </section>

      <h2>Latihan</h2>
      <p className="legend">
        {Object.entries(RESULTS).map(([key, r]) => (
          <span key={key}><b className={`mark-${key}`} aria-hidden="true">{r.mark}</b> {r.label}</span>
        ))}
      </p>
      <ul className="lessons">
        {stage.lessons.map((lesson) => (
          <li key={lesson.id}>
            <div className="lesson-head">
              <h3>{lesson.title}</h3>
              <Link className="btn" to={`latihan/${lesson.id}`} aria-label={`Mulai latihan ${lesson.title}`}>Mulai latihan</Link>
            </div>
            <ul className="chips">
              {lesson.items.map((item) => <ItemChip key={item} text={item} result={p.results[item]} />)}
            </ul>
          </li>
        ))}
      </ul>

      <div className="dash">
        <section className="exam-box card">
          <div className="section-head">
            <h2>Pra ujian</h2>
            {practiced && (
              <span className={`status ${locked ? "status-gagal" : "status-lulus"}`}>{locked ? "Belum lulus" : "Lulus"}</span>
            )}
          </div>
          {locked ? (
            <>
              <p>
                Wajib lulus sebelum ujian. Semua materi ini harus dibaca lancar, tanpa diulang, paling
                lama {p.slow_ms / 1000} detik.
              </p>
              <ul className="chips">{p.pre_exam.map((i) => <ItemChip key={i.text} {...i} slowMs={p.slow_ms} />)}</ul>
              <Link className="btn btn-main" to="latihan/pra-ujian">Mulai pra ujian</Link>
            </>
          ) : (
            <>
              <p>
                {practiced ? "Tidak ada materi yang tertinggal. " : "Belum ada isinya. "}
                Materi yang belum lancar, diulang, atau dibaca lebih dari {p.slow_ms / 1000} detik akan
                muncul di sini dan wajib lulus sebelum ujian.
              </p>
              {practiced && <Link className="btn" to="latihan/pra-ujian">Ulangi pra ujian</Link>}
            </>
          )}
        </section>

        <section className="exam-box card">
          <h2>Ujian tahap {stage.number}</h2>
          <p>
            {stage.exam_size} soal, dibaca anak tanpa dibantu. Yang paling lama dibaca didahulukan,
            lalu yang sering diulang atau pernah belum lancar, sisanya acak. Lancar bernilai penuh, kurang lancar setengah.
            Lulus bila nilainya minimal {curriculum.pass_score}.
          </p>
          <p><strong>{advice}</strong></p>
          {locked ? (
            <button className="btn" disabled>{p.exam_count ? "Ujian lagi" : "Mulai ujian"}</button>
          ) : (
            <Link className={`btn ${p.ready_for_exam && !passed ? "btn-main" : ""}`} to="ujian">
              {p.exam_count ? "Ujian lagi" : "Mulai ujian"}
            </Link>
          )}
        </section>
      </div>
    </>
  );
}
