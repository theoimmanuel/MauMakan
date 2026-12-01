// Template dibuat ulang setiap pindah halaman, jadi animasi "pop" diputar di tiap navigasi.
export default function PageTransition({ children }) {
  return <div className="flex flex-1 animate-pop flex-col">{children}</div>
}
