/**
 * Grafik batang mendatar, satu baris per materi. Tiap ukuran punya kolom dan skalanya sendiri.
 * measures: [{ label, value(row), format(nilai), tone, limit }]; yang melewati `limit` berwarna merah.
 */
export default function BarRows({ rows, measures, detail, stacked }) {
  const scales = measures.map((m) => Math.max(...rows.map(m.value), (m.limit ?? 0) * 1.15));
  const longest = Math.max(...rows.map((r) => r.text.length));
  return (
    <div className={`bars bars-${measures.length} ${stacked ? "bars-stacked" : ""}`} style={{ "--longest": longest }}>
      {measures.length > 1 && (
        <div className="bar-row bar-head" aria-hidden="true">
          <span />
          {measures.map((m) => <span key={m.label}>{m.label}</span>)}
        </div>
      )}
      <ul>
        {rows.map((row) => (
          <li key={row.text} className="bar-row" tabIndex={0}>
            <span className="bar-label">{row.text}</span>
            {measures.map((m, i) => {
              const value = m.value(row);
              const over = m.limit != null && value > m.limit;
              return (
                <span key={m.label} className="bar-cell">
                  <span className="bar-track" aria-hidden="true">
                    <span className={`bar ${over ? "bar-over" : `bar-${m.tone}`}`} style={{ width: `${(100 * value) / scales[i]}%` }} />
                    {m.limit != null && <i style={{ left: `${(100 * m.limit) / scales[i]}%` }} />}
                  </span>
                  <span className={over ? "bar-value slow" : "bar-value"}>
                    <span className="sr-only">{m.label} </span>{m.format(value)}
                  </span>
                </span>
              );
            })}
            {detail && <span className="bar-tip">{detail(row)}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Beralih antara grafik dan tabel, supaya kartunya tetap pendek. */
export function ViewButton({ table, onChange }) {
  return <button className="btn view" onClick={() => onChange(!table)}>{table ? "Lihat grafik" : "Lihat tabel"}</button>;
}
