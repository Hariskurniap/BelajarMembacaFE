import { Fragment, useEffect, useState } from "react";
import { rpc } from "./rpc.js";
import ScoreChart from "./ScoreChart.jsx";
import { Failed, formatDate, Loading } from "./ui.jsx";

const PAGE = 30; // sesi per permintaan ke server
const ROWS = 10; // baris tabel per halaman

/**
 * Grafik nilai dan tabel riwayat. `method` adalah RPC riwayatnya, `params` isinya (anak dan saringan);
 * beri `key` yang berbeda bila salah satunya berubah.
 */
export default function Attempts({ method, params, passScore, testName = "Ujian", titleOf, renderItem }) {
  const [attempts, setAttempts] = useState(null);
  const [more, setMore] = useState(false);
  const [start, setStart] = useState(0);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const load = async (before) => {
    setBusy(true);
    setError(null);
    try {
      const page = await rpc(method, { ...params, limit: PAGE, before });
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
    return <p>Belum ada riwayat. Hasil akan muncul di sini setelah latihan atau {testName.toLowerCase()} disimpan.</p>;

  const hasNext = more || start + ROWS < attempts.length;
  const go = async (to) => {
    if (to >= attempts.length && !(await load(attempts.at(-1).id))) return;
    setStart(to);
    setOpen(null);
  };
  return (
    <>
      <ScoreChart
        passScore={passScore}
        testName={testName}
        points={attempts
          .slice(0, PAGE)
          .reverse()
          .map((a) => ({ id: a.id, kind: a.kind === "latihan" ? "latihan" : "ujian", score: a.score, title: titleOf(a), date: formatDate(a.created_at) }))}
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
                  <small>{a.passed ? "Lulus" : "Belum lulus"}</small>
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
                    <ul className="chips">{a.items.map((i, n) => <Fragment key={n}>{renderItem(i, a)}</Fragment>)}</ul>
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
