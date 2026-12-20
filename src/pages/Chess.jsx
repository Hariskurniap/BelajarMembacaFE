import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useRpc } from "../rpc.js";
import {
  bestMove, botMove, CHESS_GAME, colorOf, GLYPHS, HOW_MOVES, kindOf, legalMoves, LEVELS, makeMove, NAMES, newGame, outcome,
  positionKey, squareName,
} from "../chess.js";
import { cheer, tetot, ting } from "../sounds.js";
import { PIECE_VALUES, saveFamilyGame } from "../family.js";
import { useStored } from "../stored.js";
import { BackLink, ChildTag } from "../ui.jsx";
import { HowToDialog } from "./Games.jsx";

const START_COUNT = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const COLOR_NAMES = { w: "putih", b: "hitam" };
const REASONS = {
  pat: "Pat: tidak ada langkah sah, tetapi raja tidak diskak.",
  "bidak kurang": "Bidak yang tersisa tidak cukup untuk skakmat.",
  "50 langkah": "50 langkah tanpa memakan atau menggerakkan pion.",
  "posisi berulang": "Posisi yang sama terulang 3 kali.",
};
/** Teks khusus agar bidak tampil sebagai simbol, bukan emoji. */
const glyph = (p) => GLYPHS[kindOf(p)] + "\uFE0E";

/** Bidak yang sudah dimakan dari warna `color`, yang paling berharga lebih dulu. */
function captured(board, color) {
  const left = {};
  for (const p of board) if (p && colorOf(p) === color) left[kindOf(p)] = (left[kindOf(p)] ?? 0) + 1;
  return Object.entries(START_COUNT)
    .reverse()
    .flatMap(([k, n]) => Array(Math.max(0, n - (left[k] ?? 0))).fill(color === "w" ? k.toUpperCase() : k));
}

/** Waktu dalam bentuk menit:detik, misalnya 1:05. */
function clock(ms) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Lama satu langkah: "8 dtk" bila kurang dari semenit, selain itu menit:detik. */
const span = (ms) => (ms < 60000 ? `${Math.floor(ms / 1000)} dtk` : clock(ms));

/** Total waktu tiap warna. Putih melangkah lebih dulu, jadi langkah ke-0, 2, 4… milik putih. */
const totals = (times) => times.reduce((t, ms, i) => ({ ...t, [i % 2 ? "b" : "w"]: t[i % 2 ? "b" : "w"] + ms }), { w: 0, b: 0 });

/** Satu baki di samping papan berisi bidak warna `color` yang sudah dimakan. */
function Tray({ board, color }) {
  const lost = captured(board, color);
  return (
    <div className={`chess-tray chess-tray-${color}`} aria-label={`${lost.length} bidak ${COLOR_NAMES[color]} sudah dimakan`}>
      {lost.map((x, i) => <span key={i} className={`chess-piece chess-${color}`}>{glyph(x)}</span>)}
    </div>
  );
}

