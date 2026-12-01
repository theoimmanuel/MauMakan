/** Nama waktu makan berdasarkan jam lokal. */
export function getMealTime(date = new Date()) {
  const hour = date.getHours()
  if (hour >= 22 || hour < 4) return 'begadang'
  if (hour < 10) return 'sarapan'
  if (hour < 15) return 'makan siang'
  if (hour < 18) return 'ngemil sore'
  return 'makan malam'
}
