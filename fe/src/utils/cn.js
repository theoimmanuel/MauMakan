/** Menggabungkan nama kelas, mengabaikan nilai kosong/false. */
export function cn(...classes) {
  return classes.filter(Boolean).join(' ')
}
