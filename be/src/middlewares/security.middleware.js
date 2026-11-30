// Header keamanan untuk API JSON: tidak ada yang boleh dirender sebagai halaman, dibingkai, atau di-cache.
export const SECURITY_HEADERS = Object.freeze({
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  // Browser mengabaikan HSTS lewat HTTP biasa, jadi aman juga untuk pengembangan lokal.
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
})

export function securityHeaders() {
  return (request, response) => {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.setHeader(name, value)
  }
}
