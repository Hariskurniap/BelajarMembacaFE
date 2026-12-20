import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useRpc } from "./rpc.js";

/** { user, setUser, curriculum } */
export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

export const RESULTS = {
  belum: { label: "Belum bisa", mark: "✕" },
  ragu: { label: "Kurang lancar", mark: "~" },
  lancar: { label: "Lancar", mark: "✓" },
};

export const KINDS = { huruf: "Huruf", suku_kata: "Suku kata", kata: "Kata", kalimat: "Kalimat" };

export const STATUS = { lulus: "Lulus", terbuka: "Sedang dipelajari", terkunci: "Terkunci" };

export function lessonTitle(stage, attempt) {
  if (attempt.kind === "ujian") return "Ujian";
  if (attempt.lesson === "ulang") return "Ulang yang belum lancar";
  if (attempt.lesson === "pra-ujian") return "Pra ujian";
  return stage?.lessons.find((l) => l.id === attempt.lesson)?.title ?? "Latihan";
}

const dateTime = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
export const formatDate = (iso) => dateTime.format(new Date(iso));

/** Kalimat dengan ukuran huruf terbesar yang masih muat di wadahnya, berapa pun barisnya. */
function Sentence({ text }) {
  const box = useRef(null);
  useLayoutEffect(() => {
    const p = box.current.firstChild;
    const fit = () => {
      const width = box.current.clientWidth * 0.94; // sisakan tepi
      const height = box.current.clientHeight;
      let [low, high] = [8, Math.min(height / 1.35, width / 4)];
      while (high - low > 0.5) {
        const size = (low + high) / 2;
        p.style.fontSize = `${size}px`;
        if (p.scrollWidth <= width && p.offsetHeight <= height) low = size;
        else high = size;
      }
      p.style.fontSize = `${low}px`;
    };
    const observer = new ResizeObserver(fit);
    observer.observe(box.current);
    document.fonts.addEventListener("loadingdone", fit); // lebar huruf berubah setelah fontnya termuat
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", fit);
    };
  }, [text]);
  return <div ref={box} className="blocks blocks-sentence"><p>{text}</p></div>;
}

/** Teks bacaan: tiap suku kata satu balok, sedangkan kalimat ditulis utuh. Ukurannya mengikuti wadahnya. */
export function Blocks({ text, marks }) {
  if (text.includes(" ")) return <Sentence text={text} />;
  const parts = text.split("-");
  const chars = parts.reduce((n, part) => n + Math.max(part.length, 1.25), 0); // balok satu huruf punya lebar minimal
  return (
    <div className="blocks" style={{ "--chars": chars, "--parts": parts.length }}>
      <p>{parts.map((part, i) => <span key={i} className={`block ${marks?.[i] ? `block-${marks[i]}` : ""}`}>{part}</span>)}</p>
    </div>
  );
}

const MOUTHS = {
  belum: "M8 16.5c1-1.7 2.4-2.5 4-2.5s3 .8 4 2.5",
  ragu: "M8 15.5h8",
  lancar: "M7.5 14c1 2 2.6 3 4.5 3s3.5-1 4.5-3",
};
/** Wajah untuk tombol penilaian. */
export function Face({ result }) {
  return (
    <svg className="face" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d={`M8.5 9v.6M15.5 9v.6${MOUTHS[result]}`} />
    </svg>
  );
}

/** Pilihan jenis materi di atas tabel, supaya hanya satu tabel yang tampil. */
export function KindPicker({ value, onChange }) {
  return (
    <div className="kinds" role="group" aria-label="Jenis materi">
      {Object.entries(KINDS).map(([key, label]) => (
        <button key={key} aria-pressed={key === value} onClick={() => onChange(key)}>{label}</button>
      ))}
    </div>
  );
}

/**
 * Bagian yang dihitung sendiri-sendiri: suku kata, atau kata di dalam kalimat.
 * Harus sama dengan split_parts di BE/app/evaluation.py.
 */
export const splitParts = (text) => text.split(/[ -]/);
export const bare = (part) => part.replace(/[.,?!]/g, "");

/** "ku 2×, da 1×" untuk ku-da; cukup "2×" bila materinya hanya satu bagian. */
export function repeatsText(text, repeats) {
  const parts = splitParts(text);
  return (repeats ?? [])
    .map((n, i) => n > 0 && (parts.length > 1 ? `${bare(parts[i])} ${n}×` : `${n}×`))
    .filter(Boolean)
    .join(", ");
}

const tenths = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const formatSeconds = (ms) => `${tenths.format(ms / 1000)} detik`;

/** Satu materi kecil beserta penilaian terakhirnya. Waktu yang melewati `slowMs` ditulis merah. */
export function ItemChip({ text, result, repeats, duration_ms, slowMs }) {
  const repeated = repeatsText(text, repeats);
  return (
    <li className={`chip ${result ? `chip-${result}` : ""}`}>
      <span>{text}</span>
      {result && <b aria-hidden="true">{RESULTS[result].mark}</b>}
      <span className="sr-only">{result ? `: ${RESULTS[result].label}` : ": belum dinilai"}</span>
      {repeated && <small><span className="sr-only">, diulang </span>{repeated}</small>}
      {duration_ms != null && <small className={duration_ms > slowMs ? "slow" : ""}><span className="sr-only">, dibaca </span>{formatSeconds(duration_ms)}</small>}
    </li>
  );
}

export function Meter({ value, total, label }) {
  return (
    <div className="meter" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={total} aria-label={label}>
      <span style={{ width: `${(100 * value) / total}%` }} />
    </div>
  );
}

export function BackLink({ to, children }) {
  return (
    <Link to={to} className="btn btn-back">
      <span aria-hidden="true">←</span> <span className="btn-text">{children}</span>
    </Link>
  );
}

export function Loading() {
  return <p className="state" role="status">Memuat…</p>;
}

export function Failed({ error, retry }) {
  return (
    <div className="state" role="alert">
      <p>{error.message}</p>
      {retry && <button className="btn" onClick={retry}>Coba lagi</button>}
    </div>
  );
}

/** Pembaca teks memakai suara bahasa Indonesia di perangkat; null bila tidak tersedia. */
export function useIndonesianVoice() {
  const [voice, setVoice] = useState(null);
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const pick = () => setVoice(synth.getVoices().find((v) => /^(id|in)\b/i.test(v.lang)) ?? null);
    pick();
    synth.addEventListener?.("voiceschanged", pick);
    return () => {
      synth.removeEventListener?.("voiceschanged", pick);
      synth.cancel();
    };
  }, []);
  if (!voice) return null;
  return (text) => {
    const speech = new SpeechSynthesisUtterance(text.replaceAll("-", ""));
    speech.voice = voice;
    speech.lang = voice.lang;
    speech.rate = 0.75;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(speech);
  };
}

/** Nama anak di layar penuh (latihan, ujian, permainan), supaya jelas siapa yang sedang mengerjakan. */
export function ChildTag() {
  const { childId } = useParams();
  const { data } = useRpc("listChildren", {});
  const child = data?.find((c) => String(c.id) === childId);
  return child ? <small className="child-tag">👤 {child.name}</small> : null;
}
