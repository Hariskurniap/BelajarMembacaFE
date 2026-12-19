/** Tokoh di layar hasil: riang dengan konfeti bila semuanya lancar, menangis bila masih ada yang belum. */
import { useEffect, useState } from "react";

const COLORS = ["#ffc928", "#ff6b6b", "#2148d8", "#0f8650", "#ff8fc6", "#73d5ee", "#c6e65a", "#ffa36e"];
const PIECES = 70;
const CONFETTI_MS = 5000; // sesudah ini lapisan konfeti dibuang dari halaman

const between = (low, high) => low + Math.random() * (high - low);

/** Hujan kertas warna-warni sekali jalan. Tidak menghalangi ketukan. */
function Confetti() {
  const [pieces] = useState(() =>
    Array.from({ length: PIECES }, (_, i) => ({
      left: `${between(0, 100)}%`,
      "--drift": `${between(-14, 14)}vw`,
      "--spin": `${between(360, 1080) * (Math.random() < 0.5 ? -1 : 1)}deg`,
      width: `${between(0.45, 0.85)}rem`,
      height: `${between(0.7, 1.2)}rem`,
      background: COLORS[i % COLORS.length],
      borderRadius: Math.random() < 0.3 ? "50%" : "0.15rem",
      animationDelay: `${between(0, 1.2)}s`,
      animationDuration: `${between(2.4, 3.6)}s`,
    })),
  );
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setShown(false), CONFETTI_MS);
    return () => clearTimeout(id);
  }, []);
  if (!shown) return null;
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((style, i) => <i key={i} style={style} />)}
    </div>
  );
}

function HappyFace() {
  return (
    <svg className="mascot-face" viewBox="0 0 120 120" aria-hidden="true">
      <g className="sparkles">
        <path d="M14 22l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffc928" />
        <path d="M104 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ff8fc6" />
        <path d="M108 86l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" fill="#73d5ee" />
      </g>
      <circle cx="60" cy="62" r="42" fill="#ffd044" stroke="#14224d" strokeWidth="4" />
      <ellipse cx="34" cy="72" rx="8" ry="5" fill="#ff8fa3" opacity="0.7" />
      <ellipse cx="86" cy="72" rx="8" ry="5" fill="#ff8fa3" opacity="0.7" />
      <path d="M36 56q8-10 16 0M68 56q8-10 16 0" fill="none" stroke="#14224d" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M38 70q22 30 44 0z" fill="#14224d" stroke="#14224d" strokeWidth="4" strokeLinejoin="round" />
      <path d="M50 84q10-8 20 0q-10 7-20 0z" fill="#ff6b6b" />
    </svg>
  );
}

function SadFace() {
  return (
    <svg className="mascot-face" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="62" r="42" fill="#a9cdff" stroke="#14224d" strokeWidth="4" />
      <path d="M34 46l14 5M86 46l-14 5" fill="none" stroke="#14224d" strokeWidth="4" strokeLinecap="round" />
      <circle cx="44" cy="60" r="5" fill="#14224d" />
      <circle cx="76" cy="60" r="5" fill="#14224d" />
      <path className="sob" d="M44 88q16-14 32 0" fill="none" stroke="#14224d" strokeWidth="4.5" strokeLinecap="round" />
      <path className="tear" d="M42 68q-5 8-5 11a5 5 0 0 0 10 0q0-3-5-11z" fill="#2f9fbd" />
      <path className="tear tear-late" d="M78 68q-5 8-5 11a5 5 0 0 0 10 0q0-3-5-11z" fill="#2f9fbd" />
    </svg>
  );
}

/**
 * Tokoh kecil di layar latihan. Langsung sedih begitu ada suku kata yang diulang atau waktunya lewat.
 * `cause` dipakai sebagai key, supaya setiap ketukan ulang memutar ulang gerakan sedihnya.
 */
export function LiveMood({ sad, cause, say }) {
  return (
    <div key={cause} className={`live-mood ${sad ? "mood-sad" : "mood-calm"}`} role="img" aria-label={say}>
      <div className="mascot">
        {sad ? <SadFace /> : <HappyFace />}
        <p className="mascot-say" aria-hidden="true">{say}</p>
      </div>
    </div>
  );
}

/** Tokoh dan nilainya bersebelahan. `happy`: lulus dan semuanya lancar dalam batas waktu. */
export function ResultMood({ happy, children }) {
  return (
    <div className={`result-hero ${happy ? "mood-happy" : "mood-sad"}`}>
      {happy && <Confetti />}
      {children}
      <div className="mascot">
        {happy ? <HappyFace /> : <SadFace />}
        <p className="mascot-say">{happy ? "Hore, hebat!" : "Huhu… ayo coba lagi!"}</p>
      </div>
    </div>
  );
}
