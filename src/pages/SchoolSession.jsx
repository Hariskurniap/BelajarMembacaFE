import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { rpc, useRpc } from "../rpc.js";
import { ResultMood } from "../Mood.jsx";
import { RestPicker } from "../Rest.jsx";
import { MistakeList, Stars, subjectTone, unitTone } from "../school.jsx";
import { shuffle, Tool, useFocusOnOpen, useLeaveGuard, useStopwatch } from "../sessionParts.jsx";
import { BackLink, ChildTag, Failed, Loading, useIndonesianVoice } from "../ui.jsx";

const PRAISE_MS = 1000; // lama tulisan "Benar!" sebelum soal berikutnya
const GUARD_MS = 300; // supaya ketukan ganda tidak ikut menjawab soal berikutnya
const SIGN_WORDS = { "+": "ditambah", "−": "dikurangi", "×": "dikali", ":": "dibagi" };

/** Teks soal seperti cara membacanya. Tanda hitung hanya diganti bila diapit bilangan atau titik-titik. */
const spoken = (text) =>
  text
    .replace(/([\d…]) ([+−×:]) (?=[\d…])/g, (_, before, sign) => `${before} ${SIGN_WORDS[sign]} `)
    .replaceAll("=", "sama dengan")
    .replaceAll("…", "titik titik");

/** Pindah dari latihan ke tes, atau ke unit lain, selalu memulai sesi baru. */
export default function SchoolSession() {
  return <Round key={useLocation().pathname} />;
}

/** Mengambil soal, menampilkan pembuka, lalu menyerahkannya ke Quiz. */
function Round() {
  const { childId, grade, subject, kind, number } = useParams();
  const [round, setRound] = useState(0); // "Latihan lagi" mengambil soal baru
  const [started, setStarted] = useState(false);
  const path = `${grade}/${subject}/${kind}/${number}/${round}`; // satu set soal
  const { data, error, reload } = useRpc(
    "getSchoolQuestions",
    { child_id: childId, grade, subject, kind, number },
    { cache: false, round },
  );
  const home = `/anak/${childId}/kelas/${grade}/${subject}`;
  if (error)
    return (
      <>
        <Failed error={error} retry={reload} />
        <p className="state"><BackLink to={home}>Kembali ke daftar unit</BackLink></p>
      </>
    );
  if (!data) return <Loading />;
  const tone = kind === "semester" ? subjectTone(subject) : unitTone(Number(number));
  if (!started) return <Opening {...{ data, kind, home, tone }} onStart={() => setStarted(true)} />;
  return (
    <Quiz
      key={path}
      title={data.title}
      questions={data.items}
      {...{ kind, childId, grade, subject, home, tone }}
      number={Number(number)}
      again={() => {
        setStarted(false);
        setRound((r) => r + 1);
      }}
    />
  );
}

/** Kenalan singkat sebelum latihan, atau petunjuk sebelum tes. */
function Opening({ data, kind, home, tone, onStart }) {
  const speak = useIndonesianVoice();
  const heading = useFocusOnOpen();
  const practice = kind === "latihan";
  const text = practice ? data.intro : `Ada ${data.items.length} soal. Jawab sendiri ya, pelan-pelan saja.`;
  return (
    <main className="page sheet">
      <BackLink to={home}>Kembali ke daftar unit</BackLink>
      <h1 ref={heading} tabIndex={-1}>{practice ? data.title : `Tes: ${data.title}`}</h1>
      <p className={`opening ${tone}`}>{text}</p>
      <div className="actions">
        <button className="btn btn-main" onClick={onStart}>{practice ? "Mulai latihan" : "Mulai tes"}</button>
        {speak && <Tool icon="dengar" onClick={() => speak(spoken(text))}>Dengarkan</Tool>}
      </div>
    </main>
  );
}

