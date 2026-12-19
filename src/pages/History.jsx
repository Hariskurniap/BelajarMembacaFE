import { useState } from "react";
import { useOutletContext, useParams } from "react-router-dom";
import Attempts from "../Attempts.jsx";
import Evaluation from "../Evaluation.jsx";
import NotPassed from "../NotPassed.jsx";
import Overlap from "../Overlap.jsx";
import ProgressTabs from "../ProgressTabs.jsx";
import ReadingTimes from "../ReadingTimes.jsx";
import SkillReport from "../SkillReport.jsx";
import { ItemChip, lessonTitle, STATUS, useApp } from "../ui.jsx";

export default function History() {
  const { childId } = useParams();
  const { curriculum } = useApp();
  const { data } = useOutletContext();
  const [stage, setStage] = useState("");

  return (
    <>
      <ProgressTabs childId={childId} />
      <h1>Perkembangan membaca {data.child.name}</h1>

      <div className="dash">
        <SkillReport childId={childId} child={data.child} stages={data.stages} />
        <NotPassed childId={childId} stages={data.stages} />
        <Evaluation childId={childId} />
        <ReadingTimes key={childId} child={data.child} />
        <Overlap key={`irisan-${childId}`} child={data.child} />

        <section className="card">
          <h2>Ringkasan tiap tahap</h2>
          <ul className="summary">
            {data.stages.map((s, i) => (
              <li key={s.number} className={`stage-${s.status}`}>
                <strong>{s.number}. {curriculum.stages[i].title}</strong>
                <span className={`status status-${s.status}`}>{STATUS[s.status]}</span>
                {s.status !== "terkunci" && (
                  <small>
                    {s.mastered} dari {s.total} materi lancar, {s.practice_count} kali latihan, {s.exam_count} kali ujian
                    {s.exam_best !== null && `, nilai ujian terbaik ${s.exam_best}`}.
                  </small>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="card full">
          <div className="section-head">
            <h2>Riwayat latihan dan ujian</h2>
            <label className="inline">
              Tampilkan
              <select value={stage} onChange={(e) => setStage(e.target.value)}>
                <option value="">Semua tahap</option>
                {curriculum.stages.map((s) => <option key={s.number} value={s.number}>Tahap {s.number}</option>)}
              </select>
            </label>
          </div>
          <Attempts
            key={`${childId}-${stage}`}
            method="listAttempts"
            params={{ child_id: childId, ...(stage && { stage }) }}
            passScore={curriculum.pass_score}
            titleOf={(a) => `Tahap ${a.stage}: ${lessonTitle(curriculum.stages.find((s) => s.number === a.stage), a)}`}
            renderItem={(i, a) => <ItemChip {...i} slowMs={data.stages.find((s) => s.number === a.stage)?.slow_ms} />}
          />
        </section>
      </div>
    </>
  );
}
