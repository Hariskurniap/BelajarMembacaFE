import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { rpc, useRpc } from "../rpc.js";
import { LiveMood, ResultMood } from "../Mood.jsx";
import { RestPicker } from "../Rest.jsx";
import { Countdown, shuffle, Timer, Tool, useFocusOnOpen, useLeaveGuard, useStopwatch } from "../sessionParts.jsx";
import { BackLink, bare, Blocks, ChildTag, Face, Failed, formatSeconds, ItemChip, Loading, repeatsText, RESULTS, splitParts, useApp, useIndonesianVoice } from "../ui.jsx";

/** Bacaan yang belum beres: tidak lancar, diulang, atau lama. Harus sama dengan _is_hard di BE/app/main.py. */
const needsAgain = ({ result, repeats, duration_ms }, slowMs) =>
  result !== "lancar" || Boolean(repeats?.some(Boolean)) || duration_ms > slowMs;

/** Tahap yang suku kata ulangnya dipadukan menjadi latihan tambahan. */
const DRILL_STAGES = [3, 4];
/** Nilai hanya boleh diturunkan, tidak dinaikkan. Lancar tidak bisa dipilih: didapat dari tanda tepat. */
const RANK = { belum: 0, ragu: 1, lancar: 2 };
const MAX_DRILL_SYLLABLES = 8;

/** Suku kata yang diulang di bacaan biasa, yang paling sering lebih dulu. */
function repeatedSyllables(entries, repeatsOf) {
  const counts = new Map();
  for (const entry of entries) {
    const parts = splitParts(entry.text);
    repeatsOf(entry).forEach((n, i) => {
      const syllable = bare(parts[i]).toLowerCase();
      if (n > 0) counts.set(syllable, (counts.get(syllable) ?? 0) + n);
    });
  }
  return [...counts].sort((a, b) => b[1] - a[1]).map(([s]) => s).slice(0, MAX_DRILL_SYLLABLES);
}

/**
 * Memasangkan suku kata yang diulang menjadi bacaan dua suku kata, misalnya ku dan ma menjadi ku-ma.
 * Bila jumlahnya ganjil, pasangannya diambil dari suku kata yang menurut evaluasi paling sering
 * diulang anak; bila tidak ada, suku kata yang paling sering diulang tadi dipakai lagi.
 * Separuh depan dipasangkan dengan separuh belakang supaya suku katanya bercampur antarkata.
 */
export function drillPairs(syllables, often) {
  if (!syllables.length) return [];
  const list = [...syllables];
  if (list.length % 2) list.push(often.find((s) => !list.includes(s)) ?? list[0]);
  const half = list.length / 2;
  return [...new Set(list.slice(0, half).map((s, i) => `${s}-${list[half + i]}`))];
}

/** Menyiapkan daftar bacaan, lalu menyerahkannya ke Runner. */
export default function Session({ kind }) {
  const { childId, number, lessonId } = useParams();
  const { curriculum } = useApp();
  const [round, setRound] = useState(0); // "ulangi" memuat soal baru dari server
  const [warmed, setWarmed] = useState(null); // latihan yang pemanasannya sudah selesai atau dilewati
  const exam = kind === "ujian";
  const source = useRpc(exam ? "getExam" : "getProgress", exam ? { child_id: childId, number } : { child_id: childId }, {
    cache: false,
    round,
  });

  const home = `/anak/${childId}/tahap/${number}`;
  const stage = curriculum.stages.find((s) => s.number === Number(number));
  if (!stage) return <Navigate to={`/anak/${childId}/membaca`} replace />;
  if (source.error)
    return (
      <>
        <Failed error={source.error} retry={source.reload} />
        <p className="state"><BackLink to={home}>Kembali ke tahap {number}</BackLink></p>
      </>
    );
  if (!source.data) return <Loading />;

  let items;
  let title;
  let preExam = [];
  let slowMs;
  if (exam) {
    items = source.data.items;
    slowMs = source.data.slow_ms;
    title = `Ujian tahap ${number}`;
  } else {
    const { status, pre_exam, pre_exam_again, slow_ms } = source.data.stages.find((s) => s.number === stage.number);
    if (status === "terkunci") return <Navigate to={home} replace />;
    preExam = pre_exam;
    slowMs = slow_ms;
    if (lessonId === "pra-ujian") {
      items = preExam.length ? preExam.map((i) => i.text) : pre_exam_again; // sudah lulus: mengulang
      title = "Pra ujian";
    } else {
      const lesson = stage.lessons.find((l) => l.id === lessonId);
      items = lesson?.items ?? [];
      title = lesson?.title;
    }
  }
  if (!items.length) return <Navigate to={home} replace />;

  const lessonKey = `${number}/${lessonId}`; // "Latihan lagi" tidak mengulang pemanasan
  if (!exam && stage.number >= curriculum.warm_up_from && warmed !== lessonKey)
    return <WarmUp key={lessonKey} {...{ stage, childId, lessonId, home }} onDone={() => setWarmed(lessonKey)} />;

  return (
    <Runner
      key={`${lessonId}-${round}`} // latihan berikutnya harus mulai dari awal
      initialItems={exam ? items : shuffle(items)} // soal ujian sudah diacak server
      {...{ kind, title, stage, childId, lessonId, home, preExam, slowMs }}
      again={() => setRound((r) => r + 1)}
    />
  );
}

