const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const OLDEST = 18;

export const emptyProfile = { name: "", month: "", year: "", gender: "" };

export function toProfile(child) {
  const [year = "", month = ""] = child.birth_month?.split("-") ?? [];
  return { name: child.name, month, year, gender: child.gender ?? "" };
}

export function toBody({ name, month, year, gender }) {
  return { name, birth_month: month && year ? `${year}-${month}` : null, gender: gender || null };
}

/** Isian profil anak. Sengaja hanya bulan dan tahun lahir, bukan tanggal lengkap. */
export default function ProfileFields({ value, onChange, birthRequired }) {
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.value });
  const thisYear = new Date().getFullYear();
  // Bila salah satu diisi, pasangannya wajib diisi juga.
  const needBirth = Boolean(birthRequired || value.month || value.year);
  return (
    <>
      <label>
        Nama panggilan anak
        <input value={value.name} onChange={set("name")} required maxLength={50} autoComplete="off" />
      </label>
      <fieldset>
        <legend>Bulan dan tahun lahir</legend>
        <select aria-label="Bulan lahir" value={value.month} onChange={set("month")} required={needBirth}>
          <option value="">Bulan</option>
          {MONTHS.map((m, i) => <option key={m} value={String(i + 1).padStart(2, "0")}>{m}</option>)}
        </select>
        <select aria-label="Tahun lahir" value={value.year} onChange={set("year")} required={needBirth}>
          <option value="">Tahun</option>
          {Array.from({ length: OLDEST + 1 }, (_, i) => String(thisYear - i)).map((y) => <option key={y}>{y}</option>)}
        </select>
      </fieldset>
      <label>
        Jenis kelamin (boleh dikosongkan)
        <select value={value.gender} onChange={set("gender")}>
          <option value="">Tidak diisi</option>
          <option value="laki-laki">Laki-laki</option>
          <option value="perempuan">Perempuan</option>
        </select>
      </label>
      <small className="privacy">
        Tanggal lahir lengkap tidak diminta. Data ini hanya dipakai untuk menghitung umur dan
        menampilkan profil, dan bisa dihapus kapan saja di menu Data anak.
      </small>
    </>
  );
}
