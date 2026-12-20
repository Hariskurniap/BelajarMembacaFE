import { useEffect } from "react";

/**
 * Satu teka-teki logika dari race.js: pertanyaan, gambarnya (pola, timbangan, atau hitungan), dan tombol jawaban.
 * Dipakai Balap Logika dan Ular Tangga Pintar. `picked`: jawaban yang dipilih, atau null bila belum menjawab.
 */
export default function PuzzleView({ quiz, picked, onAnswer }) {
  const answered = picked !== null;
  return (
    <>
      <h2 className="puzzle-prompt">{quiz.prompt}</h2>

      {quiz.items && (
        <ol className="pattern puzzle-pattern" aria-label="Barisan pola">
          {quiz.items.map((item, i) => (
            <li key={i} className={item === null ? `pattern-ask ${answered && picked === quiz.answer ? "pattern-solved" : ""}` : ""}>
              {item === null ? (answered ? quiz.answer : "?") : String(item)}
            </li>
          ))}
        </ol>
      )}
      {quiz.scales && (
        <div className="puzzle-scales">
          {quiz.scales.map((s, i) => (
            <div key={i} className="puzzle-scale" role="img" aria-label={`${s.heavy === "left" ? s.left : s.right} lebih berat dari ${s.heavy === "left" ? s.right : s.left}`}>
              <div className="puzzle-beam" style={{ "--tilt": s.heavy === "left" ? -1 : 1 }}>
                <span>{s.left}</span>
                <span>{s.right}</span>
              </div>
              <span className="puzzle-stand" />
            </div>
          ))}
        </div>
      )}
      {quiz.lines && (
        <div className="puzzle-lines">
          {quiz.lines.map((line) => <p key={line}>{line}</p>)}
        </div>
      )}

      <div className={`puzzle-options ${quiz.type === "banyak" ? "puzzle-options-groups" : ""}`} style={{ "--n": quiz.options.length }} role="group" aria-label="Pilihan jawaban">
        {quiz.options.map((option) => {
          const mark = !answered ? "" : option === quiz.answer ? "right" : option === picked ? "wrong" : "";
          return (
            <button key={option} className={`answer ${mark}`} disabled={answered} onClick={() => onAnswer(option)}>
              {option}
            </button>
          );
        })}
      </div>
    </>
  );
}

/** Angka 1–5 di keyboard memilih jawaban. `state.current`: { quiz, active, answer }. */
export function usePuzzleKeys(state) {
  useEffect(() => {
    const onKey = (e) => {
      const now = state.current;
      if (!now.active || !now.quiz || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      const i = Number(e.key) - 1;
      if (Number.isInteger(i) && i >= 0 && i < now.quiz.options.length) {
        e.preventDefault();
        now.answer(now.quiz.options[i]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
