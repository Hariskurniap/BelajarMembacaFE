import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { rpc } from "../rpc.js";
import ProfileFields, { toBody, toProfile } from "../ProfileFields.jsx";
import TimeLimits from "../TimeLimits.jsx";
import { KINDS } from "../ui.jsx";
import { ask } from "../dialog.js";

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
      const body = toBody(profile);
      await rpc("updateChild", { child_id: child.id, ...body, fields: Object.keys(body) });
      reload();
      reloadChildren();
      setMessage({ text: "Data anak tersimpan." });
    });
  };
  const remove = async () => {
    const sure = await ask({
      title: `Hapus ${child.name}?`,
      text: "Semua riwayat belajarnya ikut terhapus. Ini tidak bisa dibatalkan.",
      yes: "Ya, hapus",
      icon: "warning",
      danger: true,
    });
    if (!sure) return;
    run(async () => {
      await rpc("deleteChild", { child_id: child.id });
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
        <TimeLimits child={child} field="time_limits" labels={KINDS} title="Batas waktu membaca" onSaved={reload}>
          Materi yang dibaca lebih lama dari batas ini masuk pra ujian dan didahulukan di ujian.
        </TimeLimits>
        <TimeLimits
          child={child}
          field="arithmetic_time_limits"
          labels={Object.fromEntries(Object.keys(child.arithmetic_time_limits).map((n) => [n, `Tahap ${n}`]))}
          title="Batas waktu aritmatika"
          onSaved={reload}
        >
          Berlaku per nomor tahap untuk mengenal angka, penjumlahan, dan pengurangan. Soal yang dijawab lebih lama dari batas ini ditanyakan lagi di latihan.
        </TimeLimits>
        <section className="danger-zone card full">
          <h2>Hapus data</h2>
          <p>Menghapus {child.name} beserta semua riwayat latihan dan ujiannya.</p>
          <button className="btn btn-danger" onClick={remove}>Hapus anak</button>
        </section>
      </div>
    </>
  );
}