/** ba-ca menjadi baca. */
const whole = (text) => text.replaceAll("-", "");

/** Petunjuk di atas kartu pemanasan tahap imbuhan. */
function AffixHint({ card }) {
  if (card.word)
    return (
      <p className="clock">
        <span>Contoh</span>
        <small>{whole(card.text)} + {card.affix} = {whole(card.word)}</small>
      </p>
    );
  return (
    <p className="clock">
      <span>Kata dasar</span>
      <small>Nanti diberi imbuhan <b className="affix">{card.affix}</b>: {card.affix} + {whole(card.text)} = ?</small>
    </p>
  );
}

/**
 * Pemanasan sebelum latihan. Tidak dinilai dan tidak dicatat.
 * Tahap imbuhan: contoh kata berimbuhan, lalu kata dasar soal yang akan muncul beserta imbuhannya.
 * Tahap lain: huruf dan suku kata yang masih sulit.
 */
function WarmUp({ stage, childId, lessonId, home, onDone }) {
  const { data, error, reload } = useRpc("getWarmUp", { child_id: childId, stage: stage.number, lesson: lessonId }, { cache: false });
  const [index, setIndex] = useState(0);
  const speak = useIndonesianVoice();
  useEffect(() => {
    if (data && !data.items.length) onDone(); // tidak ada yang bisa dipanaskan
  }, [data, onDone]);

  if (error)
    return (
      <>
        <Failed error={error} retry={reload} />
        <p className="state"><button className="btn" onClick={onDone}>Lewati pemanasan</button></p>
      </>
    );
  if (!data?.items.length) return <Loading />;

  const cards = data.items.map((i) => (typeof i === "string" ? { text: i } : i));
  const card = cards[index];
  const shown = card.word ?? card.text;
  const last = index + 1 === cards.length;
  return (
    <main className={`session tone-${stage.number}`}>
      <header>
        <BackLink to={home}>Kembali</BackLink>
        <p>
          <strong>Pemanasan</strong>
          <span>{index + 1} dari {cards.length}</span>
          <ChildTag />
        </p>
        <button className="btn btn-quiet" onClick={onDone}>Lewati</button>
      </header>
      <div className="steps" aria-hidden="true">
        {cards.map((c, n) => <span key={n} className={n === index ? "now" : n < index ? "done" : ""} />)}
      </div>
      <div className="reading">
        {card.affix ? <AffixHint card={card} /> : <p className="clock"><span>Santai saja, ini tidak dinilai</span></p>}
        <div className="reading-text" aria-live="polite">
          <Blocks key={index} text={shown} />
        </div>
      </div>
      <div className="controls">
        <div className="tools">
          <Tool icon="kembali" disabled={index === 0} onClick={() => setIndex(index - 1)}>Sebelumnya</Tool>
          {speak && <Tool icon="dengar" onClick={() => speak(shown)}>Dengarkan</Tool>}
        </div>
        <button className="btn btn-main" onClick={() => (last ? onDone() : setIndex(index + 1))}>
          {last ? "Mulai latihan" : "Lanjut"}
        </button>
      </div>
    </main>
  );
}

