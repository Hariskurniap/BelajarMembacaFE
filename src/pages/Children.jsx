import { useEffect, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { rpc } from "../rpc.js";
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
      const child = await rpc("addChild", toBody(profile));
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
      <h1>{children.length ? "Siapa yang belajar hari ini?" : "Siapa yang mau belajar?"}</h1>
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
                  <span>Membaca: {stage ? `tahap ${stage.number}, ${stage.title.toLowerCase()}` : "semua tahap sudah lulus"}</span>
                  <Meter value={c.passed_count} total={total} label={`Tahap membaca lulus ${c.name}`} />
                  <span>Aritmatika: {c.arithmetic_passed} dari {c.arithmetic_total} tahap lulus</span>
                  <Meter value={c.arithmetic_passed} total={c.arithmetic_total} label={`Tahap aritmatika lulus ${c.name}`} />
                  <span>Kelas 1–3: {c.school_passed} dari {c.school_total} unit lulus</span>
                  <Meter value={c.school_passed} total={c.school_total} label={`Unit kelas 1 sampai 3 lulus ${c.name}`} />
                  <small>
                    {c.last_activity ? `Terakhir belajar ${formatDate(c.last_activity)}.` : "Belum pernah latihan."}
                  </small>
                </Link>
                <Link className="btn btn-quiet child-edit" to={`/anak/${c.id}/data`} aria-label={`Ubah data ${c.name}`}>Ubah</Link>
              </li>
            );
          })}
        </ul>
      )}
      <p>Pelajaran kelas 1–3 di sini mengacu pada Kurikulum Merdeka. <Link to="/kurikulum">Lihat dasar dan bukunya</Link></p>
      <form className="profile-form card" onSubmit={add}>
        <h2>{children.length ? "Tambah anak lain" : "Tambah anak"}</h2>
        <ProfileFields value={profile} onChange={setProfile} birthRequired />
        <button className={`btn ${children.length ? "" : "btn-main"}`} disabled={busy}>Tambah anak</button>
        {formError && <p className="error" role="alert">{formError}</p>}
      </form>
    </>
  );
}
