# MauMakan Frontend

Next.js 16 (App Router) + React 19 + Tailwind CSS 4.

## Menjalankan

```bash
cp .env.example .env.local   # isi NEXT_PUBLIC_API_BASE_URL
npm install
npm run dev                  # http://localhost:5173
```

Port 5173 dipakai karena backend berjalan di port 3000 dan `FRONTEND_ORIGIN` bawaan backend adalah `http://localhost:5173`.

| Script | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi (output standalone untuk Docker) |
| `npm run start` | Menjalankan hasil build |
| `npm run lint` | ESLint (config Next.js core-web-vitals) |
| `npm test` | Tes unit Vitest di `test/unit` |

## Variabel env

| Nama | Keterangan |
| --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | URL backend, tanpa garis miring di akhir |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Opsional |

Variabel `NEXT_PUBLIC_*` ditanam saat build.

## Struktur

Lihat `Milestone Frontend MauMakan.md`. Perbedaan karena memakai Next.js: `src/app/` (App Router) menggantikan `main.jsx`, `index.html`, dan React Router; `src/App.jsx` hanya berisi provider. Impor memakai alias `@/` ke `src/`. Token desain ada di `src/index.css` (`@theme`).
