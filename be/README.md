# MauMakan API (backend)

Backend aplikasi MauMakan: akun dan guest, input preferensi makan, rekomendasi tempat makan dari Google Places dengan skor dan alasan, Like/Skip, riwayat, favorit, personalisasi, "Bukan ini", dan Surprise Me. Node.js tanpa framework (hanya `node:http` dan `pg`) dengan PostgreSQL.

Kontrak lengkap setiap endpoint ada di [`docs/openapi.yaml`](docs/openapi.yaml).

## Menjalankan lokal

Prasyarat: Node.js 22.13+ dan PostgreSQL 16+. Dari direktori `be`:

```sh
npm ci
cp .env.example .env      # lalu isi DATABASE_URL (dan GOOGLE_PLACES_API_KEY bila ada)
createdb maumakan
npm run migrate           # terapkan migrations/ berurutan
npm run seed              # isi katalog makanan awal (aman diulang)
npm run dev               # server dengan auto-restart; produksi: npm start
curl http://localhost:3000/health   # → 200 {"status":"ok","database":"ok"}
```

Frontend, di terminal lain dari direktori `fe`: `npm ci`, `cp .env.example .env` (isi `VITE_API_BASE_URL` dengan alamat API ini), lalu `npm run dev` dan buka `http://localhost:5173`.

| Script | Kegunaan |
|---|---|
| `npm run dev` / `npm start` | Menjalankan server (dev memakai `--watch`) |
| `npm run migrate` | Menerapkan migrasi yang belum dijalankan |
| `npm run seed` | Menjalankan `seeds/*.seed.sql` |
| `npm run metrics` | Persentase Like dari 5 rekomendasi teratas |
| `npm test` / `npm run test:unit` | Semua tes / tes unit saja (tanpa database) |

## Variabel env

Semua variabel dibaca dan divalidasi hanya di `src/config/env.js`. Nilai yang salah membuat server berhenti saat start dengan daftar kesalahannya. Semua script membaca `.env` bila ada.

| Variabel | Wajib | Default | Keterangan |
|---|---|---|---|
| `DATABASE_URL` | ya | – | `postgresql://...`. Nilainya tidak pernah dicetak di log/error. |
| `HOST` | | `127.0.0.1` | `0.0.0.0` di dalam kontainer |
| `PORT` | | `3000` | 1–65535 |
| `FRONTEND_ORIGIN` | | `http://localhost:5173` | Satu-satunya origin yang diizinkan CORS; tanpa garis miring akhir |
| `LOG_LEVEL` | | `info` | `debug`, `info`, `warn`, `error`, `silent` |
| `GOOGLE_PLACES_API_KEY` | | kosong | Tanpa key, endpoint yang butuh Google menjawab 503; server tetap jalan |
| `TEST_DATABASE_URL` | untuk tes | – | Database **khusus pengujian** (tes membuat dan menghapus schema sementara) |

## Migrasi dan seed

`npm run migrate` menjalankan `migrations/NNN_nama.sql` yang belum tercatat, berurutan, satu transaksi per file, dan mencatat nama + checksum di tabel `schema_migrations`. Migrasi yang gagal dibatalkan dan tidak tercatat. Dua proses migrate tidak bisa berjalan bersamaan (advisory lock).

Aturan:

- Satu perubahan skema = satu file baru dengan nomor berikutnya. Jangan menulis `BEGIN`/`COMMIT` di file baru (runner yang membungkusnya).
- Migrasi yang sudah diterapkan **tidak boleh diedit**; runner menolak jika checksum berubah atau file hilang.
- `erd/mau_makan_apa_schema.sql` adalah skema penuh untuk referensi dan harus selalu sama dengan hasil semua migrasi. Tes membandingkan kolom, constraint, dan indeks keduanya; perbarui keduanya bersamaan.

| Migrasi | Isi |
|---|---|
| `000_base_schema.sql` | ERD asli proyek (users, foods, places, food_places, sessions, swipes, favorites, history) |
| `001_user_auth.sql` | Constraint akun/guest, email unik tanpa membedakan huruf, tabel `auth_sessions` |
| `002_google_places.sql` | `google_place_id` unik, `places.name` boleh kosong |
| `003_recommendation_items.sql` | Hasil rekomendasi per sesi (urutan, skor, rincian, alasan, aksi) |
| `004_place_feedback.sql` | `swipes`, `history`, `favorites` bisa menunjuk tempat (`place_id`) |
| `005_user_taste_profiles.sql` | Profil selera per user dan tag per item rekomendasi |
| `007_osm_places.sql` | `places.source`, `external_id`, `category`, `cuisine` + unique `(source, external_id)` untuk impor OpenStreetMap |

