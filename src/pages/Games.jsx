import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { rpc, useRpc } from "../rpc.js";
import ChoiceCards from "../ChoiceCards.jsx";
import { ARROWS, DIR_NAMES, formatTime, hop, KEYS, parse } from "../games.js";
import { BackLink, Failed, Loading } from "../ui.jsx";

const TONES = { pola: "tone-5", labirin: "tone-3", kelinci: "tone-7" };
/** Permainan peta: aturannya sama, gambarnya berbeda. */
const THEMES = {
  kelinci: { actor: "🐰", actorName: "Kelinci", target: "🥕", targetName: "wortel", wall: "🪨", done: "Hebat! Semua wortel termakan." },
  labirin: { actor: "🐭", actorName: "Tikus", target: "🧀", targetName: "keju", wall: "", done: "Hebat! Tikus sampai ke keju." },
};
const levelsOf = (game) => game.chapters.flatMap((c) => c.levels);
const doneCount = (game) => Object.keys(game.best).length;

function Stars({ n, label = true }) {
  return (
    <span className="stars" role={label ? "img" : undefined} aria-label={label ? `${n} dari 3 bintang` : undefined} aria-hidden={!label}>
      {[1, 2, 3].map((i) => <span key={i} className={i <= n ? "star-on" : "star-off"}>★</span>)}
    </span>
  );
}

