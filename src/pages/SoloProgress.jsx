import { Link } from "react-router-dom";
import { formatTime } from "../games.js";
import { Measure } from "./GamesProgress.jsx";

/** Perkembangan Cocokkan gambar (daya ingat) dan Tangkap fokus (perhatian, menahan diri, kestabilan). */

const RECENT = 10;
const average = (list, f) => {
  const values = list.map(f).filter((x) => x !== null && Number.isFinite(x));
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
};
const percent = (x) => `${Math.round(100 * x)}%`;
const times = (x) => `${x.toLocaleString("id-ID", { maximumFractionDigits: 1 })} kali`;
const when = (iso) => new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Cocokkan gambar: steps = giliran membuka dua kartu, par = banyak pasangan, mistakes = lupa kartu yang sudah pernah dilihat. */
const memory = (r) => Math.max(0, 1 - r.mistakes / r.par);
/** Tangkap fokus: steps = hewan yang muncul, par = yang harus diketuk, detail = rincian ketukan. */
const attention = (r) => (r.detail && r.par ? r.detail.hits / r.par : null);
const restraint = (r) => (r.detail && r.steps > r.par ? 1 - r.detail.false_taps / (r.steps - r.par) : null);
const reaction = (r) => r.detail?.rt_ms ?? null;
const steadiness = (r) => (r.detail?.rt_ms ? Math.max(0, 1 - r.detail.rt_sd_ms / r.detail.rt_ms) : null);

function compare(now, before, up, down, steady) {
  if (now === null || before === null) return null;
  if (now > before + 0.05) return up;
  if (now < before - 0.05) return down;
  return steady;
}

function reading(game, recent, older) {
  if (recent.length < 3) return "Mainkan beberapa level dulu. Perkembangannya akan terlihat setelah ada cukup permainan.";
  if (game === "cocok") {
    const now = average(recent, memory);
    if (!older.length)
      return now >= 0.8
        ? "Anak pandai mengingat letak kartu yang sudah dibuka. Lanjutkan ke level dengan kartu lebih banyak."
        : "Anak masih sering lupa letak kartu. Ajak anak menyebut nama gambarnya keras-keras setiap kali kartu dibuka.";
    return `Dibanding ${older.length} permainan sebelumnya, ${compare(now, average(older, memory), "ingatannya makin kuat", "lupanya bertambah, wajar karena kartunya makin banyak", "ingatannya stabil")}.`;
  }
  const hit = average(recent, attention);
  const hold = average(recent, restraint);
  if (!older.length) {
    if (hit >= 0.85 && (hold ?? 1) >= 0.85) return "Anak sudah fokus: hampir semua hewan yang benar tertangkap dan jarang salah ketuk.";
    if ((hold ?? 1) < 0.85) return "Anak sering mengetuk terlalu cepat. Ajak anak berhenti sejenak dan melihat hewannya dulu sebelum mengetuk.";
    return "Anak masih sering terlewat. Latihan singkat setiap hari, di tempat yang tenang, membantu perhatiannya bertahan lebih lama.";
  }
  const parts = [compare(hit, average(older, attention), "perhatiannya naik", "lebih banyak hewan yang terlewat", "perhatiannya stabil")];
  const holdPart = compare(hold, average(older, restraint), "makin bisa menahan diri", "lebih sering salah ketuk", null);
  if (holdPart) parts.push(`dan ${holdPart}`);
  return `Dibanding ${older.length} permainan sebelumnya, ${parts.join(" ")}.`;
}

export default function SoloProgress({ game, rows, childId }) {
  const recent = rows.slice(0, RECENT);
  const older = rows.slice(RECENT, 2 * RECENT);
  const m = (f) => ({ now: average(recent, f), before: average(older, f) });
  const focus = game.id === "fokus";

  return (
    <div className="dash">
      <section className="card full">
        <h2>{RECENT} permainan terakhir</h2>
        <p>{reading(game.id, recent, older)}</p>
        <ul className="measures">
          {focus ? (
            <>
              <Measure label="Perhatian" {...m(attention)} format={percent} better="naik" about="Hewan yang benar dan berhasil diketuk. Makin tinggi, makin lama perhatian anak bertahan." />
              <Measure label="Menahan diri" {...m(restraint)} format={percent} better="naik" about="Hewan yang salah dan tidak diketuk. Tinggi berarti anak berpikir dulu, tidak asal mengetuk." />
              <Measure label="Kecepatan reaksi" {...m(reaction)} format={formatTime} better="turun" about="Rata-rata waktu dari hewan muncul sampai diketuk." />
              <Measure label="Kestabilan" {...m(steadiness)} format={percent} better="naik" about="Seberapa rata kecepatan reaksinya dari awal sampai akhir. Tinggi berarti fokusnya tidak naik-turun." />
            </>
          ) : (
            <>
              <Measure label="Daya ingat" {...m(memory)} format={percent} better="naik" about="100% berarti anak tidak pernah salah membuka kartu yang letaknya sudah pernah dilihat." />
              <Measure label="Lupa letak kartu" {...m((r) => r.mistakes)} format={times} better="turun" about="Rata-rata per level: kartu yang pasangannya sudah pernah terlihat, tetapi tidak diingat." />
              <Measure label="Giliran per pasangan" {...m((r) => r.steps / r.par)} format={(x) => x.toLocaleString("id-ID", { maximumFractionDigits: 1 })} better="turun" about="Banyaknya membuka dua kartu untuk menemukan satu pasangan. Makin sedikit makin baik." />
              <Measure label="Waktu per pasangan" {...m((r) => r.duration_ms / r.par)} format={formatTime} better="turun" about="Waktu satu level dibagi banyaknya pasangan." />
            </>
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
                <th>{focus ? "Tertangkap" : "Pasangan / giliran"}</th>
                <th>{focus ? "Salah ketuk" : "Lupa"}</th>
                <th>{focus ? "Reaksi" : "Daya ingat"}</th>
                <th>Waktu</th>
                <th>Bintang</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 30).map((r, i) => (
                <tr key={i}>
                  <td>Level {r.level}<small>{when(r.created_at)}</small></td>
                  {focus ? (
                    <>
                      <td>{r.detail ? `${r.detail.hits} / ${r.par}` : "–"}<small>{r.detail?.misses ? `terlewat ${r.detail.misses}` : "tidak ada yang terlewat"}</small></td>
                      <td>{r.detail ? `${r.detail.false_taps}×` : "–"}</td>
                      <td>{r.detail?.rt_ms ? formatTime(r.detail.rt_ms) : "–"}{r.detail?.rt_sd_ms ? <small>±{formatTime(r.detail.rt_sd_ms)}</small> : null}</td>
                    </>
                  ) : (
                    <>
                      <td>{r.par} / {r.steps}</td>
                      <td>{r.mistakes}×</td>
                      <td>{percent(memory(r))}</td>
                    </>
                  )}
                  <td>{formatTime(r.duration_ms)}</td>
                  <td className="stars-cell">{"★".repeat(r.stars)}<span className="star-off">{"★".repeat(3 - r.stars)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>
            Belum ada permainan yang tercatat. <Link to={`/anak/${childId}/permainan/${game.id}`}>Mulai main {game.title.toLowerCase()}</Link>
          </p>
        )}
      </section>
    </div>
  );
}