**Database yang sudah ada tanpa catatan migrasi** (dibuat manual dengan `psql`) membuat `npm run migrate` berhenti dengan pesan. Pastikan skemanya setara migrasi tertentu, tandai sekali dengan `npm run migrate -- --baseline=002` (ganti nomornya), lalu jalankan `npm run migrate` seperti biasa.

`npm run seed` menambahkan ±37 makanan khas dengan `category` (nasi, mie, ayam, daging, seafood, berkuah, sayur, jajanan, dessert, minuman), `mood_tag` (pedas, manis, berat, ringan; sama dengan pilihan "Tipe Makanan" di frontend), dan kisaran harga. Makanan yang namanya sudah ada tidak ditambah atau ditimpa.

## Data tempat dari OpenStreetMap

`npm run seed:osm` (jalankan setelah `npm run migrate`) mengambil tempat makan di DIY dari [Overpass API](https://overpass-api.de/) dan meng-upsert-nya ke `places`:

- Lima wilayah, satu query per wilayah, berurutan dengan jeda: Kota Yogyakarta, Sleman (termasuk Godean), Bantul, Kulon Progo, Gunungkidul. Batasnya adalah area administratif OSM `admin_level=5`; nama di OSM adalah `Kota Yogyakarta`, `Sleman`, `Bantul`, `Kulonprogo`, `Gunungkidul`. Skrip berhenti bila area tidak ditemukan tepat satu kali.
- Elemen node/way/relation dengan `amenity` = restaurant, cafe, fast_food, food_court. Baris: `source = 'osm'`, `external_id = '<type>/<id>'`, `name`, `latitude`/`longitude` (titik node atau `center` way/relation), `category` = amenity, `cuisine` = tag cuisine apa adanya, `address` = gabungan tag `addr:*`. Elemen tanpa nama atau koordinat dilewati dan dihitung di laporan. `opening_hours` hanya dihitung karena `places` belum punya kolomnya.
- Upsert `ON CONFLICT (source, external_id)` hanya memperbarui kolom turunan OSM di atas, dan hanya bila isinya berubah; `cuisine`/`address` yang kosong di OSM tidak menghapus isi yang sudah ada. Kolom lain (termasuk enrichment kelak) tidak disentuh. Aman dijalankan ulang.
- Respons mentah disimpan di `seeds/osm-raw-<wilayah>.json` (di-ignore git) sehingga run berikutnya tidak memanggil API. Permintaan memakai User-Agent MauMakan, timeout 180 detik, maks. 3 ulangan dengan jeda 15/30/60 detik untuk 429/5xx/timeout, lalu mirror Overpass.

```sh
npm run seed:osm -- --dry-run            # laporan saja, tanpa menulis (membandingkan dengan DB bila bisa)
npm run seed:osm -- --only=sleman        # satu wilayah: yogyakarta, sleman, bantul, kulonprogo, gunungkidul
npm run seed:osm -- --refresh            # abaikan cache, ambil ulang dari Overpass
npm run seed:osm -- --export-template    # tulis seeds/enrichment-template.csv dari places (source = 'osm')
```

`seeds/enrichment-template.csv` (UTF-8 dengan BOM, bisa dibuka di Excel/Sheets) berisi `external_id,name,category,cuisine,lat,lng` dan kolom kosong `price_level,mood_tags,food_type,menu_utama,suasana,cocok_untuk` untuk diisi tim. `external_id` adalah kunci saat data diimpor kembali.

### Atribusi OpenStreetMap (wajib)

Data tempat berasal dari © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) dan dilisensikan di bawah [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/). Aplikasi **wajib** menampilkan atribusi "© OpenStreetMap contributors" yang terlihat oleh pengguna di tempat data ini ditampilkan (mis. kartu rekomendasi atau halaman Tentang), dengan tautan ke https://www.openstreetmap.org/copyright. Database turunan yang dibagikan ke publik juga harus memakai ODbL.

## Pengujian

```sh
createdb maumakan_test
TEST_DATABASE_URL=postgresql://localhost:5432/maumakan_test npm test   # atau taruh TEST_DATABASE_URL di .env
npm run test:unit                                                       # tanpa database
```

