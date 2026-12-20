import { useState } from "react";

/** State yang juga disimpan di localStorage perangkat ini (pengaturan dan skor permainan berdua). */
export function useStored(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? initial;
    } catch {
      return initial;
    }
  });
  const save = (next) => {
    setValue(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // penyimpanan penuh atau dimatikan: tetap jalan selama halaman terbuka
    }
  };
  return [value, save];
}