/** Layar penuh Catur Pintar: anak melawan bot, Ayah, atau Ibu, dengan warna yang dipilih atau diundi. */
export default function Chess() {
  const { childId } = useParams();
  const { data: children } = useRpc("listChildren", {});
  const childName = children?.find((c) => String(c.id) === childId)?.name ?? "Anak";

  const [setup, setSetup] = useStored(`catur:atur:${childId}`, { mode: "bot", level: "mudah", color: "acak" });
  const [score, setScore] = useStored(`catur:skor:${childId}`, { menang: 0, kalah: 0, seri: 0 });
  const [seen, setSeen] = useStored("catur:panduan", false);
  const [help, setHelp] = useState(!seen);
  const [playing, setPlaying] = useState(false);
  const [history, setHistory] = useState(() => [newGame()]); // semua posisi sejak awal
  const [lastMoves, setLastMoves] = useState([]); // langkah yang menghasilkan tiap posisi
  const [selected, setSelected] = useState(null);
  const [hint, setHint] = useState(null);
  const [note, setNote] = useState("");
  const [thinking, setThinking] = useState(false);
  const [hideEnd, setHideEnd] = useState(false); // dialog akhir ditutup untuk melihat papan
  const [times, setTimes] = useState([]); // lama tiap langkah (ms), sejajar dengan lastMoves
  const [kid, setKid] = useState("w"); // warna anak di permainan ini
  const [running, setRunning] = useState(0); // lama giliran yang sedang berjalan (ms)
  const helped = useRef({ hints: 0, undos: 0 }); // untuk perkembangan: berapa kali minta saran dan membatalkan
  const startedAt = useRef(0);
  const runningRef = useRef(0); // nilai terbaru `running`, juga untuk langkah bot yang terjadwal

  const game = history.at(-1);
  const last = lastMoves.at(-1);
  const keys = useMemo(() => history.map(positionKey), [history]);
  const result = useMemo(() => outcome(game, keys), [game, keys]);
  const vsBot = setup.mode === "bot";
  const rival = kid === "w" ? "b" : "w"; // warna bot atau orang tua
  const parent = setup.parent === "ibu" ? "ibu" : "ayah"; // siapa yang main, untuk catatan peran orang tua
  const names = { [kid]: childName, [rival]: vsBot ? "Bot 🤖" : parent === "ibu" ? "Ibu" : "Ayah" };
  const humanTurn = !result.over && !(vsBot && game.turn === rival);
  const flipped = kid === "b"; // bidak anak selalu di bawah
  const order = flipped ? [...game.board.keys()].reverse() : [...game.board.keys()];
  const moves = useMemo(() => (humanTurn ? legalMoves(game) : []), [game, humanTurn]);
  const spent = totals(times);
  const clockOn = playing && !result.over && !help;

  // Jam giliran: hanya berjalan selama permainan aktif dan panduan tidak terbuka.
  useEffect(() => {
    if (!clockOn) return;
    let before = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      runningRef.current += now - before;
      setRunning(runningRef.current);
      before = now;
    }, 250);
    return () => clearInterval(timer);
  }, [clockOn]);
  const targets = selected === null ? [] : moves.filter((m) => m.from === selected);

  const start = () => {
    const color = setup.color === "w" || setup.color === "b" ? setup.color : Math.random() < 0.5 ? "w" : "b";
    setKid(color);
    setHistory([newGame()]);
    setLastMoves([]);
    setSelected(null);
    setHint(null);
    setNote(
      setup.color === "w" || setup.color === "b"
        ? ""
        : `🎲 Hasil undian: ${childName} main ${COLOR_NAMES[color]}${color === "b" ? ", jadi lawan melangkah lebih dulu" : " dan melangkah lebih dulu"}.`,
    );
    setThinking(false);
    setHideEnd(false);
    setTimes([]);
    runningRef.current = 0;
    helped.current = { hints: 0, undos: 0 };
    startedAt.current = Date.now();
    setRunning(0);
    setPlaying(true);
  };

  const play = (m) => {
    const next = makeMove(game, m);
    const nextKeys = [...keys, positionKey(next)];
    setHistory((h) => [...h, next]);
    setLastMoves((l) => [...l, m]);
    const took = runningRef.current;
    const allTimes = [...times, took];
    setTimes(allTimes);
    runningRef.current = 0;
    setRunning(0);
    setSelected(null);
    setHint(null);
    const end = outcome(next, nextKeys);
    if (end.over) {
      if (end.winner === kid) cheer();
      else if (end.winner === rival && vsBot) tetot();
      setScore({
        ...score,
        ...(end.winner === kid ? { menang: score.menang + 1 } : end.winner === rival ? { kalah: score.kalah + 1 } : { seri: score.seri + 1 }),
      });
      const worth = (color) => captured(next.board, color).reduce((sum, p) => sum + PIECE_VALUES[kindOf(p)], 0);
      const mine = allTimes.filter((_, i) => (i % 2 === 0) === (kid === "w"));
      saveFamilyGame(childId, "catur", {
        opponent: vsBot ? "bot" : parent,
        level: vsBot ? setup.level : "-",
        result: end.winner === kid ? "menang" : end.winner === rival ? "kalah" : "seri",
        rank: end.winner === rival ? 2 : 1,
        players: 2,
        moves: mine.length,
        captured: Math.min(39, worth(rival)),
        lost: Math.min(39, worth(kid)),
        hints: helped.current.hints,
        undos: helped.current.undos,
        duration_ms: Date.now() - startedAt.current,
        think_ms: mine.reduce((a, b) => a + b, 0),
      });
    } else ting();
    if (m.promo) setNote(`👑 Pion ${COLOR_NAMES[colorOf(m.piece)]} sampai ujung dan menjadi Menteri!`);
    else if (m.castle) setNote("🏰 Rokade! Raja berlindung dan benteng ikut keluar.");
    else if (m.enPassant) setNote("✨ En passant: pion memakan pion lawan yang baru melompat 2 kotak.");
    else if (m.captured) setNote(`${glyph(m.piece)} memakan ${NAMES[kindOf(m.captured)]} ${COLOR_NAMES[colorOf(m.captured)]}!`);
    else setNote("");
  };

  // Giliran bot: berpikir sebentar supaya papan sempat tampil, lalu melangkah.
  useEffect(() => {
    if (!playing || !vsBot || game.turn !== rival || result.over) return;
    setThinking(true);
    const timer = setTimeout(() => {
      play(botMove(game, setup.level));
      setThinking(false);
    }, 450);
    return () => {
      clearTimeout(timer);
      setThinking(false);
    };
  }, [game, playing]);

  const tap = (sq) => {
    if (!humanTurn || help) return;
    const piece = game.board[sq];
    const target = targets.find((m) => m.to === sq);
    if (target) return play(target);
    if (piece && colorOf(piece) === game.turn) {
      setSelected(sq === selected ? null : sq);
      setHint(null);
      return;
    }
    if (selected !== null) {
      tetot();
      setNote(`Ups, ${NAMES[kindOf(game.board[selected])]} tidak bisa ke ${squareName(sq)}. Pilih kotak yang bertitik.`);
    }
    setSelected(null);
  };

  const suggest = () => {
    const m = bestMove(game, 2, 0);
    if (!m) return;
    helped.current.hints++;
    setHint(m);
    setSelected(m.from);
    setNote(`💡 Coba ${NAMES[kindOf(m.piece)]} dari ${squareName(m.from)} ke ${squareName(m.to)}${m.captured ? `, memakan ${NAMES[kindOf(m.captured)]}` : ""}.`);
  };

  const undo = () => {
    // Melawan bot: kembali ke giliran anak (mundur dua langkah bila bot sudah menjawab).
    const back = vsBot ? (game.turn === kid ? 2 : 1) : 1;
    helped.current.undos++;
    const keep = Math.max(1, history.length - back);
    setHistory(history.slice(0, keep));
    setLastMoves(lastMoves.slice(0, keep - 1));
    // Waktu langkah yang dibatalkan tetap dihitung untuk pemain yang kini kembali bergiliran.
    const mover = history[keep - 1].turn;
    const carry = times.slice(keep - 1).filter((_, i) => (keep - 1 + i) % 2 === (mover === "w" ? 0 : 1)).reduce((a, b) => a + b, 0);
    setTimes(times.slice(0, keep - 1));
    runningRef.current = carry + (game.turn === mover ? runningRef.current : 0);
    setRunning(runningRef.current);
    setSelected(null);
    setHint(null);
    setNote("↶ Langkah dibatalkan. Coba pikirkan lagi!");
  };

  const closeHelp = () => {
    setHelp(false);
    setSeen(true);
  };

  let message = `Giliran ${names[game.turn]} (${COLOR_NAMES[game.turn]}). Ketuk bidak${game.turn === kid ? "mu" : ""}.`;
  if (thinking) message = "🤖 Bot sedang berpikir…";
  else if (result.over) message = result.winner ? `Skakmat! ${names[result.winner]} menang!` : `Remis. ${REASONS[result.reason]}`;
  else if (result.check) message = `⚠️ Skak! Raja ${names[game.turn]} diserang. Selamatkan rajanya!`;
  else if (selected !== null) message = targets.length ? `Ketuk salah satu kotak bertitik untuk melangkah.` : "Bidak ini belum bisa jalan. Pilih bidak lain.";

  const chosen = selected !== null ? game.board[selected] : null;
  const checkedKing = result.check || result.reason === "skakmat" ? game.board.indexOf(game.turn === "w" ? "K" : "k") : -1;

  return (
    <main className="session game tone-3 chess">
      <header>
        <BackLink to={`/anak/${childId}/permainan`}>Kembali</BackLink>
        <p>
          <strong>{CHESS_GAME.title}</strong>
          <span>{playing ? `${vsBot ? `Lawan bot · ${LEVELS[setup.level].label}` : `Lawan ${names[rival]}`} · ${childName} ${COLOR_NAMES[kid]}` : "Pilih lawan"}</span>
          <ChildTag />
        </p>
        <button className="btn help-btn" onClick={() => setHelp(true)} aria-label="Cara bermain">?</button>
      </header>

      {!playing ? (
        <Setup setup={setup} setSetup={setSetup} childName={childName} score={score} onStart={start} />
      ) : (
        <div className="game-main">
          <div className="board-wrap">
            <div className="chess-stage">
              <Tray board={game.board} color="w" />
              <div className="chess-board" role="grid" aria-label="Papan catur">
                {order.map((sq, at) => {
                  const p = game.board[sq];
                  const r = sq >> 3, c = sq & 7;
                  const row = at >> 3, col = at & 7; // posisi tampil (papan bisa diputar)
                  const move = targets.find((m) => m.to === sq);
                  const classes = [
                    "chess-sq",
                    (r + c) % 2 ? "chess-dark" : "chess-light",
                    sq === selected && "chess-selected",
                    last && (sq === last.from || sq === last.to) && "chess-last",
                    move && (move.captured ? "chess-capture" : "chess-target"),
                    hint && (sq === hint.from || sq === hint.to) && "chess-hint",
                    sq === checkedKing && "chess-check",
                  ].filter(Boolean).join(" ");
                  return (
                    <button
                      key={sq}
                      className={classes}
                      onClick={() => tap(sq)}
                      aria-label={`${squareName(sq)}${p ? `, ${NAMES[kindOf(p)]} ${COLOR_NAMES[colorOf(p)]}` : ""}${move ? ", bisa dituju" : ""}`}
                    >
                      {col === 0 && <small className="chess-rank">{8 - r}</small>}
                      {row === 7 && <small className="chess-file">{"abcdefgh"[c]}</small>}
                      {p && <span className={`chess-piece chess-${colorOf(p)} ${last && sq === last.to ? "chess-moved" : ""}`}>{glyph(p)}</span>}
                    </button>
                  );
                })}
              </div>
              <Tray board={game.board} color="b" />
            </div>
          </div>

          <div className="game-side">
            <div className="chess-players">
              {[kid, rival].map((color) => {
                const now = !result.over && game.turn === color;
                const lastIndex = times.length - 1 - (times.length % 2 === (color === "w" ? 1 : 0) ? 0 : 1);
                return (
                  <p key={color} className={`chess-player ${now ? "chess-now" : ""} ${result.winner === color ? "chess-winner" : ""}`}>
                    <span className={`chess-piece chess-${color}`} aria-hidden="true">{glyph(color === "w" ? "K" : "k")}</span>
                    <span className="chess-name">{names[color]}</span>
                    <span className="chess-clock" aria-label={`Total waktu ${clock(spent[color] + (now ? running : 0))}`}>
                      <b>⏱ {clock(spent[color] + (now ? running : 0))}</b>
                      <small>
                        {now ? `langkah ini ${span(running)}` : lastIndex >= 0 ? `terakhir ${span(times[lastIndex])}` : "belum jalan"}
                      </small>
                    </span>
                  </p>
                );
              })}
            </div>
            <p className={`game-message ${result.check && humanTurn ? "game-message-fail" : ""}`} role="status">{message}</p>

            {chosen && !result.over ? (
              <div className="chess-info">
                <span className={`chess-piece chess-${colorOf(chosen)}`} aria-hidden="true">{glyph(chosen)}</span>
                <p>
                  <b>{NAMES[kindOf(chosen)]} · {targets.length} langkah bisa dipilih</b>
                  <br />
                  {HOW_MOVES[kindOf(chosen)]}
                </p>
              </div>
            ) : note ? (
              <p className="chess-note">{note}</p>
            ) : null}

            {result.over ? (
              <div className="game-actions chess-actions">
                <button className="btn btn-main" onClick={start} autoFocus>Main lagi ♟</button>
                <button className="btn" onClick={() => setPlaying(false)}>Ganti lawan</button>
              </div>
            ) : (
              <div className="game-actions chess-actions">
                <button className="btn" onClick={suggest} disabled={!humanTurn}>💡 Saran langkah</button>
                <button className="btn" onClick={undo} disabled={thinking || !history.slice(0, -1).some((h) => h.turn === (vsBot ? kid : h.turn))}>↶ Batalkan</button>
              </div>
            )}
            <p className="game-tip">
              <span className="chess-dot" aria-hidden="true" /> boleh dituju · <span className="chess-ring" aria-hidden="true" /> bisa dimakan
            </p>
          </div>
        </div>
      )}

      {result.over && playing && !hideEnd && (
        <div className="how-backdrop">
          <section className="how-dialog chess-end" role="dialog" aria-modal="true" aria-label="Permainan selesai">
            <p className="race-trophy" aria-hidden="true">{result.winner === kid ? "🏆" : result.winner ? (vsBot ? "🤖" : "👏") : "🤝"}</p>
            <h2>{result.winner === kid ? `Hebat, ${childName} menang!` : result.winner ? `${names[rival]} menang` : "Remis, sama kuat!"}</h2>
            <p>
              {result.winner === kid
                ? "Skakmat! Raja lawan tidak bisa lolos lagi. 🎉"
                : result.winner
                  ? "Tidak apa-apa, pemain catur hebat juga sering kalah. Ayo coba lagi! 💪"
                  : REASONS[result.reason]}
            </p>
            <p className="chess-times">
              <span>⏱ {names[kid]} <b>{clock(spent[kid])}</b></span>
              <span>⏱ {names[rival]} <b>{clock(spent[rival])}</b></span>
              <span>{times.length} langkah</span>
            </p>
            <p className="ladder-score">
              <span>Menang <b>{score.menang}</b></span>
              <span>Kalah <b>{score.kalah}</b></span>
              <span>Seri <b>{score.seri}</b></span>
            </p>
            <div className="actions">
              <button className="btn btn-main" onClick={start} autoFocus>Main lagi ♟</button>
              <button className="btn" onClick={() => setHideEnd(true)}>Lihat papan</button>
            </div>
          </section>
        </div>
      )}

      {help && <HowToDialog game={CHESS_GAME} onClose={closeHelp} />}
    </main>
  );
}