- `test/unit/`: scoring, alasan, personalisasi, pemilihan alternatif/Surprise, geo, validator, client Google (respons Google disimulasikan), config, rate limit, middleware auth, kecocokan OpenAPI dengan router, dan pemeriksaan bahwa semua SQL berparameter.
- `test/integration/`: HTTP dan PostgreSQL sungguhan (Google selalu di-mock): auth, sesi preferensi, rekomendasi, Like/Skip, riwayat, favorit, personalisasi, migrasi/seed, header keamanan, rate limit, dan isi log.

Tes integrasi berjalan berurutan (`--test-concurrency=1`) karena berbagi satu database; tiap file memakai schema sementara sendiri. Pesan `P0001` di tes rollback register memang sengaja dipicu.

## Struktur kode

Aliran satu arah, layer tidak memanggil layer di atasnya: `routes/` → `controllers/` → `services/` → `repositories/`, `clients/`, atau `ai/`.

| Folder | Isi |
|---|---|
| `src/server.js`, `src/app.js` | Titik masuk; perakit middleware global (log request, header keamanan, CORS) dan router |
| `src/config/env.js` | Satu-satunya tempat membaca env |
| `src/routes/index.js` | Peta URL → middleware route → controller. Endpoint baru juga wajib ditambahkan ke `docs/openapi.yaml` (dicek tes). |
| `src/controllers/` | Baca request, validasi, panggil service, kirim response |
| `src/services/` | Logika bisnis |
| `src/repositories/` | Semua query SQL (berparameter) |
| `src/validators/` | Validasi input per endpoint |
| `src/middlewares/` | Auth, rate limit, CORS, header keamanan, body JSON, log request, satu-satunya penanganan error |
| `src/clients/` | Google Places (Text Search, Place Details) |
| `src/ai/` | Skor, alasan, personalisasi, pemilihan alternatif dan Surprise Me |
| `src/db/` | Pool, helper transaksi, runner migrasi/seed, CLI metrik |
| `src/utils/` | `HttpError`, logger, jarak Haversine, helper HTTP |

Error dilempar sebagai `HttpError` dan diubah menjadi respons hanya di `src/middlewares/error.middleware.js`. Nama file mengikuti pola `<nama>.<peran>.js`.

## API

Ringkasan; detail input, respons, dan error ada di [`docs/openapi.yaml`](docs/openapi.yaml). Semua respons JSON (kecuali 204), error berbentuk `{ "message": "..." }`. Endpoint selain `/health` dan register/login/guest membutuhkan `Authorization: Bearer <token>`.

| Method | Endpoint | Fungsi |
|---|---|---|
| GET | `/health` | Cek server dan database (200/503) |
| POST | `/auth/register`, `/auth/login`, `/auth/guest` | Masuk; respons `{ user, token, expires_at }` |
| GET | `/auth/me` | User dari token |
| POST | `/auth/logout` | Cabut token yang dipakai |
| POST | `/sessions` | Simpan preferensi (budget, tipe makanan, mood) dan lokasi |
| POST | `/recommendations` | Top 5 + alternatif dengan skor dan alasan |
| POST | `/recommendations/next` | "Bukan ini": Skip lalu alternatif berikutnya, tanpa Google |
| POST | `/recommendations/surprise` | Surprise Me |
| POST | `/swipes` | Like/Skip |
| GET, POST | `/history` | Riwayat Like/Skip/pilihan; catat tempat yang akhirnya dipilih |
| GET, POST | `/favorites` | Daftar / tambah favorit |
| DELETE | `/favorites/{google_place_id}` | Hapus favorit |

Contoh alur: `POST /auth/guest` → `POST /sessions { "location": { "lat": -7.78, "lng": 110.37 }, "budget_max": 25000, "food_type": "pedas" }` → `POST /recommendations { "session_id": "..." }` → `POST /swipes { "session_id": "...", "google_place_id": "...", "action": "like" }`.

Catatan kontrak:

- `food_type` salah satu dari `pedas, manis, berat, ringan`; `mood` salah satu dari `laper_banget, pengen_unik, santai`. Label frontend (`"Pedas"`, `"Laper Banget"`) juga diterima.
- `POST /recommendations` lama dengan `{ "location": "teks" }` tetap didukung: teks diubah ke koordinat dan dibuatkan sesi baru.
- Koordinat tempat ada di field `coordinates`, bukan `location`, karena frontend menampilkan `food.location` sebagai teks.
- Data hanya bisa dibaca dan diubah pemiliknya (dicek dari token); sesi atau data milik orang lain → 404. Guest mendapat identitas baru setiap masuk, sehingga datanya hanya berlaku selama sesi login guest itu.

