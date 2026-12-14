import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { api } from "../api.js";
import ProfileFields, { toBody, toProfile } from "../ProfileFields.jsx";
import TimeLimits from "../TimeLimits.jsx";

export default function ChildData() {
  const { data, reload, reloadChildren } = useOutletContext();
  const { child } = data;
  const navigate = useNavigate();
  const [profile, setProfile] = useState(() => toProfile(child));
  const [message, setMessage] = useState(null);

  const run = async (action) => {
    setMessage(null);
    try {
      await action();
    } catch (e) {
      setMessage({ error: true, text: e.message });
    }
  };
  const save = (e) => {
    e.preventDefault();
    run(async () => {
      await api(`/children/${child.id}`, { method: "PATCH", body: toBody(profile) });
      reload();
      reloadChildren();
      setMessage({ text: "Data anak tersimpan." });
    });
  };
  const remove = () => {
    if (!window.confirm(`Hapus ${child.name} beserta semua riwayat belajarnya? Ini tidak bisa dibatalkan.`)) return;
    run(async () => {
      await api(`/children/${child.id}`, { method: "DELETE" });
      navigate("/"); // halaman utama memuat ulang daftar anak
    });
  };

  return (
    <>
      <h1>Data anak</h1>
      <div className="dash">
        <form className="profile-form card" onSubmit={save}>
          <h2>Profil</h2>
          <ProfileFields value={profile} onChange={setProfile} />
          <button className="btn btn-main">Simpan</button>
          {message && <p className={message.error ? "error" : "ok"} role="status">{message.text}</p>}
        </form>
        <TimeLimits child={child} onSaved={reload} />
        <section className="danger-zone card full">
          <h2>Hapus data</h2>
          <p>Menghapus {child.name} beserta semua riwayat latihan dan ujiannya.</p>
          <button className="btn btn-danger" onClick={remove}>Hapus anak</button>
        </section>
      </div>
    </>
  );
}
