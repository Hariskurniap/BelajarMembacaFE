import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { Blocks, useApp } from "../ui.jsx";

const TEXT = {
  masuk: {
    title: "Masuk",
    action: "Masuk",
    path: "/auth/login",
    other: "Belum punya akun?",
    link: ["/daftar", "Daftar dulu"],
  },
  daftar: {
    title: "Daftar akun orang tua",
    action: "Daftar",
    path: "/auth/register",
    other: "Sudah punya akun?",
    link: ["/masuk", "Masuk"],
  },
};

export default function Auth({ mode }) {
  const { setUser } = useApp();
  const text = TEXT[mode];
  const isNew = mode === "daftar";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setUser(await api(text.path, { method: "POST", body: { email, password } }));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <main className="auth">
      <section className="auth-intro">
        <h1>Belajar Membaca</h1>
        <Blocks text="ba-ca" />
        <p>
          Dampingi anak belajar membaca, dari huruf pertama sampai satu kalimat. Orang tua yang
          menilai, dan perkembangannya tersimpan.
        </p>
      </section>
      <form className="auth-form" onSubmit={submit}>
        <h2>{text.title}</h2>
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck="false"
            required
            maxLength={254}
          />
        </label>
        <label>
          Password
          <input
            type={visible ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isNew ? "new-password" : "current-password"}
            required
            minLength={isNew ? 8 : undefined}
            maxLength={128}
            aria-describedby={isNew ? "bantuan-password" : undefined}
          />
        </label>
        {isNew && <p className="hint" id="bantuan-password">Minimal 8 karakter.</p>}
        <label className="check">
          <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
          Tampilkan password
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-main" disabled={busy}>{busy ? "Sebentar…" : text.action}</button>
        <p>{text.other} <Link to={text.link[0]}>{text.link[1]}</Link></p>
      </form>
    </main>
  );
}