## Keamanan

- **Akun**: password di-hash scrypt (N=32768, r=8, p=1) dengan salt acak; login dengan email tak dikenal tetap menghitung hash agar waktunya setara. Token acak 32 byte berlaku 24 jam; database hanya menyimpan SHA-256-nya.
- **Input**: setiap endpoint memvalidasi input di `src/validators/`. Body wajib `application/json`, maksimal 16 KB. Server memutus request yang header-nya lebih dari 20 detik atau total lebih dari 30 detik.
- **SQL**: semua query berparameter. Interpolasi hanya untuk konstanta daftar kolom, dan `test/unit/sqlSafety.test.js` menggagalkan tes bila ada yang lain.
- **CORS**: hanya `FRONTEND_ORIGIN`; origin lain → 403.
- **Header**: `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Strict-Transport-Security`, `Cache-Control: no-store`.
- **Rate limit** per IP per menit: 30 bersama untuk register/login/guest; 30 masing-masing untuk `/sessions`, rekomendasi (+ Surprise), dan GET riwayat/favorit (memanggil Google); 120 bersama untuk Like/Skip, "Bukan ini", pilihan, dan perubahan favorit. Penghitungnya di memori satu proses.
- **Log**: JSON satu baris berisi metode, path tanpa query string, status, durasi, dan kode error saja. Tidak ada body, header, token, email, nama, id user, atau koordinat; `test/integration/logPrivacy.test.js` memeriksanya lewat alur pengguna lengkap.
- **Google**: API key hanya di server. Error Google disamarkan (429 → 503, gagal → 502, lebih dari 10 detik → 504) tanpa meneruskan isi respons Google.

## Google Places

1. Di Google Cloud, aktifkan billing dan **Places API (New)**. Buat API key yang dibatasi ke Places API (New), dan ke IP server bila IP keluarnya tetap.
2. Isi `GOOGLE_PLACES_API_KEY` di `be/.env`. Jangan memakai prefiks `VITE_`. Rating dan kategori harga termasuk field berbayar; atur kuota di project Google Cloud.

