import { useOutletContext } from "react-router-dom";
import ChoiceCards from "../ChoiceCards.jsx";
import { GRADES, gradeTone } from "../school.jsx";

/** Halaman utama satu anak: pilih pelajarannya. */
export default function Portal() {
  const { child } = useOutletContext().data;
  const base = `/anak/${child.id}`;
  return (
    <>
      <h1>{child.name} mau belajar apa hari ini?</h1>
      <ChoiceCards
        choices={[
          { to: `${base}/membaca`, title: "Membaca", example: "ba-ca", tone: "tone-1", about: <p>Dari huruf, suku kata, kata, sampai kalimat.</p> },
          { to: `${base}/aritmatika`, title: "Aritmatika", example: "2-+-1", tone: "tone-4", about: <p>Mengenal angka, penjumlahan, dan pengurangan, mulai dari yang ringan.</p> },
          ...GRADES.map((g) => ({
            to: `${base}/kelas/${g}`,
            title: `Kelas ${g}`,
            example: String(g),
            tone: gradeTone(g),
            small: true,
            about: <p>Matematika dan Bahasa Indonesia.</p>,
          })),
        ]}
      />
    </>
  );
}
