import { useSearchParams } from "react-router-dom";
import { useRpc } from "../rpc.js";
import { GRADES, subjectTone } from "../school.jsx";
import { Failed, Loading } from "../ui.jsx";

/** Tautan ke situs resmi, dibuka di tab baru supaya halaman belajar tidak hilang. */
function Official({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}<span className="sr-only"> (buka tab baru)</span>
    </a>
  );
}

/** Untuk orang tua: kurikulum, aturan, dan buku yang menjadi dasar pelajaran kelas 1-3. */
export default function Curriculum() {
  const { data, error, reload } = useRpc("getSchoolCurriculum", {});
  const [query, setQuery] = useSearchParams();
  const chosen = GRADES.find((g) => String(g) === query.get("kelas")) ?? 1;
  if (error) return <Failed error={error} retry={reload} />;
  if (!data) return <Loading />;
  const grade = data.grades.find((g) => g.grade === chosen);

  return (
    <>
      <h1>Dasar pelajaran kelas 1–3</h1>
      <div className="hero">
        <div>
          <h2>{data.name}</h2>
          <p>
            Kurikulum nasional yang ditetapkan pemerintah untuk SD. Tujuan belajarnya mengacu pada Capaian Pembelajaran
            resmi, dan urutan unitnya mengikuti bab buku siswa dari Kementerian Pendidikan.
          </p>
        </div>
      </div>

      <div className="kinds" role="group" aria-label="Kelas">
        {GRADES.map((g) => (
          <button key={g} aria-pressed={g === chosen} onClick={() => setQuery({ kelas: g }, { replace: true, preventScrollReset: true })}>
            Kelas {g}
          </button>
        ))}
      </div>
      <p>
        Kelas {grade.grade} termasuk <strong>Fase {grade.phase}</strong>, yaitu tahap belajar untuk {grade.phase_grades}.
        {grade.grade === 3 && " Jadi sebagian capaiannya baru dituntaskan di kelas 4."}
      </p>
      <div className="dash">
        {grade.subjects.map((s) => <Subject key={`${grade.grade}-${s.id}`} subject={s} phase={grade.phase} />)}
        <section className="card">
          <h2>Aturan resminya</h2>
          <ul className="summary">
            {data.rules.map((r) => (
              <li key={r.url}>
                <strong><Official href={r.url}>{r.title}</Official></strong>
                <small>{r.about}</small>
              </li>
            ))}
          </ul>
          <p><small>Terakhir dicocokkan dengan sumber resmi pada {data.checked}.</small></p>
        </section>
        <section className="card">
          <h2>Yang perlu diketahui</h2>
          <ul className="bullets">
            <li>Soal, bacaan, dan penjelasannya dibuat untuk aplikasi ini, bukan disalin dari buku. Aplikasi ini juga bukan produk Kementerian dan belum dinilai olehnya.</li>
            <li>Batas lulus 70, pembagian nilai semester, dan sebutan Mahir sampai Perlu bimbingan adalah aturan aplikasi, bukan ketentuan pemerintah.</li>
            <li>Semua soal berbentuk pilihan. Menyimak, berbicara langsung, menulis tangan, dan praktik memakai benda belum dinilai, jadi tetap perlu dilatih di rumah dan di sekolah.</li>
            <li>Menu Membaca dan Aritmatika adalah latihan dasar dengan tahapan sendiri, di luar unit kelas 1–3.</li>
          </ul>
        </section>
      </div>
    </>
  );
}

function Subject({ subject: s, phase }) {
  return (
    <section className={`card basis ${subjectTone(s.id)}`}>
      <h2>{s.title}</h2>
      <div className="basis-book">
        <small>Buku siswa yang diikuti</small>
        <strong>{s.book.title}</strong>
        <span>{s.book.detail}. <Official href={s.book.url}>{s.book.link}</Official></span>
        {s.book.note && <small>{s.book.note}</small>}
      </div>
      <h3>Unit dan bab bukunya</h3>
      <ol className="summary">
        {s.units.map((u) => (
          <li key={u.number}>
            <strong>{u.number}. {u.title}</strong>
            <small>Bab {u.number} di buku: “{u.chapter}” Tujuan: anak dapat {u.goal}.</small>
            <ul className="chips" aria-label="Elemen capaian">
              {u.elements.map((e) => <li key={e} className="chip"><small>{e}</small></li>)}
            </ul>
          </li>
        ))}
      </ol>
      <h3>Capaian Pembelajaran Fase {phase}</h3>
      <p><small>Kemampuan yang dituju pada akhir Fase {phase}, dikutip dari keputusan resminya. Ketuk untuk membaca.</small></p>
      <div className="outcomes">
        {s.outcomes.map((o) => (
          <details key={o.element}>
            <summary>
              {o.element}
              <span className={`status status-${o.trained ? "lulus" : "terkunci"}`}>{o.trained ? "Dilatih sebagian" : "Belum dilatih"}</span>
            </summary>
            <p>{o.text}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
