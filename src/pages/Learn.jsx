import { Link, useOutletContext } from "react-router-dom";
import { Blocks, Meter, STATUS, useApp } from "../ui.jsx";

function examSummary(p) {
  if (p.status === "lulus") return `Lulus ujian, nilai terbaik ${p.exam_best}.`;
  if (p.ready_for_exam) return "Sudah siap ujian.";
  if (p.exam_count > 0) return `Belum lulus ujian, nilai terbaik ${p.exam_best}.`;
  return "Belum ujian.";
}

export default function Learn() {
  const { curriculum } = useApp();
  const { data } = useOutletContext();
  const { child, stages } = data;
  const next = curriculum.stages.find((_, i) => stages[i].status !== "lulus");

  return (
    <>
      <section className="hero">
        <div>
          <h1>{next ? `Ayo membaca, ${child.name}!` : `${child.name} sudah lulus semua tahap!`}</h1>
          <p>{next ? `Sekarang di tahap ${next.number}: ${next.title.toLowerCase()}.` : "Saatnya membaca buku cerita bersama."}</p>
          {next && <Link className="btn btn-main" to={`/anak/${child.id}/tahap/${next.number}`}>Lanjut belajar</Link>}
        </div>
        <Blocks text={(next ?? curriculum.stages[2]).example} />
      </section>
      <h2>Tahapan membaca</h2>
      <ol className="stages">
        {curriculum.stages.map((stage, i) => {
          const p = stages[i];
          const locked = p.status === "terkunci";
          const body = (
            <>
              <Blocks text={stage.example} />
              <div className="stage-body">
                <h3>{stage.number}. {stage.title}</h3>
                {locked ? (
                  <p>Terbuka setelah lulus ujian tahap {stage.number - 1}.</p>
                ) : (
                  <>
                    <p className="stage-about">{stage.description}</p>
                    <Meter value={p.mastered} total={p.total} label={`Materi lancar tahap ${stage.number}`} />
                    <small>{p.mastered} dari {p.total} lancar. {examSummary(p)}</small>
                  </>
                )}
                <span className={`status status-${p.status}`}>{STATUS[p.status]}</span>
              </div>
            </>
          );
          return (
            <li key={stage.number} className={`tone-${stage.number} stage-${p.status}`}>
              {locked ? (
                <div className="stage-card">{body}</div>
              ) : (
                <Link className="stage-card" to={`/anak/${child.id}/tahap/${stage.number}`}>{body}</Link>
              )}
              {!locked && p.pre_exam.length > 0 && (
                <Link className="btn btn-left" to={`/anak/${child.id}/perkembangan?tahap=${stage.number}`}>
                  <b className="count count-left">{p.pre_exam.length}</b> materi belum lulus
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
