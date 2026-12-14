import { useEffect, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { api } from "../api.js";
import { formatAge } from "../milestones.js";
import ProfileFields, { emptyProfile, toBody } from "../ProfileFields.jsx";
import { Failed, formatDate, Loading, Meter, useApp } from "../ui.jsx";

export default function Children() {
  const { curriculum } = useApp();
  const { data: children, error, reload } = useOutletContext();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(emptyProfile);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(reload, [reload]); // progres bisa berubah sejak daftar terakhir dimuat

  if (error) return <Failed error={error} retry={reload} />;
  if (!children) return <Loading />;

  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      const child = await api("/children", { method: "POST", body: toBody(profile) });
      reload();
      navigate(`/anak/${child.id}`);
    } catch (err) {
      setFormError(err.message);
      setBusy(false);
    }
  };

  const total = curriculum.stages.length;
  return (
    <>
      <h1>{children.length ? "Siapa yang belajar hari ini?" : "Siapa yang mau belajar membaca?"}</h1>
      {children.length > 0 && (
        <ul className="children">
          {children.map((c) => {
            const stage = curriculum.stages.find((s) => s.number === c.current_stage);
            return (
              <li key={c.id}>
                <Link className="child-card" to={`/anak/${c.id}`}>
                  <span className={`avatar tone-${(c.id % 7) + 1}`} aria-hidden="true">{c.name[0].toUpperCase()}</span>
                  <strong>{c.name}</strong>
                  {c.birth_month && <small>{formatAge(c.birth_month)}</small>}
                  <span>{stage ? `Tahap ${stage.number}: ${stage.title}` : "Semua tahap sudah lulus"}</span>
                  <Meter value={c.passed_count} total={total} label={`Tahap lulus ${c.name}`} />
                  <small>
                    {c.passed_count} dari {total} tahap lulus.{" "}
                    {c.last_activity ? `Terakhir belajar ${formatDate(c.last_activity)}.` : "Belum pernah latihan."}
                  </small>
                </Link>
                <Link className="btn btn-quiet child-edit" to={`/anak/${c.id}/data`} aria-label={`Ubah data ${c.name}`}>Ubah</Link>
              </li>
            );
          })}
        </ul>
      )}
      <form className="profile-form card" onSubmit={add}>
        <h2>{children.length ? "Tambah anak lain" : "Tambah anak"}</h2>
        <ProfileFields value={profile} onChange={setProfile} birthRequired />
        <button className={`btn ${children.length ? "" : "btn-main"}`} disabled={busy}>Tambah anak</button>
        {formError && <p className="error" role="alert">{formError}</p>}
      </form>
    </>
  );
}
