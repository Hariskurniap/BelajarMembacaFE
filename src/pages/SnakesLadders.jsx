import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useRpc } from "../rpc.js";
import PuzzleView, { usePuzzleKeys } from "../PuzzleView.jsx";
import { LEVELS, puzzle } from "../race.js";
import { centerOf, cellOf, COLS, DEFAULT_SETUP, LADDERS, LAST, playersOf, rollDie, SNAKES, SNAKES_GAME, squareAt, stepsFor, WHIRL_BACK } from "../snakes.js";

import { cheer, pop, slide, tetot, tick, ting } from "../sounds.js";
import { addPuzzle, puzzlesOf, saveFamilyGame } from "../family.js";
import { useStored } from "../stored.js";
import { BackLink, ChildTag } from "../ui.jsx";
import { HowToDialog } from "./Games.jsx";

const FACE_CHOICES = {
  anak: ["🐰", "🦊", "🐯", "🐼", "🐸", "🦄"],
  ayah: ["🦁", "🐻", "🐵", "🐮", "🐺", "🐨"],
  ibu: ["🐱", "🐷", "🐧", "🐥", "🦋", "🐞"],
};
const SNAKE_COLORS = ["#2fb36b", "#9a63e0", "#ef6b3b", "#2f9fbd", "#e8457a"];
const BAND_COLORS = ["#ffd6e5", "#ffe6c7", "#fff3b8", "#d9f5c5", "#cdeefa"];
const STEP_MS = 230;
const SQUARE_ICONS = { bintang: "⭐", pusaran: "🌀", lubang: "🕳️" };
const MEDALS = ["🥇", "🥈", "🥉"];

