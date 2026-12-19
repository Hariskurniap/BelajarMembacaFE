/** Bagian yang dipakai sesi membaca dan sesi aritmatika. */
import { useCallback, useEffect, useRef, useState } from "react";
import { useBlocker } from "react-router-dom";
import { ask } from "./dialog.js";
import { formatSeconds } from "./ui.jsx";

export const shuffle = (list) =>
  list
    .map((x) => [Math.random(), x])
    .sort((a, b) => a[0] - b[0])
    .map(([, x]) => x);

const MAX_MS = 3_600_000; // batas yang diterima server

/** Mengukur waktu sejak `key` berganti. Berhenti selama layar mati atau pindah aplikasi. */
export function useStopwatch(key) {
  const start = useRef(0);
  useEffect(() => {
    start.current = performance.now();
    let hiddenAt = null;
    const onVisibility = () => {
      if (document.hidden) hiddenAt = performance.now();
      else if (hiddenAt !== null) {
        start.current += performance.now() - hiddenAt;
        hiddenAt = null;
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [key]);
  return useCallback(() => Math.min(MAX_MS, Math.round(performance.now() - start.current)), []);
}

/** Minta konfirmasi sebelum keluar selama `dirty`. Menutup atau memuat ulang tab tetap memakai
 * peringatan bawaan browser, karena browser tidak mengizinkan dialog sendiri di situ. */
export function useLeaveGuard(dirty, message) {
  const blocker = useBlocker(dirty);
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    ask({ title: "Mau keluar?", text: message, yes: "Ya, keluar", no: "Lanjut belajar", icon: "warning" }).then(
      (leave) => (leave ? blocker.proceed() : blocker.reset()),
    );
  }, [blocker.state]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}

/** Fokus ke judul saat layar hasil dibuka, supaya pembaca layar ikut pindah. */
export function useFocusOnOpen() {
  const ref = useRef(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    ref.current?.focus();
  }, []);
  return ref;
}

const TOOLS = {
  kembali: "M15 5l-7 7 7 7",
  batal: "M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10H9",
  huruf: "M3 18 8 6l5 12M4.7 14h6.6M20.5 11v7M20.5 14.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  gambar: "M7 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM17 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM12 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  dengar: "M4 10v4h4l5 4V6L8 10H4ZM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11",
};

/** Tombol bantu. Di layar kecil hanya ikonnya yang tampil. */
export function Tool({ icon, children, ...props }) {
  return (
    <button className="btn btn-quiet tool" {...props}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={TOOLS[icon]} /></svg>
      <span>{children}</span>
    </button>
  );
}

/** Waktu yang berjalan, atau waktu tersimpan bila materinya sudah dinilai. */
export function Timer({ elapsed, recorded, slowMs, alarm, onSlow }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (recorded != null) return;
    const id = setInterval(() => !document.hidden && setSeconds(Math.floor(elapsed() / 1000)), 200);
    return () => clearInterval(id);
  }, [elapsed, recorded]);
  const slow = recorded != null ? recorded > slowMs : seconds * 1000 >= slowMs;
  // `late` membuat latar layar berkedip merah (styles.css), hanya selama waktunya masih berjalan.
  const late = alarm && slow && recorded == null;
  useEffect(() => onSlow?.(slow), [slow, onSlow]);
  return (
    <span role="timer" className={`${slow ? "slow" : ""} ${late ? "late" : ""}`}>
      {recorded != null ? formatSeconds(recorded) : `${seconds} detik`}
    </span>
  );
}

const COUNTDOWN = ["3", "2", "1", "Mulai!"];

/** Hitungan mundur sebelum soal pertama. Sengaja tidak bisa ditutup, dan soalnya belum ditampilkan. */
export function Countdown({ tone, label, onDone }) {
  const [step, setStep] = useState(0);
  const done = useRef(onDone);
  useEffect(() => {
    const id = setTimeout(() => (step + 1 < COUNTDOWN.length ? setStep(step + 1) : done.current()), 1000);
    return () => clearTimeout(id);
  }, [step]);
  return (
    <main className={`countdown ${tone}`}>
      <div role="alertdialog" aria-modal="true" aria-label={label}>
        <p>{label}</p>
        <strong key={step} role="status" className={step === COUNTDOWN.length - 1 ? "go" : ""}>{COUNTDOWN[step]}</strong>
      </div>
    </main>
  );
}
