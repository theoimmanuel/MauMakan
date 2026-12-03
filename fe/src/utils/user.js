/** Nama yang ditampilkan untuk pengguna; guest selalu "Guest". */
export function getDisplayName(user) {
  if (!user) return ''
  if (user.is_guest) return 'Guest'
  return user.name?.trim() || user.email?.split('@')[0] || 'Kamu'
}
