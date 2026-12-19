/** Bagian yang dipakai halaman, sesi, dan perkembangan pelajaran SD kelas 1-3. */

export const GRADES = [1, 2, 3];
export const SUBJECTS = { matematika: "Matematika", bahasa: "Bahasa Indonesia" };
export const gradeTone = (grade) => `tone-${[3, 5, 6][grade - 1]}`;
export const subjectTone = (subject) => (subject === "matematika" ? "tone-4" : "tone-7");
export const unitTone = (number) => `tone-${((number - 1) % 7) + 1}`;

/** Arti nilai untuk orang tua. Kuncinya sama dengan BANDS di BE/app/school.py. */
export const BANDS = {
  mahir: ["Mahir", "Lanjutkan dan beri soal yang lebih menantang."],
  cakap: ["Cakap", "Boleh lanjut. Bahas lagi soal yang tadi salah."],
  berkembang: ["Berkembang", "Ulangi bagian yang masih lemah sebelum lanjut."],
  bimbingan: ["Perlu bimbingan", "Dampingi anak belajar, pelan-pelan dari contoh yang mudah."],
};

export function Band({ band, score }) {
  return <span className={`status band-${band}`}>{score} · {BANDS[band][0]}</span>;
}

/** Penilaian untuk anak: bintang, bukan angka. */
export function Stars({ band }) {
  const count = { mahir: 3, cakap: 2 }[band] ?? 1;
  return (
    <span className="stars" role="img" aria-label={`${count} dari 3 bintang`}>
      {[1, 2, 3].map((n) => <span key={n} aria-hidden="true" className={n > count ? "off" : ""}>⭐</span>)}
    </span>
  );
}

/** Soal yang dijawab salah. items: [{ unit, prompt, picture, answer, right_answer }] */
export function MistakeList({ items, unitTitle }) {
  return (
    <ul className="mistakes">
      {items.map((i, n) => (
        <li key={n}>
          {unitTitle && <small>{unitTitle(i.unit)}</small>}
          <p className="mistake-prompt">{i.prompt}</p>
          {i.picture && <p className="mistake-picture">{i.picture}</p>}
          <p>
            <span className="mark-belum"><span aria-hidden="true">✕</span> Dijawab: {i.answer}</span>
            <span className="mark-lancar"><span aria-hidden="true">✓</span> Yang benar: <b>{i.right_answer}</b></span>
          </p>
        </li>
      ))}
    </ul>
  );
}
