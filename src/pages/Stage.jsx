import { Link, Navigate, useOutletContext, useParams } from "react-router-dom";
import { Blocks, ItemChip, RESULTS, useApp } from "../ui.jsx";

export default function Stage() {
  const { childId, number } = useParams();
  const { curriculum } = useApp();
  const { data } = useOutletContext();

  const stage = curriculum.stages.find((s) => s.number === Number(number));
  const p = data.stages.find((s) => s.number === Number(number));
  if (!stage || p.status === "terkunci") return <Navigate to={`/anak/${childId}/membaca`} replace />;

  const passed = p.status === "lulus";
  const locked = p.pre_exam.length > 0; // ujian menunggu pra ujian lulus
  const practiced = Object.keys(p.results).length > 0;

  let advice = `Baru ${p.mastered} dari ${p.total} materi yang lancar. Sebaiknya latihan dulu.`;
  if (locked) advice = `Terkunci. Luluskan dulu pra ujian, masih ada ${p.pre_exam.length} materi.`;
  else if (passed) advice = `Sudah lulus dengan nilai terbaik ${p.exam_best}.`;
  else if (p.exam_count) advice = "Ujian terakhir belum lulus. Wajib diulang.";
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
      {stage.number >= curriculum.warm_up_from && (
        <p>
          {stage.lessons.some((l) => l.parts)
            ? "Setiap latihan dibuka dengan pemanasan singkat: satu contoh kata berimbuhan, lalu kata dasar dari soal yang akan muncul beserta imbuhannya, supaya anak bisa membayangkan soalnya. Tidak dinilai."
            : "Setiap latihan dibuka dengan pemanasan singkat: huruf dan suku kata yang sering diulang atau lama dibaca. Tidak dinilai."}
        </p>
      )}
      <p className="legend">
        {Object.entries(RESULTS).map(([key, r]) => (
          <span key={key}><b className={`mark-${key}`} aria-hidden="true">{r.mark}</b> {r.label}</span>
        ))}
      </p>
      <LessonList lessons={stage.lessons} p={p} />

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
            lalu yang sering diulang atau pernah belum lancar, sisanya acak. Semua soal harus lancar
            tanpa diulang. Satu saja kurang lancar, diulang, atau belum bisa, ujiannya gagal dan wajib diulang.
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

function LessonCards({ lessons, p }) {
  return (
    <ul className="lessons">
      {lessons.map((lesson) => (
        <li key={lesson.id}>
          <div className="lesson-head">
            <h3>{lesson.title}</h3>
            {p.passed_lessons.includes(lesson.id) && <span className="status status-lulus">Lulus</span>}
            <Link className="btn" to={`latihan/${lesson.id}`} aria-label={`Mulai latihan ${lesson.title}`}>Mulai latihan</Link>
          </div>
          <ul className="chips">
            {lesson.items.map((item) => <ItemChip key={item} text={item} result={p.results[item]} />)}
          </ul>
        </li>
      ))}
    </ul>
  );
}

/** Bagian yang punya kelompok (misalnya per vokal) dilipat, supaya halamannya tidak panjang. */
function LessonList({ lessons, p }) {
  if (!lessons.some((l) => l.section)) return <LessonCards lessons={lessons} p={p} />;
  const sections = [];
  for (const lesson of lessons) {
    const last = sections.at(-1);
    if (last?.name === lesson.section) last.lessons.push(lesson);
    else sections.push({ name: lesson.section, lessons: [lesson] });
  }
  const open = sections.find((s) => s.lessons.some((l) => !p.passed_lessons.includes(l.id)))?.name;
  return (
    <div className="sections">
      {sections.map(({ name, lessons }) => {
        const passed = lessons.filter((l) => p.passed_lessons.includes(l.id)).length;
        const items = lessons.flatMap((l) => l.items);
        const fluent = items.filter((i) => p.results[i] === "lancar").length;
        return (
          <details key={name} open={name === open}>
            <summary>
              <h3>{name}</h3>
              <span className="section-count">
                {passed} dari {lessons.length} latihan lulus · {fluent} dari {items.length} lancar
              </span>
            </summary>
            <LessonCards lessons={lessons} p={p} />
          </details>
        );
      })}
    </div>
  );
}