/** Layar penuh Ular Tangga Pintar untuk anak dengan ayah, ibu, atau keduanya. */
export default function SnakesLadders() {
  const { childId } = useParams();
  const { data: children } = useRpc("listChildren", {});
  const childName = children?.find((c) => String(c.id) === childId)?.name ?? "Anak";
  const names = { anak: childName, ayah: "Ayah", ibu: "Ibu" };

  const [setup, setSetup] = useStored(`ular-tangga:atur:${childId}`, DEFAULT_SETUP);
  const [score, setScore] = useStored(`ular-tangga:skor:${childId}`, { anak: 0, ayah: 0, ibu: 0 });
  const [seen, setSeen] = useStored("ular-tangga:panduan", false);
  const [help, setHelp] = useState(!seen);
  const [playing, setPlaying] = useState(false);
  const [order, setOrder] = useState([]);
  const [pos, setPos] = useState({});
  const [turn, setTurn] = useState(0); // indeks di order
  const [phase, setPhase] = useState("roll"); // roll | rolling | moving | quiz | sliding | skip | finish | win
  const [die, setDie] = useState(1);
  const [hop, setHop] = useState(0);
  const [message, setMessage] = useState("");
  const [quiz, setQuiz] = useState(null); // { kind, from, to, puzzle }
  const [picked, setPicked] = useState(null);
  const [ranks, setRanks] = useState([]); // urutan pemain yang sudah sampai di 100
  const [arrived, setArrived] = useState(null); // pemain yang baru sampai, sementara yang lain lanjut
  const tally = useRef({}); // teka-teki yang dijawab anak di permainan ini, untuk perkembangan
  const startedAt = useRef(0);
  const finished = useRef([]); // sama dengan ranks, tetapi langsung terbaca oleh giliran berikutnya
  const lastType = useRef({});
  const stuck = useRef({}); // pemain yang jatuh ke lubang: lewati giliran berikutnya
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms, fn) => timers.current.push(setTimeout(fn, ms));

  const who = order[turn];
  const faces = Object.fromEntries(Object.entries(setup).map(([p, s]) => [p, s.face]));
  const callOut = (p) => `Giliran ${names[p]} ${faces[p]}. Ketuk dadu!`;

  const start = () => {
    timers.current.forEach(clearTimeout);
    const players = playersOf(setup);
    setOrder(players);
    setPos(Object.fromEntries(players.map((p) => [p, 1])));
    setTurn(0);
    setPhase("roll");
    setQuiz(null);
    setPicked(null);
    setRanks([]);
    setArrived(null);
    finished.current = [];
    tally.current = {};
    startedAt.current = Date.now();
    stuck.current = {};
    setMessage(callOut(players[0]));
    setPlaying(true);
  };

  const nextTurn = (again = false, from = turn) => {
    // Lewati pemain yang sudah sampai di 100.
    let index = again ? from : (from + 1) % order.length;
    while (finished.current.includes(order[index])) index = (index + 1) % order.length;
    const player = order[index];
    setTurn(index);
    if (!again && stuck.current[player]) {
      delete stuck.current[player];
      setPhase("skip");
      setMessage(`🕳️ ${names[player]} ${faces[player]} masih di dalam lubang. Gilirannya dilewati.`);
      return later(1500, () => nextTurn(false, index));
    }
    setPhase("roll");
    if (!again) setMessage(callOut(player));
  };

  const roll = () => {
    if (phase !== "roll" || help) return;
    setPhase("rolling");
    const value = rollDie();
    for (let i = 0; i < 7; i++)
      later(i * 80, () => {
        setDie(1 + Math.floor(Math.random() * 6));
        tick();
      });
    later(600, () => {
      setDie(value);
      tick();
      walk(value);
    });
  };

  const walk = (value) => {
    const steps = stepsFor(pos[who], value);
    const bounced = pos[who] + value > LAST;
    setPhase("moving");
    setMessage(bounced ? `${names[who]} dapat ${value}. Harus pas di 100, jadi memantul mundur!` : `${names[who]} dapat ${value}!`);
    // Pop di setiap lompatan, ting saat sampai di kotak tujuan.
    steps.forEach((square, i) => {
      later((i + 1) * STEP_MS, () => {
        setPos((p) => ({ ...p, [who]: square }));
        setHop((h) => h + 1);
        if (i === steps.length - 1) ting();
        else pop();
      });
    });
    later(steps.length * STEP_MS + 350, () => land(steps.at(-1)));
  };

  const land = (square) => {
    const spot = squareAt(square);
    if (spot?.kind === "selesai") {
      cheer();
      const done = [...finished.current, who];
      if (done.length === 1) setScore({ ...score, [who]: (score[who] ?? 0) + 1 });
      const left = order.filter((p) => !done.includes(p));
      // Tinggal satu pemain: dialah yang terakhir, permainan selesai dan podium tampil.
      finished.current = left.length <= 1 ? [...done, ...left] : done;
      setRanks(finished.current);
      if (left.length <= 1) {
        const parents = order.filter((p) => p !== "anak");
        const rank = finished.current.indexOf("anak") + 1;
        saveFamilyGame(childId, "ular", {
          opponent: parents.length === 2 ? "ayah+ibu" : parents[0],
          level: setup.anak.level,
          result: rank === 1 ? "menang" : "kalah",
          rank,
          players: order.length,
          puzzles: puzzlesOf(tally.current),
          duration_ms: Date.now() - startedAt.current,
        });
        setMessage(`🏆 Permainan selesai!`);
        return setPhase("win");
      }
      setMessage(`${MEDALS[done.length - 1]} ${names[who]} sampai di 100! Yang lain lanjut sampai selesai.`);
      setArrived(who);
      return setPhase("finish");
    }
    if (spot?.kind === "tangga" || spot?.kind === "ular") {
      const made = puzzle(setup[who].level, lastType.current[who]);
      lastType.current[who] = made.type;
      setQuiz({ kind: spot.kind, from: square, to: spot.to, puzzle: made });
      setPicked(null);
      return setPhase("quiz");
    }
    if (spot?.kind === "bintang") {
      cheer();
      setMessage(`⭐ Bintang! ${names[who]} ${faces[who]} lempar dadu sekali lagi.`);
      return nextTurn(true);
    }
    if (spot?.kind === "pusaran") {
      slide(false);
      setPhase("sliding");
      setMessage(`🌀 Pusaran! ${names[who]} terseret mundur ${WHIRL_BACK} kotak.`);
      later(400, () => setPos((p) => ({ ...p, [who]: spot.to })));
      return later(1700, () => nextTurn());
    }
    if (spot?.kind === "lubang") {
      tetot();
      stuck.current[who] = true;
      setMessage(`🕳️ Lubang! ${names[who]} terperosok dan melewati giliran berikutnya.`);
      return later(1500, () => nextTurn());
    }
    later(300, () => nextTurn());
  };

  const answer = (option) => {
    if (picked !== null) return;
    setPicked(option);
    if (who === "anak") addPuzzle(tally.current, quiz.puzzle.type, option === quiz.puzzle.answer);
    if (option === quiz.puzzle.answer) cheer();
    else tetot();
  };

  const closeQuiz = () => {
    const right = picked === quiz.puzzle.answer;
    const moves = quiz.kind === "tangga" ? right : !right;
    setQuiz(null);
    if (!moves) {
      setMessage(quiz.kind === "tangga" ? `${names[who]} tetap di kotak ${quiz.from}. Lain kali pasti bisa!` : `😴 Ularnya tertidur. ${names[who]} aman!`);
      return later(900, () => nextTurn());
    }
    setPhase("sliding");
    slide(quiz.kind === "tangga");
    setMessage(quiz.kind === "tangga" ? `🪜 ${names[who]} naik ke kotak ${quiz.to}!` : `🐍 Sssst… ${names[who]} meluncur ke kotak ${quiz.to}.`);
    later(150, () => setPos((p) => ({ ...p, [who]: quiz.to })));
    later(1400, () => nextTurn());
  };

  const keys = useRef();
  keys.current = { quiz: quiz?.puzzle, answer, active: phase === "quiz" && picked === null && !help };
  usePuzzleKeys(keys);

  // Spasi melempar dadu. Tombol yang sedang fokus tidak ikut ditekan saat Spasi dilepas.
  const dice = useRef();
  dice.current = { roll, ready: playing && phase === "roll" && !quiz && !help };
  useEffect(() => {
    let handled = false;
    const down = (e) => {
      if (e.key !== " " || e.repeat || e.altKey || e.ctrlKey || e.metaKey || !dice.current.ready) return;
      e.preventDefault();
      handled = true;
      dice.current.roll();
    };
    const up = (e) => {
      if (e.key === " " && handled) {
        e.preventDefault();
        handled = false;
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  const goOn = () => {
    setArrived(null);
    nextTurn();
  };

  const changePlayers = () => {
    timers.current.forEach(clearTimeout);
    setRanks([]);
    setArrived(null);
    setPhase("roll");
    setPlaying(false);
  };

  const closeHelp = () => {
    setHelp(false);
    setSeen(true);
  };

  return (
    <main className="session game tone-1 ladder">
      <header>
        <BackLink to={`/anak/${childId}/permainan`}>Kembali</BackLink>
        <p>
          <strong>{SNAKES_GAME.title}</strong>
          <span>{playing ? `${order.length} pemain` : "Siapa yang ikut?"}</span>
          <ChildTag />
        </p>
        <button className="btn help-btn" onClick={() => setHelp(true)} aria-label="Cara bermain">?</button>
      </header>

      {!playing ? (
        <Setup setup={setup} setSetup={setSetup} names={names} score={score} onStart={start} />
      ) : (
        <div className="game-main">
          <div className="board-wrap">
            <Board cols={COLS} pos={pos} order={order} faces={faces} who={who} hop={phase === "moving" ? hop : 0} sliding={phase === "sliding"} />
          </div>

          <div className="game-side">
            <ul className="ladder-players">
              {order.map((p, i) => (
                <li key={p} className={`ladder-player ${i === turn && phase !== "win" ? "ladder-now" : ""} ${ranks.includes(p) ? "ladder-done" : ""}`}>
                  <span className="ladder-face" aria-hidden="true">{faces[p]}</span>
                  <span className="ladder-name">{names[p]}</span>
                  {ranks.includes(p) ? (
                    <b className="ladder-medal" aria-label={`juara ${ranks.indexOf(p) + 1}`}>{MEDALS[ranks.indexOf(p)]}</b>
                  ) : (
                    <b aria-label={`kotak ${pos[p]}`}>{pos[p]}</b>
                  )}
                </li>
              ))}
            </ul>
            <p className="game-message" role="status">{message}</p>
            <div className="ladder-roll">
              <button
                className={`ladder-die ${phase === "rolling" ? "ladder-die-rolling" : ""}`}
                onClick={roll}
                disabled={phase !== "roll"}
                aria-label={phase === "roll" ? `Lempar dadu untuk ${names[who]}` : `Dadu: ${die}`}
              >
                <Die value={die} />
              </button>
              <button className="btn btn-main" onClick={roll} disabled={phase !== "roll"}>
                🎲 {phase === "roll" ? `Lempar, ${names[who]}!` : "Tunggu…"}
              </button>
            </div>
            <p className="game-tip">⌨️ Spasi = lempar dadu · 🪜 jawab benar untuk naik · 🐍 jawab benar supaya aman · ⭐ lempar lagi · 🌀 mundur 3 · 🕳️ lewati giliran · 🏆 harus pas 100</p>
          </div>
        </div>
      )}

      {quiz && (
        <div className="how-backdrop">
          <section className={`how-dialog ladder-quiz ladder-quiz-${quiz.kind}`} role="dialog" aria-modal="true" aria-label="Teka-teki">
            <p className="ladder-quiz-head">
              {quiz.kind === "tangga" ? `🪜 Tangga! Jawab benar untuk naik ke kotak ${quiz.to}.` : `🐍 Awas ular! Jawab benar supaya ularnya tertidur 😴.`}
              <small>
                {faces[who]} {names[who]} · {LEVELS[setup[who].level].label}
              </small>
            </p>
            <PuzzleView quiz={quiz.puzzle} picked={picked} onAnswer={answer} />
            {picked !== null && (
              <div className={`puzzle-result ${picked === quiz.puzzle.answer ? "puzzle-result-right" : "puzzle-result-wrong"}`} role="status">
                <p>
                  <b>
                    {picked === quiz.puzzle.answer
                      ? quiz.kind === "tangga" ? "Benar! 🎉 Ayo naik tangga!" : "Benar! 🎉 Ularnya tertidur, kamu aman."
                      : quiz.kind === "tangga" ? `Belum tepat. Jawabannya ${quiz.puzzle.answer}` : `Yah, belum tepat. Jawabannya ${quiz.puzzle.answer}`}
                  </b>
                  {picked !== quiz.puzzle.answer && <><br /><small>{quiz.puzzle.explain}</small></>}
                </p>
                <button className="btn btn-main" onClick={closeQuiz} autoFocus>
                  {picked === quiz.puzzle.answer ? (quiz.kind === "tangga" ? "Naik! 🪜" : "Lanjut ▶") : quiz.kind === "ular" ? "Meluncur… 🐍" : "Lanjut ▶"}
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {arrived && phase === "finish" && (
        <div className="how-backdrop">
          <section className="how-dialog ladder-win" role="dialog" aria-modal="true" aria-label="Sampai di 100">
            <p className="race-trophy" aria-hidden="true">{MEDALS[ranks.length - 1]}{faces[arrived]}</p>
            <h2>{arrived === "anak" ? `Hore, ${childName}` : names[arrived]} juara {ranks.length}!</h2>
            <p>
              {ranks.length === 1 ? "Sampai di kotak 100 paling dulu! 🎉" : "Sampai di kotak 100! 🎉"} Permainan belum selesai:{" "}
              {order.filter((p) => !ranks.includes(p)).map((p) => `${faces[p]} ${names[p]}`).join(" dan ")} lanjut berebut juara {ranks.length + 1}.
            </p>
            <div className="actions">
              <button className="btn btn-main" onClick={goOn} autoFocus>Lanjut main ▶</button>
              <button className="btn" onClick={changePlayers}>Ganti pemain</button>
            </div>
          </section>
        </div>
      )}

      {phase === "win" && playing && (
        <div className="how-backdrop">
          <section className="how-dialog ladder-win" role="dialog" aria-modal="true" aria-label="Podium juara">
            <h2>🏆 Podium Juara</h2>
            <p>
              {ranks[0] === "anak"
                ? `Hebat, ${childName}! Teka-tekinya terjawab dan sampai paling dulu. 🎉`
                : `Seru sekali! ${childName}, ayo balas di permainan berikutnya! 💪`}
            </p>
            <ol className="podium" aria-label="Urutan juara">
              {ranks.map((p, i) => (
                <li key={p} className={`podium-place podium-${i + 1}`}>
                  <span className="podium-face" aria-hidden="true">{faces[p]}</span>
                  <span className="podium-name">{names[p]}</span>
                  <span className="podium-step">
                    <span aria-hidden="true">{MEDALS[i]}</span>
                    <b>{i + 1}</b>
                  </span>
                </li>
              ))}
            </ol>
            <p className="ladder-score">
              <span>Total juara 1:</span>
              {order.map((p) => <span key={p}>{faces[p]} {names[p]} <b>{score[p] ?? 0}</b></span>)}
            </p>
            <div className="actions">
              <button className="btn btn-main" onClick={start} autoFocus>Main lagi 🎲</button>
              <button className="btn" onClick={changePlayers}>Ganti pemain</button>
              <Link className="btn" to={`/anak/${childId}/permainan`}>← Selesai</Link>
            </div>
          </section>
        </div>
      )}

      {help && <HowToDialog game={SNAKES_GAME} onClose={closeHelp} />}
    </main>
  );
}

/** Siapa yang ikut, pionnya, dan tingkat soalnya. Anak selalu ikut; minimal satu orang tua. */
function Setup({ setup, setSetup, names, score, onStart }) {
  const change = (p, field, value) => setSetup({ ...setup, [p]: { ...setup[p], [field]: value } });
  const parents = setup.ayah.on || setup.ibu.on;
  return (
    <div className="game-main race-setup">
      <div className="race-setup-cards ladder-setup-cards">
        {["anak", "ayah", "ibu"].map((p) => {
          const on = p === "anak" || setup[p].on;
          return (
            <section key={p} className={`race-pick ladder-pick-${p} ${on ? "" : "ladder-off"}`}>
              <h2>
                <span className="race-big-face" aria-hidden="true">{on ? setup[p].face : "💤"}</span> {names[p]}
                {p !== "anak" && (
                  <button className="ladder-join" aria-pressed={on} onClick={() => change(p, "on", !on)}>
                    {on ? "✓ Ikut main" : "+ Ikut"}
                  </button>
                )}
              </h2>
              {on && (
                <>
                  <div className="race-faces" role="group" aria-label={`Pion ${names[p]}`}>
                    {FACE_CHOICES[p].map((f) => (
                      <button key={f} aria-pressed={setup[p].face === f} onClick={() => change(p, "face", f)}>{f}</button>
                    ))}
                  </div>
                  <div className="kinds race-levels" role="group" aria-label={`Tingkat soal ${names[p]}`}>
                    {Object.entries(LEVELS).map(([key, l]) => (
                      <button key={key} aria-pressed={setup[p].level === key} onClick={() => change(p, "level", key)}>
                        {l.label} <small>{l.about}</small>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </section>
          );
        })}
      </div>
      <div className="race-go">
        {score.anak + score.ayah + score.ibu > 0 && (
          <p className="race-score">
            Menang: {setup.anak.face} <b>{score.anak}</b> · {setup.ayah.face} <b>{score.ayah}</b> · {setup.ibu.face} <b>{score.ibu}</b>
          </p>
        )}
        {!parents && <p className="error">Pilih minimal satu: Ayah atau Ibu.</p>}
        <button className="btn btn-main" onClick={onStart} disabled={!parents}>Mulai main! 🎲</button>
      </div>
    </div>
  );
}

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function Die({ value }) {
  return (
    <span className="die-face" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => <span key={i} className={PIPS[value].includes(i) ? "pip" : ""} />)}
    </span>
  );
}

/** Tangga: dua tiang dan anak tangga di antara dua titik tengah kotak. */
function Ladder({ from, to, cols }) {
  const [ax, ay] = centerOf(from, cols);
  const [bx, by] = centerOf(to, cols);
  const len = Math.hypot(bx - ax, by - ay);
  const [px, py] = [(-(by - ay) / len) * 17, ((bx - ax) / len) * 17];
  const rungs = Math.max(2, Math.floor(len / 34));
  return (
    <g className="ladder-svg">
      {Array.from({ length: rungs }, (_, k) => {
        const t = (k + 1) / (rungs + 1);
        const [x, y] = [ax + (bx - ax) * t, ay + (by - ay) * t];
        return <line key={k} x1={x + px} y1={y + py} x2={x - px} y2={y - py} stroke="#e59a4f" strokeWidth="7" strokeLinecap="round" />;
      })}
      <line x1={ax + px} y1={ay + py} x2={bx + px} y2={by + py} stroke="#a85f22" strokeWidth="8" strokeLinecap="round" />
      <line x1={ax - px} y1={ay - py} x2={bx - px} y2={by - py} stroke="#a85f22" strokeWidth="8" strokeLinecap="round" />
    </g>
  );
}

/** Ular berkelok dari kepala ke ekor, dengan mata dan lidah. */
function Snake({ head, tail, color, cols }) {
  const [hx, hy] = centerOf(head, cols);
  const [tx, ty] = centerOf(tail, cols);
  const len = Math.hypot(tx - hx, ty - hy);
  const [px, py] = [(-(ty - hy) / len) * 38, ((tx - hx) / len) * 38];
  const c1 = [hx + (tx - hx) * 0.33 + px, hy + (ty - hy) * 0.33 + py];
  const c2 = [hx + (tx - hx) * 0.66 - px, hy + (ty - hy) * 0.66 - py];
  const d = `M ${hx} ${hy} C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${tx} ${ty}`;
  const [ux, uy] = [(hx - c1[0]) / Math.hypot(hx - c1[0], hy - c1[1]), (hy - c1[1]) / Math.hypot(hx - c1[0], hy - c1[1])];
  return (
    <g className="snake-svg">
      <path d={d} fill="none" stroke="rgb(0 0 0 / 0.18)" strokeWidth="20" strokeLinecap="round" transform="translate(0 4)" />
      <path d={d} fill="none" stroke={color} strokeWidth="18" strokeLinecap="round" />
      <path d={d} fill="none" stroke="rgb(255 255 255 / 0.55)" strokeWidth="6" strokeLinecap="round" strokeDasharray="4 14" />
      <line x1={hx + ux * 14} y1={hy + uy * 14} x2={hx + ux * 28} y2={hy + uy * 28} stroke="#e8364a" strokeWidth="4" strokeLinecap="round" />
      <circle cx={hx} cy={hy} r="17" fill={color} />
      <circle cx={hx - uy * 7 + ux * 4} cy={hy + ux * 7 + uy * 4} r="5" fill="#fff" />
      <circle cx={hx + uy * 7 + ux * 4} cy={hy - ux * 7 + uy * 4} r="5" fill="#fff" />
      <circle cx={hx - uy * 7 + ux * 6} cy={hy + ux * 7 + uy * 6} r="2.4" fill="#14224d" />
      <circle cx={hx + uy * 7 + ux * 6} cy={hy - ux * 7 + uy * 6} r="2.4" fill="#14224d" />
    </g>
  );
}

const SPREAD = { 1: [[0, 0]], 2: [[-22, 0], [22, 0]], 3: [[-22, -16], [22, -16], [0, 18]] };

function Board({ cols, pos, order, faces, who, hop, sliding }) {
  const rows = LAST / cols;
  const squares = Array.from({ length: LAST }, (_, i) => i + 1);
  return (
    <div className="ladder-board" style={{ "--cols": cols, "--rows": rows }} role="img" aria-label={`Papan ular tangga. ${order.map((p) => `${p} di kotak ${pos[p]}`).join(", ")}`}>
      {squares.map((n) => {
        const { col, row } = cellOf(n, cols);
        const spot = squareAt(n);
        return (
          <span
            key={n}
            className={`ladder-cell ${(col + row) % 2 ? "ladder-cell-alt" : ""}`}
            style={{ gridColumn: col + 1, gridRow: row + 1, "--bg": BAND_COLORS[Math.floor(((rows - 1 - row) * BAND_COLORS.length) / rows)] }}
          >
            <small>{n}</small>
            {n === LAST ? "🏆" : n === 1 ? <em>Mulai</em> : SQUARE_ICONS[spot?.kind] ?? ""}
          </span>
        );
      })}
      <svg className="ladder-art" viewBox={`0 0 ${cols * 100} ${rows * 100}`} aria-hidden="true">
        {Object.entries(LADDERS).map(([a, b]) => <Ladder key={a} from={Number(a)} to={b} cols={cols} />)}
        {Object.entries(SNAKES).map(([a, b], i) => <Snake key={a} head={Number(a)} tail={b} cols={cols} color={SNAKE_COLORS[i % SNAKE_COLORS.length]} />)}
      </svg>
      {order.map((p) => {
        const { col, row } = cellOf(pos[p], cols);
        const here = order.filter((q) => pos[q] === pos[p]);
        const [dx, dy] = SPREAD[here.length][here.indexOf(p)];
        const moving = p === who;
        return (
          <span
            key={p}
            className={`ladder-token ${here.length > 1 ? "ladder-token-shared" : moving ? "ladder-token-now" : ""} ${moving && sliding ? "ladder-token-slide" : ""} ${moving && hop ? `hop-${hop % 2}` : ""}`}
            style={{ "--c": col, "--r": row, "--dx": `${dx}%`, "--dy": `${dy}%` }}
          >
            {faces[p]}
          </span>
        );
      })}
    </div>
  );
}