/** Pilih lawan: bot dengan tingkatnya, atau orang tua di satu layar. */
function Setup({ setup, setSetup, childName, score, onStart }) {
  return (
    <div className="game-main race-setup">
      <div className="race-setup-cards chess-setup">
        {[
          ["bot", "🤖", "Lawan Bot", "Bot melangkah sendiri setelah giliranmu."],
          ["ortu", "👨‍👩‍👧", "Lawan Orang tua", "Bergantian di satu layar, anak dan orang tua."],
        ].map(([mode, icon, title, about]) => (
          <button key={mode} className={`race-pick chess-mode ${setup.mode === mode ? "chess-mode-on" : ""}`} aria-pressed={setup.mode === mode} onClick={() => setSetup({ ...setup, mode })}>
            <span className="race-big-face" aria-hidden="true">{icon}</span>
            <b>{title}</b>
            <small>{about}</small>
          </button>
        ))}
      </div>
      <div className="race-go">
        {setup.mode === "ortu" && (
          <div className="kinds race-levels chess-who" role="group" aria-label="Siapa yang main">
            {[["ayah", "👨", "Ayah"], ["ibu", "👩", "Ibu"]].map(([key, icon, label]) => (
              <button key={key} aria-pressed={(setup.parent ?? "ayah") === key} onClick={() => setSetup({ ...setup, parent: key })}>
                {icon} {label} <small>yang main</small>
              </button>
            ))}
          </div>
        )}
        {setup.mode === "bot" && (
          <div className="kinds race-levels chess-levels" role="group" aria-label="Tingkat bot">
            {Object.entries(LEVELS).map(([key, l]) => (
              <button key={key} aria-pressed={setup.level === key} onClick={() => setSetup({ ...setup, level: key })}>
                {l.label} <small>{l.about}</small>
              </button>
            ))}
          </div>
        )}
        <div className="kinds race-levels chess-colors" role="group" aria-label={`Warna bidak ${childName}`}>
          {[
            ["w", <span key="i" className="chess-piece chess-w">{glyph("K")}</span>, "Putih", "jalan duluan"],
            ["b", <span key="i" className="chess-piece chess-b">{glyph("k")}</span>, "Hitam", "jalan kedua"],
            ["acak", <span key="i" className="chess-die">🎲</span>, "Acak", "diundi"],
          ].map(([key, icon, label, about]) => (
            <button key={key} aria-pressed={(setup.color ?? "acak") === key} onClick={() => setSetup({ ...setup, color: key })}>
              {icon} {label} <small>{about}</small>
            </button>
          ))}
        </div>
        <p className="chess-you">Pilih warna bidak {childName}. Putih selalu melangkah lebih dulu.</p>
        {score.menang + score.kalah + score.seri > 0 && (
          <p className="race-score">Menang <b>{score.menang}</b> · Kalah <b>{score.kalah}</b> · Seri <b>{score.seri}</b></p>
        )}
        <button className="btn btn-main" onClick={onStart}>Mulai main ♟</button>
      </div>
    </div>
  );
}
