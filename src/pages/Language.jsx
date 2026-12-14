import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { bandsFor, formatAge, SOURCES, UNICEF_ITEMS } from "../milestones.js";
import ProgressTabs from "../ProgressTabs.jsx";

const years = (band) => `${band.from / 12}–${band.to / 12} tahun`.replace(".", ",");

export default function Language() {
  const { data } = useOutletContext();
  const { child } = data;
  return (
    <>
      <ProgressTabs childId={child.id} />
      <h1>Perkembangan bahasa {child.name}</h1>
      {child.birth_month ? (
        <Check key={child.birth_month} child={child} />
      ) : (
        <div className="notice">
          <p>Isi bulan dan tahun lahir {child.name} dulu supaya acuannya sesuai umur.</p>
          <Link className="btn btn-main" to={`/anak/${child.id}/data`}>Lengkapi data anak</Link>
        </div>
      )}
      <References />
    </>
  );
}

function Check({ child }) {
  const [answers, setAnswers] = useState({});
  const { expected, growing } = bandsFor(child.birth_month);
  const age = formatAge(child.birth_month);

  if (!expected)
    return <p>Umur {child.name} sekitar {age}. Cek ini tersedia setelah anak genap 2 tahun.</p>;

  const missing = expected.items.filter((i) => answers[i] === "belum");
  const complete = expected.items.every((i) => answers[i]);
  return (
    <>
      <p>
        Umur {child.name} sekitar {age}.{" "}
        {!growing && "Acuan ini berakhir di umur 6 tahun, jadi yang dicek adalah kemampuan terakhir di daftar."}
      </p>
      <section>
        <h2>Seharusnya sudah bisa</h2>
        <p>Tahapan umur {years(expected)}. Pilih “Ya” bila anak bisa, pernah, atau kadang-kadang melakukannya.</p>
        <ul className="milestones">
          {expected.items.map((item, i) => (
            <li key={item} role="radiogroup" aria-labelledby={`butir-${i}`}>
              <span id={`butir-${i}`}>{item}</span>
              <span className="choices">
                {[["ya", "Ya"], ["belum", "Belum"]].map(([key, label]) => (
                  <label key={key}>
                    <input
                      type="radio"
                      name={`butir-${i}`}
                      checked={answers[item] === key}
                      onChange={() => setAnswers({ ...answers, [item]: key })}
                    />
                    {label}
                  </label>
                ))}
              </span>
            </li>
          ))}
        </ul>
        <div role="status">
          {!complete && <p>Jawab semua butir untuk melihat hasilnya.</p>}
          {complete && !missing.length && (
            <div className="notice notice-ok">
              <h3>Sesuai acuan umurnya</h3>
              <p>Semua kemampuan bahasa di tahapan ini sudah tercapai. Lanjutkan mengobrol dan membaca cerita bersama.</p>
            </div>
          )}
          {complete && missing.length > 0 && (
            <div className="notice notice-watch">
              <h3>Ada yang perlu diperhatikan</h3>
              <p>{missing.length} dari {expected.items.length} kemampuan belum tercapai:</p>
              <ul className="bullets">{missing.map((i) => <li key={i}>{i}</li>)}</ul>
              <p>
                Ini belum tentu gangguan, tetapi sebaiknya jangan hanya ditunggu. Latih di rumah dan minta
                pemeriksaan KPSP di posyandu, puskesmas, atau dokter anak.
              </p>
            </div>
          )}
        </div>
        <small>
          Jawaban tidak disimpan. Cek ini bukan diagnosis. Bila anak kehilangan kemampuan yang dulu sudah
          ada, atau Anda khawatir, periksakan walaupun hasilnya sesuai.
        </small>
      </section>
      {growing && (
        <section>
          <h2>Sedang berkembang di umur ini</h2>
          <p>Tahapan umur {years(growing)}. Belum harus bisa semua, tetapi sudah baik untuk dilatih.</p>
          <ul className="bullets">{growing.items.map((i) => <li key={i}>{i}</li>)}</ul>
        </section>
      )}
    </>
  );
}

function References() {
  const link = (href, text) => <a href={href} target="_blank" rel="noreferrer">{text}</a>;
  return (
    <section className="references">
      <h2>Acuan yang dipakai</h2>
      <h3>Indonesia: Kementerian Kesehatan</h3>
      <p>
        Daftar di atas diambil dari {link(SOURCES.permenkes, "Permenkes No. 66 Tahun 2014")} (tahapan
        perkembangan anak menurut umur), khusus butir yang berkaitan dengan bicara dan bahasa.
      </p>
      <h3>Dunia: UNICEF</h3>
      <p>
        {link(SOURCES.unicef, "ECDI2030")} menanyakan kemampuan bahasa dan literasi ini pada anak umur 2 sampai
        sebelum 5 tahun. Alat ini dibuat untuk memantau satu negara, bukan menilai satu anak, jadi di sini
        hanya sebagai pembanding.
      </p>
      <ul className="bullets">{UNICEF_ITEMS.map((i) => <li key={i}>{i}</li>)}</ul>
      <h3>Laki-laki dan perempuan, Indonesia dan dunia</h3>
      <p>
        Daftarnya sama untuk anak laki-laki dan perempuan. {link(SOURCES.lancet, "Studi di Argentina, India, Afrika Selatan, dan Turki")}{" "}
        (Lancet Global Health, 2018, anak sampai umur 3 tahun) menemukan 96% tonggak perkembangan dicapai
        pada umur yang setara antara laki-laki dan perempuan, dan 76% setara antarnegara. Indonesia tidak
        termasuk dalam studi itu.
      </p>
    </section>
  );
}
