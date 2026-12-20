import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { rpc, useRpc } from "../rpc.js";
import { ResultMood } from "../Mood.jsx";
import { RestPicker } from "../Rest.jsx";
import {
  AnswerChip, answerOf, canDraw, filled, isClean, makeStory, numberWord, problemBlocks, sessionPath, spoken, Stacked,
  TenBlocks, toneOf, usesTens,
} from "../arithmetic.jsx";
import { Countdown, Timer, Tool, useFocusOnOpen, useLeaveGuard, useStopwatch } from "../sessionParts.jsx";
import { BackLink, Blocks, ChildTag, Failed, Loading, useIndonesianVoice } from "../ui.jsx";

const PRAISE_MS = 1000; // lama tulisan "Benar!" sebelum soal berikutnya
const SLOW_MESSAGE_MS = 2200; // "Benar, tapi terlalu lama" perlu waktu lebih untuk dibaca
const GUARD_MS = 300; // supaya ketukan ganda tidak ikut menjawab soal berikutnya

/** Mengambil soal, lalu menyerahkannya ke Quiz. */
export default function ArithmeticSession({ kind }) {
  const { childId, topic, number } = useParams();
  const section = Number(useSearchParams()[0].get("bagian") ?? 0); // 0 = tahap yang tidak dibagi
  const [round, setRound] = useState(0); // "Latihan lagi" mengambil soal baru
  const path = `${topic}/${number}/${kind}/${section}/${round}`; // satu set soal
  const { data, error, reload } = useRpc(
    "getArithmeticQuestions",
    { child_id: childId, topic, number, kind, section },
    { cache: false, round },
  );
  const home = `/anak/${childId}/aritmatika/${topic}/${number}`; // halaman tahapnya
  if (error)
    return (
      <>
        <Failed error={error} retry={reload} />
        <p className="state"><BackLink to={home}>Kembali ke tahap {number}</BackLink></p>
      </>
    );
  if (!data) return <Loading />;
  return (
    <Quiz
      key={path}
      title={data.title}
      questions={data.items}
      slowMs={data.slow_ms}
      {...{ kind, childId, topic, home }}
      number={Number(number)}
      section={section}
      again={() => setRound((r) => r + 1)}
    />
  );
}

const row = (count, className) =>
  Array.from({ length: count }, (_, i) => <i key={className + i} className={className} />);

/** Benda untuk dihitung. Pada pengurangan, yang diambil dicoret. Bila ada angka yang hilang,
 * bagian itu digambar kosong: anak menghitung yang kosong. */
function Dots({ topic, a, b, form }) {
  return (
    <div className="dots" aria-hidden="true">
      {form === "kanan" || form === "kiri" ? (
        <span>{row(form === "kiri" ? a : 0, "empty")}{row(form === "kiri" ? b : a, "first")}{row(form === "kanan" ? b : 0, "empty")}</span>
      ) : topic === "penjumlahan" ? (
        <>
          <span>{row(a, "first")}</span>
          <span>{row(b, "second")}</span>
        </>
      ) : (
        <span>{row(a - b, "first")}{row(b, "gone")}</span>
      )}
    </div>
  );
}

/** Soal cerita: kalimatnya dan bendanya. Soal gambar: bendanya saja, tanpa angka. */
function Story({ a, b, form, story }) {
  const tens = usesTens({ a, b });
  const picture = (n) =>
    tens ? <TenBlocks n={n} /> : <span>{Array.from({ length: n }, (_, i) => <i key={i}>{story.icon}</i>)}</span>;
  return (
    <div className="story">
      {form === "cerita" && <p>{story.text}</p>}
      <div className={`things ${form === "gambar" && !tens ? "things-big" : ""}`} aria-hidden="true">
        {picture(a)}
        <b>+</b>
        {picture(b)}
        {form === "gambar" && <b>= ?</b>}
      </div>
      {tens && (
        <p className="tens-key" aria-hidden="true">
          <TenBlocks n={10} small /> = 10 <TenBlocks n={1} small /> = 1
        </p>
      )}
    </div>
  );
}

const PROMPTS = {
  kanan: "Angka berapa yang hilang?",
  kiri: "Angka berapa yang hilang?",
  urutan: "Angka berapa yang hilang?",
  gambar: "Ada berapa semuanya?",
  hitung: "Ada berapa?",
  nama: "Angka yang mana?",
};

/** Mengenal angka: nama angkanya ditulis, atau bendanya dihitung (lebih dari 10 memakai batang sepuluhan). */
function Recognize({ a, form, story }) {
  if (form === "nama") return <p className="number-word">{numberWord(a)}</p>;
  return (
    <div className="story">
      <div className={`things ${a > 10 ? "" : "things-big"}`} aria-hidden="true">
        {a > 10 ? <TenBlocks n={a} /> : <span>{Array.from({ length: a }, (_, i) => <i key={i}>{story.icon}</i>)}</span>}
      </div>
      {a > 10 && (
        <p className="tens-key" aria-hidden="true">
          <TenBlocks n={10} small /> = 10 <TenBlocks n={1} small /> = 1
        </p>
      )}
    </div>
  );
}

