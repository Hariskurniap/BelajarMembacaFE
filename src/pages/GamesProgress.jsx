import { useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import { useRpc } from "../rpc.js";
import { formatTime } from "../games.js";
import ProgressTabs from "../ProgressTabs.jsx";
import { Failed, Loading } from "../ui.jsx";

const RECENT = 10; // permainan terakhir yang dibandingkan dengan sebelumnya

/** Ketepatan satu permainan, 0 sampai 1. Kelinci dan labirin: langkah tercepat dibagi langkah anak. Pola: soal yang benar. */
const accuracy = (r) => (r.game === "pola" ? (r.steps - r.mistakes) / r.steps : Math.min(1, r.par / r.steps));
const average = (list, f) => (list.length ? list.reduce((sum, x) => sum + f(x), 0) / list.length : null);
const percent = (x) => `${Math.round(100 * x)}%`;
const when = (iso) =>
  new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Satu angka ringkasan beserta perbandingannya dengan masa sebelumnya. */
function Measure({ label, now, before, format, better, about }) {
  let change = null;
  if (now !== null && before !== null && Math.abs(now - before) / Math.max(before, 1e-9) >= 0.05) {
    const up = now > before;
    change = <small className={up === (better === "naik") ? "trend-good" : "trend-bad"}>{up ? "▲" : "▼"} dari {format(before)}</small>;
  }
  return (
    <li className="measure">
      <span>{label}</span>
      <b>{now === null ? "–" : format(now)}</b>
      {change}
      <small>{about}</small>
    </li>
  );
}

/** Kalimat untuk orang tua: apa arti angkanya. */
function reading(recent, older, game) {
  if (recent.length < 3) return "Mainkan beberapa level dulu. Perkembangannya akan terlihat setelah ada cukup permainan.";
  const acc = average(recent, accuracy);
  const think = average(recent, (r) => r.first_ms);
  if (!older.length)
    return acc >= 0.9
      ? "Anak sudah sering menemukan jalan atau jawaban terbaik. Lanjutkan ke level yang lebih sulit."
      : "Anak masih sering mencoba-coba. Ajak anak melihat seluruh peta atau barisan dulu sebelum memilih.";
  const accBefore = average(older, accuracy);
  const thinkBefore = average(older, (r) => r.first_ms);
  const parts = [];
  if (acc > accBefore + 0.05) parts.push("ketepatannya naik: anak makin bisa merencanakan sebelum bertindak");
  else if (acc < accBefore - 0.05) parts.push("ketepatannya turun, wajar karena levelnya makin sulit");
  else parts.push("ketepatannya stabil");
  if (think < thinkBefore * 0.85 && acc >= accBefore - 0.05) parts.push("dan keputusannya makin cepat tanpa mengurangi ketepatan");
  else if (think > thinkBefore * 1.15) parts.push(`dan anak berpikir lebih lama sebelum ${game === "pola" ? "menjawab" : "melangkah"}`);
  return `Dibanding ${older.length} permainan sebelumnya, ${parts.join(" ")}.`;
}

export default function GamesProgress() {
  const { childId } = useParams();
  const { child } = useOutletContext().data;
  const games = useRpc("getGames", { child_id: childId });
  const results = useRpc("listGameResults", { child_id: childId, limit: 200 });
  const [chosen, setChosen] = useState("kelinci");
  const error = games.error ?? results.error;
  const game = games.data?.games.find((g) => g.id === chosen);
  const rows = (results.data ?? []).filter((r) => r.game === chosen && r.duration_ms !== null && r.par !== null);
  const recent = rows.slice(0, RECENT);
  const older = rows.slice(RECENT, 2 * RECENT);
  const rabbit = chosen !== "pola"; // permainan peta: diukur per langkah
  const unit = rabbit ? "langkah" : "soal";

  return (
    <>
      <ProgressTabs childId={childId} />
      <h1>Perkembangan logika {child.name}</h1>
      {error && <Failed error={error} retry={() => (games.reload(), results.reload())} />}
      {!error && (!games.data || !results.data) && <Loading />}
      {game && results.data && (
        <>
          <div className="kinds" role="group" aria-label="Permainan">
            {games.data.games.map((g) => (
              <button key={g.id} aria-pressed={g.id === chosen} onClick={() => setChosen(g.id)}>{g.title}</button>
            ))}
          </div>
          <div className="dash">
            <section className="card full">
              <h2>{RECENT} permainan terakhir</h2>
              <p>{reading(recent, older, chosen)}</p>
              <ul className="measures">
                <Measure
                  label="Ketepatan"
                  now={average(recent, accuracy)}
                  before={average(older, accuracy)}
                  format={percent}
                  better="naik"
                  about={rabbit ? "Langkah tercepat dibanding langkah anak. 100% berarti tidak ada langkah terbuang." : "Soal yang benar di percobaan pertama."}
                />
                <Measure
                  label="Waktu berpikir"
                  now={average(recent, (r) => r.first_ms)}
                  before={average(older, (r) => r.first_ms)}
                  format={formatTime}
                  better="turun"
                  about={`Sebelum ${rabbit ? "lompatan" : "jawaban"} pertama. Merencanakan dulu itu baik; makin cepat dengan ketepatan tetap tinggi berarti makin mahir.`}
                />
                <Measure
                  label={`Waktu per ${unit}`}
                  now={average(recent, (r) => r.duration_ms / r.steps)}
                  before={average(older, (r) => r.duration_ms / r.steps)}
                  format={formatTime}
                  better="turun"
                  about={`Kecepatan mengambil keputusan di setiap ${unit}.`}
                />
                {rabbit && (
                  <Measure
                    label="Menabrak"
                    now={average(recent, (r) => r.mistakes)}
                    before={average(older, (r) => r.mistakes)}
                    format={(x) => `${x.toLocaleString("id-ID", { maximumFractionDigits: 1 })} kali`}
                    better="turun"
                    about="Rata-rata per level. Sering menabrak berarti anak melangkah sebelum melihat jalannya."
                  />
                )}
              </ul>
            </section>

            <section className="card full">
              <h2>Riwayat permainan</h2>
              {rows.length ? (
                <table className="table">
                  <thead>
                    <tr>
                      <th>Level</th>
                      <th>{rabbit ? "Langkah / tercepat" : "Benar"}</th>
                      <th>Ketepatan</th>
                      <th>Berpikir</th>
                      <th>Waktu</th>
                      <th>Bintang</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 30).map((r, i) => (
                      <tr key={i}>
                        <td>Level {r.level}<small>{when(r.created_at)}</small></td>
                        <td>
                          {rabbit ? `${r.steps} / ${r.par}` : `${r.steps - r.mistakes} / ${r.steps}`}
                          {rabbit && r.mistakes > 0 && <small>menabrak {r.mistakes}×</small>}
                        </td>
                        <td>{percent(accuracy(r))}</td>
                        <td>{formatTime(r.first_ms)}</td>
                        <td>{formatTime(r.duration_ms)}</td>
                        <td className="stars-cell">{"★".repeat(r.stars)}<span className="star-off">{"★".repeat(3 - r.stars)}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p>
                  Belum ada permainan yang tercatat. <Link to={`/anak/${childId}/permainan/${chosen}`}>Mulai main {game.title.toLowerCase()}</Link>
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
