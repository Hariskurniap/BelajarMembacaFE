import { Link, Navigate, useParams } from "react-router-dom";
import { useRpc } from "../rpc.js";
import ChoiceCards from "../ChoiceCards.jsx";
import { Stars, SUBJECTS, subjectTone, unitTone } from "../school.jsx";
import { Failed, Loading, Meter } from "../ui.jsx";

const EXAMPLES = { matematika: "1-2-3", bahasa: "a-b-c" };

/** Satu kelas: pilih Matematika atau Bahasa Indonesia. */
export default function Grade() {
  const { childId, grade } = useParams();
  const { data, error, reload } = useRpc("getSchool", { child_id: childId });
  if (error) return <Failed error={error} retry={reload} />;
  if (!data) return <Loading />;
  const found = data.grades.find((g) => String(g.grade) === grade);
  if (!found) return <Navigate to={`/anak/${childId}`} replace />;

  return (
    <>
      <h1>Kelas {grade}, mau belajar apa?</h1>
      <ChoiceCards
        choices={found.subjects.map((s) => ({
          to: `/anak/${childId}/kelas/${grade}/${s.id}`,
          title: s.title,
          example: EXAMPLES[s.id],
          tone: subjectTone(s.id),
          about: (
            <>
              <Meter value={s.passed} total={s.total} label={`Unit ${s.title} lulus`} />
              <small>{s.passed} dari {s.total} unit lulus</small>
            </>
          ),
        }))}
      />
      <p><Link to={`/kurikulum?kelas=${grade}`}>Dasar pelajaran ini: Kurikulum Merdeka</Link></p>
    </>
  );
}

function hint(unit) {
  if (unit.status === "lulus") return unit.goal;
  if (unit.can_test) return "Latihan selesai, sekarang boleh tes.";
  return unit.test_count ? "Sedikit lagi! Latihan dulu, lalu tes lagi." : unit.goal;
}

function UnitCard({ unit: u, base }) {
  return (
    <li className={`unit ${unitTone(u.number)} unit-${u.status}`}>
      <span className="unit-number" aria-hidden="true">{u.number}</span>
      <div>
        <h3>{u.title}</h3>
        {u.status === "terkunci" ? (
          <small>Terkunci. Terbuka setelah lulus unit {u.number - 1}.</small>
        ) : (
          <>
            {u.status === "lulus" && <Stars band={u.band} />}
            <small>{hint(u)}</small>
            <div className="actions">
              <Link className={`btn ${u.can_test ? "" : "btn-main"}`} to={`${base}/latihan/${u.number}`}>Latihan</Link>
              {u.can_test ? (
                <Link className={`btn ${u.status === "lulus" ? "" : "btn-main"}`} to={`${base}/tes/${u.number}`}>Tes</Link>
              ) : (
                <button className="btn" disabled>Tes</button>
              )}
            </div>
          </>
        )}
      </div>
    </li>
  );
}

function SemesterCard({ semester: s, base }) {
  return (
    <li className={`unit tone-1 unit-${s.can_test ? "terbuka" : "terkunci"}`}>
      <span className="unit-number" aria-hidden="true">🏆</span>
      <div>
        <h3>Tes semester {s.number}</h3>
        {s.can_test ? (
          <>
            {s.band && <Stars band={s.band} />}
            <small>20 soal campuran dari semua unit semester ini.</small>
            <div className="actions">
              <Link className={`btn ${s.test_count ? "" : "btn-main"}`} to={`${base}/semester/${s.number}`}>
                {s.test_count ? "Ulangi tes" : "Mulai tes"}
              </Link>
            </div>
          </>
        ) : (
          <small>Terkunci. Terbuka setelah unit {s.first_unit} sampai {s.last_unit} lulus.</small>
        )}
      </div>
    </li>
  );
}

/** Daftar unit satu mata pelajaran, dengan tes semester setelah unit terakhir semesternya. */
export function SchoolSubject() {
  const { childId, grade, subject } = useParams();
  const { data, error, reload } = useRpc("getSchoolSubject", { child_id: childId, grade, subject });
  if (error) return <Failed error={error} retry={error.status === 404 ? null : reload} />;
  if (!data) return <Loading />;
  const base = `/anak/${childId}/kelas/${grade}/${subject}`;

  return (
    <>
      <h1>{SUBJECTS[subject]} kelas {grade}</h1>
      <p><Link to={`/kurikulum?kelas=${grade}`}>Dasar pelajaran ini: Kurikulum Merdeka</Link></p>
      {data.semesters.map((s) => (
        <div key={s.number} className="semester">
          <h2>Semester {s.number}</h2>
          <ol className="units">
            {data.units.slice(s.first_unit - 1, s.last_unit).map((u) => <UnitCard key={u.number} unit={u} base={base} />)}
            <SemesterCard semester={s} base={base} />
          </ol>
        </div>
      ))}
    </>
  );
}
