import { useState } from "react";
import { useRpc } from "./rpc.js";
import BarRows from "./BarRows.jsx";
import { Failed, formatSeconds, KindPicker, KINDS, Loading } from "./ui.jsx";

/** Irisan dua grafik lainnya: materi yang diulang dan sekaligus terlalu lama dibaca. */
export default function Overlap({ child }) {
  const { data, error, reload } = useRpc("getOverlap", { child_id: child.id });
  const [chosen, setChosen] = useState(null);
  const first = Object.keys(KINDS).find((k) => data?.[k].length);
  const kind = chosen ?? first;
  const limit = child.time_limits[kind];

  return (
    <section className="card">
      <h2>Sering diulang dan lama dibaca</h2>
      {error && <Failed error={error} retry={reload} />}
      {!data && !error && <Loading />}
      {data && !first && <p>Belum ada materi yang diulang dan sekaligus melewati batas waktu.</p>}
      {first && (
        <>
          <p>Materi yang ada di kedua grafik di atas. Ini yang paling perlu dilatih.</p>
          <KindPicker value={kind} onChange={setChosen} />
          {data[kind].length ? (
            <BarRows
              rows={data[kind]}
              measures={[
                { label: "Diulang", value: (r) => r.repeats, format: (n) => `${n}×`, tone: "repeats" },
                { label: "Rata-rata waktu", value: (r) => r.average_ms, format: formatSeconds, tone: "time", limit: limit * 1000 },
              ]}
              stacked={kind === "kalimat"}
            />
          ) : (
            <p>Tidak ada {KINDS[kind].toLowerCase()} di irisan ini.</p>
          )}
          <p><small>Dari 5 bacaan terakhir. Garis putus-putus adalah batas {limit} detik.</small></p>
        </>
      )}
    </section>
  );
}