function Quiz({ kind, title, questions, slowMs, childId, topic, number, section, home, again }) {
  const exam = kind === "ujian";
  // Di latihan, yang salah atau lama ditambahkan lagi di ujung. Ceritanya dibuat sekali, jadi tetap sama saat diulang.
  const [queue, setQueue] = useState(() =>
    questions.map((q) => (["cerita", "gambar", "hitung"].includes(q.form) ? { ...q, story: makeStory(q) } : q)),
  );
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [chosen, setChosen] = useState(null); // jawaban yang sedang dibahas, hanya di latihan
  const [pictures, setPictures] = useState(number === 1 && !section);
  const [finished, setFinished] = useState(false);
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState(null);
  const [started, setStarted] = useState(false); // false = hitungan mundur
  const elapsed = useStopwatch(started ? index : null);
  const speak = useIndonesianVoice();
  useLeaveGuard(!saved && answers.length > 0, "Jawaban sesi ini belum disimpan. Yakin mau keluar?");

  const question = queue[index];
  const right = answerOf(topic, question);
  const story = question.form === "cerita" || question.form === "gambar";
  const correct = chosen === right;
  const given = chosen === null ? null : answers.at(-1); // jawaban yang sedang dibahas
  const clean = given && isClean(topic, given, slowMs);

  const advance = () => {
    setChosen(null);
    if (index + 1 < queue.length) setIndex(index + 1);
    else setFinished(true);
  };
  const choose = (answer) => {
    if (chosen !== null || elapsed() < GUARD_MS) return;
    const item = { a: question.a, b: question.b, form: question.form ?? "hasil", answer, duration_ms: elapsed() };
    setAnswers([...answers, item]);
    if (exam) return advance(); // benar atau salahnya baru diberi tahu di akhir
    setChosen(answer);
    if (!isClean(topic, item, slowMs)) setQueue([...queue, { ...question, options: [...question.options].reverse() }]);
  };
  useEffect(() => {
    if (chosen === null || !correct) return;
    const id = setTimeout(advance, clean ? PRAISE_MS : SLOW_MESSAGE_MS);
    return () => clearTimeout(id);
  }, [chosen]);

  const save = () => {
    setError(null);
    rpc("saveArithmeticAttempt", { child_id: childId, topic, stage: number, section, kind, items: answers }).then(setSaved, setError);
  };
  useEffect(() => {
    if (finished) save();
  }, [finished]);

  if (saved) return <Result {...{ saved, title, childId, home, topic, number, section, slowMs, again }} />;
  if (finished) return error ? <Failed error={error} retry={save} /> : <Loading />;

  if (!started)
    return <Countdown tone={toneOf(topic, number)} label={section ? title.split(": ")[1] : "Siap-siap berhitung"} onDone={() => setStarted(true)} />;

  return (
    <main className={`session ${toneOf(topic, number)}`}>
      <header>
        <BackLink to={home}>Kembali</BackLink>
        <p>
          <strong>{exam ? "Ujian" : "Latihan"} {title.split(": ")[0].toLowerCase()}</strong>
          <span>{index + 1} dari {queue.length}</span>
          <ChildTag />
        </p>
        <button
          className="btn btn-quiet"
          style={{ visibility: !exam && answers.length ? "visible" : "hidden" }}
          onClick={() => setFinished(true)}
        >
          Selesai
        </button>
      </header>
      <div className="steps" aria-hidden="true">
        {queue.map((_, n) => <span key={n} className={n === index ? "now" : n < index ? "done" : ""} />)}
      </div>

      <div className="reading">
        <p className="clock">
          <Timer key={index} elapsed={elapsed} recorded={given?.duration_ms} slowMs={slowMs} alarm={!exam} />
          {chosen === null ? (
            <span role="status">{PROMPTS[question.form] ?? (story ? "Ayo hitung!" : "Berapa hasilnya?")}</span>
          ) : clean ? (
            <span role="status" className="verdict-right">Benar!</span>
          ) : correct ? (
            <span role="status" className="verdict-slow">Benar, tapi terlalu lama. Nanti dicoba lagi.</span>
          ) : (
            <span role="status" className="verdict-wrong">Belum tepat. {filled(topic, question, right)}</span>
          )}
        </p>
        <div className="sum">
          {question.form === "nama" || question.form === "hitung" ? (
            <Recognize key={index} {...question} />
          ) : story ? (
            <Story key={index} {...question} />
          ) : question.form === "bersusun" ? (
            <Stacked key={index} topic={topic} a={question.a} b={question.b} answer={correct ? right : undefined} />
          ) : (
            <>
              <Blocks key={index} text={problemBlocks(topic, question)} />
              {!exam && pictures && canDraw(topic, question) && <Dots topic={topic} {...question} />}
            </>
          )}
        </div>
      </div>

      <div className="controls">
        {!exam && (
          <div className="next-row">
            {chosen !== null && !correct ? (
              <button className="btn btn-main" onClick={advance}>Lanjut</button>
            ) : (
              <div className="tools">
                {canDraw(topic, question) && !story && (
                  <Tool icon="gambar" onClick={() => setPictures(!pictures)}>
                    {pictures ? "Tutup gambar" : "Bantu gambar"}
                  </Tool>
                )}
                {speak && (
                  <Tool
                    icon="dengar"
                    onClick={() => speak(spoken(topic, question))}
                  >
                    Dengarkan
                  </Tool>
                )}
              </div>
            )}
          </div>
        )}
        <div className="answers" role="group" aria-label="Pilihan jawaban">
          {question.options.map((n) => (
            <button
              key={`${index}-${n}`}
              className={`answer ${chosen === null ? "" : n === right ? "right" : n === chosen ? "wrong" : ""}`}
              disabled={chosen !== null}
              onClick={() => choose(n)}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}

function Result({ saved, title, childId, home, topic, number, section, slowMs, again }) {
  const heading = useFocusOnOpen();
  const { attempt, can_exam, next } = saved;
  const here = (kind) => sessionPath(childId, topic, number, section, kind);
  const exam = attempt.kind === "ujian";
  const mistakes = attempt.items.filter((i) => i.answer !== answerOf(topic, i));
  const slow = attempt.items.filter((i) => i.answer === answerOf(topic, i) && i.duration_ms > slowMs);
  const limit = `${slowMs / 1000} detik`;
  // Di latihan, yang salah atau lama diulang sampai beres, jadi lulus berarti akhirnya lancar semua.
  const happy = attempt.passed && (!exam || (mistakes.length === 0 && slow.length === 0));

  let text = attempt.passed ? "Latihan lulus!" : "Latihan belum selesai";
  let message = attempt.passed
    ? `Semua soal ${mistakes.length || slow.length ? "akhirnya " : ""}dijawab benar, paling lama ${limit}.`
    : `Latihan lulus setelah semua soalnya dijawab benar, paling lama ${limit}.`;
  let step = attempt.passed && can_exam && { to: here("ujian"), label: "Lanjut ke ujian" };
  if (exam && attempt.passed) {
    const nextName = next && (next.stage === number ? `bagian ${next.section}` : `tahap ${next.stage}`);
    text = `Lulus ${section ? `bagian ${section}` : title.toLowerCase()}!`;
    message = next ? `${nextName[0].toUpperCase()}${nextName.slice(1)} sekarang terbuka.` : "Semua tahap di sini sudah lulus.";
    step = next
      ? { to: sessionPath(childId, topic, next.stage, next.section, "latihan"), label: `Lanjut ke ${nextName}` }
      : { to: `/anak/${childId}/aritmatika`, label: "Pilih hitungan lain" };
  } else if (exam) {
    text = "Ujian belum lulus, wajib diulang";
    message = "Ujian lulus bila semua jawabannya benar. Latih dulu soal yang salah, lalu ulangi ujiannya.";
    step = { to: here("latihan"), label: "Latihan dulu" };
  }

  return (
    <main className="page sheet">
      <BackLink to={home}>Kembali ke tahap {number}</BackLink>
      <h1 ref={heading} tabIndex={-1}>{text}</h1>
      <ResultMood happy={happy}>
        <p className={`score ${toneOf(topic, number)}`}><strong>{attempt.score}</strong> dari 100</p>
      </ResultMood>
      <p>{message}{!exam && mistakes.length > 0 && " Nilai dihitung dari jawaban pertama tiap soal."}</p>
      {mistakes.length > 0 && (
        <>
          <h2>Yang tadi salah</h2>
          <ul className="chips">{mistakes.map((i, n) => <AnswerChip key={n} topic={topic} slowMs={slowMs} {...i} />)}</ul>
        </>
      )}
      {slow.length > 0 && (
        <>
          <h2>Benar, tapi lebih dari {limit}</h2>
          <ul className="chips">{slow.map((i, n) => <AnswerChip key={n} topic={topic} slowMs={slowMs} {...i} />)}</ul>
        </>
      )}
      <div className="actions">
        {step && <Link className="btn btn-main" to={step.to}>{step.label}</Link>}
        {!exam && <button className={`btn ${step ? "" : "btn-main"}`} onClick={again}>Latihan lagi</button>}
        <Link className="btn" to={`/anak/${childId}/perkembangan/aritmatika`}>Lihat perkembangan</Link>
      </div>
      {!exam && <RestPicker />}
    </main>
  );
}
