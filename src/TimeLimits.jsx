import { useState } from "react";
import { rpc } from "./rpc.js";

/** Batas waktu satu pelajaran. `field` adalah nama isiannya di data anak, `labels` nama tiap batasnya. */
export default function TimeLimits({ child, field, labels, title, children, onSaved }) {
  const [limits, setLimits] = useState(child[field]);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const save = async (value) => {
    setBusy(true);
    setMessage(null);
    try {
      const saved = await rpc("updateChild", { child_id: child.id, [field]: value, fields: [field] });
      setLimits(saved[field]);
      onSaved();
      setMessage({ text: value ? "Batas waktu tersimpan." : "Batas waktu kembali ke bawaan." });
    } catch (e) {
      setMessage({ error: true, text: e.message });
    }
    setBusy(false);
  };
  const submit = (e) => {
    e.preventDefault();
    save(Object.fromEntries(Object.keys(labels).map((key) => [key, Number(limits[key])])));
  };

  return (
    <form className="profile-form card" onSubmit={submit}>
      <h2>{title}</h2>
      <p>{children}</p>
      <fieldset>
        <legend className="sr-only">Batas waktu dalam detik</legend>
        {Object.entries(labels).map(([key, label]) => (
          <label key={key}>
            {label} (detik)
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={300}
              required
              value={limits[key]}
              onChange={(e) => setLimits({ ...limits, [key]: e.target.value })}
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
