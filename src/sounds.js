/**
 * Bunyi pendek untuk permainan, dibuat dengan Web Audio tanpa berkas suara.
 * Semua nada lewat satu jalur keluaran: penguat lalu pembatas (compressor), supaya cukup keras di speaker HP
 * tanpa pecah walau beberapa nada berbunyi bersamaan.
 */

let audio = null;
let output = null;
function context() {
  if (!audio) {
    audio = new AudioContext();
    const limiter = audio.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    const boost = audio.createGain();
    boost.gain.value = 2.4;
    boost.connect(limiter).connect(audio.destination);
    output = boost;
  }
  audio.resume?.();
  return audio;
}

/**
 * Satu nada. `to`: frekuensi akhir bila nadanya meluncur; `bright`: tambahkan nada harmonik supaya jelas di speaker kecil.
 */
function tone(frequency, start, length, { type = "sine", volume = 0.5, to = null, bright = true } = {}) {
  const a = context();
  const at = a.currentTime + start;
  const voices = bright && type === "sine" ? [[1, 1], [2, 0.35], [3, 0.12]] : [[1, 1]];
  const gain = a.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(output);
  for (const [multiple, level] of voices) {
    const osc = a.createOscillator();
    const part = a.createGain();
    part.gain.value = level;
    osc.type = type;
    osc.frequency.setValueAtTime(frequency * multiple, at);
    if (to) osc.frequency.exponentialRampToValueAtTime(to * multiple, at + length);
    osc.connect(part).connect(gain);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }
}

const safely = (play) => {
  try {
    play();
  } catch {
    // tanpa suara bila peramban tidak mendukung
  }
};

/** Benar atau sampai tujuan: denting tinggi. */
export const ting = () => safely(() => {
  tone(1319, 0, 0.5, { volume: 0.55 });
  tone(2637, 0, 0.25, { volume: 0.15, bright: false });
});

/** Salah: te-tot, dua nada rendah. */
export const tetot = () => safely(() => {
  tone(330, 0, 0.18, { type: "square", volume: 0.3 });
  tone(220, 0.2, 0.32, { type: "square", volume: 0.3 });
});

/** Berhasil: tiga nada naik. */
export const cheer = () => safely(() => {
  [1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.09, 0.32, { volume: 0.45 }));
});

/** Pion melompat satu kotak: pop pendek yang turun nadanya. */
export const pop = () => safely(() => {
  tone(880, 0, 0.09, { volume: 0.6, to: 330 });
});

/** Dadu berputar: tik kecil. */
export const tick = () => safely(() => {
  tone(1800, 0, 0.035, { type: "triangle", volume: 0.5 });
});

/** Meluncur: naik (tangga) atau turun (ular, pusaran). */
export const slide = (up) => safely(() => {
  tone(up ? 330 : 990, 0, 0.9, { volume: 0.4, to: up ? 1320 : 220 });
});
