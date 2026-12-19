import { createMemoryRouter } from "react-router-dom";

/**
 * Router yang menyimpan halaman di memori, sehingga alamat di browser selalu "/".
 *
 * Supaya tetap nyaman dipakai:
 * - halaman terakhir disimpan per tab, jadi refresh membuka halaman yang sama;
 * - tiap pindah halaman dicatat di riwayat browser (alamatnya tetap "/"), jadi tombol Back dan Forward
 *   berpindah halaman di dalam aplikasi;
 * - alamat lama yang diketik atau di-bookmark (misalnya /anak/60) tetap dibuka, lalu alamatnya disembunyikan.
 */

const LAST_PAGE = "halaman-terakhir";

export function createHiddenAddressRouter(routes) {
  const typed = window.location.pathname + window.location.search;
  const start = typed !== "/" ? typed : (sessionStorage.getItem(LAST_PAGE) ?? "/");
  const router = createMemoryRouter(routes, { initialEntries: [start] });

  // Posisi di riwayat browser, dan berapa langkah ke belakang yang masih dipunyai router sejak dimuat.
  let depth = window.history.state?.depth ?? 0;
  let inApp = 0;
  let lastKey = router.state.location.key;
  window.history.replaceState({ depth }, "", "/");

  router.subscribe(({ location, historyAction }) => {
    if (location.key === lastKey) return; // pembaruan lain, bukan pindah halaman
    lastKey = location.key;
    sessionStorage.setItem(LAST_PAGE, location.pathname + location.search);
    if (historyAction === "PUSH") {
      depth += 1;
      inApp += 1;
      window.history.pushState({ depth }, "", "/");
    }
  });

  window.addEventListener("popstate", (event) => {
    const target = event.state?.depth ?? 0;
    const steps = target - depth;
    depth = target;
    if (!steps) return;
    if (inApp + steps < 0) {
      // Riwayat dari sebelum refresh tidak ada di memori lagi: kembali ke beranda.
      inApp = 0;
      router.navigate("/", { replace: true });
    } else {
      inApp += steps;
      router.navigate(steps);
    }
  });

  return router;
}
