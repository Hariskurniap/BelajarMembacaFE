import { useState } from "react";
import { Link } from "react-router-dom";
import { useRpc } from "./rpc.js";
import BarRows, { ViewButton } from "./BarRows.jsx";
import { Failed, formatSeconds, KindPicker, KINDS, Loading } from "./ui.jsx";

const seconds = (ms) => formatSeconds(ms).replace(" detik", "");

/** Materi yang paling lama dibaca. Satu jenis per tampilan supaya halaman tetap pendek. */
export default function ReadingTimes({ child }) {
  const { data, error, reload } = useRpc("getReadingTimes", { child_id: child.id });
  const [chosen, setChosen] = useState(null);
  const [table, setTable] = useState(false);
  const kind = chosen ?? Object.keys(KINDS).find((k) => data?.[k].length) ?? "huruf";
  const limit = child.time_limits[kind];
  const cell = (ms) => <td className={ms > limit * 1000 ? "slow" : ""}>{seconds(ms)}</td>;

  return (
    <section className="card">
      <h2>Yang paling lama dibaca</h2>
      {error && <Failed error={error} retry={reload} />}
      {!data && !error && <Loading />}
      {data && (
        <>
          <KindPicker value={kind} onChange={setChosen} />
          {data[kind].length > 0 && !table && (
            <>
              <p className="chart-legend">
                <span><i className="swatch bar-time" /> Dalam batas</span>
                <span><i className="swatch bar-over" /> Melewati batas</span>
                <span><i className="swatch-line" /> Batas {limit} detik</span>
              </p>
              <BarRows
                rows={data[kind]}
                measures={[{ label: "Rata-rata", value: (r) => r.average_ms, format: formatSeconds, tone: "time", limit: limit * 1000 }]}
                detail={(r) => `Rata-rata ${formatSeconds(r.average_ms)}, terakhir ${formatSeconds(r.last_ms)}, terlama ${formatSeconds(r.longest_ms)}.`}
                stacked={kind === "kalimat"}
              />
            </>
          )}
          {data[kind].length > 0 && table && (
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{KINDS[kind]}</th>
                  <th scope="col">Rata-rata</th>
                  <th scope="col">Terakhir</th>
                  <th scope="col">Terlama</th>
                </tr>
              </thead>
              <tbody>
                {data[kind].map((row) => (
                  <tr key={row.text}>
                    <th scope="row">{row.text}</th>
                    {cell(row.average_ms)}
                    {cell(row.last_ms)}
                    {cell(row.longest_ms)}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!data[kind].length && <p>Belum ada catatan waktu untuk {KINDS[kind].toLowerCase()}.</p>}
          <p>
            <small>
              {table ? "Dalam detik, dari" : "Rata-rata"} 5 bacaan terakhir, paling banyak 10 materi. Yang merah
              melewati batas {limit} detik. <Link to={`/anak/${child.id}/data`}>Ubah batas waktu</Link>
            </small>
          </p>
          {data[kind].length > 0 && <ViewButton table={table} onChange={setTable} />}
        </>
      )}
    </section>
  );
}
