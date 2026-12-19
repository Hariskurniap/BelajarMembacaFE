/** Istirahat sesudah latihan: 3 atau 5 menit, paling banyak 2 kali untuk tiap latihan per hari. */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";

const MAX_RESTS = 2;
const CHOICES = [3, 5]; // menit
const BREATH_MS = 4000; // satu tarikan atau hembusan napas

/** Jumlah istirahat yang sudah dipakai di latihan ini hari ini. Disimpan di tab ini, jadi tetap terhitung walau keluar-masuk. */
function useRestCount() {
  const { pathname } = useLocation();
  const key = `istirahat:${new Date().toLocaleDateString("en-CA")}:${pathname}`;
  const [used, setUsed] = useState(() => Number(sessionStorage.getItem(key)) || 0);
  const take = () => {
    const next = used + 1;
    sessionStorage.setItem(key, String(next));
    setUsed(next);
  };
  return [used, take];
}

/**
 * Suara istirahat, dibuat langsung di peramban tanpa file audio.
 * - Tenang: lagu pengantar tidur yang lembut. Denting pelan seperti kotak musik dengan gema halus,
 *   di atas akor hangat yang berganti perlahan (C, Am, F, G) dan bernapas mengikuti ajakan napas.
 * - Bel "kring kring kring" saat waktunya habis.
 * Konteks audio dibuat saat tombol istirahat diketuk, supaya peramban mengizinkan bel berbunyi
 * beberapa menit kemudian. Bila peramban tidak mengizinkan suara, istirahat tetap berjalan tanpa suara.
 */
const CHORDS = [
  [130.81, 196.0, 329.63], // C
  [110.0, 164.81, 261.63], // Am
  [87.31, 174.61, 220.0], // F
  [98.0, 146.83, 246.94], // G
];
const CHORD_SECONDS = 12;
// Tangga nada pentatonik C (C D E G A): tidak ada nada yang terdengar sumbang.
const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
const NOTE_SECONDS = [1.6, 2.4, 2.4, 3.2]; // jarak antardenting, pelan

