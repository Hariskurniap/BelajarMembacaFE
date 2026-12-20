import { useEffect, useRef, useState } from "react";
import PuzzleView, { usePuzzleKeys } from "../PuzzleView.jsx";
import { addPuzzle, puzzlesOf, saveFamilyGame } from "../family.js";
import { useStored } from "../stored.js";
import { useParams } from "react-router-dom";
import { useRpc } from "../rpc.js";
import { advance, KID_FACES, LENGTH, LEVELS, other, PARENT_FACES, puzzle, RACE, SPECIAL, STEP } from "../race.js";
import { cheer, tetot, ting } from "../sounds.js";
import { BackLink, ChildTag } from "../ui.jsx";
import { HowToDialog } from "./Games.jsx";

const PLAYERS = ["anak", "ortu"];
const SQUARE_ICONS = { bintang: "⭐", kado: "🎁" };
const START = { anak: 0, ortu: 0 };
const DEFAULTS = { anak: { face: "🐰", level: "mudah" }, ortu: { face: "🐻", level: "sulit", who: "ayah" } };
const PARENT_NAMES = { ayah: "Ayah", ibu: "Ibu" };

/** Layar penuh Balap Logika: anak dan orang tua bergantian menjawab teka-teki untuk maju. */
export default function PlayTogether() {
  const { childId } = useParams();
  const { data: children } = useRpc("listChildren", {});
  const childName = children?.find((c) => String(c.id) === childId)?.name ?? "Anak";
  const [setup, setSetup] = useStored(`balap-logika:atur:${childId}`, DEFAULTS);
  const parent = setup.ortu.who === "ibu" ? "ibu" : "ayah"; // siapa yang main, untuk catatan peran orang tua
  const names = { anak: childName, ortu: PARENT_NAMES[parent] };
  const [score, setScore] = useStored(`balap-logika:skor:${childId}`, { anak: 0, ortu: 0 });
  const [seen, setSeen] = useStored("balap-logika:panduan", false);
  const [help, setHelp] = useState(!seen);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(START);
  const [turn, setTurn] = useState("anak");
  const [quiz, setQuiz] = useState(null);
  const [picked, setPicked] = useState(null);
  const [result, setResult] = useState(null); // { right, moved, final, effect, again } setelah menjawab
  const [ready, setReady] = useState(false); // animasi selesai, tombol lanjut muncul
  const [winner, setWinner] = useState(null);
  const tally = useRef({}); // teka-teki yang dijawab anak di permainan ini, untuk perkembangan
  const startedAt = useRef(0);
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms, fn) => timers.current.push(setTimeout(fn, ms));

  const faces = { anak: setup.anak.face, ortu: setup.ortu.face };
  const newQuiz = (who, last) => setQuiz({ ...puzzle(setup[who].level, last?.type), id: (last?.id ?? 0) + 1 });

  const start = () => {
    timers.current.forEach(clearTimeout);
    setPos(START);
    setTurn("anak");
    setPicked(null);
    setResult(null);
    setReady(false);
    setWinner(null);
    tally.current = {};
    startedAt.current = Date.now();
    newQuiz("anak", quiz);
    setPlaying(true);
  };

  const answer = (option) => {
    if (picked !== null || help) return;
    const right = option === quiz.answer;
    const step = advance(pos, turn, right);
    setPicked(option);
    setResult({ right, ...step });
    if (turn === "anak") addPuzzle(tally.current, quiz.type, right);
    if (!right) {
      tetot();
      return setReady(true);
    }
    ting();
    later(250, () => setPos(step.moved));
    if (step.effect) later(950, () => setPos(step.final));
    later(step.effect ? 1300 : 700, () => {
      if (step.final[turn] >= LENGTH) {
        cheer();
        setWinner(turn);
        setScore({ ...score, [turn]: score[turn] + 1 });
        saveFamilyGame(childId, "balap", {
          opponent: parent,
          level: setup.anak.level,
          result: turn === "anak" ? "menang" : "kalah",
          rank: turn === "anak" ? 1 : 2,
          players: 2,
          puzzles: puzzlesOf(tally.current),
          duration_ms: Date.now() - startedAt.current,
        });
      } else {
        if (step.effect) ting();
        setReady(true);
      }
    });
  };

  const next = () => {
    const who = result.again ? turn : other(turn);
    setTurn(who);
    setPicked(null);
    setResult(null);
    setReady(false);
    newQuiz(who, quiz);
  };

  // Angka 1–5 di keyboard memilih jawaban.
  const keys = useRef();
  keys.current = { quiz, answer, active: playing && !winner && !help && picked === null };
  usePuzzleKeys(keys);

  const closeHelp = () => {
    setHelp(false);
    setSeen(true);
  };

  return (
    <main className="session game tone-2 race">
      <header>
        <BackLink to={`/anak/${childId}/permainan`}>Kembali</BackLink>
        <p>
          <strong>{RACE.title}</strong>
          <span>Main berdua</span>
          <ChildTag />
        </p>
        <button className="btn help-btn" onClick={() => setHelp(true)} aria-label="Cara bermain">?</button>
      </header>

      {!playing ? (
        <Setup setup={setup} setSetup={setSetup} names={names} score={score} onStart={start} />
      ) : (
        <div className="race-main">
          <Track pos={pos} turn={turn} faces={faces} names={names} slip={result?.effect === "pisang" && ready ? other(turn) : null} />

          {winner ? (
            <section className="race-card race-finish" role="status">
              <p className="race-trophy" aria-hidden="true">🏆{faces[winner]}</p>
              <h2>{winner === "anak" ? `Hore, ${childName} menang!` : `${names.ortu} menang!`}</h2>
              <p>{winner === "anak" ? "Pintar sekali! Teka-tekinya terjawab dengan hebat. 🎉" : "Hampir saja! Ayo balapan lagi, pasti bisa! 💪"}</p>
              <p className="race-score">
                {faces.anak} {names.anak} <b>{score.anak}</b> – <b>{score.ortu}</b> {names.ortu} {faces.ortu}
              </p>
              <div className="actions">
                <button className="btn btn-main" onClick={start} autoFocus>Balapan lagi 🏁</button>
                <button className="btn" onClick={() => setPlaying(false)}>Ganti pembalap</button>
              </div>
            </section>
          ) : (
            <Quiz
              key={quiz.id}
              quiz={quiz}
              who={turn}
              face={faces[turn]}
              level={setup[turn].level}
              picked={picked}
              result={result}
              ready={ready}
              names={names}
              onAnswer={answer}
              onNext={next}
            />
          )}
        </div>
      )}

      {help && <HowToDialog game={RACE} onClose={closeHelp} />}
    </main>
  );
}

