/**
 * Pilih anak dulu sebelum belajar, bermain, atau melihat perkembangan, supaya hasilnya tercatat
 * di anak yang benar bila ada lebih dari satu anak.
 */
import { Link, Navigate, useOutletContext, useParams } from "react-router-dom";
import { formatAge } from "../milestones.js";
import { Failed, Loading } from "../ui.jsx";

export const TARGETS = {
  belajar: { title: "Siapa yang mau belajar?", path: "" },
  permainan: { title: "Siapa yang mau main?", path: "/permainan" },
  perkembangan: { title: "Perkembangan siapa yang mau dilihat?", path: "/perkembangan" },
};

export default function ChoosePlayer() {
  const { target } = useParams();
  const { data: children, error, reload } = useOutletContext();
  const goal = TARGETS[target];
  if (!goal) return <Navigate to="/" replace />;
  if (error) return <Failed error={error} retry={reload} />;
  if (!children) return <Loading />;
  if (!children.length) return <Navigate to="/" replace />;
  if (children.length === 1) return <Navigate to={`/anak/${children[0].id}${goal.path}`} replace />;
  return (
    <>
      <h1>{goal.title}</h1>
      <p>Pilih namanya dulu, supaya hasil {target === "perkembangan" ? "yang dilihat" : "belajar dan bermainnya"} tercatat di anak yang benar.</p>
      <ul className="players">
        {children.map((c) => (
          <li key={c.id}>
            <Link className="player-card" to={`/anak/${c.id}${goal.path}`}>
              <span className={`avatar tone-${(c.id % 7) + 1}`} aria-hidden="true">{c.name[0].toUpperCase()}</span>
              <strong>{c.name}</strong>
              {c.birth_month && <small>{formatAge(c.birth_month)}</small>}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
