import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { formatSeconds, repeatsText, RESULTS } from "./ui.jsx";

const ROWS = 5;

/** Materi yang belum lulus di tiap tahap: belum lancar, diulang, atau melewati batas waktu. */
export default function NotPassed({ childId, stages }) {
  const [params, setParams] = useSearchParams();
  const [all, setAll] = useState(false);
  const open = stages.filter((s) => s.status !== "terkunci");
  const stage =
    open.find((s) => s.number === Number(params.get("tahap"))) ?? open.find((s) => s.pre_exam.length) ?? open[0];
  const items = stage.pre_exam;
  const unread = stage.total - Object.keys(stage.results).length;
  const notFluent = items.filter((i) => i.result !== "lancar").length;
  const slow = items.filter((i) => i.duration_ms > stage.slow_ms).length;

  const choose = (number) => {
    setAll(false);
    setParams({ tahap: number }, { replace: true, preventScrollReset: true });
  };
  return (
    <section className="card full">
      <h2>Materi yang belum lulus</h2>
      <div className="kinds" role="group" aria-label="Pilih tahap">
        {open.map((s) => (
          <button key={s.number} aria-pressed={s === stage} onClick={() => choose(s.number)}>
            Tahap {s.number}
            <b className={s.pre_exam.length ? "count count-left" : "count"}>
              {s.pre_exam.length || "✓"}
              <span className="sr-only">{s.pre_exam.length ? " materi belum lulus" : " tidak ada yang tertinggal"}</span>
            </b>
          </button>
        ))}
      </div>
      {items.length > 0 ? (
        <>
          <p>
            <strong>{items.length} materi belum lulus:</strong> {notFluent} belum lancar, {slow} melewati
            batas {stage.slow_ms / 1000} detik.
          </p>
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Materi</th>
                <th scope="col">Nilai</th>
                <th scope="col">Diulang</th>
                <th scope="col">Detik</th>
              </tr>
            </thead>
            <tbody>
              {items.slice(0, all ? undefined : ROWS).map((i) => (
                <tr key={i.text}>
                  <th scope="row">{i.text}</th>
                  <td className={`mark-${i.result}`}><span aria-hidden="true">{RESULTS[i.result].mark}</span> {RESULTS[i.result].label}</td>
                  <td>{repeatsText(i.text, i.repeats) || "–"}</td>
                  <td className={i.duration_ms > stage.slow_ms ? "slow" : ""}>
                    {i.duration_ms == null ? "–" : formatSeconds(i.duration_ms).replace(" detik", "")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p>{unread === stage.total ? "Belum ada materi yang dilatih di tahap ini." : "Semua materi yang sudah dibaca di tahap ini lulus."}</p>
      )}
      {unread > 0 && <p><small>{unread} dari {stage.total} materi belum pernah dibaca.</small></p>}
      <div className="actions">
        {items.length > 0 && (
          <Link className="btn btn-main" to={`/anak/${childId}/tahap/${stage.number}/latihan/pra-ujian`}>Latih {items.length} materi ini</Link>
        )}
        {items.length > ROWS && (
          <button className="btn" onClick={() => setAll(!all)}>{all ? "Tampilkan sedikit" : "Tampilkan semua"}</button>
        )}
        <Link className="btn" to={`/anak/${childId}/tahap/${stage.number}`}>Buka tahap {stage.number}</Link>
      </div>
    </section>
  );
}