Pemakaian: [Text Search (New)](https://developers.google.com/maps/documentation/places/web-service/text-search) dengan filter restoran, maksimal 20 hasil, dan bias lokasi lingkaran 5 km di koordinat sesi; Text Search juga dipakai untuk mengubah lokasi teks menjadi koordinat. [Place Details (New)](https://developers.google.com/maps/documentation/places/web-service/place-details) mengambil nama/alamat untuk riwayat dan favorit (maksimal 5 paralel; jika gagal, item tetap dikirim dengan `name` null).

Sesuai [kebijakan Places API](https://developers.google.com/maps/documentation/places/web-service/policies), database hanya menyimpan **Google Place ID**. Nama, alamat, rating, dan konten Google lain diambil baru setiap permintaan dan tidak disalin ke database. Frontend wajib menampilkan atribusi Google Maps dan `attributions` penyedia. Panggilan ke Google sungguhan belum diverifikasi karena belum ada API key aktif; semua tes memakai respons simulasi.

## Cara kerja rekomendasi

1. **Kandidat**: maksimal 20 tempat unik dari Google di sekitar lokasi sesi, digabung dengan menu lokal (`foods` + `food_places`, satu query).
2. **Skor** (`src/ai/scoring.js`): tiap komponen bernilai 0–1, dijumlahkan berbobot menjadi 0–100.

   | Komponen | Bobot | Aturan |
   |---|---|---|
   | `budget` | 0,25 | Kisaran harga dari menu lokal → katalog `foods` → `priceLevel` Google. Dalam budget = 1; di atas `budget_max` turun proporsional (50% di atas = 0,5; dua kali lipat = 0); di bawah `budget_min` = 0,8. |
   | `distance` | 0,25 | 1 sampai 500 m, lalu meluruh (1 km ≈ 0,85; 3 km ≈ 0,43; 10 km ≈ 0,04). |
   | `taste` | 0,15 | `food_type` vs `mood_tag` menu tempat itu (cocok 1, tidak 0,2); tanpa menu, kata kunci nama/kategori (0,8). |
   | `rating` | 0,15 | Rata-rata Bayes (prior 3,5 berbobot 20 ulasan): 5,0 dari 2 ulasan tidak mengalahkan 4,6 dari 800. |
   | `mood` | 0,10 | `laper_banget` → makanan berat, `santai` → ringan, `pengen_unik` → rating ≥ 4,3 dengan 10–300 ulasan. |
   | `profile` | 0,10 | Kecocokan tag tempat dengan profil selera user. |

   Komponen tanpa data atau tanpa preferensi bernilai **netral 0,5**, jadi tempat tanpa rating tidak otomatis kalah. Skor seri mempertahankan urutan Google.
3. **Alasan** (`src/ai/reason.js`): dua kontribusi terbesar (bobot × nilai) yang punya data dan bernilai ≥ 0,6, misalnya *"Direkomendasikan karena harganya masuk budget (Rp 15.000) dan jaraknya dekat, 350 m dari lokasimu."*
4. **Simpan**: semua kandidat disimpan di `recommendation_items` (urutan, skor, rincian, alasan, tag). Respons berisi Top 5 di `places` dan sisanya di `alternatives`. Mencari ulang sesi yang sama menggantikan hasilnya, kecuali sudah ada Like/Skip (409).

**Tag dan profil selera** (`src/ai/personalization.js`). Setiap tempat diberi tag buatan MauMakan dari menu lokal, kata kunci, dan kisaran harga: `taste:pedas|manis|berat|ringan`, `category:<kategori menu>`, `price:murah|sedang|mahal` (titik tengah < Rp 25.000, < Rp 60.000, sisanya). Like menambah +1 dan Skip −0,5 ke bobot setiap tag tempat itu di `user_taste_profiles` (batas ±5). Mengganti Like → Skip membatalkan efek Like dulu; mengulang aksi yang sama tidak mengubah apa pun. Bobot meluruh dengan waktu paruh 30 hari.

**"Bukan ini"** mencatat Skip untuk tempat yang ditolak, lalu mengambil item berikutnya yang belum diberi feedback dari `recommendation_items` tanpa memanggil Google. Dari 5 kandidat teratas dipilih yang jenisnya (kategori, lalu selera) berbeda dari tempat yang ditolak. Respons hanya berisi Place ID, skor, dan alasan; frontend menampilkan datanya dari `places`/`alternatives` yang sudah diterima. `next: null` berarti alternatif habis.

**Surprise Me** tidak memakai preferensi sesi. Sesi dengan lokasi: satu tempat dipilih acak berbobot skor dari Top 10 (hasil juga disimpan). Sesi tanpa lokasi: satu makanan dipilih acak berbobot profil selera dari Top 10 katalog `foods`, tanpa Google.

**Metrik**: `npm run metrics` (opsional `-- --since=2026-11-01`) mencetak `like_rate_percent` (Like ÷ item Top 5 yang diberi feedback), `like_rate_of_shown_percent` (Like ÷ semua item Top 5), serta jumlah sesi dan item. Query-nya `top5LikeMetrics` di `src/repositories/recommendation.repository.js` dan bisa difilter per user.

Semua angka di atas adalah konstanta di `src/ai/`, sehingga mudah disetel.

## Skema data

Skema penuh ada di `erd/mau_makan_apa_schema.sql` (gambar ERD di `erd/` belum memuat tabel dari migrasi 003–005). Catatan penting:

- `users`: akun wajib email + hash password; guest punya UUID sendiri dengan `is_guest = true`, tanpa email dan password. Email unik tanpa membedakan huruf besar-kecil.
- `auth_sessions` adalah sesi login; `sessions` adalah satu kali input **preferensi makan**. Menghapus user ikut menghapus sesi loginnya.
- `places` hanya menyimpan Google Place ID (unik); nama/alamat lokal opsional.
- `recommendation_items`, `swipes`, `history`, `favorites`, dan `user_taste_profiles` menyimpan hasil, umpan balik, dan profil per sesi/user.

## Riwayat pengerjaan

- Oktober 2026: [#4 skema User & Auth](https://github.com/theoimmanuel/MauMakan/issues/4), [#5 API Login/Daftar](https://github.com/theoimmanuel/MauMakan/issues/5), serta #14 dan #15 pencarian Google Places dengan Place ID stabil dan menu lokal. Diverifikasi dengan PostgreSQL nyata dan browser headless; catatan verifikasi rinci ada di riwayat git berkas ini.
- November 2026: restrukturisasi ke struktur folder fiks dan milestone M0–M7 serta M9 (migrasi/seed, preferensi dan lokasi, skor dan alasan, Like/Skip, riwayat, favorit, personalisasi, keamanan, OpenAPI). M8 (speech-to-text) ditunda.

Rujukan: [Node.js crypto](https://nodejs.org/api/crypto.html), [parameterized queries node-postgres](https://node-postgres.com/features/queries).