function Runner({ kind, title, stage, childId, lessonId, home, preExam, slowMs, initialItems, again }) {
  const exam = kind === "ujian";
  const [index, setIndex] = useState(0);
  const [grades, setGrades] = useState({});
  const [taps, setTaps] = useState({}); // per bacaan: urutan bagian yang diketuk, misalnya ku, ku, da = [0, 0, 1]
  const [times, setTimes] = useState({}); // milidetik sampai dinilai pertama kali
  const [started, setStarted] = useState(false); // false = hitungan mundur
  const [reviewing, setReviewing] = useState(false);
  const [capital, setCapital] = useState(false);
  const [saved, setSaved] = useState(null);
  const [checks, setChecks] = useState({}); // per bacaan: milidetik saat tiap bagian ditandai tepat, misalnya [1800, null]
  const [slow, setSlow] = useState(false); // waktu bacaan sekarang sudah melewati batas
  const onSlow = useCallback((value) => setSlow(value), []);
  const speak = useIndonesianVoice();
  const [before] = useState(() => new Map(preExam.map((i) => [i.text, i.duration_ms])));
  const drilling = DRILL_STAGES.includes(stage.number) && !exam; // ujian tidak boleh ditambah soal
  const evaluation = useRpc("getEvaluation", drilling ? { child_id: childId } : null);
  const often = evaluation.data?.suku_kata.map((r) => r.text) ?? [];

  const repeatsOf = ({ id, text }) => splitParts(text).map((_, i) => (taps[id] ?? []).filter((t) => t === i).length);
  const checksOf = ({ id, text }) => splitParts(text).map((_, i) => checks[id]?.[i] ?? null);
  const entry = (text, round, drill) => ({ id: `${drill ? "u:" : ""}${text}#${round}`, text, round, drill });
  // Materi yang bermasalah ditambahkan lagi di ujung sampai bacaannya bersih.
  const requeue = (queue, results, durations) => {
    for (const e of queue) {
      const reading = { result: results[e.id], repeats: repeatsOf(e), duration_ms: durations[e.id] };
      if (reading.result && needsAgain(reading, slowMs)) queue.push(entry(e.text, e.round + 1, e.drill));
    }
    return queue;
  };
  // Antrean bacaan. Di tahap 3 dan 4, suku kata yang diulang dipadukan menjadi latihan tambahan di ujung.
  const queueFor = (results, durations) => {
    const queue = initialItems.map((text) => entry(text, 1, false));
    if (exam) return queue;
    requeue(queue, results, durations);
    if (!drilling) return queue;
    const drills = drillPairs(repeatedSyllables(queue, repeatsOf), often).map((text) => entry(text, 1, true));
    return [...queue, ...requeue(drills, results, durations)];
  };
  const items = queueFor(grades, times);
  const elapsed = useStopwatch(started && !reviewing ? items[index].id : null);

  const graded = items.filter((i) => grades[i.id]);
  const dirty = !saved && (graded.length > 0 || Object.values(taps).some((t) => t.length > 0));
  useLeaveGuard(dirty, "Penilaian sesi ini belum disimpan. Yakin mau keluar?");

  // `at`: waktu baca yang dicatat, bila sudah diukur sebelumnya (lancar otomatis).
  const grade = (result, at) => {
    const { id } = items[index];
    const results = { ...grades, [id]: result };
    setGrades(results);
    // Kembali untuk membetulkan nilai tidak mengubah waktu bacanya.
    const recorded = times[id] == null ? { ...times, [id]: at ?? elapsed() } : times;
    setTimes(recorded);
    if (index + 1 < queueFor(results, recorded).length) setIndex(index + 1);
    else setReviewing(true);
  };

  if (saved) return <Result {...{ saved, stage, home, childId, again, preExam, slowMs }} />;
  if (reviewing)
    return (
      <Review
        {...{ kind, title, stage, childId, lessonId, grades, repeatsOf, checksOf, times, slowMs, home, setSaved }}
        items={graded}
        resume={graded.length < items.length && (() => {
          setReviewing(false);
          setStarted(false);
        })}
      />
    );

  if (!started) return <Countdown tone={`tone-${stage.number}`} label="Siap-siap membaca" onDone={() => setStarted(true)} />;

  const { id, text: item, round, drill } = items[index];
  const parts = splitParts(item);
  const tapped = taps[id] ?? [];
  const repeats = repeatsOf(items[index]);
  const check = checksOf(items[index]);
  const earlier =
    round > 1 ? times[entry(item, round - 1, drill).id] : lessonId === "pra-ujian" && !drill ? before.get(item) : null;
  // Tanda tepat berurutan dari kiri, melewati bagian yang diulang. Bacaan yang sudah dinilai tidak bisa ditandai lagi.
  const nextPart = grades[id] ? -1 : parts.findIndex((_, i) => check[i] == null && !repeats[i]);
  const tap = (part) => {
    setTaps({ ...taps, [id]: [...tapped, part] });
    if (grades[id] === "lancar") setGrades({ ...grades, [id]: "ragu" }); // yang diulang bukan lancar
  };
  const markRight = (part) => {
    const at = elapsed();
    const next = check.map((c, i) => (i === part ? at : c));
    setChecks({ ...checks, [id]: next });
    // Satu-satunya jalan ke lancar: semua bagian tepat, tidak ada yang diulang, masih dalam batas waktu.
    if (next.every((c) => c != null) && at <= slowMs) grade("lancar", at);
  };
  const marks = parts.map((_, i) => (repeats[i] ? "ulang" : check[i] != null ? "tepat" : i === nextPart ? "next" : null));
  const right = check.filter((c) => c != null).length;
  const repeated = repeats.some(Boolean);
  let say = "Ayo, kamu bisa!";
  if (repeated) say = "Huhu… ada yang diulang";
  else if (slow) say = "Huhu… waktunya lewat";
  else if (right) say = "Bagus, terus!";
  let autoLabel = `Tepat ${right} dari ${parts.length}`;
  if (grades[id] === "lancar") autoLabel = "Lancar";
  else if (repeated) autoLabel = "Ada yang diulang";
  else if (slow) autoLabel = "Lewat batas waktu";
  return (
    <main className={`session tone-${stage.number}`}>
      <header>
        <BackLink to={home}>Kembali</BackLink>
        <p>
          <strong>{drill ? "Latihan suku kata" : title}</strong>
          <span>{index + 1} dari {items.length}</span>
          <ChildTag />
        </p>
        <button
          className="btn btn-quiet"
          style={{ visibility: !exam && graded.length ? "visible" : "hidden" }}
          onClick={() => setReviewing(true)}
        >
          Selesai
        </button>
      </header>
      <div className="steps" aria-hidden="true">
        {items.map((i, n) => (
          <span key={i.id} className={`${n === index ? "now" : grades[i.id] ? "done" : ""} ${i.drill ? "drill" : ""}`} />
        ))}
      </div>

      <div className="reading">
        <p className="clock">
          <Timer key={id} elapsed={elapsed} recorded={times[id]} slowMs={slowMs} alarm={!exam} onSlow={onSlow} />
          {earlier != null && <small className={earlier > slowMs ? "slow" : ""}>Tadi {formatSeconds(earlier)}</small>}
          {round > 1 && <strong className="again">Baca lagi sampai lancar!</strong>}
          {drill && round === 1 && <strong className="again">Suku kata yang tadi diulang</strong>}
        </p>
        <div className="reading-text" aria-live="polite">
          <Blocks key={id} text={capital ? item.toUpperCase() : item} marks={marks} />
        </div>
        {!exam && <LiveMood sad={repeated || slow} cause={`${id}-${tapped.length}-${slow}`} say={say} />}
      </div>

      <div className="controls">
        <div className="repeats" role="group" aria-labelledby="petunjuk-ulang">
          <p id="petunjuk-ulang">Ketuk ✓ berurutan setiap bagian yang dibaca tepat, ↻ setiap kali anak salah atau mengulang. Ketukan tidak bisa dibatalkan.</p>
          <div>
            {parts.map((part, i) => (
              <div key={i} className={`part ${repeats[i] ? "part-ulang" : check[i] != null ? "part-tepat" : ""}`}>
                <button
                  className="btn part-ok"
                  aria-pressed={check[i] != null}
                  disabled={i !== nextPart}
                  aria-label={`${bare(part)} tepat`}
                  onClick={() => markRight(i)}
                >
                  <span aria-hidden="true">✓</span> {bare(part)}
                </button>
                <button
                  className={`btn part-again ${repeats[i] ? "counted" : ""}`}
                  disabled={check[i] != null || repeats[i] >= 99} // yang sudah tepat dianggap sudah bisa
                  aria-label={`${bare(part)} diulang, sudah ${repeats[i]} kali`}
                  onClick={() => tap(i)}
                >
                  <span aria-hidden="true">↻</span> <b>{repeats[i]}×</b>
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="tools">
          <Tool icon="kembali" disabled={index === 0} onClick={() => setIndex(index - 1)}>Sebelumnya</Tool>
          {stage.number === 1 && (
            <Tool icon="huruf" onClick={() => setCapital(!capital)}>
              {capital ? "Pakai huruf kecil" : "Pakai huruf besar"}
            </Tool>
          )}
          {!exam && speak && <Tool icon="dengar" onClick={() => speak(item)}>Dengarkan</Tool>}
        </div>

        <div className="grades" role="group" aria-label="Penilaian orang tua">
          <p className={`grade grade-lancar grade-auto ${grades[id] === "lancar" ? "reached" : ""}`} aria-live="polite">
            <Face result="lancar" />
            <span>{autoLabel}</span>
            <small>otomatis</small>
          </p>
          {["ragu", "belum"].map((key) => (
            <button
              key={key}
              className={`grade grade-${key}`}
              aria-pressed={grades[id] === key}
              disabled={Boolean(grades[id]) && RANK[key] > RANK[grades[id]]} // nilai hanya boleh diturunkan
              onClick={() => grade(key)}
            >
              <Face result={key} />
              {RESULTS[key].label}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}

function Review({ kind, title, stage, childId, lessonId, items, grades, repeatsOf, checksOf, times, slowMs, home, setSaved, resume }) {
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const heading = useFocusOnOpen();
  const readings = items.filter((i) => !i.drill);
  const drills = items.filter((i) => i.drill);

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      const body = {
        stage: stage.number,
        kind,
        lesson: lessonId ?? null,
        note,
        items: readings.map((i) => ({
          text: i.text,
          result: grades[i.id],
          repeats: repeatsOf(i),
          duration_ms: times[i.id],
          checks: checksOf(i),
          undos: 0, // hitungan tidak bisa dibatalkan
        })),
      };
      setSaved(await rpc("saveAttempt", { child_id: childId, ...body }));
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <main className="page sheet">
      <h1 ref={heading} tabIndex={-1}>Periksa penilaian</h1>
      <p>{title}. Nilai dan waktu di bawah sudah terkunci. Waktu berwarna merah melewati batas {slowMs / 1000} detik.</p>
      <ReviewList {...{ items: readings, grades, repeatsOf, times, slowMs }} />
      {drills.length > 0 && (
        <>
          <h2>Latihan suku kata yang diulang</h2>
          <p>Pasangan suku kata yang tadi diulang. Hanya untuk berlatih, tidak ikut disimpan dan tidak memengaruhi nilai.</p>
          <ReviewList {...{ items: drills, grades, repeatsOf, times, slowMs }} />
        </>
      )}
      <label>
        Catatan (boleh dikosongkan)
        <textarea
          rows={3}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Misalnya: masih tertukar antara b dan d"
        />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button className="btn btn-main" disabled={busy || !readings.length} onClick={save}>{busy ? "Menyimpan…" : "Simpan hasil"}</button>
        {resume && <button className="btn" disabled={busy} onClick={resume}>Lanjutkan bacaan</button>}
        <Link className="btn btn-quiet" to={home}>Keluar tanpa menyimpan</Link>
      </div>
    </main>
  );
}

function ReviewList({ items, grades, repeatsOf, times, slowMs }) {
  return (
    <ul className="review-list">
      {items.map((item) => (
        <li key={item.id} className={`row-${grades[item.id]}`}>
          <span>
            {item.text}
            <small>
              {item.round > 1 && `Bacaan ke-${item.round}, `}
              <span className={times[item.id] > slowMs ? "slow" : ""}>{formatSeconds(times[item.id])}</span>
              {repeatsOf(item).some(Boolean) && `, diulang: ${repeatsText(item.text, repeatsOf(item))}`}
            </small>
          </span>
          <b><span aria-hidden="true">{RESULTS[grades[item.id]].mark}</span> {RESULTS[grades[item.id]].label}</b>
        </li>
      ))}
    </ul>
  );
}

/** Langkah yang disarankan setelah hasil disimpan, supaya tidak perlu kembali ke halaman tahap. */
function nextStep({ saved, stage, nextStage, preExamLeft, home, childId }) {
  const exam = { to: `${home}/ujian`, label: `Lanjut ke ujian tahap ${stage.number}` };
  const preExam = { to: `${home}/latihan/pra-ujian`, label: "Lanjut ke pra ujian" };
  if (saved.kind === "ujian") {
    if (!saved.passed) return preExam;
    return nextStage && { to: `/anak/${childId}/tahap/${nextStage.number}`, label: `Lanjut ke tahap ${nextStage.number}` };
  }
  if (saved.lesson === "pra-ujian") return preExamLeft ? null : exam;
  if (!saved.passed) return null; // ulangi latihan ini dulu
  const last = preExamLeft ? preExam : exam;
  const lesson = stage.lessons[stage.lessons.findIndex((l) => l.id === saved.lesson) + 1];
  return lesson ? { to: `${home}/latihan/${lesson.id}`, label: `Latihan berikutnya: ${lesson.title}` } : last;
}

function Result({ saved, stage, home, childId, again, preExam, slowMs }) {
  const { curriculum } = useApp();
  const heading = useFocusOnOpen();
  const exam = saved.kind === "ujian";
  const latest = [...new Map(saved.items.map((i) => [i.text, i])).values()]; // bacaan terakhir tiap materi
  const attention = latest.filter((i) => needsAgain(i, slowMs));
  // Isi pra ujian sekarang: yang baru saja bermasalah, ditambah yang lama dan belum dibaca lagi.
  const preExamLeft = attention.length > 0 || preExam.some((p) => !saved.items.some((i) => i.text === p.text));
  const next = curriculum.stages.find((s) => s.number === stage.number + 1);

  const step = nextStep({ saved, stage, nextStage: next, preExamLeft, home, childId });

  const canRepeat = !exam || !preExamLeft; // ujian menunggu pra ujian lulus
  // Riang hanya bila lulus dan bacaan terakhir tiap materi lancar, tanpa diulang, dalam batas waktu.
  const happy = (saved.lesson === "pra-ujian" ? !preExamLeft : saved.passed) && attention.length === 0;

  let title = saved.passed ? "Latihan lulus!" : "Latihan belum lulus";
  let message = saved.passed
    ? null
    : `Latihan lulus setelah semua materinya dibaca lancar, tanpa diulang, paling lama ${slowMs / 1000} detik.`;
  if (saved.lesson === "pra-ujian") {
    title = preExamLeft ? "Pra ujian belum lulus" : "Pra ujian lulus!";
    message = preExamLeft
      ? `Ujian terbuka setelah semua materi pra ujian dibaca lancar, tanpa diulang, paling lama ${slowMs / 1000} detik.`
      : `Ujian tahap ${stage.number} sekarang terbuka.`;
  } else if (exam && !saved.passed) {
    title = "Ujian belum lulus, wajib diulang";
    message = "Ujian lulus bila semua soal dibaca lancar tanpa diulang. Luluskan materi di bawah lewat pra ujian, lalu ulangi ujiannya.";
  } else if (exam) {
    title = `Lulus tahap ${stage.number}!`;
    message = next
      ? `Tahap ${next.number}, ${next.title.toLowerCase()}, sekarang terbuka.`
      : "Semua tahap sudah selesai. Saatnya membaca buku cerita bersama.";
  }

  return (
    <main className="page sheet">
      <BackLink to={home}>Kembali ke tahap {stage.number}</BackLink>
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      <ResultMood happy={happy}>
        <p className={`score tone-${stage.number}`}><strong>{saved.score}</strong> dari 100</p>
      </ResultMood>
      {saved.items.length > latest.length && <p>Nilai dihitung dari bacaan pertama tiap materi.</p>}
      {message && <p>{message}</p>}
      {attention.length > 0 ? (
        <>
          <h2>Perlu dicermati</h2>
          <ul className="chips">{attention.map((i) => <ItemChip key={i.text} {...i} slowMs={slowMs} />)}</ul>
        </>
      ) : (
        <p>Semuanya dibaca dengan lancar tanpa diulang, masing-masing paling lama {slowMs / 1000} detik.</p>
      )}
      <div className="actions">
        {step && <Link className="btn btn-main" to={step.to}>{step.label}</Link>}
        {canRepeat && (
          <button className={`btn ${step ? "" : "btn-main"}`} onClick={again}>
            {exam ? "Ujian lagi" : saved.lesson === "pra-ujian" ? "Ulangi pra ujian" : "Latihan lagi"}
          </button>
        )}
        <Link className="btn" to={`/anak/${childId}/perkembangan`}>Lihat perkembangan</Link>
        <Link className="btn" to="/">Beranda</Link>
      </div>
      {!exam && <RestPicker />}
    </main>
  );
}
