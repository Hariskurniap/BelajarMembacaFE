import { useState } from "react";
import { useRpc } from "./rpc.js";
import BarRows, { ViewButton } from "./BarRows.jsx";
import { Failed, KindPicker, KINDS, Loading } from "./ui.jsx";

function detail(row) {
  const notes = [];
  if (row.sources.length) notes.push(`Di ${row.sources.map((s) => `“${s.replace(/\.$/, "")}”`).join(", ")}.`);
  if (row.last === 0) notes.push("Terakhir dibaca tanpa diulang.");
  else if (row.last) notes.push(`Terakhir diulang ${row.last} kali.`);
  return notes.join(" ");
}

/** Bahan evaluasi orang tua: bagian yang paling sering diulang anak. */
export default function Evaluation({ childId }) {
  const { data, error, reload } = useRpc("getEvaluation", { child_id: childId });
  const [chosen, setChosen] = useState(null);
  const [table, setTable] = useState(false);
  const first = Object.keys(KINDS).find((k) => data?.[k].length);
  const kind = chosen ?? first;

  return (
    <section className="card">
      <h2>Yang paling sering diulang</h2>
      {error && <Failed error={error} retry={reload} />}
      {!data && !error && <Loading />}
      {data && !first && (
        <p>
          Belum ada bagian yang diulang. Saat latihan, ketuk suku kata atau kata setiap kali anak salah
          atau mengulang, lalu hitungannya muncul di sini.
        </p>
      )}
      {first && (
        <>
          <KindPicker value={kind} onChange={setChosen} />
          {data[kind].length > 0 && !table && (
            <BarRows
              rows={data[kind]}
              measures={[{ label: "Diulang", value: (r) => r.repeats, format: (n) => `${n}×`, tone: "repeats" }]}
              detail={(r) => `${r.repeats}× diulang dari ${r.readings} kali dibaca. ${detail(r)}`}
              stacked={kind === "kalimat"}
            />
          )}
          {data[kind].length > 0 && table && (
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{KINDS[kind]}</th>
                  <th scope="col">Diulang</th>
                  <th scope="col">Dibaca</th>
                </tr>
              </thead>
              <tbody>
                {data[kind].map((row) => (
                  <tr key={row.text}>
                    <th scope="row">{row.text}<small>{detail(row)}</small></th>
                    <td><b>{row.repeats}×</b></td>
                    <td>{row.readings}×</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!data[kind].length && <p>Tidak ada {KINDS[kind].toLowerCase()} yang diulang.</p>}
          <p>
            <small>
              Dari 5 bacaan terakhir tiap bagian. Latih yang paling atas dulu. Huruf dihitung juga dari
              suku kata yang memuatnya, jadi anggap sebagai petunjuk.
            </small>
          </p>
          {data[kind].length > 0 && <ViewButton table={table} onChange={setTable} />}
        </>
      )}
    </section>
  );
}
