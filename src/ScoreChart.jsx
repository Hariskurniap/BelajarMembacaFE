import { useEffect, useRef, useState } from "react";

// Ukuran dasar; dikalikan ukuran huruf halaman supaya tetap terbaca di TV.
const BASE = { height: 200, top: 12, right: 4, bottom: 8, left: 34 };

/** Satu kolom per sesi, urut dari yang paling lama. Daftar riwayat di bawahnya memuat angka yang sama. */
export default function ScoreChart({ points, passScore, testName }) {
  const box = useRef(null);
  const [{ width, scale }, setSize] = useState({ width: 0, scale: 1 });
  const [active, setActive] = useState(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setSize({
        width: entry.contentRect.width,
        scale: parseFloat(getComputedStyle(document.documentElement).fontSize) / 16,
      }),
    );
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const { height: HEIGHT, ...PAD } = Object.fromEntries(Object.entries(BASE).map(([k, v]) => [k, v * scale]));
  const plotWidth = Math.max(0, width - PAD.left - PAD.right);
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const slot = Math.min(48 * scale, plotWidth / points.length);
  const bar = Math.max(3, Math.min(24 * scale, slot - 2));
  const y = (score) => PAD.top + plotHeight * (1 - score / 100);
  const centre = (i) => PAD.left + slot * (i + 0.5);
  const shown = points[active];

  return (
    <figure className="chart">
      <figcaption>
        <span>Nilai {points.length} sesi terakhir, dari yang paling lama</span>
        <span className="chart-legend">
          {Object.entries({ latihan: "Latihan", ujian: testName }).map(([key, label]) => (
            <span key={key}><i className={`swatch bar-${key}`} /> {label}</span>
          ))}
          <span><i className="swatch-line" /> Batas lulus {testName.toLowerCase()} {passScore}</span>
        </span>
      </figcaption>
      <div ref={box} className="chart-box" onPointerLeave={() => setActive(null)}>
        {width > 0 && (
          <svg width={width} height={HEIGHT} role="group" aria-label="Grafik nilai tiap sesi">
            {[0, 50, 100].map((tick) => (
              <g key={tick}>
                <line className="grid" x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} />
                <text x={PAD.left - 8} y={y(tick)} dy="0.35em" textAnchor="end">{tick}</text>
              </g>
            ))}
            {points.map((p, i) => {
              // Nilai 0 tetap diberi tanda tipis supaya sesinya terlihat.
              const height = Math.max(2, y(0) - y(p.score));
              const r = Math.min(4, height, bar / 2);
              const x = centre(i) - bar / 2;
              const top = y(0) - height;
              return (
                <path
                  key={p.id}
                  className={`bar-${p.kind} ${active === i ? "active" : ""}`}
                  d={`M${x},${y(0)}V${top + r}q0,${-r} ${r},${-r}h${bar - 2 * r}q${r},0 ${r},${r}V${y(0)}Z`}
                />
              );
            })}
            <line className="threshold" x1={PAD.left} x2={width - PAD.right} y1={y(passScore)} y2={y(passScore)} />
            {points.map((p, i) => (
              <rect
                key={p.id}
                className="hit"
                x={PAD.left + slot * i}
                y={PAD.top}
                width={slot}
                height={plotHeight}
                tabIndex={0}
                role="img"
                aria-label={`${p.title}, ${p.date}, nilai ${p.score}`}
                onPointerEnter={() => setActive(i)}
                onPointerDown={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              />
            ))}
          </svg>
        )}
        {shown && (
          <div className="tooltip" style={{ left: Math.min(Math.max(centre(active), 110 * scale), width - 110 * scale) }}>
            <strong>{shown.score}</strong>
            <span>{shown.title}</span>
            <span>{shown.date}</span>
          </div>
        )}
      </div>
    </figure>
  );
}