/** Tujuan dan langkah bermain, dengan gambar besar supaya anak dan orang tua sama-sama paham. */
function HowTo({ game, compact }) {
  return (
    <>
      <p className="how-goal"><b>Tujuan:</b> {game.goal}</p>
      <ol className={`how-steps ${compact ? "how-compact" : ""}`}>
        {game.how.map(([icon, text], i) => (
          <li key={i}>
            <span className="how-icon" aria-hidden="true">{icon}</span>
            <span>{text}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

/** Panduan yang muncul di layar main: otomatis saat pertama kali, dan dari tombol "?". */
function HowToDialog({ game, onClose }) {
  useEffect(() => {
    const close = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);
  return (
    <div className="how-backdrop" onClick={onClose}>
      <section className="how-dialog" role="dialog" aria-modal="true" aria-label={`Cara bermain ${game.title}`} onClick={(e) => e.stopPropagation()}>
        <h2>Cara bermain</h2>
        <HowTo game={game} compact />
        <button className="btn btn-main" onClick={onClose} autoFocus>Ayo main!</button>
      </section>
    </div>
  );
}

/** Daftar permainan. */
export default function Games() {
  const { childId } = useParams();
  const { data, error, reload } = useRpc("getGames", { child_id: childId });
  if (error) return <Failed error={error} retry={reload} />;
  if (!data) return <Loading />;
  return (
    <>
      <h1>Mau main apa?</h1>
      <p>Permainan untuk mengasah logika. Setiap permainan menjelaskan tujuan dan cara bermainnya sebelum dimulai.</p>
      <ChoiceCards
        choices={data.games.map((g) => ({
          to: `/anak/${childId}/permainan/${g.id}`,
          title: g.title,
          example: g.example,
          tone: TONES[g.id],
          about: (
            <>
              <p>{g.about}</p>
              <small>{doneCount(g)} dari {levelsOf(g).length} level selesai</small>
            </>
          ),
        }))}
      />
    </>
  );
}

/** Level-level satu permainan, per bab, beserta cara bermain dan manfaatnya. */
export function GameLevels() {
  const { childId, game: id } = useParams();
  const { data, error, reload } = useRpc("getGames", { child_id: childId });
  if (error) return <Failed error={error} retry={reload} />;
  if (!data) return <Loading />;
  const game = data.games.find((g) => g.id === id);
  if (!game) return <Navigate to={`/anak/${childId}/permainan`} replace />;
  const all = levelsOf(game).length;

  return (
    <>
      <section className={`hero ${TONES[game.id]}`}>
        <div>
          <h1>{game.title}</h1>
          <p>{game.goal}</p>
          <Link className="btn btn-main" to={`/anak/${childId}/permainan/${game.id}/${game.unlocked}`}>
            {doneCount(game) === all ? "Main lagi" : doneCount(game) ? `Lanjut ke level ${game.unlocked}` : "Mulai main"}
          </Link>
        </div>
        <p className="game-emblem" aria-hidden="true">{game.example.split("-").join(" ")}</p>
      </section>

      <div className="dash">
        <section className="card">
          <h2>Cara bermain</h2>
          <HowTo game={game} />
        </section>
        <section className="card">
          <h2>Untuk orang tua</h2>
          <p>{game.benefit}</p>
          <p className="how-note">
            Level terbuka berurutan. ⭐⭐⭐ berarti selesai dengan sempurna; level boleh diulang untuk mengejar bintang penuh.
            {doneCount(game) > 0 && ` Sudah selesai ${doneCount(game)} dari ${all} level.`}
          </p>
        </section>
      </div>

      <h2>Pilih level</h2>
      <div className="chapters">
        {game.chapters.map((chapter, i) => (
          <section key={chapter.title} className={`card ${TONES[game.id]}`}>
            <h3>Bab {i + 1}: {chapter.title}</h3>
            <p>{chapter.about}</p>
            <ol className="level-grid">
              {chapter.levels.map((level) => {
                const best = game.best[level.number];
                const locked = level.number > game.unlocked;
                const body = (
                  <>
                    <b>{locked ? "🔒" : level.number}</b>
                    {best ? <Stars n={best} label={false} /> : <small>{locked ? "Terkunci" : "Main"}</small>}
                  </>
                );
                return (
                  <li key={level.number}>
                    {locked ? (
                      <span className="level level-locked" aria-label={`Level ${level.number}, terkunci`}>{body}</span>
                    ) : (
                      <Link
                        className={`level ${best ? "level-done" : "level-open"}`}
                        to={`/anak/${childId}/permainan/${game.id}/${level.number}`}
                        aria-label={`Level ${level.number}${best ? `, ${best} bintang` : ""}`}
                      >
                        {body}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </>
  );
}

/** Layar penuh untuk memainkan satu level. */
export function GamePlay() {
  const { childId, game: id, level: param } = useParams();
  const opened = useLocation().state?.unlocked ?? 0; // dari tombol "Lanjut", sebelum data dimuat ulang
  const { data, error, reload } = useRpc("getGames", { child_id: childId });
  const [help, setHelp] = useState(null); // null = ikuti bawaan: terbuka saat pertama kali main
  if (error) return <Failed error={error} retry={reload} />;
  if (!data) return <Loading />;
  const game = data.games.find((g) => g.id === id);
  const number = Number(param);
  const level = game && levelsOf(game)[number - 1];
  if (!level || number > Math.max(game.unlocked, opened)) return <Navigate to={`/anak/${childId}/permainan/${id}`} replace />;
  const chapter = game.chapters.find((c) => c.levels.includes(level));
  const showHelp = help ?? (number === 1 && doneCount(game) === 0);
  const Play = THEMES[game.id] ? GridPlay : PatternPlay;
  const props = { childId, game, level, onSaved: reload, home: `/anak/${childId}/permainan/${game.id}`, paused: showHelp };

  return (
    <main className={`session game ${TONES[game.id]}`}>
      <header>
        <BackLink to={props.home}>Kembali</BackLink>
        <p>
          <strong>{game.title} · Level {level.number}</strong>
          <span>{chapter.title}</span>
        </p>
        <button className="btn help-btn" onClick={() => setHelp(true)} aria-label="Cara bermain">?</button>
      </header>
      <Play key={number} {...props} />
      {showHelp && <HowToDialog game={game} onClose={() => setHelp(false)} />}
    </main>
  );
}

/** Hasil satu level: bintang dan tombol lanjut. */
function Win({ saved, home, again, note }) {
  return (
    <div className="game-win">
      <Stars n={saved.stars} />
      <p>{note}</p>
      <div className="actions">
        {saved.next_level ? (
          <Link className="btn btn-main" to={`${home}/${saved.next_level}`} state={{ unlocked: saved.unlocked }}>
            Lanjut ke level {saved.next_level}
          </Link>
        ) : (
          <Link className="btn btn-main" to={home}>Semua level selesai!</Link>
        )}
        <button className="btn" onClick={again}>Main lagi</button>
      </div>
    </div>
  );
}

/**
 * Stopwatch permainan: berhenti selama panduan terbuka atau layar disembunyikan.
 * mark() mencatat waktu tekanan atau jawaban pertama (waktu berpikir); times() memberi keduanya.
 */
function useClock(paused) {
  const spent = useRef(0); // waktu berjalan sebelum jeda terakhir
  const since = useRef(paused ? null : performance.now()); // null = sedang jeda
  const first = useRef(null);
  const now = () => spent.current + (since.current === null ? 0 : performance.now() - since.current);
  const pause = (stop) => {
    if (stop && since.current !== null) {
      spent.current = now();
      since.current = null;
    } else if (!stop && since.current === null) since.current = performance.now();
  };
  useEffect(() => pause(paused), [paused]);
  useEffect(() => {
    const onVisibility = () => pause(document.hidden || paused);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [paused]);
  return {
    mark: () => {
      if (first.current === null) first.current = Math.round(now());
    },
    times: () => ({ duration_ms: Math.round(now()), first_ms: first.current ?? Math.round(now()) }),
    reset: () => {
      spent.current = 0;
      since.current = paused ? null : performance.now();
      first.current = null;
    },
  };
}

function useSave(childId, game, level, onSaved) {
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState(null);
  const save = (body) => {
    setError(null);
    rpc("saveGameResult", { child_id: childId, game: game.id, level: level.number, ...body }).then(
      (result) => {
        setSaved(result);
        onSaved();
      },
      setError,
    );
  };
  return { saved, error, save, reset: () => setSaved(null) };
}

// ---------- Lanjutkan pola ----------

function PatternPlay({ childId, game, level, onSaved, home, paused }) {
  const clock = useClock(paused);
  const [index, setIndex] = useState(0);
  const [first, setFirst] = useState([]); // jawaban pertama tiap soal, yang dinilai
  const [tried, setTried] = useState([]); // pilihan yang salah di soal ini
  const [solved, setSolved] = useState(false);
  const { saved, error, save, reset } = useSave(childId, game, level, onSaved);
  const question = level.questions[index];
  const answer = (option) => {
    if (solved || tried.includes(option)) return;
    clock.mark();
    const answers = first.length > index ? first : [...first, String(option)];
    setFirst(answers);
    if (!isRight(question, option)) return setTried([...tried, option]);
    setSolved(true);
    setTimeout(() => {
      if (index + 1 < level.questions.length) {
        setIndex(index + 1);
        setTried([]);
        setSolved(false);
      } else save({ answers, ...clock.times() });
    }, 900);
  };
  const done = index === level.questions.length - 1 && solved;
  const mistakes = first.filter((a, i) => !isRight(level.questions[i], a)).length;

  if (done && saved)
    return (
      <div className="game-main game-center">
        <p className="game-message" role="status">Hebat! Semua pola selesai.</p>
        <Win
          saved={saved}
          home={home}
          note={mistakes ? `${mistakes} soal belum tepat di percobaan pertama.` : "Semua benar di percobaan pertama!"}
          again={() => {
            reset();
            clock.reset();
            setIndex(0);
            setFirst([]);
            setTried([]);
            setSolved(false);
          }}
        />
      </div>
    );

  return (
    <div className="game-main game-center">
      <div className="steps" aria-hidden="true">
        {level.questions.map((_, n) => <span key={n} className={n === index ? "now" : n < index ? "done" : ""} />)}
      </div>
      <p className={`game-message ${tried.length && !solved ? "game-message-fail" : ""}`} role="status">
        {solved ? (done ? (error ? error.message : "Menyimpan…") : "Benar!") : tried.length ? "Belum tepat. Lihat lagi polanya, lalu coba lagi." : "Apa yang seharusnya ada di tanda tanya?"}
      </p>
      <ol className="pattern" aria-label="Barisan pola">
        {question.items.map((item, i) => (
          <li key={i} className={item === null ? `pattern-ask ${solved ? "pattern-solved" : ""}` : ""}>
            {item === null ? (solved ? String(question.answer) : "?") : String(item)}
          </li>
        ))}
      </ol>
      <div className="pattern-options" role="group" aria-label="Pilihan jawaban">
        {question.options.map((option) => (
          <button
            key={String(option)}
            className={`answer ${tried.includes(option) ? "wrong" : solved && isRight(question, option) ? "right" : ""}`}
            disabled={solved || tried.includes(option)}
            onClick={() => answer(option)}
          >
            {String(option)}
          </button>
        ))}
      </div>
    </div>
  );
}

const isRight = (question, option) => String(option) === String(question.answer);

// ---------- Permainan peta: kelinci cari wortel dan labirin ----------

function GridPlay({ childId, game, level, onSaved, home, paused }) {
  const theme = THEMES[game.id];
  const { start, carrots, rows, cols } = parse(level.grid);
  const clock = useClock(paused);
  const [pos, setPos] = useState(start);
  const [left, setLeft] = useState(() => new Set(carrots));
  const [moves, setMoves] = useState([]);
  const [bumps, setBumps] = useState(0);
  const [trail, setTrail] = useState(() => new Set([start.join(",")]));
  const [jump, setJump] = useState({ n: 0, bumped: false, dir: "kanan" }); // memicu animasi lompat atau menabrak
  const [final, setFinal] = useState(null); // waktu saat wortel terakhir termakan
  const { saved, error, save, reset } = useSave(childId, game, level, onSaved);
  const done = left.size === 0;
  const state = useRef(); // nilai terbaru untuk tombol keyboard
  state.current = { pos, left, moves, bumps, done, paused };

  const press = (dir) => {
    const now = state.current;
    if (now.done || now.paused) return;
    clock.mark();
    const { pos: next, bumped } = hop(level.grid, now.pos, dir);
    const nextMoves = [...now.moves, dir];
    setMoves(nextMoves);
    setJump((j) => ({ n: j.n + 1, bumped, dir }));
    if (bumped) return setBumps(now.bumps + 1);
    setPos(next);
    setTrail((t) => new Set(t).add(next.join(",")));
    const rest = new Set(now.left);
    rest.delete(next.join(","));
    setLeft(rest);
    if (rest.size === 0) {
      const times = clock.times();
      setFinal(times);
      save({ moves: nextMoves, ...times });
    }
  };
  useEffect(() => {
    const onKey = (e) => {
      if (!KEYS[e.key] || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault(); // jangan menggulir halaman
      if (!e.repeat) press(KEYS[e.key]); // menahan tombol tidak membuat kelinci berlari
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const restart = () => {
    reset();
    clock.reset();
    setPos(start);
    setLeft(new Set(carrots));
    setMoves([]);
    setBumps(0);
    setTrail(new Set([start.join(",")]));
    setJump({ n: 0, bumped: false, dir: "kanan" });
    setFinal(null);
  };

  let message = level.hint ?? `Tekan panah di keyboard atau di layar. Sampai ke ${theme.targetName} dengan langkah paling sedikit.`;
  if (done) message = saved ? theme.done : error ? error.message : "Menyimpan…";
  else if (jump.n && jump.bumped) message = `Dug! Ada ${theme.wall ? "batu" : "dinding"} atau tepi peta. Cari jalan lain.`;
  const extra = moves.length - level.par;

  return (
    <div className="game-main">
      <div className="board-wrap">
        <div
          className={`board ${theme.wall ? "" : "board-maze"}`}
          style={{ "--rows": rows, "--cols": cols }}
          aria-label={`Peta ${rows} baris, ${cols} kolom`}
        >
          {level.grid.flatMap((row, r) =>
            [...row.padEnd(cols, "#")].map((ch, c) => {
              const key = `${r},${c}`;
              return (
                <span key={key} className={`cell ${ch === "#" ? "cell-rock" : trail.has(key) ? "cell-walked" : ""}`} aria-hidden="true">
                  {ch === "#" ? theme.wall : left.has(key) ? theme.target : ""}
                </span>
              );
            }),
          )}
          <span
            className={`bunny ${jump.n ? `${jump.bumped ? "bump" : "hop"}-${jump.n % 2}` : ""} ${done ? "happy" : ""}`}
            style={{ "--r": pos[0], "--c": pos[1] }}
            role="img"
            aria-label={theme.actorName}
          >
            {theme.actor}
          </span>
        </div>
      </div>

      <div className="game-side">
        <p className="game-goal">
          <span>{carrots.length > 1 ? `${theme.target} ${carrots.length - left.size} / ${carrots.length} ${theme.targetName}` : `${theme.actor} → ${theme.target}`}</span>
          <span>👣 {moves.length} langkah</span>
          <span>⚡ tercepat {level.par}</span>
        </p>
        <p className={`game-message ${jump.bumped && !done ? "game-message-fail" : ""}`} role="status">{message}</p>

        {done && saved ? (
          <Win
            saved={saved}
            home={home}
            again={restart}
            note={
              <>
                {extra <= 0 ? "Langkahmu sama dengan langkah tercepat!" : `${moves.length} langkah. Langkah tercepat ${level.par}, jadi ${extra} langkah terbuang.`}
                <br />
                <small>
                  Waktu {formatTime(final.duration_ms)} · berpikir sebelum melangkah {formatTime(final.first_ms)}
                  {bumps > 0 && ` · menabrak ${bumps} kali`}
                </small>
              </>
            }
          />
        ) : (
          <>
            <div className="pad" role="group" aria-label="Lompat">
              {["atas", "kiri", "bawah", "kanan"].map((dir) => (
                <button
                  key={dir}
                  className={`btn pad-btn pad-${dir}`}
                  onClick={() => press(dir)}
                  disabled={done}
                  aria-label={`Lompat ${DIR_NAMES[dir]}`}
                >
                  {ARROWS[dir]}
                </button>
              ))}
            </div>
            <p className="game-tip">Bisa juga memakai tombol panah ⬆ ⬇ ⬅ ➡ di keyboard.</p>
            <div className="game-actions game-actions-one">
              <button className="btn" onClick={restart} disabled={!moves.length || done}>↺ Ulang dari awal</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