function startRestSound() {
  const audio = new AudioContext();
  audio.resume?.();
  const now = audio.currentTime;
  const calm = audio.createGain(); // bisa dimatikan orang tua
  calm.gain.setValueAtTime(0.0001, now);
  calm.gain.exponentialRampToValueAtTime(1, now + 4); // masuk perlahan
  calm.connect(audio.destination);

  // Gema halus: suara diulang samar-samar, makin redup dan makin lembut.
  const warm = audio.createBiquadFilter();
  warm.type = "lowpass";
  warm.frequency.value = 2200;
  warm.connect(calm);
  const echo = audio.createDelay(2);
  echo.delayTime.value = 0.55;
  const feedback = audio.createGain();
  feedback.gain.value = 0.38;
  const echoTone = audio.createBiquadFilter();
  echoTone.type = "lowpass";
  echoTone.frequency.value = 1400;
  echo.connect(echoTone).connect(feedback).connect(echo);
  echoTone.connect(warm);

  // Akor hangat yang bernapas: makin keras saat tarik napas, melemah saat hembuskan.
  const padLevel = audio.createGain();
  padLevel.gain.value = 0.045;
  const breath = audio.createOscillator(); // satu putaran = tarik + hembus napas
  breath.frequency.value = 1000 / (2 * BREATH_MS);
  const breathDepth = audio.createGain();
  breathDepth.gain.value = 0.02;
  breath.connect(breathDepth).connect(padLevel.gain);
  const padTone = audio.createBiquadFilter();
  padTone.type = "lowpass";
  padTone.frequency.value = 700;
  padLevel.connect(padTone).connect(warm);
  const voices = CHORDS[0].flatMap((hz) =>
    [-3, 3].map((cents) => {
      const tone = audio.createOscillator(); // dua nada sedikit berbeda: terdengar lebih hangat
      tone.type = "sine";
      tone.frequency.value = hz;
      tone.detune.value = cents;
      tone.connect(padLevel);
      return tone;
    }),
  );
  const sources = [breath, ...voices];
  sources.forEach((s) => s.start());

  // Denting: dijadwalkan sedikit di depan, supaya iramanya tetap rapi walau tab sedang sibuk.
  let step = 4;
  let nextNote = now + 2;
  let nextChord = now + CHORD_SECONDS;
  let chord = 0;
  const note = (hz, at) => {
    const tone = audio.createOscillator();
    const shine = audio.createOscillator(); // nada atas yang samar, seperti kotak musik
    const gain = audio.createGain();
    tone.type = "sine";
    shine.type = "sine";
    tone.frequency.value = hz;
    shine.frequency.value = hz * 2;
    const shineGain = audio.createGain();
    shineGain.gain.value = 0.15;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.07, at + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 3.5);
    tone.connect(gain);
    shine.connect(shineGain).connect(gain);
    gain.connect(warm);
    gain.connect(echo);
    [tone, shine].forEach((o) => {
      o.start(at);
      o.stop(at + 3.6);
    });
  };
  const schedule = () => {
    const ahead = audio.currentTime + 1.5;
    while (nextChord < ahead) {
      chord = (chord + 1) % CHORDS.length;
      voices.forEach((v, i) => v.frequency.setTargetAtTime(CHORDS[chord][Math.floor(i / 2)], nextChord, 1.5));
      nextChord += CHORD_SECONDS;
    }
    while (nextNote < ahead) {
      if (Math.random() < 0.85) note(SCALE[step], nextNote); // sesekali diam sejenak
      step = Math.min(SCALE.length - 1, Math.max(0, step + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
      nextNote += NOTE_SECONDS[Math.floor(Math.random() * NOTE_SECONDS.length)];
    }
  };
  schedule();
  const timer = setInterval(schedule, 300);
  let rang = false;

  return {
    mute(muted) {
      calm.gain.cancelScheduledValues(audio.currentTime);
      calm.gain.setTargetAtTime(muted ? 0.0001 : 1, audio.currentTime, 0.3);
    },
    /** Hentikan suara tenang, lalu bel "kring" tiga kali. Bel tetap berbunyi walau suara tenang dimatikan. */
    ring() {
      rang = true;
      const at = audio.currentTime;
      calm.gain.cancelScheduledValues(at);
      calm.gain.setTargetAtTime(0.0001, at, 0.3);
      clearInterval(timer);
      sources.forEach((s) => s.stop(at + 2));
      for (let n = 0; n < 3; n++) {
        const start = at + 0.3 + n * 1.05;
        const level = audio.createGain(); // selubung satu "kring"
        level.gain.setValueAtTime(0.0001, start);
        level.gain.exponentialRampToValueAtTime(0.22, start + 0.02);
        level.gain.setValueAtTime(0.22, start + 0.6);
        level.gain.exponentialRampToValueAtTime(0.0001, start + 0.85);
        level.connect(audio.destination);
        const trill = audio.createGain(); // pukulan palu bel yang cepat: "rrrr"
        trill.gain.value = 0.5;
        const hammer = audio.createOscillator();
        hammer.type = "square";
        hammer.frequency.value = 22;
        const hammerDepth = audio.createGain();
        hammerDepth.gain.value = 0.5;
        hammer.connect(hammerDepth).connect(trill.gain);
        trill.connect(level);
        [1870, 2390, 3150].forEach((hz, i) => {
          const tone = audio.createOscillator(); // nada logam bel
          const gain = audio.createGain();
          tone.type = i ? "sine" : "triangle";
          tone.frequency.value = hz;
          gain.gain.value = [1, 0.6, 0.3][i];
          tone.connect(gain).connect(trill);
          tone.start(start);
          tone.stop(start + 0.9);
        });
        hammer.start(start);
        hammer.stop(start + 0.9);
      }
    },
    close() {
      clearInterval(timer);
      // Bel dibiarkan selesai berbunyi; selain itu langsung diam.
      if (rang) setTimeout(() => audio.close(), 4000);
      else audio.close();
    },
  };
}

/** Suara istirahat yang aman: tanpa suara bila peramban menolak. */
function useRestSound() {
  const sound = useRef(null);
  useEffect(() => {
    try {
      sound.current = startRestSound();
    } catch {
      sound.current = null;
    }
    return () => sound.current?.close();
  }, []);
  return sound;
}

const clock = (ms) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function SleepyMoon() {
  return (
    <svg className="rest-moon" viewBox="0 0 140 140" aria-hidden="true">
      <g className="rest-zzz" fill="#fff" fontWeight="800" fontFamily="'Baloo 2 Variable', sans-serif">
        <text x="98" y="40" fontSize="18">z</text>
        <text x="110" y="24" fontSize="24">z</text>
        <text x="124" y="8" fontSize="30">Z</text>
      </g>
      <circle cx="66" cy="76" r="48" fill="#ffe07a" stroke="#14224d" strokeWidth="4" />
      <circle cx="46" cy="58" r="6" fill="#f5c84a" />
      <circle cx="88" cy="100" r="8" fill="#f5c84a" />
      <ellipse cx="42" cy="88" rx="8" ry="5" fill="#ff8fa3" opacity="0.6" />
      <ellipse cx="90" cy="88" rx="8" ry="5" fill="#ff8fa3" opacity="0.6" />
      <path d="M38 76q8 8 16 0M78 76q8 8 16 0" fill="none" stroke="#14224d" strokeWidth="4.5" strokeLinecap="round" />
      <path className="rest-snore" d="M60 98q6 6 12 0" fill="none" stroke="#14224d" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function WakeSun() {
  return (
    <svg className="rest-sun" viewBox="0 0 140 140" aria-hidden="true">
      <g className="rest-rays" stroke="#ffb703" strokeWidth="7" strokeLinecap="round">
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} x1="70" y1="8" x2="70" y2="20" transform={`rotate(${i * 30} 70 70)`} />
        ))}
      </g>
      <circle cx="70" cy="70" r="40" fill="#ffd044" stroke="#14224d" strokeWidth="4" />
      <ellipse cx="48" cy="78" rx="7" ry="4.5" fill="#ff8fa3" opacity="0.7" />
      <ellipse cx="92" cy="78" rx="7" ry="4.5" fill="#ff8fa3" opacity="0.7" />
      <circle cx="56" cy="64" r="5.5" fill="#14224d" />
      <circle cx="84" cy="64" r="5.5" fill="#14224d" />
      <path d="M54 80q16 18 32 0" fill="none" stroke="#14224d" strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  );
}

