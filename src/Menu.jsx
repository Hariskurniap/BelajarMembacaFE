import { Link, useLocation } from "react-router-dom";

const ICONS = {
  beranda: "M3 11 12 4l9 7M5.5 9.5V20h13V9.5M10 20v-6h4v6",
  belajar: "M12 6.5C10 5 7 4.5 3 4.5v14c4 0 7 .5 9 2 2-1.5 5-2 9-2v-14c-4 0-7 .5-9 2Zm0 0v14",
  permainan: "M7.5 8h9a4.5 4.5 0 0 1 4.5 4.5v.5a3 3 0 0 1-5.5 1.7L14.3 13H9.7l-1.2 1.7A3 3 0 0 1 3 13v-.5A4.5 4.5 0 0 1 7.5 8ZM8 10v3.5M6.25 11.75h3.5M15.5 11h.01M17.5 13h.01",
  perkembangan: "M4 4v16h16M8.5 16v-4M13 16V8M17.5 16v-6",
  kurikulum: "M5 4.5h11a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3V4.5Zm0 12.5a3 3 0 0 1 3-3h11M9 8.5h6",
  data: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5",
};

function Item({ to, icon, active, wide, children }) {
  return (
    <li className={wide ? "menu-wide" : undefined}>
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
      <Link to="/" className="brand"><img src="/ikon.svg" alt="" /> <span>Portal Belajar</span></Link>
      <ul>
        <Item to="/" icon="beranda" active={pathname === "/"}>Beranda</Item>
        {child && (
          <>
            <li className="menu-child">{child.name}</li>
            <Item to={base} icon="belajar" active={pathname === base || ["membaca", "tahap", "aritmatika", "kelas"].includes(pathname.split("/")[3])}>Belajar</Item>
            <Item to={`${base}/permainan`} icon="permainan" active={pathname.startsWith(`${base}/permainan`)}>Permainan</Item>
            <Item to={`${base}/perkembangan`} icon="perkembangan" active={pathname.startsWith(`${base}/perkembangan`)}>Perkembangan</Item>
            <Item to={`${base}/data`} icon="data" active={pathname === `${base}/data`}>Data anak</Item>
          </>
        )}
        <Item wide to="/kurikulum" icon="kurikulum" active={pathname === "/kurikulum"}>Kurikulum</Item>
      </ul>
    </nav>
  );
}
