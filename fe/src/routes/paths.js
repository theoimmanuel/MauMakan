/** Semua path aplikasi. Halaman Next.js ada di `src/app/`. */
export const ROUTES = {
  login: '/masuk',
  home: '/',
  result: '/hasil',
  history: '/riwayat',
  favorites: '/favorit',
  profile: '/profil',
}

/** Path tujuan setelah login: hanya path internal, bukan URL luar atau halaman masuk. */
export function safeRedirectPath(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return ROUTES.home
  }
  return value.startsWith(ROUTES.login) ? ROUTES.home : value
}

/** Halaman hasil untuk satu sesi preferensi. `mode` 'surprise' memakai jalur Surprise Me. */
export function resultPath(sessionId, mode = 'search') {
  const params = new URLSearchParams({ sesi: sessionId })
  if (mode === 'surprise') params.set('mode', 'surprise')
  return `${ROUTES.result}?${params}`
}
