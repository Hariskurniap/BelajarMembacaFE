import { NavLink } from "react-router-dom";

export default function ProgressTabs({ childId }) {
  return (
    <nav className="tabs" aria-label="Jenis perkembangan">
      <NavLink to={`/anak/${childId}/perkembangan/kalender`}>Kalender</NavLink>
      <NavLink end to={`/anak/${childId}/perkembangan`}>Membaca</NavLink>
      <NavLink to={`/anak/${childId}/perkembangan/aritmatika`}>Aritmatika</NavLink>
      <NavLink to={`/anak/${childId}/perkembangan/kelas`}>Kelas 1–3</NavLink>
      <NavLink to={`/anak/${childId}/perkembangan/permainan`}>Permainan</NavLink>
      <NavLink to={`/anak/${childId}/perkembangan/bahasa`}>Bahasa sesuai umur</NavLink>
      <NavLink to={`/anak/${childId}/perkembangan/potensi`}>Potensi</NavLink>
      <NavLink to={`/anak/${childId}/perkembangan/orang-tua`}>Peran orang tua</NavLink>
    </nav>
  );
}
