import { useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import { useRpc } from "../rpc.js";
import { AnswerChip, problem, sessionPath, solve } from "../arithmetic.jsx";
import Attempts from "../Attempts.jsx";
import BarRows from "../BarRows.jsx";
import ProgressTabs from "../ProgressTabs.jsx";
import { Failed, formatSeconds, Loading, STATUS } from "../ui.jsx";

const PATTERNS = {
  meleset_satu: ["Meleset satu angka", "Biasanya salah hitung. Ajak anak menunjuk benda atau jarinya satu per satu sambil berhitung."],
  tanda_tertukar: ["Tambah dan kurang tertukar", "Minta anak menyebut tandanya dulu: tambah berarti makin banyak, kurang berarti diambil."],
  meleset_jauh: ["Meleset dua angka atau lebih", "Bisa jadi anak menebak. Pakai bantuan gambar dan kerjakan pelan-pelan."],
};

export default function ArithmeticProgress() {
  const { childId } = useParams();
  const { child } = useOutletContext().data;
  const { data, error, reload } = useRpc("getArithmetic", { child_id: childId });
  const [chosen, setChosen] = useState("penjumlahan");
  const topic = data?.topics.find((t) => t.id === chosen);
  return (
    <>
      <ProgressTabs childId={childId} />
      <h1>Perkembangan aritmatika {child.name}</h1>
      {error && <Failed error={error} retry={reload} />}
      {!data && !error && <Loading />}
      {topic && (
        <>
          <div className="kinds" role="group" aria-label="Jenis hitungan">
            {data.topics.map((t) => (
              <button key={t.id} aria-pressed={t.id === chosen} onClick={() => setChosen(t.id)}>{t.title}</button>
            ))}
          </div>
          <div className="dash">
            <Unfinished topic={topic} childId={childId} />
            <Mistakes topic={topic} />
            <Slowest key={topic.id} topic={topic} childId={childId} />
            <Patterns patterns={topic.patterns} />
            <Summary stages={topic.stages} />
            <section className="card full">
              <h2>Riwayat {topic.title.toLowerCase()}</h2>
              <Attempts
                key={`${childId}-${topic.id}`}
                method="listArithmeticAttempts"
                params={{ child_id: childId, topic: topic.id }}
                passScore={100}
                titleOf={(a) => `Tahap ${a.stage}${a.section ? ` bagian ${a.section}` : ""}: ${a.kind === "ujian" ? "Ujian" : "Latihan"}`}
                renderItem={(i, a) => <AnswerChip topic={a.topic} slowMs={unitOf(topic, a.stage, a.section)?.slow_ms} {...i} />}
              />
            </section>
          </div>
        </>
      )}
    </>
  );
}

/** Tahap-tahap, dengan tahap yang dibagi diganti bagian-bagiannya. */
const unitsOf = (topic) => topic.stages.flatMap((s) => s.sections ?? [{ ...s, section: 0 }]);
const unitOf = (topic, stage, section) => unitsOf(topic).find((u) => u.number === stage && u.section === (section ?? 0));
const nameOf = (u) => `Tahap ${u.number}${u.section ? ` bagian ${u.section} (${u.title})` : ""}`;

function Unfinished({ topic, childId }) {
  const units = unitsOf(topic).filter((u) => u.unfinished.length);
  const open = unitsOf(topic).find((u) => u.status === "terbuka" && u.untried);
  return (
    <section className="card">
      <h2>Yang masih kurang</h2>
      {units.map((u) => (
        <div key={`${u.number}-${u.section}`} className="lack">
          <p><strong>{nameOf(u)}:</strong> {u.unfinished.length} soal, jawaban terakhirnya masih salah atau lebih dari {u.slow_ms / 1000} detik.</p>
          <ul className="chips">{u.unfinished.map((i) => <AnswerChip key={`${i.a}-${i.b}`} topic={topic.id} slowMs={u.slow_ms} {...i} />)}</ul>
          <Link className="btn" to={sessionPath(childId, topic.id, u.number, u.section, "latihan")}>Latih sekarang</Link>
        </div>
      ))}
      {!units.length && <p>Tidak ada soal yang jawaban terakhirnya salah atau terlalu lama.</p>}
      {open && <p>{open.untried} dari {open.total} soal {nameOf(open).toLowerCase()} belum pernah dicoba.</p>}
    </section>
  );
}

function Mistakes({ topic }) {
  return (
    <section className="card">
      <h2>Sering salah</h2>
      {topic.mistakes.length ? (
        <>
          <BarRows
            rows={topic.mistakes.map((m) => ({ ...m, text: problem(topic.id, m) }))}
            measures={[{ label: "Salah", value: (r) => r.wrong, format: (n) => `${n}×`, tone: "repeats" }]}
            detail={(r) => `Jawaban benar ${solve(topic.id, r)}. Anak pernah menjawab ${r.answers.join(", ")}. Salah ${r.wrong} dari ${r.tries} kali.`}
          />
          <p><small>Dari 5 jawaban terakhir tiap soal. Ketuk barisnya untuk melihat jawaban anak.</small></p>
        </>
      ) : (
        <p>Belum ada kesalahan belakangan ini.</p>
      )}
    </section>
  );
}

function Slowest({ topic, childId }) {
  const stages = topic.stages.filter((s) => s.slowest.length);
  const [chosen, setChosen] = useState(stages.at(-1)?.number);
  const stage = stages.find((s) => s.number === chosen);
  return (
    <section className="card">
      <h2>Paling lama dijawab</h2>
      {stage ? (
        <>
          {stages.length > 1 && (
            <div className="kinds" role="group" aria-label="Tahap">
              {stages.map((s) => (
                <button key={s.number} aria-pressed={s.number === chosen} onClick={() => setChosen(s.number)}>Tahap {s.number}</button>
              ))}
            </div>
          )}
          <BarRows
            rows={stage.slowest.map((r) => ({ ...r, text: problem(topic.id, r) }))}
            measures={[{ label: "Rata-rata", value: (r) => r.average_ms, format: formatSeconds, tone: "time", limit: stage.slow_ms }]}
            detail={(r) => `Rata-rata ${formatSeconds(r.average_ms)}, terakhir ${formatSeconds(r.last_ms)}, terlama ${formatSeconds(r.longest_ms)}.`}
          />
          <p>
            <small>
              Rata-rata 5 jawaban terakhir. Garis putus-putus adalah batas {stage.slow_ms / 1000} detik, dan yang melewatinya
              berwarna merah. <Link to={`/anak/${childId}/data`}>Ubah batas waktu</Link>
            </small>
          </p>
        </>
      ) : (
        <p>Belum ada catatan waktu.</p>
      )}
    </section>
  );
}

function Patterns({ patterns }) {
  const found = Object.entries(patterns).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  return (
    <section className="card">
      <h2>Jenis kesalahan</h2>
      {found.length ? (
        <ul className="summary">
          {found.map(([key, count]) => (
            <li key={key}>
              <strong>{PATTERNS[key][0]}</strong>
              <b className="count count-left">{count}×</b>
              <small>{PATTERNS[key][1]}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p>Polanya muncul di sini setelah ada jawaban yang salah.</p>
      )}
    </section>
  );
}

function Summary({ stages }) {
  return (
    <section className="card">
      <h2>Ringkasan tiap tahap</h2>
      <ul className="summary">
        {stages.map((s) => (
          <li key={s.number} className={`stage-${s.status}`}>
            <strong>{s.number}. {s.title}</strong>
            <span className={`status status-${s.status}`}>{STATUS[s.status]}</span>
            {s.status !== "terkunci" && (
              <small>
                {s.mastered} dari {s.total} soal dikuasai, {s.practice_count} kali latihan, {s.exam_count} kali ujian
                {s.exam_best !== null && `, nilai ujian terbaik ${s.exam_best}`}.
                {s.sections && ` Bagian lulus: ${s.sections.filter((p) => p.status === "lulus").map((p) => p.title).join(", ") || "belum ada"}.`}
              </small>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
