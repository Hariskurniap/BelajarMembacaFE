import { Link, useLocation } from "react-router-dom";

const ICONS = {
  beranda: "M3 11 12 4l9 7M5.5 9.5V20h13V9.5M10 20v-6h4v6",
  belajar: "M12 6.5C10 5 7 4.5 3 4.5v14c4 0 7 .5 9 2 2-1.5 5-2 9-2v-14c-4 0-7 .5-9 2Zm0 0v14",
  perkembangan: "M4 4v16h16M8.5 16v-4M13 16V8M17.5 16v-6",
  data: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5",
};

function Item({ to, icon, active, children }) {
  return (
    <li>
      <Link to={to} aria-current={active ? "page" : undefined}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[icon]} /></svg>
        <span>{children}</span>
      </Link>
    </li>
  );
}

/** Menu utama. `child` kosong bila orang tua belum menambahkan anak. */
export default function Menu({ child }) {
  const { pathname } = useLocation();
  const base = child && `/anak/${child.id}`;
  return (
    <nav className="menu" aria-label="Menu utama">
      <Link to="/" className="brand"><img src="/ikon.svg" alt="" /> <span>Belajar Membaca</span></Link>
      <ul>
        <Item to="/" icon="beranda" active={pathname === "/"}>Beranda</Item>
        {child && (
          <>
            <li className="menu-child">{child.name}</li>
            <Item to={base} icon="belajar" active={pathname === base || pathname.startsWith(`${base}/tahap/`)}>Belajar</Item>
            <Item to={`${base}/perkembangan`} icon="perkembangan" active={pathname.startsWith(`${base}/perkembangan`)}>Perkembangan</Item>
            <Item to={`${base}/data`} icon="data" active={pathname === `${base}/data`}>Data anak</Item>
          </>
        )}
      </ul>
    </nav>
  );
}
