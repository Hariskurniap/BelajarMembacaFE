import { useCallback, useEffect, useState } from "react";

export const LOGGED_OUT = "sesi-berakhir";

export async function api(path, { method = "GET", body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Tidak bisa terhubung ke server. Periksa koneksi, lalu coba lagi.");
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/auth/")) window.dispatchEvent(new Event(LOGGED_OUT));
    const error = new Error(data?.detail ?? "Server sedang bermasalah. Coba lagi sebentar lagi.");
    error.status = res.status;
    throw error;
  }
  return data;
}

/** Ambil data saat halaman dibuka. `reload` mengambil ulang tanpa mengosongkan layar. */
export function useApi(path) {
  const [state, setState] = useState({ path: null, data: null, error: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    api(path).then(
      (data) => active && setState({ path, data, error: null }),
      (error) => active && setState({ path, data: null, error }),
    );
    return () => {
      active = false;
    };
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const fresh = state.path === path;
  return { data: fresh ? state.data : null, error: fresh ? state.error : null, reload };
}
