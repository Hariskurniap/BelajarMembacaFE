import { Link } from "react-router-dom";
import { Blocks } from "./ui.jsx";

/** Tombol besar untuk memilih pelajaran atau jenis hitungan. choices: [{ to, title, example, tone, about, small }] */
export default function ChoiceCards({ choices }) {
  return (
    <ul className="subjects">
      {choices.map((c) => (
        <li key={c.to} className={`${c.tone} ${c.small ? "small" : ""}`}>
          <Link className="stage-card" to={c.to}>
            <Blocks text={c.example} />
            <div className="stage-body">
              <h2>{c.title}</h2>
              {c.about}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
