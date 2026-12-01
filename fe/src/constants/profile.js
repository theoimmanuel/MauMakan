/** Julukan bawaan di kartu profil, dipakai sampai ada Like pada tempat bertag mood. */
export const DEFAULT_NICKNAME = 'Pemburu makanan enak'

/**
 * Julukan per mood terbanyak pada tempat yang di-Like (GET /stats → `top_mood`).
 * Hanya tampilan; tidak memengaruhi rekomendasi.
 */
export const NICKNAMES = {
  pedas: 'Pecinta pedas level dewa',
  manis: 'Si paling manis',
  gurih: 'Penikmat gurih sejati',
  berkuah: 'Pemburu kuah hangat',
  segar: 'Pencari yang segar-segar',
  crispy: 'Tim kriuk garis keras',
}

/** Julukan dari mood teratas; bawaan bila belum ada. */
export function nicknameFor(topMood) {
  return NICKNAMES[topMood] ?? DEFAULT_NICKNAME
}
