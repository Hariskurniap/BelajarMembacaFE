import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useRpc } from "../rpc.js";
import { saveFamilyGame } from "../family.js";
import {
  applyMove, DEFAULT_SETUP, distinctMoves, finishedAll, HOME_START, isGoodChoice, LAST, legalMoves, LUDO_GAME, pathOf,
  PEOPLE, pointOf, rollDie, SAFE, SEAT_ORDER, SEATS, seatsOf, SIZE, TRACK, trackIndex,
} from "../ludo.js";
import { cheer, pop, slide, tetot, tick, ting } from "../sounds.js";
import { useStored } from "../stored.js";
import { BackLink, ChildTag } from "../ui.jsx";
import { HowToDialog } from "./Games.jsx";

const FACE_CHOICES = {
  anak: ["🐰", "🦊", "🐯", "🐼", "🐸", "🦄"],
  ayah: ["🦁", "🐻", "🐵", "🐮", "🐺", "🐨"],
  ibu: ["🐱", "🐷", "🐧", "🐥", "🦋", "🐞"],
};
const MEDALS = ["🥇", "🥈", "🥉"];
const STEP_MS = 200;
const SEAT_NAMES = { merah: "merah", hijau: "hijau", kuning: "kuning", biru: "biru" };
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

/** Layar penuh Ludo Keluarga: anak dengan Ayah, Ibu, atau keduanya, bergantian di satu layar. */
export default function Ludo() {
  const { childId } = useParams();
  const { data: children } = useRpc("listChildren", {});
  const childName = children?.find((c) => String(c.id) === childId)?.name ?? "Anak";
  const names = { anak: childName, ayah: "Ayah", ibu: "Ibu" };

  const [setup, setSetup] = useStored(`ludo:atur:${childId}`, DEFAULT_SETUP);
  const [score, setScore] = useStored(`ludo:skor:${childId}`, { anak: 0, ayah: 0, ibu: 0 });
  const [seen, setSeen] = useStored("ludo:panduan", false);
  const [help, setHelp] = useState(!seen);
  const [playing, setPlaying] = useState(false);
  const [order, setOrder] = useState([]); // pemain, urut giliran
  const [seats, setSeats] = useState({}); // pemain -> warna
  const [board, setBoard] = useState({}); // warna -> posisi tiap pion
  const [turn, setTurn] = useState(0);
  const [phase, setPhase] = useState("roll"); // roll | rolling | choose | moving | finish | win
  const [die, setDie] = useState(6);
  const [moves, setMoves] = useState([]);
  const [moving, setMoving] = useState(null); // [warna, pion] yang sedang melompat
  const [message, setMessage] = useState("");
  const [ranks, setRanks] = useState([]);
  const [arrived, setArrived] = useState(null);
  const sixes = useRef(0);
  const finished = useRef([]);
  const stats = useRef(null); // catatan anak untuk perkembangan
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms, fn) => timers.current.push(setTimeout(fn, ms));

  const who = order[turn];
  const seat = seats[who];
  const faces = Object.fromEntries(PEOPLE.map((p) => [p, setup[p].face]));
  const ownerOf = Object.fromEntries(Object.entries(seats).map(([p, s]) => [s, p]));
  const callOut = (p) => `Giliran ${names[p]} ${faces[p]}. Lempar dadunya!`;

  const start = () => {
    timers.current.forEach(clearTimeout);
    const players = PEOPLE.filter((p) => p === "anak" || setup[p].on);
    const seated = seatsOf(players);
    const playOrder = SEAT_ORDER.map((s) => players.find((p) => seated[p] === s)).filter(Boolean);
    setOrder(playOrder);
    setSeats(seated);
    setBoard(Object.fromEntries(players.map((p) => [seated[p], Array(setup.tokens).fill(-1)])));
    setTurn(playOrder.indexOf("anak"));
    setPhase("roll");
    setMoves([]);
    setRanks([]);
    setArrived(null);
    finished.current = [];
    sixes.current = 0;
    stats.current = { moves: 0, captured: 0, lost: 0, choices: 0, good: 0, startedAt: Date.now() };
    setMessage(`${callOut("anak")} Anak jalan duluan.`);
    setPlaying(true);
  };

  /** Giliran berikutnya, atau pemain yang sama bila dapat lemparan lagi. */
  const nextTurn = (again, from = turn) => {
    let index = from;
    if (!again) {
      sixes.current = 0;
      do index = (index + 1) % order.length;
      while (finished.current.includes(order[index]));
    }
    setTurn(index);
    setMoves([]);
    setPhase("roll");
    if (!again) setMessage(callOut(order[index]));
  };

  const roll = () => {
    if (phase !== "roll" || help) return;
    setPhase("rolling");
    const value = rollDie();
    for (let i = 0; i < 6; i++)
      later(i * 80, () => {
        setDie(1 + Math.floor(Math.random() * 6));
        tick();
      });
    later(520, () => {
      setDie(value);
      tick();
      afterRoll(value);
    });
  };

  const afterRoll = (value) => {
    if (value === 6) sixes.current += 1;
    if (sixes.current === 3) {
      tetot();
      setMessage(`Wah, tiga kali 6 berturut-turut! Giliran ${names[who]} hangus.`);
      return later(1500, () => nextTurn(false));
    }
    const legal = legalMoves(board, seat, value);
    if (!legal.length) {
      setMessage(value === 6 ? `${names[who]} dapat 6, tetapi belum ada pion yang bisa jalan.` : `${names[who]} dapat ${value}. Butuh angka 6 untuk mengeluarkan pion.`);
      return later(1300, () => nextTurn(value === 6));
    }
    const distinct = distinctMoves(legal);
    if (distinct.length === 1) {
      setMessage(`${names[who]} dapat ${value}!`);
      return later(450, () => move(distinct[0], value, false));
    }
    setMoves(distinct);
    setPhase("choose");
    setMessage(`${names[who]} dapat ${value}. Ketuk pion yang mau dijalankan.`);
  };

  const move = (m, value = die, chose = true) => {
    // Catatan untuk perkembangan: pilihan anak saat ada lebih dari satu langkah yang berbeda.
    if (who === "anak") {
      stats.current.moves += 1;
      if (chose) {
        stats.current.choices += 1;
        if (isGoodChoice(board, seat, moves, m)) stats.current.good += 1;
      }
    }
    setMoves([]);
    setPhase("moving");
    setMoving([seat, m.token]);
    const steps = pathOf(m.from, m.to);
    steps.forEach((pos, i) =>
      later((i + 1) * STEP_MS, () => {
        setBoard((b) => ({ ...b, [seat]: b[seat].map((p, t) => (t === m.token ? pos : p)) }));
        if (i === steps.length - 1) ting();
        else pop();
      }),
    );
    later(steps.length * STEP_MS + 300, () => land(m, value));
  };

  const land = (m, value) => {
    setMoving(null);
    const after = applyMove(board, seat, m);
    setBoard(after);
    let again = value === 6;
    const notes = [];
    if (m.captures.length) {
      slide(false);
      again = true;
      const caught = [...new Set(m.captures.map(([s]) => ownerOf[s]))];
      notes.push(`💥 Hap! Pion ${caught.map((p) => names[p]).join(" dan ")} kembali ke kandang.`);
      if (who === "anak") stats.current.captured += m.captures.length;
      if (caught.includes("anak")) stats.current.lost += m.captures.filter(([s]) => ownerOf[s] === "anak").length;
    }
    if (m.to === LAST) {
      cheer();
      again = true;
      notes.push(`🏠 Satu pion ${names[who]} sampai di rumah!`);
    } else if (m.from < 0) notes.push(`🚀 Pion ${names[who]} keluar dari kandang.`);
    else if (m.to <= 50 && SAFE.includes(trackIndex(seat, m.to))) notes.push("⭐ Aman di kotak bintang.");

    if (finishedAll(after[seat])) {
      const done = [...finished.current, who];
      if (done.length === 1) setScore({ ...score, [who]: (score[who] ?? 0) + 1 });
      const left = order.filter((p) => !done.includes(p));
      finished.current = left.length <= 1 ? [...done, ...left] : done;
      setRanks(finished.current);
      if (left.length <= 1) {
        save(finished.current);
        setMessage("🏆 Permainan selesai!");
        return setPhase("win");
      }
      setMessage(`${MEDALS[done.length - 1]} ${names[who]} membawa semua pion pulang! Yang lain lanjut.`);
      setArrived(who);
      return setPhase("finish");
    }
    if (again && !m.captures.length && m.to !== LAST) notes.push("Dapat 6, lempar lagi!");
    else if (again) notes.push("Lempar lagi!");
    setMessage(notes.join(" ") || `${names[who]} jalan ${value} kotak.`);
    later(again ? 500 : 900, () => nextTurn(again));
  };

  const save = (finalRanks) => {
    const s = stats.current;
    const rank = finalRanks.indexOf("anak") + 1;
    const parents = order.filter((p) => p !== "anak");
    saveFamilyGame(childId, "ludo", {
      opponent: parents.length === 2 ? "ayah+ibu" : parents[0],
      level: "-",
      result: rank === 1 ? "menang" : "kalah",
      rank,
      players: order.length,
      moves: s.moves,
      captured: Math.min(39, s.captured),
      lost: Math.min(39, s.lost),
      choices: s.choices,
      good_choices: s.good,
      duration_ms: Date.now() - s.startedAt,
    });
  };

  const goOn = () => {
    setArrived(null);
    nextTurn(false);
  };

  const changePlayers = () => {
    timers.current.forEach(clearTimeout);
    setRanks([]);
    setArrived(null);
    setPhase("roll");
    setPlaying(false);
  };

  // Spasi melempar dadu.
  const dice = useRef();
  dice.current = { roll, ready: playing && phase === "roll" && !help };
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

  const closeHelp = () => {
    setHelp(false);
    setSeen(true);
  };

  return (
    <main className="session game tone-4 ladder ludo">
      <header>
        <BackLink to={`/anak/${childId}/permainan`}>Kembali</BackLink>
        <p>
          <strong>{LUDO_GAME.title}</strong>
          <span>{playing ? `${order.length} pemain · ${setup.tokens} pion` : "Siapa yang ikut?"}</span>
          <ChildTag />
        </p>
        <button className="btn help-btn" onClick={() => setHelp(true)} aria-label="Cara bermain">?</button>
      </header>

      {!playing ? (
        <Setup setup={setup} setSetup={setSetup} names={names} score={score} onStart={start} />
      ) : (
        <div className="game-main">
          <div className="board-wrap">
            <Board board={board} faces={faces} ownerOf={ownerOf} moves={phase === "choose" ? moves : []} seat={seat} moving={moving} onPick={move} />
          </div>
          <div className="game-side">
            <ul className="ladder-players">
              {order.map((p, i) => {
                const tokens = board[seats[p]] ?? [];
                return (
                  <li key={p} className={`ladder-player ${i === turn && phase !== "win" ? "ladder-now" : ""}`} style={{ "--seat": SEATS[seats[p]].color }}>
                    <span className="ludo-chip" aria-hidden="true">{faces[p]}</span>
                    <span className="ladder-name">{names[p]}</span>
                    {ranks.includes(p) ? (
                      <b className="ladder-medal" aria-label={`juara ${ranks.indexOf(p) + 1}`}>{MEDALS[ranks.indexOf(p)]}</b>
                    ) : (
                      <b aria-label={`${tokens.filter((t) => t >= LAST).length} dari ${tokens.length} pion sampai rumah`}>{tokens.filter((t) => t >= LAST).length}/{tokens.length}</b>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="game-message" role="status">{message}</p>
            <div className="ladder-roll">
              <button
                className={`ladder-die ${phase === "rolling" ? "ladder-die-rolling" : ""}`}
                onClick={roll}
                disabled={phase !== "roll"}
                aria-label={phase === "roll" ? `Lempar dadu untuk ${names[who]}` : `Dadu: ${die}`}
                style={{ "--seat": SEATS[seat]?.color }}
              >
                <span className="die-face" aria-hidden="true">
                  {Array.from({ length: 9 }, (_, i) => <span key={i} className={PIPS[die].includes(i) ? "pip" : ""} />)}
                </span>
              </button>
              <button className="btn btn-main" onClick={roll} disabled={phase !== "roll"}>
                🎲 {phase === "roll" ? `Lempar, ${names[who]}!` : phase === "choose" ? "Pilih pion…" : "Tunggu…"}
              </button>
            </div>
            <p className="game-tip">Angka di samping nama = pion yang sudah sampai rumah · ⌨️ Spasi = lempar dadu · 6 = keluar kandang &amp; lempar lagi · 💥 makan pion lawan · ⭐ kotak aman · 🏠 masuk rumah harus pas</p>
          </div>
        </div>
      )}

      {arrived && phase === "finish" && (
        <div className="how-backdrop">
          <section className="how-dialog ladder-win" role="dialog" aria-modal="true" aria-label="Semua pion pulang">
            <p className="race-trophy" aria-hidden="true">{MEDALS[ranks.length - 1]}{faces[arrived]}</p>
            <h2>{arrived === "anak" ? `Hore, ${childName}` : names[arrived]} juara {ranks.length}!</h2>
            <p>
              Semua pionnya sudah pulang! 🎉 Permainan belum selesai:{" "}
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
            <p>{ranks[0] === "anak" ? `Hebat, ${childName}! Semua pionmu pulang paling dulu. 🎉` : `Seru sekali! ${childName}, ayo balas di permainan berikutnya! 💪`}</p>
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

      {help && <HowToDialog game={LUDO_GAME} onClose={closeHelp} />}
    </main>
  );
}

/** Papan 15 × 15: empat kandang, jalur bersama, lorong rumah, dan rumah di tengah. */
function Board({ board, faces, ownerOf, moves, seat, moving, onPick }) {
  const cells = [];
  TRACK.forEach(([r, c], i) => {
    const startSeat = Object.entries(SEATS).find(([, s]) => s.start === i)?.[0];
    cells.push(
      <span
        key={`t${i}`}
        className={`ludo-cell ${SAFE.includes(i) && !startSeat ? "ludo-star" : ""}`}
        style={{ gridArea: `${r + 1} / ${c + 1}`, background: startSeat ? SEATS[startSeat].color : undefined }}
      >
        {startSeat ? "➜" : SAFE.includes(i) ? "⭐" : ""}
      </span>,
    );
  });
  for (const [name, s] of Object.entries(SEATS))
    s.home.forEach(([r, c], i) => cells.push(<span key={`${name}${i}`} className="ludo-cell" style={{ gridArea: `${r + 1} / ${c + 1}`, background: s.color }} />));

  // Pion di kotak yang sama digeser sedikit supaya semuanya terlihat.
  const tokens = [];
  const crowd = {};
  for (const [s, list] of Object.entries(board))
    list.forEach((pos, t) => {
      const [y, x] = pointOf(s, pos, t);
      const key = pos < 0 ? `${s}${t}` : `${y},${x}`;
      crowd[key] = (crowd[key] ?? 0) + 1;
      tokens.push({ s, t, pos, y, x, key, index: crowd[key] - 1 });
    });
  const targets = moves.map((m) => ({ m, point: pointOf(seat, m.to, m.token) }));

  return (
    <div className="ludo-board" style={{ "--size": SIZE }} role="img" aria-label="Papan ludo">
      {Object.entries(SEATS).map(([name, s]) => (
        <div key={name} className="ludo-yard" style={{ gridArea: `${s.yard[0] + 1} / ${s.yard[1] + 1} / span 6 / span 6`, background: s.color }}>
          <span className="ludo-yard-inner" />
        </div>
      ))}
      {cells}
      <div className="ludo-center" style={{ gridArea: "7 / 7 / span 3 / span 3" }}>🏠</div>
      {targets.map(({ m, point: [y, x] }) => (
        <button
          key={`g${m.token}`}
          className="ludo-target"
          style={{ "--y": y, "--x": x }}
          onClick={() => onPick(m)}
          aria-label={`Jalankan pion ke ${m.to >= LAST ? "rumah" : m.to >= HOME_START ? "lorong rumah" : "kotak tujuan"}`}
        />
      ))}
      {tokens.map(({ s, t, pos, y, x, key, index }) => {
        const pick = moves.find((m) => s === seat && m.token === t);
        const shared = crowd[key] > 1;
        return (
          <button
            key={`${s}-${t}`}
            className={`ludo-token ${pick ? "ludo-token-pick" : ""} ${moving?.[0] === s && moving[1] === t ? "ludo-token-hop" : ""} ${shared ? "ludo-token-shared" : ""}`}
            style={{ "--y": y, "--x": x, "--seat": SEATS[s].color, "--shift": shared ? index - (crowd[key] - 1) / 2 : 0 }}
            onClick={() => pick && onPick(pick)}
            disabled={!pick}
            tabIndex={pick ? 0 : -1}
            aria-label={`Pion ${SEAT_NAMES[s]} ${t + 1}${pos < 0 ? ", di kandang" : pos >= LAST ? ", sudah di rumah" : ""}${pick ? ", bisa dijalankan" : ""}`}
          >
            {faces[ownerOf[s]]}
          </button>
        );
      })}
    </div>
  );
}

/** Siapa yang ikut dan jumlah pion. Anak selalu ikut; minimal satu orang tua. */
function Setup({ setup, setSetup, names, score, onStart }) {
  const change = (p, field, value) => setSetup({ ...setup, [p]: { ...setup[p], [field]: value } });
  const parents = setup.ayah.on || setup.ibu.on;
  const seated = seatsOf(PEOPLE.filter((p) => p === "anak" || setup[p].on));
  return (
    <div className="game-main race-setup">
      <div className="race-setup-cards ladder-setup-cards">
        {PEOPLE.map((p) => {
          const on = p === "anak" || setup[p].on;
          return (
            <section key={p} className={`race-pick ${on ? "" : "ladder-off"}`} style={on ? { "--seat": SEATS[seated[p]].color } : undefined}>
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
                  <p className="ludo-seat">Pion warna <b>{SEAT_NAMES[seated[p]]}</b></p>
                  <div className="race-faces" role="group" aria-label={`Pion ${names[p]}`}>
                    {FACE_CHOICES[p].map((f) => (
                      <button key={f} aria-pressed={setup[p].face === f} onClick={() => change(p, "face", f)}>{f}</button>
                    ))}
                  </div>
                </>
              )}
            </section>
          );
        })}
      </div>
      <div className="race-go">
        <div className="kinds race-levels ludo-count" role="group" aria-label="Jumlah pion">
          {[[2, "2 pion", "lebih cepat"], [4, "4 pion", "ludo klasik"]].map(([n, label, about]) => (
            <button key={n} aria-pressed={setup.tokens === n} onClick={() => setSetup({ ...setup, tokens: n })}>
              {label} <small>{about}</small>
            </button>
          ))}
        </div>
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
