import { useState } from "react";
import { api } from "./api.js";
import { KINDS } from "./ui.jsx";

/** Batas waktu membaca tiap jenis materi; yang lebih lama masuk pra ujian. */
export default function TimeLimits({ child, onSaved }) {
  const [limits, setLimits] = useState(child.time_limits);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const save = async (time_limits) => {
    setBusy(true);
    setMessage(null);
    try {
      const saved = await api(`/children/${child.id}`, { method: "PATCH", body: { time_limits } });
      setLimits(saved.time_limits);
      onSaved();
      setMessage({ text: time_limits ? "Batas waktu tersimpan." : "Batas waktu kembali ke bawaan." });
    } catch (e) {
      setMessage({ error: true, text: e.message });
    }
    setBusy(false);
  };
  const submit = (e) => {
    e.preventDefault();
    save(Object.fromEntries(Object.keys(KINDS).map((kind) => [kind, Number(limits[kind])])));
  };

  return (
    <form className="profile-form card" onSubmit={submit}>
      <h2>Batas waktu membaca</h2>
      <p>Materi yang dibaca lebih lama dari batas ini masuk pra ujian dan didahulukan di ujian.</p>
      <fieldset>
        <legend className="sr-only">Batas waktu dalam detik</legend>
        {Object.entries(KINDS).map(([kind, label]) => (
          <label key={kind}>
            {label} (detik)
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={300}
              required
              value={limits[kind]}
              onChange={(e) => setLimits({ ...limits, [kind]: e.target.value })}
            />
          </label>
        ))}
      </fieldset>
      <div className="actions">
        <button className="btn btn-main" disabled={busy}>Simpan batas waktu</button>
        <button type="button" className="btn" disabled={busy} onClick={() => save(null)}>Pakai bawaan</button>
      </div>
      {message && <p className={message.error ? "error" : "ok"} role="status">{message.text}</p>}
    </form>
  );
}