/** Pilih pembalap dan tingkat soal masing-masing. */
function Setup({ setup, setSetup, names, score, onStart }) {
  const change = (who, field, value) => setSetup({ ...setup, [who]: { ...setup[who], [field]: value } });
  return (
    <div className="game-main race-setup">
      <div className="race-setup-cards">
        {PLAYERS.map((who) => (
          <section key={who} className={`race-pick race-pick-${who}`}>
            <h2>
              <span className="race-big-face" aria-hidden="true">{setup[who].face}</span> {names[who]}
            </h2>
            {who === "ortu" && (
              <div className="kinds race-who" role="group" aria-label="Siapa yang main">
                {Object.entries(PARENT_NAMES).map(([key, label]) => (
                  <button key={key} aria-pressed={(setup.ortu.who ?? "ayah") === key} onClick={() => change("ortu", "who", key)}>
                    {key === "ayah" ? "👨" : "👩"} {label}
                  </button>
                ))}
              </div>
            )}
            <div className="race-faces" role="group" aria-label={`Pembalap ${names[who]}`}>
              {(who === "anak" ? KID_FACES : PARENT_FACES).map((f) => (
                <button key={f} aria-pressed={setup[who].face === f} onClick={() => change(who, "face", f)}>{f}</button>
              ))}
            </div>
            <div className="kinds race-levels" role="group" aria-label={`Tingkat soal ${names[who]}`}>
              {Object.entries(LEVELS).map(([key, l]) => (
                <button key={key} aria-pressed={setup[who].level === key} onClick={() => change(who, "level", key)}>
                  {l.label} <small>{l.about}</small>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      <div className="race-go">
        {score.anak + score.ortu > 0 && (
          <p className="race-score">
            Skor {setup.anak.face} <b>{score.anak}</b> – <b>{score.ortu}</b> {setup.ortu.face}
          </p>
        )}
        <button className="btn btn-main" onClick={onStart}>Mulai balapan! 🏁</button>
      </div>
    </div>
  );
}

/** Dua lintasan, satu untuk tiap pemain. */
function Track({ pos, turn, faces, names, slip }) {
  return (
    <div className="race-track" style={{ "--length": LENGTH }}>
      {PLAYERS.map((who) => (
        <div
          key={who}
          className={`race-lane race-lane-${who} ${turn === who ? "race-lane-now" : ""}`}
          role="img"
          aria-label={`${names[who]} di kotak ${pos[who]} dari ${LENGTH}`}
        >
          {Array.from({ length: LENGTH + 1 }, (_, i) => (
            <span key={i} className={`race-square ${i === LENGTH ? "race-flag" : ""}`}>
              {i === LENGTH ? "🏁" : SQUARE_ICONS[SPECIAL[i]] ?? ""}
            </span>
          ))}
          <span className={`race-racer ${pos[who] >= LENGTH ? "race-racer-win" : ""} ${slip === who ? "race-racer-slip" : ""}`} style={{ "--pos": pos[who] }}>
            {faces[who]}
          </span>
        </div>
      ))}
    </div>
  );
}

const EFFECTS = {
  bintang: (name) => `⭐ Bintang! ${name} maju 1 lagi.`,
  roket: (name) => `🎁 Kado: 🚀 Roket! ${name} maju 2 lagi.`,
  pisang: (_, rival) => `🎁 Kado: 🍌 Pisang untuk lawan! ${rival} terpeleset mundur 1.`,
  lagi: (name) => `🎁 Kado: 🎲 ${name} dapat giliran sekali lagi!`,
};

/** Satu teka-teki untuk pemain yang sedang giliran. */
function Quiz({ quiz, who, face, level, picked, result, ready, names, onAnswer, onNext }) {
  const name = names[who];
  const nextWho = result?.again ? who : other(who);
  return (
    <section className={`race-card race-card-${who}`}>
      <p className="race-turn">
        <span className="race-turn-face" aria-hidden="true">{face}</span>
        <span>Giliran <b>{name}</b></span>
        <small>{LEVELS[level].label}</small>
      </p>
      <PuzzleView quiz={quiz} picked={picked} onAnswer={onAnswer} />

      {result && (
        <div className={`puzzle-result ${result.right ? "puzzle-result-right" : "puzzle-result-wrong"}`} role="status">
          {result.right ? (
            <p>
              <b>Benar! 🎉 {name} maju {STEP} kotak.</b>
              {ready && result.effect && <><br />{EFFECTS[result.effect](name, names[other(who)])}</>}
            </p>
          ) : (
            <p>
              <b>Belum tepat. Jawabannya {quiz.answer}</b>
              <br />
              <small>{quiz.explain}</small>
            </p>
          )}
          {ready && (
            <button className="btn btn-main" onClick={onNext} autoFocus>
              {result.again ? `${name} main lagi ▶` : `Giliran ${names[nextWho]} ▶`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
