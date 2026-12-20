/**
 * Kalender belajar satu anak: tiap hari tercentang 1 bila anak belajar atau bermain, 2 bila keduanya,
 * dan grafik lamanya belajar dan bermain per hari.
 */
import { useRef, useState } from "react";
import { useOutletContext, useParams } from "react-router-dom";
import { useRpc } from "../rpc.js";
import ProgressTabs from "../ProgressTabs.jsx";
import { Failed, Loading } from "../ui.jsx";

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const KINDS = {
  learn: { label: "Belajar", about: "membaca, aritmatika, kelas 1–3" },
  play: { label: "Bermain", about: "permainan" },
};

const minutes = (ms) => ms / 60000;
/** Milidetik menjadi "45 detik", "12 menit", atau "1 jam 5 menit". */
function duration(ms) {
  if (!ms) return "0 menit";
  const total = Math.round(ms / 1000);
  if (total < 60) return `${total} detik`;
  const m = Math.round(total / 60);
  return m < 60 ? `${m} menit` : `${Math.floor(m / 60)} jam${m % 60 ? ` ${m % 60} menit` : ""}`;
}
const monthTitle = (month) =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
const dayTitle = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" });
function shift(month, by) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
const MONTHS_BACK = 24; // batas tombol ‹ dan ›, dihitung dari bulan ini
const MONTHS_AHEAD = 12;
const kindOf = (d) => (d.learn_count && d.play_count ? "both" : d.learn_count ? "learn" : d.play_count ? "play" : "none");

/** Batas sumbu: angka bulat yang enak dibaca, sedikit di atas nilai terbesar. */
function niceMax(value) {
  if (value <= 5) return 5;
  const steps = [10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 360, 480];
  return steps.find((s) => s >= value) ?? Math.ceil(value / 60) * 60;
}

function DayDetail({ day, name }) {
  if (!day) return <p className="cal-detail cal-detail-empty">Ketuk tanggal di kalender atau batang di grafik untuk melihat rinciannya.</p>;
  const kind = kindOf(day);
  return (
    <div className="cal-detail" aria-live="polite">
      <strong>{dayTitle(day.date)}</strong>
      {kind === "none" ? (
        <span>{name} tidak belajar dan tidak bermain.</span>
      ) : (
        <>
          <span><i className="cal-key cal-key-learn" aria-hidden="true" /> Belajar <b>{duration(day.learn_ms)}</b> <small>{day.learn_count} kegiatan</small></span>
          <span><i className="cal-key cal-key-play" aria-hidden="true" /> Bermain <b>{duration(day.play_ms)}</b> <small>{day.play_count} level</small></span>
        </>
      )}
    </div>
  );
}

