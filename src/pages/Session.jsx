import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useBlocker, useParams } from "react-router-dom";
import { api, useApi } from "../api.js";
import { BackLink, bare, Blocks, Face, Failed, formatSeconds, ItemChip, Loading, repeatsText, RESULTS, splitParts, useApp, useIndonesianVoice } from "../ui.jsx";

const shuffle = (list) =>
  list
    .map((x) => [Math.random(), x])
    .sort((a, b) => a[0] - b[0])
    .map(([, x]) => x);

const MAX_MS = 3_600_000; // batas yang diterima server

/** Mengukur waktu sejak `key` berganti. Berhenti selama layar mati atau pindah aplikasi. */
function useStopwatch(key) {
  const start = useRef(0);
  useEffect(() => {
    start.current = performance.now();
    let hiddenAt = null;
    const onVisibility = () => {
      if (document.hidden) hiddenAt = performance.now();
      else if (hiddenAt !== null) {
        start.current += performance.now() - hiddenAt;
        hiddenAt = null;
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [key]);
  return useCallback(() => Math.min(MAX_MS, Math.round(performance.now() - start.current)), []);
}

/** Waktu yang berjalan, atau waktu tersimpan bila materinya sudah dinilai. */
function Timer({ elapsed, recorded, slowMs }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (recorded != null) return;
    const id = setInterval(() => !document.hidden && setSeconds(Math.floor(elapsed() / 1000)), 200);
    return () => clearInterval(id);
  }, [elapsed, recorded]);
  const slow = recorded != null ? recorded > slowMs : seconds * 1000 >= slowMs;
  return (
    <span role="timer" className={slow ? "slow" : ""}>
      {recorded != null ? formatSeconds(recorded) : `${seconds} detik`}
    </span>
  );
}

/** Menyiapkan daftar bacaan, lalu menyerahkannya ke Runner. */
export default function Session({ kind }) {
  const { childId, number, lessonId } = useParams();
  const { curriculum } = useApp();
  const [round, setRound] = useState(0); // "ulangi" memuat soal baru dari server
  const exam = kind === "ujian";
  const base = `/children/${childId}`;
  const source = useApi(`${exam ? `${base}/stages/${number}/exam` : `${base}/progress`}?ronde=${round}`);

  const home = `/anak/${childId}/tahap/${number}`;
  const stage = curriculum.stages.find((s) => s.number === Number(number));
  if (!stage) return <Navigate to={`/anak/${childId}`} replace />;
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

  return (
    <Runner
      key={`${lessonId}-${round}`} // latihan berikutnya harus mulai dari awal
      initialItems={exam ? items : shuffle(items)} // soal ujian sudah diacak server
      {...{ kind, title, stage, childId, lessonId, home, preExam, slowMs }}
      again={() => setRound((r) => r + 1)}
    />
  );
}

const TOOLS = {
  kembali: "M15 5l-7 7 7 7",
  batal: "M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10H9",
  huruf: "M3 18 8 6l5 12M4.7 14h6.6M20.5 11v7M20.5 14.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  dengar: "M4 10v4h4l5 4V6L8 10H4ZM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11",
};

/** Tombol bantu. Di layar kecil hanya ikonnya yang tampil. */
function Tool({ icon, children, ...props }) {
  return (
    <button className="btn btn-quiet tool" {...props}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={TOOLS[icon]} /></svg>
      <span>{children}</span>
    </button>
  );
}

const COUNTDOWN = ["3", "2", "1", "Mulai!"];

/** Hitungan mundur sebelum soal pertama. Sengaja tidak bisa ditutup, dan soalnya belum ditampilkan. */
function Countdown({ tone, onDone }) {
  const [step, setStep] = useState(0);
  const done = useRef(onDone);
  useEffect(() => {
    const id = setTimeout(() => (step + 1 < COUNTDOWN.length ? setStep(step + 1) : done.current()), 1000);
    return () => clearTimeout(id);
  }, [step]);
  return (
    <main className={`countdown tone-${tone}`}>
      <div role="alertdialog" aria-modal="true" aria-label="Bersiap membaca">
        <p>Siap-siap membaca</p>
        <strong key={step} role="status" className={step === COUNTDOWN.length - 1 ? "go" : ""}>{COUNTDOWN[step]}</strong>
      </div>
    </main>
  );
}

function Runner({ kind, title, stage, childId, lessonId, home, preExam, slowMs, initialItems, again }) {
  const exam = kind === "ujian";
  const [items] = useState(initialItems);
  const [index, setIndex] = useState(0);
  const [grades, setGrades] = useState({});
  const [taps, setTaps] = useState({}); // per materi: urutan bagian yang diketuk, misalnya ku, ku, da = [0, 0, 1]
  const [times, setTimes] = useState({}); // milidetik sampai dinilai pertama kali
  const [started, setStarted] = useState(false); // false = hitungan mundur
  const [reviewing, setReviewing] = useState(false);
  const [capital, setCapital] = useState(false);
  const [saved, setSaved] = useState(null);
  const speak = useIndonesianVoice();
  const elapsed = useStopwatch(started && !reviewing ? items[index] : null);
  const [before] = useState(() => new Map(preExam.map((i) => [i.text, i.duration_ms])));

  const graded = items.filter((i) => grades[i]);
  const dirty = !saved && (graded.length > 0 || Object.values(taps).some((t) => t.length > 0));
  const repeatsOf = (text) => splitParts(text).map((_, i) => (taps[text] ?? []).filter((t) => t === i).length);
  const blocker = useBlocker(dirty);
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm("Penilaian sesi ini belum disimpan. Yakin mau keluar?")) blocker.proceed();
    else blocker.reset();
  }, [blocker]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const grade = (result) => {
    const text = items[index];
    setGrades({ ...grades, [text]: result });
    // Kembali untuk membetulkan nilai tidak mengubah waktu bacanya.
    if (times[text] == null) setTimes({ ...times, [text]: elapsed() });
    if (index + 1 < items.length) setIndex(index + 1);
    else setReviewing(true);
  };

  if (saved) return <Result {...{ saved, stage, home, childId, again, preExam, slowMs }} />;
  if (reviewing)
    return (
      <Review
        {...{ kind, title, stage, childId, lessonId, grades, repeatsOf, times, slowMs, home, setSaved }}
        items={graded}
        resume={graded.length < items.length && (() => {
          setReviewing(false);
          setStarted(false);
        })}
      />
    );

  if (!started) return <Countdown tone={stage.number} onDone={() => setStarted(true)} />;

  const item = items[index];
  const tapped = taps[item] ?? [];
  const repeats = repeatsOf(item);
  const tap = (part) => {
    setTaps({ ...taps, [item]: [...tapped, part] });
    if (grades[item] === "lancar") setGrades({ ...grades, [item]: "ragu" }); // yang diulang bukan lancar
  };
  return (
    <main className={`session tone-${stage.number}`}>
      <header>
        <BackLink to={home}>Kembali</BackLink>
        <p>
          <strong>{title}</strong>
          <span>{index + 1} dari {items.length}</span>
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
          <span key={i} className={n === index ? "now" : grades[i] ? "done" : ""} />
        ))}
      </div>

      <div className="reading">
        <p className="clock">
          <Timer key={item} elapsed={elapsed} recorded={times[item]} slowMs={slowMs} />
          {lessonId === "pra-ujian" && before.get(item) != null && <small className={before.get(item) > slowMs ? "slow" : ""}>Tadi {formatSeconds(before.get(item))}</small>}
        </p>
        <div className="reading-text" aria-live="polite">
          <Blocks key={item} text={capital ? item.toUpperCase() : item} />
        </div>
      </div>

      <div className="controls">
        <div className="repeats" role="group" aria-labelledby="petunjuk-ulang">
          <p id="petunjuk-ulang">Ketuk setiap kali anak salah atau mengulang</p>
          <div>
            {splitParts(item).map((part, i) => (
              <button
                key={i}
                className={`btn ${repeats[i] ? "counted" : ""}`}
                disabled={repeats[i] >= 99}
                aria-label={`${bare(part)}, diulang ${repeats[i]} kali`}
                onClick={() => tap(i)}
              >
                {bare(part)} <b>{repeats[i]}×</b>
              </button>
            ))}
          </div>
        </div>

        <div className="tools">
          <Tool icon="kembali" disabled={index === 0} onClick={() => setIndex(index - 1)}>Sebelumnya</Tool>
          <Tool
            icon="batal"
            disabled={!tapped.length}
            onClick={() => setTaps({ ...taps, [item]: tapped.slice(0, -1) })}
          >
            Batalkan hitungan
          </Tool>
          {stage.number === 1 && (
            <Tool icon="huruf" onClick={() => setCapital(!capital)}>
              {capital ? "Pakai huruf kecil" : "Pakai huruf besar"}
            </Tool>
          )}
          {!exam && speak && <Tool icon="dengar" onClick={() => speak(item)}>Dengarkan</Tool>}
        </div>

        <div className="grades" role="group" aria-label="Penilaian orang tua">
          {Object.entries(RESULTS).map(([key, r]) => (
            <button
              key={key}
              className={`grade grade-${key}`}
              aria-pressed={grades[item] === key}
              disabled={key === "lancar" && tapped.length > 0}
              onClick={() => grade(key)}
            >
              <Face result={key} />
              {r.label}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}

function useFocusOnOpen() {
  const ref = useRef(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    ref.current?.focus();
  }, []);
  return ref;
}

function Review({ kind, title, stage, childId, lessonId, items, grades, repeatsOf, times, slowMs, home, setSaved, resume }) {
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const heading = useFocusOnOpen();

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      const body = {
        stage: stage.number,
        kind,
        lesson: lessonId ?? null,
        note,
        items: items.map((text) => ({
          text,
          result: grades[text],
          repeats: repeatsOf(text),
          duration_ms: times[text],
        })),
      };
      setSaved(await api(`/children/${childId}/attempts`, { method: "POST", body }));
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <main className="page sheet">
      <h1 ref={heading} tabIndex={-1}>Periksa penilaian</h1>
      <p>{title}. Nilai dan waktu di bawah sudah terkunci. Waktu berwarna merah melewati batas {slowMs / 1000} detik.</p>
      <ul className="review-list">
        {items.map((item) => (
          <li key={item} className={`row-${grades[item]}`}>
            <span>
              {item}
              <small>
                <span className={times[item] > slowMs ? "slow" : ""}>{formatSeconds(times[item])}</span>
                {repeatsOf(item).some(Boolean) && `, diulang: ${repeatsText(item, repeatsOf(item))}`}
              </small>
            </span>
            <b><span aria-hidden="true">{RESULTS[grades[item]].mark}</span> {RESULTS[grades[item]].label}</b>
          </li>
        ))}
      </ul>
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
        <button className="btn btn-main" disabled={busy} onClick={save}>{busy ? "Menyimpan…" : "Simpan hasil"}</button>
        {resume && <button className="btn" disabled={busy} onClick={resume}>Lanjutkan bacaan</button>}
        <Link className="btn btn-quiet" to={home}>Keluar tanpa menyimpan</Link>
      </div>
    </main>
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
  const last = preExamLeft ? preExam : exam;
  const lesson = stage.lessons[stage.lessons.findIndex((l) => l.id === saved.lesson) + 1];
  return lesson ? { to: `${home}/latihan/${lesson.id}`, label: `Latihan berikutnya: ${lesson.title}` } : last;
}

function Result({ saved, stage, home, childId, again, preExam, slowMs }) {
  const { curriculum } = useApp();
  const heading = useFocusOnOpen();
  const exam = saved.kind === "ujian";
  // Aturannya harus sama dengan _pre_exam di BE/app/main.py.
  const attention = saved.items.filter(
    (i) => i.result !== "lancar" || i.repeats?.some(Boolean) || i.duration_ms > slowMs,
  );
  // Isi pra ujian sekarang: yang baru saja bermasalah, ditambah yang lama dan belum dibaca lagi.
  const preExamLeft = attention.length > 0 || preExam.some((p) => !saved.items.some((i) => i.text === p.text));
  const next = curriculum.stages.find((s) => s.number === stage.number + 1);

  const step = nextStep({ saved, stage, nextStage: next, preExamLeft, home, childId });

  const canRepeat = !exam || !preExamLeft; // ujian menunggu pra ujian lulus

  let title = "Latihan tersimpan";
  let message = null;
  if (saved.lesson === "pra-ujian") {
    title = preExamLeft ? "Pra ujian belum lulus" : "Pra ujian lulus!";
    message = preExamLeft
      ? `Ujian terbuka setelah semua materi pra ujian dibaca lancar, tanpa diulang, paling lama ${slowMs / 1000} detik.`
      : `Ujian tahap ${stage.number} sekarang terbuka.`;
  } else if (exam && !saved.passed) {
    title = "Belum lulus, tidak apa-apa";
    message = `Nilai lulus adalah ${curriculum.pass_score}. Luluskan materi di bawah lewat pra ujian, lalu coba ujian lagi.`;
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
      <p className={`score tone-${stage.number}`}><strong>{saved.score}</strong> dari 100</p>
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
    </main>
  );
}
