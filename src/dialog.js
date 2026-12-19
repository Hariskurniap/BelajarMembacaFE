/**
 * Pertanyaan ya/tidak bergaya aplikasi, pengganti window.confirm. Hasilnya true bila dipilih "ya".
 * Tombol "tidak" yang difokuskan, supaya ketukan atau Enter yang tidak sengaja tidak menghapus apa pun.
 */
export async function ask({ title, text, yes = "Ya", no = "Batal", icon = "question", danger = false }) {
  const { default: Swal } = await import("sweetalert2"); // dimuat saat pertama kali dibutuhkan
  const { isConfirmed } = await Swal.fire({
    title,
    text,
    icon,
    showCancelButton: true,
    confirmButtonText: yes,
    cancelButtonText: no,
    reverseButtons: true,
    focusCancel: true,
    buttonsStyling: false,
    customClass: {
      popup: "dialog",
      confirmButton: `btn ${danger ? "btn-danger" : ""}`,
      cancelButton: "btn btn-main",
    },
  });
  return isConfirmed;
}
