import { Fragment, useEffect, useState } from "react";
import { useOutletContext, useParams } from "react-router-dom";
import { api } from "../api.js";
import Evaluation from "../Evaluation.jsx";
import NotPassed from "../NotPassed.jsx";
import Overlap from "../Overlap.jsx";
import ProgressTabs from "../ProgressTabs.jsx";
import ReadingTimes from "../ReadingTimes.jsx";
import ScoreChart from "../ScoreChart.jsx";
import { Failed, formatDate, ItemChip, lessonTitle, Loading, STATUS, useApp } from "../ui.jsx";

const PAGE = 30; // sesi per permintaan ke server
const ROWS = 10; // baris tabel per halaman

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
          <Attempts key={`${childId}-${stage}`} childId={childId} stage={stage} stages={data.stages} />
        </section>
      </div>
    </>
  );
}

function Attempts({ childId, stage, stages }) {
  const { curriculum } = useApp();
  const [attempts, setAttempts] = useState(null);
  const [more, setMore] = useState(false);
  const [start, setStart] = useState(0);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const load = async (before) => {
    setBusy(true);
    setError(null);
    const query = new URLSearchParams({ limit: PAGE });
    if (stage) query.set("stage", stage);
    if (before) query.set("before", before);
    try {
      const page = await api(`/children/${childId}/attempts?${query}`);
      setAttempts((old) => (before ? [...old, ...page] : page));
      setMore(page.length === PAGE);
      return page.length;
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  if (!attempts) return error ? <Failed error={error} retry={() => load()} /> : <Loading />;
  if (!attempts.length)
    return <p>Belum ada riwayat. Hasil akan muncul di sini setelah latihan atau ujian disimpan.</p>;

  const hasNext = more || start + ROWS < attempts.length;
  const go = async (to) => {
    if (to >= attempts.length && !(await load(attempts.at(-1).id))) return;
    setStart(to);
    setOpen(null);
  };
  const titleOf = (a) =>
    `Tahap ${a.stage}: ${lessonTitle(curriculum.stages.find((s) => s.number === a.stage), a)}`;
  return (
    <>
      <ScoreChart
        passScore={curriculum.pass_score}
        points={attempts
          .slice(0, PAGE)
          .reverse()
          .map((a) => ({ id: a.id, kind: a.kind, score: a.score, title: titleOf(a), date: formatDate(a.created_at) }))}
      />
      <table className="table attempts">
        <thead>
          <tr>
            <th scope="col">Sesi</th>
            <th scope="col">Nilai</th>
            <th scope="col"><span className="sr-only">Rincian</span></th>
          </tr>
        </thead>
        <tbody>
          {attempts.slice(start, start + ROWS).map((a) => (
            <Fragment key={a.id}>
              <tr>
                <th scope="row">
                  {titleOf(a)}
                  <small>{formatDate(a.created_at)}{a.note && ", ada catatan"}</small>
                </th>
                <td>
                  <b>{a.score}</b>
                  {a.kind === "ujian" && <small>{a.passed ? "Lulus" : "Belum lulus"}</small>}
                </td>
                <td>
                  <button
                    className="btn btn-quiet"
                    aria-expanded={open === a.id}
                    aria-label={`Rincian ${titleOf(a)}, ${formatDate(a.created_at)}`}
                    onClick={() => setOpen(open === a.id ? null : a.id)}
                  >
                    {open === a.id ? "Tutup" : "Rincian"}
                  </button>
                </td>
              </tr>
              {open === a.id && (
                <tr className="attempt-detail">
                  <td colSpan={3}>
                    {a.note && <p>Catatan: {a.note}</p>}
                    <ul className="chips">{a.items.map((i) => (
                        <ItemChip key={i.text} {...i} slowMs={stages.find((s) => s.number === a.stage)?.slow_ms} />
                      ))}</ul>
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
      {error && <p className="error" role="alert">{error.message}</p>}
      {(start > 0 || hasNext) && (
        <div className="pager">
          <button className="btn" disabled={busy || start === 0} onClick={() => go(start - ROWS)}>Lebih baru</button>
          <span>{start + 1}–{Math.min(start + ROWS, attempts.length)}</span>
          <button className="btn" disabled={busy || !hasNext} onClick={() => go(start + ROWS)}>
            {busy ? "Memuat…" : "Lebih lama"}
          </button>
        </div>
      )}
    </>
  );
}