function MonthGrid({ days, today, selected, onSelect }) {
  const lead = (new Date(`${days[0].date}T00:00:00`).getDay() + 6) % 7; // Senin = 0
  return (
    <div className="cal-grid" role="grid" aria-label="Kalender">
      {WEEKDAYS.map((w) => <span key={w} className="cal-weekday" role="columnheader">{w}</span>)}
      {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} aria-hidden="true" />)}
      {days.map((d) => {
        const kind = kindOf(d);
        const future = d.date > today;
        const ticks = (d.learn_count ? 1 : 0) + (d.play_count ? 1 : 0);
        const label = `${Number(d.date.slice(8))}: ${
          ticks === 2 ? "belajar dan bermain" : kind === "learn" ? "belajar" : kind === "play" ? "bermain" : future ? "belum lewat" : "tidak ada kegiatan"
        }`;
        return (
          <button
            key={d.date}
            className={`cal-day cal-${kind} ${d.date === today ? "cal-today" : ""} ${selected === d.date ? "cal-selected" : ""}`}
            disabled={future}
            onClick={() => onSelect(d.date)}
            aria-label={label}
            aria-pressed={selected === d.date}
          >
            <span className="cal-num">{Number(d.date.slice(8))}</span>
            <span className="cal-ticks" aria-hidden="true">
              {d.learn_count > 0 && <span className="cal-tick cal-tick-learn">✓</span>}
              {d.play_count > 0 && <span className="cal-tick cal-tick-play">✓</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Batang bertumpuk per hari: belajar di bawah, bermain di atas, dalam menit. */
function TimeChart({ days, today, selected, onSelect }) {
  const top = niceMax(Math.max(...days.map((d) => minutes(d.learn_ms + d.play_ms))));
  const ticks = [0, top / 2, top];
  const tickLabel = (m) => (m >= 60 && m % 60 === 0 ? `${m / 60} jam` : `${Math.round(m)} mnt`);
  return (
    <div className="chart" style={{ "--days": days.length }}>
      <div className="chart-plot">
        <div className="chart-grid" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} style={{ bottom: `${(100 * t) / top}%` }}><small>{tickLabel(t)}</small></span>
          ))}
        </div>
        <div className="chart-bars">
          {days.map((d) => {
            const learn = (100 * minutes(d.learn_ms)) / top;
            const play = (100 * minutes(d.play_ms)) / top;
            const n = Number(d.date.slice(8));
            return (
              <button
                key={d.date}
                className={`chart-day ${selected === d.date ? "chart-selected" : ""}`}
                disabled={d.date > today}
                onClick={() => onSelect(d.date)}
                onMouseEnter={() => onSelect(d.date)}
                aria-label={`Tanggal ${n}: belajar ${duration(d.learn_ms)}, bermain ${duration(d.play_ms)}`}
              >
                <span className="chart-stack">
                  {d.play_ms > 0 && <span className="chart-seg chart-play" style={{ height: `max(${play}%, 3px)` }} />}
                  {d.learn_ms > 0 && <span className="chart-seg chart-learn" style={{ height: `max(${learn}%, 3px)` }} />}
                </span>
                <small className={n === 1 || n % 5 === 0 ? "" : "chart-label-hide"}>{n}</small>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function summary(days, name) {
  const learnOnly = days.filter((d) => kindOf(d) === "learn").length;
  const playOnly = days.filter((d) => kindOf(d) === "play").length;
  const both = days.filter((d) => kindOf(d) === "both").length;
  const learnMs = days.reduce((s, d) => s + d.learn_ms, 0);
  const playMs = days.reduce((s, d) => s + d.play_ms, 0);
  let text;
  if (!learnOnly && !playOnly && !both) text = `${name} belum belajar atau bermain di bulan ini.`;
  else if (playOnly + both > 0 && learnOnly + both === 0) text = `${name} hanya bermain di bulan ini. Ajak anak belajar sebentar sebelum bermain, misalnya 10 menit membaca lalu satu permainan.`;
  else if (learnOnly + both > 0 && playOnly + both === 0) text = `${name} belajar tanpa bermain di bulan ini. Permainan bisa dipakai sebagai hadiah dan selingan setelah belajar.`;
  else if (playMs > learnMs * 1.5) text = `${name} belajar dan bermain, tetapi waktu bermainnya jauh lebih lama (${duration(playMs)} dibanding ${duration(learnMs)} belajar). Coba jadikan permainan sebagai penutup setelah belajar.`;
  else text = `${name} belajar dan bermain dengan seimbang. Pertahankan kebiasaan ini.`;
  return { learnOnly, playOnly, both, learnMs, playMs, text };
}

export default function Calendar() {
  const { childId } = useParams();
  const { child } = useOutletContext().data;
  const [month, setMonth] = useState(null); // null = bulan ini menurut server
  const [selected, setSelected] = useState(null);
  const [table, setTable] = useState(false);
  const fetched = useRpc("getCalendar", month ? { child_id: childId, month } : { child_id: childId });
  const last = useRef(null); // bulan sebelumnya tetap tampil selama bulan baru dimuat
  if (fetched.data) last.current = { childId, data: fetched.data };
  const { error, reload } = fetched;
  const data = fetched.data ?? (last.current?.childId === childId ? last.current.data : null);

  const go = (by) => {
    setMonth(shift(data.month, by));
    setSelected(null);
  };

  return (
    <>
      <ProgressTabs childId={childId} />
      <h1>Kalender belajar {child.name}</h1>
      {error && <Failed error={error} retry={reload} />}
      {!error && !data && <Loading />}
      {data && (() => {
        const s = summary(data.days, child.name);
        const day = data.days.find((d) => d.date === selected);
        const active = data.days.filter((d) => d.learn_count || d.play_count);
        const thisMonth = data.today.slice(0, 7);
        return (
          <>
            <div className="cal-nav">
              <button className="btn" onClick={() => go(-1)} disabled={data.month <= shift(thisMonth, -MONTHS_BACK)} aria-label="Bulan sebelumnya">‹</button>
              <h2>{monthTitle(data.month)}</h2>
              <button className="btn" onClick={() => go(1)} disabled={data.month >= shift(thisMonth, MONTHS_AHEAD)} aria-label="Bulan berikutnya">›</button>
            </div>
            {data.month !== thisMonth && (
              <p className="cal-back">
                <button className="btn btn-quiet" onClick={() => (setMonth(thisMonth), setSelected(null))}>Kembali ke bulan ini</button>
              </p>
            )}

            <ul className="measures cal-measures">
              <li className="measure"><span>Belajar dan bermain</span><b>{s.both} hari</b><small>Tercentang 2: ✓✓</small></li>
              <li className="measure"><span>Belajar saja</span><b>{s.learnOnly} hari</b><small>Tercentang 1 biru</small></li>
              <li className="measure"><span>Bermain saja</span><b>{s.playOnly} hari</b><small>Tercentang 1 oranye</small></li>
              <li className="measure"><span><i className="cal-key cal-key-learn" aria-hidden="true" /> Waktu belajar</span><b>{duration(s.learnMs)}</b><small>{KINDS.learn.about}</small></li>
              <li className="measure"><span><i className="cal-key cal-key-play" aria-hidden="true" /> Waktu bermain</span><b>{duration(s.playMs)}</b><small>level permainan yang selesai</small></li>
            </ul>
            <p className="cal-summary">{s.text}</p>

            <div className="dash cal-dash">
              <section className="card">
                <h2>Kalender</h2>
                <p className="cal-legend">
                  <span><span className="cal-tick cal-tick-learn" aria-hidden="true">✓</span> belajar</span>
                  <span><span className="cal-tick cal-tick-play" aria-hidden="true">✓</span> bermain</span>
                  <span><span className="cal-tick cal-tick-learn" aria-hidden="true">✓</span><span className="cal-tick cal-tick-play" aria-hidden="true">✓</span> keduanya</span>
                </p>
                <MonthGrid days={data.days} today={data.today} selected={selected} onSelect={setSelected} />
              </section>

              <section className="card">
                <div className="section-head">
                  <h2>Lama belajar dan bermain per hari</h2>
                  <button className="btn btn-quiet" onClick={() => setTable(!table)} aria-pressed={table}>{table ? "Lihat grafik" : "Lihat tabel"}</button>
                </div>
                <p className="cal-legend">
                  <span><i className="cal-key cal-key-learn" aria-hidden="true" /> Belajar</span>
                  <span><i className="cal-key cal-key-play" aria-hidden="true" /> Bermain</span>
                </p>
                <DayDetail day={day} name={child.name} />
                {table ? (
                  active.length ? (
                    <table className="table">
                      <thead>
                        <tr><th>Tanggal</th><th>Belajar</th><th>Bermain</th></tr>
                      </thead>
                      <tbody>
                        {active.map((d) => (
                          <tr key={d.date}>
                            <td>{dayTitle(d.date)}</td>
                            <td>{duration(d.learn_ms)}<small>{d.learn_count} kegiatan</small></td>
                            <td>{duration(d.play_ms)}<small>{d.play_count} level</small></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p>Belum ada kegiatan di bulan ini.</p>
                  )
                ) : (
                  <TimeChart days={data.days} today={data.today} selected={selected} onSelect={setSelected} />
                )}
                <p className="how-note">
                  Waktu belajar dihitung dari lamanya anak mengerjakan tiap soal atau bacaan. Waktu bermain dihitung dari level
                  yang selesai; level yang ditinggalkan di tengah jalan tidak tercatat.
                </p>
              </section>
            </div>
          </>
        );
      })()}
    </>
  );
}
