import { rpc } from "./rpc.js";

/**
 * Hasil permainan bersama (Balap Logika, Ular Tangga Pintar, Catur Pintar) disimpan di server, supaya
 * perkembangan dan potensi logika anak terlihat oleh orang tua dan guru. Skemanya: BE/app/family_api.py.
 */

/** Hitungan teka-teki anak per jenis: { pola: [benar, semua], … }. */
export const addPuzzle = (tally, type, right) => {
  const [r, t] = tally[type] ?? [0, 0];
  tally[type] = [r + (right ? 1 : 0), t + 1];
};

export const puzzlesOf = (tally) => Object.entries(tally).map(([type, [right, total]]) => ({ type, right, total }));

/**
 * Simpan satu permainan yang selesai. Kegagalan (misalnya sedang luring) tidak mengganggu permainan;
 * `onSaved(ok)` memberi tahu layar bila ingin menampilkannya.
 */
export function saveFamilyGame(childId, game, result, onSaved = () => {}) {
  rpc("saveFamilyGame", { child_id: childId, result: { game, ...result } }).then(
    () => onSaved(true),
    (e) => {
      console.warn("Hasil permainan belum tersimpan", e);
      onSaved(false);
    },
  );
}

/** Nilai bidak catur untuk menghitung pertukaran: pion 1, kuda dan gajah 3, benteng 5, menteri 9. */
export const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