/** Layar istirahat penuh: bulan tidur, bintang berkelip, ajakan bernapas, dan sisa waktunya. */
function RestScreen({ minutes, onClose }) {
  const total = minutes * 60_000;
  const end = useRef(Date.now() + total); // jam dinding, supaya tetap benar walau layar sempat mati
  const [left, setLeft] = useState(total);
  const [inhale, setInhale] = useState(true);
  const [muted, setMuted] = useState(false);
  const heading = useRef(null);
  const sound = useRestSound();
  const done = left <= 0;

  useEffect(() => {
    heading.current?.focus();
    const tick = setInterval(() => setLeft(Math.max(0, end.current - Date.now())), 250);
    const breath = setInterval(() => setInhale((x) => !x), BREATH_MS);
    return () => {
      clearInterval(tick);
      clearInterval(breath);
    };
  }, []);
  useEffect(() => {
    if (done) sound.current?.ring();
  }, [done, sound]);
  useEffect(() => {
    sound.current?.mute(muted);
  }, [muted, sound]);

  // Dipasang langsung di <body>, supaya selalu menutupi dan berada di tengah layar.
  return createPortal(
    <div className={`rest ${done ? "rest-done" : ""}`} role="dialog" aria-modal="true" aria-labelledby="judul-istirahat">
      <div className="rest-stars" aria-hidden="true">
        {Array.from({ length: 24 }, (_, i) => <i key={i} style={{ "--n": i, left: `${(i * 37) % 97}%`, top: `${(i * 53) % 89}%` }} />)}
      </div>
      <div className="rest-card">
        {done ? (
          <>
            <WakeSun />
            <h1 id="judul-istirahat" ref={heading} tabIndex={-1}>Istirahat selesai!</h1>
            <p>Badan segar lagi. Yuk, lanjut belajar!</p>
            <button className="btn btn-main" onClick={onClose}>Ayo lanjut</button>
          </>
        ) : (
          <>
            <SleepyMoon />
            <h1 id="judul-istirahat" ref={heading} tabIndex={-1}>Waktunya istirahat</h1>
            <p className="rest-clock" role="timer" aria-live="off">{clock(left)}</p>
            <div className="rest-bar" aria-hidden="true"><span style={{ width: `${(1 - left / total) * 100}%` }} /></div>
            <div className={`rest-breath ${inhale ? "in" : "out"}`} aria-hidden="true">
              <span />
              <b>{inhale ? "Tarik napas…" : "Hembuskan…"}</b>
            </div>
            <p>Minum air, regangkan badan, atau pejamkan mata sebentar.</p>
            <div className="rest-actions">
              <button className="btn btn-quiet" aria-pressed={!muted} onClick={() => setMuted(!muted)}>
                <span aria-hidden="true">{muted ? "🔇" : "🔊"}</span> {muted ? "Nyalakan suara" : "Matikan suara"}
              </button>
              <button className="btn btn-quiet" onClick={onClose}>Sudah, lanjut belajar</button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Pilihan istirahat di layar hasil latihan. */
export function RestPicker() {
  const [used, take] = useRestCount();
  const [minutes, setMinutes] = useState(null);
  const left = MAX_RESTS - used;

  const start = (m) => {
    take();
    setMinutes(m);
  };

  return (
    <section className="rest-picker" aria-label="Istirahat">
      {left > 0 ? (
        <>
          <p><strong>Capek? Istirahat dulu</strong> <small>Sisa {left} dari {MAX_RESTS} kali</small></p>
          <div>
            {CHOICES.map((m) => (
              <button key={m} className="btn" onClick={() => start(m)}>
                <span aria-hidden="true">🌙</span> {m} menit
              </button>
            ))}
          </div>
        </>
      ) : (
        <p><small>Jatah istirahat latihan ini sudah habis ({MAX_RESTS} kali).</small></p>
      )}
      {minutes && <RestScreen minutes={minutes} onClose={() => setMinutes(null)} />}
    </section>
  );
}
