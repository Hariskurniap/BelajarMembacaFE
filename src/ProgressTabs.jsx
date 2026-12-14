import { NavLink } from "react-router-dom";

export default function ProgressTabs({ childId }) {
  return (
    <nav className="tabs" aria-label="Jenis perkembangan">
      <NavLink end to={`/anak/${childId}/perkembangan`}>Membaca</NavLink>
      <NavLink to={`/anak/${childId}/perkembangan/bahasa`}>Bahasa sesuai umur</NavLink>
    </nav>
  );
}