function Quiz({ kind, title, questions, childId, grade, subject, number, home, tone, again }) {
  const practice = kind === "latihan";
  const [queue, setQueue] = useState(questions); // di latihan, yang salah ditanyakan lagi di ujung
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [chosen, setChosen] = useState(null); // jawaban yang sedang dibahas, hanya di latihan
  const [finished, setFinished] = useState(false);
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState(null);
  const elapsed = useStopwatch(index);
  const speak = useIndonesianVoice();
  useLeaveGuard(!saved && answers.length > 0, "Jawaban sesi ini belum disimpan. Yakin mau keluar?");

  const question = queue[index];
  const correct = chosen === question.answer;

  const advance = () => {
    window.speechSynthesis?.cancel();
    setChosen(null);
    if (index + 1 < queue.length) setIndex(index + 1);
    else setFinished(true);
  };
  const choose = (answer) => {
    if (chosen !== null || elapsed() < GUARD_MS) return;
    setAnswers([...answers, { id: question.id, answer, duration_ms: elapsed() }]);
    if (!practice) return advance(); // benar atau salahnya baru diberi tahu di akhir
    setChosen(answer);
    if (answer !== question.answer) setQueue([...queue, { ...question, options: shuffle(question.options) }]);
  };
  useEffect(() => {
    if (chosen === null || !correct) return;
    const id = setTimeout(advance, PRAISE_MS);
    return () => clearTimeout(id);
  }, [chosen]);

  const save = () => {
    setError(null);
    rpc("saveSchoolAttempt", { child_id: childId, grade, subject, kind, number, items: answers }).then(setSaved, setError);
  };
  useEffect(() => {
    if (finished) save();
  }, [finished]);

  if (saved) return <Result {...{ saved, title, childId, grade, subject, number, home, tone, again }} />;
  if (finished) return error ? <Failed error={error} retry={save} /> : <Loading />;

  const short = question.options.every((o) => o.length <= 5);
  return (
    <main className={`session ${tone}`}>
      <header>
        <BackLink to={home}>Kembali</BackLink>
        <p>
          <strong>{practice ? "Latihan" : "Tes"}: {title}</strong>
          <span>{index + 1} dari {queue.length}</span>
          <ChildTag />
        </p>
        <button
          className="btn btn-quiet"
          style={{ visibility: practice && answers.length ? "visible" : "hidden" }}
          onClick={() => setFinished(true)}
        >
          Selesai
        </button>
      </header>
      <div className="steps" aria-hidden="true">
        {queue.map((_, n) => <span key={n} className={n === index ? "now" : n < index ? "done" : ""} />)}
      </div>

      <div key={index} className="ask" tabIndex={question.passage ? 0 : undefined}>
        <div>
          {question.passage && <p className="passage">{question.passage}</p>}
          {question.picture && (
            <p className="picture" style={{ "--longest": Math.max(...question.picture.split("\n").map((row) => [...row].length)) }}>
              {question.picture}
            </p>
          )}
          <h1>{question.prompt}</h1>
        </div>
      </div>

      <div className="controls">
        {(practice || speak) && <div className="ask-row">
          {chosen === null ? (
            speak && (
              <Tool icon="dengar" onClick={() => speak(spoken([question.passage, question.prompt].filter(Boolean).join(" ")))}>
                Dengarkan
              </Tool>
            )
          ) : correct ? (
            <p role="status" className="verdict verdict-right">Benar!</p>
          ) : (
            <>
              <p role="status" className="verdict verdict-wrong">Belum tepat. Yang benar: {question.answer}</p>
              <button className="btn btn-main" onClick={advance}>Lanjut</button>
            </>
          )}
        </div>}
        <div className={`answers ${short ? "answers-short" : "answers-text"}`} role="group" aria-label="Pilihan jawaban">
          {question.options.map((o) => (
            <button
              key={`${index}-${o}`}
              className={`answer ${chosen === null ? "" : o === question.answer ? "right" : o === chosen ? "wrong" : ""}`}
              disabled={chosen !== null}
              onClick={() => choose(o)}
            >
              {o}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}

/** Untuk anak: bintang dan pujian. Angkanya ada di halaman perkembangan. */
function Result({ saved, title, childId, grade, subject, number, home, tone, again }) {
  const heading = useFocusOnOpen();
  const { attempt, band, weak, can_test, next_unit, open_semester } = saved;
  const wrong = attempt.items.filter((i) => i.answer !== i.right_answer);
  const list = { to: home, label: "Lihat daftar unit" };
  let steps = [];
  let text, message;

  if (attempt.kind === "latihan") {
    text = attempt.passed ? "Latihan selesai, hebat!" : "Latihan belum selesai";
    message = attempt.passed
      ? `Semua soal ${wrong.length ? "akhirnya " : ""}dijawab dengan benar.`
      : "Latihan selesai setelah semua soalnya dijawab benar.";
    if (attempt.passed && can_test) steps = [{ to: `${home}/tes/${number}`, label: "Lanjut ke tes" }];
  } else if (attempt.kind === "semester") {
    text = attempt.passed ? "Hebat, tes semester selesai!" : "Sedikit lagi!";
    message = attempt.passed
      ? "Kamu ingat banyak pelajaran semester ini."
      : "Latihan lagi unit yang masih sulit, lalu coba tes ini sekali lagi.";
    steps = [list];
  } else if (attempt.passed) {
    text = `Hebat! Unit ${number} lulus`;
    if (open_semester) {
      message = `Semua unit semester ${open_semester} lulus. Tes semesternya sudah terbuka.`;
      steps.push({ to: `${home}/semester/${open_semester}`, label: `Tes semester ${open_semester}` });
    } else {
      message = next_unit ? `Unit ${next_unit} sudah terbuka.` : "Ini unit terakhir di pelajaran ini.";
    }
    steps.push(next_unit ? { to: `${home}/latihan/${next_unit}`, label: `Lanjut ke unit ${next_unit}` } : list);
  } else {
    text = "Sedikit lagi!";
    message = "Latihan lagi bagian yang masih sulit, lalu coba tesnya sekali lagi.";
    steps = [{ to: `${home}/latihan/${number}`, label: "Latihan dulu" }];
  }

  return (
    <main className="page sheet">
      <BackLink to={home}>Kembali ke daftar unit</BackLink>
      <h1 ref={heading} tabIndex={-1}>{text}<small className="result-of">{title}</small></h1>
      <ResultMood happy={attempt.passed}>
        <p className={`score ${tone}`}><Stars band={band} /></p>
      </ResultMood>
      <p>{message}</p>
      <div className="actions">
        {steps.map((s, n) => <Link key={s.to} className={`btn ${n ? "" : "btn-main"}`} to={s.to}>{s.label}</Link>)}
        {attempt.kind === "latihan" && (
          <button className={`btn ${steps.length ? "" : "btn-main"}`} onClick={again}>Latihan lagi</button>
        )}
        <Link className="btn" to={`/anak/${childId}/perkembangan/kelas?kelas=${grade}&mapel=${subject}`}>Lihat perkembangan</Link>
      </div>
      {attempt.kind === "latihan" && <RestPicker />}
      {wrong.length > 0 && (
        <section>
          <h2>Yuk, lihat lagi</h2>
          <p>Yang perlu dilatih: {weak.join(", ")}.</p>
          <MistakeList items={wrong} />
        </section>
      )}
    </main>
  );
}
