import { Link, useOutletContext, useParams, useSearchParams } from "react-router-dom";
import { useRpc } from "../rpc.js";
import Attempts from "../Attempts.jsx";
import ProgressTabs from "../ProgressTabs.jsx";
import { Band, BANDS, GRADES, MistakeList, SUBJECTS } from "../school.jsx";
import { Failed, formatSeconds, Loading, STATUS } from "../ui.jsx";

const PASS_SCORE = 70; // sama dengan PASS_SCORE di BE/app/school.py

/** Nilai, bagian yang lemah, dan kesalahan pelajaran SD, untuk orang tua. */
export default function SchoolProgress() {
  const { childId } = useParams();
  const { child } = useOutletContext().data;
  const [query, setQuery] = useSearchParams();
  const grade = GRADES.find((g) => String(g) === query.get("kelas")) ?? 1;
  const subject = query.get("mapel") === "bahasa" ? "bahasa" : "matematika";
  const { data, error, reload } = useRpc("getSchoolSubject", { child_id: childId, grade, subject });
  const open = (kelas, mapel) => setQuery({ kelas, mapel }, { replace: true, preventScrollReset: true });

  return (
    <>
      <ProgressTabs childId={childId} />
      <h1>Perkembangan kelas 1–3 {child.name}</h1>
      <p><Link to={`/kurikulum?kelas=${grade}`}>Dasar pelajaran ini: Kurikulum Merdeka</Link></p>
      <div className="pickers">
        <div className="kinds" role="group" aria-label="Kelas">
          {GRADES.map((g) => <button key={g} aria-pressed={g === grade} onClick={() => open(g, subject)}>Kelas {g}</button>)}
        </div>
        <div className="kinds" role="group" aria-label="Mata pelajaran">
          {Object.entries(SUBJECTS).map(([id, title]) => (
            <button key={id} aria-pressed={id === subject} onClick={() => open(grade, id)}>{title}</button>
          ))}
        </div>
      </div>
      {error && <Failed error={error} retry={reload} />}
      {!data && !error && <Loading />}
      {data && (
        <div className="dash">
          <Weak units={data.units} base={`/anak/${childId}/kelas/${grade}/${subject}`} />
          <Semesters semesters={data.semesters} />
          <Units units={data.units} />
          <section className="card">
            <h2>Kesalahan terbaru</h2>
            {data.mistakes.length ? (
              <MistakeList items={data.mistakes} unitTitle={(n) => `Unit ${n}: ${data.units[n - 1].title}`} />
            ) : (
              <p>Belum ada jawaban yang salah.</p>
            )}
          </section>
          <section className="card full">
            <h2>Riwayat {SUBJECTS[subject]} kelas {grade}</h2>
            <Attempts
              key={`${childId}-${grade}-${subject}`}
              method="listSchoolAttempts"
              params={{ child_id: childId, grade, subject }}
              passScore={PASS_SCORE}
              testName="Tes"
              titleOf={(a) =>
                a.kind === "semester" ? `Tes semester ${a.number}` : `Unit ${a.number}: ${a.kind === "tes" ? "Tes" : "Latihan"}`}
              renderItem={(i) => <SchoolChip {...i} />}
            />
          </section>
        </div>
      )}
    </>
  );
}

function SchoolChip({ prompt, answer, right_answer, duration_ms }) {
  const right = answer === right_answer;
  return (
    <li className={`chip chip-${right ? "lancar" : "belum"}`}>
      <span>{prompt} <b>{answer}</b></span>
      <b aria-hidden="true">{right ? "✓" : "✕"}</b>
      <span className="sr-only">{right ? ": benar" : ": salah"}</span>
      {!right && <small>harusnya {right_answer}</small>}
      <small><span className="sr-only">, dijawab dalam </span>{formatSeconds(duration_ms)}</small>
    </li>
  );
}

function Weak({ units, base }) {
  const weak = units.filter((u) => u.skills.some((s) => s.weak));
  return (
    <section className="card">
      <h2>Yang masih lemah</h2>
      {weak.map((u) => (
        <div key={u.number} className="lack">
          <p><strong>Unit {u.number}: {u.title}</strong></p>
          <ul className="chips">
            {u.skills.filter((s) => s.weak).map((s) => (
              <li key={s.title} className="chip chip-belum">{s.title} <small>benar {s.right} dari {s.total}</small></li>
            ))}
          </ul>
          <Link className="btn" to={`${base}/latihan/${u.number}`}>Latih sekarang</Link>
        </div>
      ))}
      {!weak.length && <p>Belum ada bagian yang lemah.</p>}
      <p><small>Yang dilihat 10 jawaban terakhir tiap bagian. Disebut lemah bila yang benar kurang dari {PASS_SCORE}%, setelah ada paling sedikit 3 jawaban.</small></p>
    </section>
  );
}

function Semesters({ semesters }) {
  return (
    <section className="card">
      <h2>Nilai semester</h2>
      <ul className="summary">
        {semesters.map((s) => (
          <li key={s.number}>
            <strong>Semester {s.number}</strong>
            {s.score === null ? <span className="status status-terkunci">Belum ada nilai</span> : <Band band={s.band} score={s.score} />}
            <small>
              {s.score !== null
                ? `Tes semester terbaik ${s.test_score}. ${BANDS[s.band][1]}`
                : s.can_test
                  ? "Semua unitnya lulus, tinggal mengerjakan tes semester."
                  : `Muncul setelah unit ${s.first_unit} sampai ${s.last_unit} lulus dan tes semester dikerjakan.`}
            </small>
          </li>
        ))}
      </ul>
      <p><small>70% dari rata-rata tes unit ditambah 30% dari tes semester. Yang dihitung selalu nilai terbaik.</small></p>
    </section>
  );
}

function Units({ units }) {
  return (
    <section className="card">
      <h2>Nilai tes tiap unit</h2>
      <ul className="summary">
        {units.map((u) => (
          <li key={u.number} className={`stage-${u.status}`}>
            <strong>{u.number}. {u.title}</strong>
            {u.band ? <Band band={u.band} score={u.score} /> : <span className={`status status-${u.status}`}>{STATUS[u.status]}</span>}
            {u.status !== "terkunci" && (
              <small>
                {u.practice_count} kali latihan, {u.test_count} kali tes. {u.band && BANDS[u.band][1]}
                <br />Di rumah: {u.tip}
              </small>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
