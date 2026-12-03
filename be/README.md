# MauMakan API (backend)

Backend aplikasi MauMakan: akun dan guest, input preferensi makan (chip dan teks bebas), rekomendasi tempat makan di DIY dari data OpenStreetMap dengan skor berbobot dan model embedding, Like/Skip (untuk evaluasi), riwayat, favorit, dan Surprise Me. Tanpa Google Places, tanpa alasan rekomendasi, dan tanpa personalisasi per pengguna. Node.js tanpa framework (`node:http`, `pg`, dan `@huggingface/transformers` untuk embedding) dengan PostgreSQL.

Kontrak lengkap setiap endpoint ada di [`docs/openapi.yaml`](docs/openapi.yaml).

## Menjalankan lokal

Prasyarat: Node.js 22.13+ dan PostgreSQL 16+. Dari direktori `be`:

```sh
npm ci
cp .env.example .env      # lalu isi DATABASE_URL
createdb maumakan
npm run migrate           # terapkan migrations/ berurutan
npm run seed              # isi katalog makanan awal (aman diulang)
npm run seed:osm          # impor tempat makan DIY dari OpenStreetMap (lihat di bawah)
npm run seed:enrichment   # opsional: impor CSV enrichment tim
npm run embed:places      # hitung vektor embedding tiap tempat (model diunduh sekali, ±130 MB)
npm run dev               # server dengan auto-restart; produksi: npm start
curl http://localhost:3000/health   # → 200 {"status":"ok","database":"ok","model":"ready"}
```

Frontend, di terminal lain dari direktori `fe`: `npm ci`, `cp .env.example .env` (isi `NEXT_PUBLIC_API_BASE_URL` dengan alamat API ini), lalu `npm run dev` dan buka `http://localhost:5173`.

| Script | Kegunaan |
|---|---|
| `npm run dev` / `npm start` | Menjalankan server (dev memakai `--watch`) |
| `npm run migrate` | Menerapkan migrasi yang belum dijalankan |
| `npm run seed` | Menjalankan `seeds/*.seed.sql` (katalog `foods`) |
| `npm run seed:osm` | Impor tempat makan DIY dari OpenStreetMap ke `places` |
| `npm run seed:enrichment` | Impor CSV enrichment (tag, harga, menu, suasana) ke `places` |
| `npm run embed:places` | Susun teks deskripsi tempat dan hitung vektor embedding-nya |
| `npm run embed:check` | Cek model embedding: dimensi dan contoh kemiripan (tanpa database) |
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
| `EMBEDDING_MODEL` | | `Xenova/multilingual-e5-small` | Model embedding Hugging Face (ONNX). Ganti model = jalankan ulang `npm run embed:places` |
| `EMBEDDING_DIM` | | `384` | Dimensi vektor model (e5-small 384, e5-base 768) |
| `MODEL_CACHE_DIR` | | `.model-cache` | Folder cache model (relatif ke `be/`); ikut disalin bila di-deploy |
| `AI_ENABLED` | | `true` | `false` = tanpa model; skor hanya dari budget, jarak, dan chip |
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
| `005_user_taste_profiles.sql` | Profil selera per user (dihapus lagi di 012) |
| `006_preference_vocabulary.sql` | Kosakata chip: `sessions.mood TEXT[]`, `radius_km`; `foods.food_type`, `mood_tags` |
| `007_osm_places.sql` | `places.source`, `external_id`, `category`, `cuisine` + unique `(source, external_id)` untuk impor OpenStreetMap |
| `008_places_enrichment.sql` | `places.food_types`, `mood_tags`, `price_min/max`, `menu_utama`, `suasana`, `cocok_untuk`, `description_text` |
| `009_places_embedding.sql` | `places.embedding REAL[]`, `embedding_model`, `embedding_updated_at` |
| `010_sessions_search.sql` | `sessions.mode` (search/surprise), `query_text` (≤ 200 karakter) |
| `011_recommendation_items_place.sql` | Item merujuk `place_id`, `role` (top/alt/surprise), `shown_at`; kolom alasan dan tag dihapus |
| `012_drop_user_taste_profiles.sql` | Tanpa personalisasi per pengguna |

**Database yang sudah ada tanpa catatan migrasi** (dibuat manual dengan `psql`) membuat `npm run migrate` berhenti dengan pesan. Pastikan skemanya setara migrasi tertentu, tandai sekali dengan `npm run migrate -- --baseline=002` (ganti nomornya), lalu jalankan `npm run migrate` seperti biasa.

`npm run seed` menambahkan ±37 makanan khas dengan `category` (nasi, mie, ayam, daging, seafood, berkuah, sayur, jajanan, dessert, minuman), `food_type` (makanan_berat, cemilan, minuman, dessert; = "Tipe makanan" di frontend), `mood_tags` (pedas, manis, gurih, berkuah, segar, crispy; = "Mood" di frontend), dan kisaran harga. Makanan yang namanya sudah ada tidak ditambah atau ditimpa; hanya baris lama yang belum punya `food_type` (sebelum migrasi 006) yang diisi.

## Data tempat dari OpenStreetMap

`npm run seed:osm` (jalankan setelah `npm run migrate`) mengambil tempat makan di DIY dari [Overpass API](https://overpass-api.de/) dan meng-upsert-nya ke `places`:

- Lima wilayah, satu query per wilayah, berurutan dengan jeda: Kota Yogyakarta, Sleman (termasuk Godean), Bantul, Kulon Progo, Gunungkidul. Batasnya adalah area administratif OSM `admin_level=5`; nama di OSM adalah `Kota Yogyakarta`, `Sleman`, `Bantul`, `Kulonprogo`, `Gunungkidul`. Skrip berhenti bila area tidak ditemukan tepat satu kali.
- Elemen node/way/relation dengan `amenity` = restaurant, cafe, fast_food, food_court. Baris: `source = 'osm'`, `external_id = '<type>/<id>'`, `name`, `latitude`/`longitude` (titik node atau `center` way/relation), `category` = amenity, `cuisine` = tag cuisine apa adanya, `address` = gabungan tag `addr:*`. Elemen tanpa nama atau koordinat dilewati dan dihitung di laporan. `opening_hours` hanya dihitung karena `places` belum punya kolomnya.
- Upsert `ON CONFLICT (source, external_id)` hanya memperbarui kolom turunan OSM di atas, dan hanya bila isinya berubah; `cuisine`/`address` yang kosong di OSM tidak menghapus isi yang sudah ada. Kolom lain (enrichment, embedding) tidak disentuh. Aman dijalankan ulang.
- Respons mentah disimpan di `seeds/osm-raw-<wilayah>.json` (di-ignore git) sehingga run berikutnya tidak memanggil API. Permintaan memakai User-Agent MauMakan, timeout 180 detik, maks. 3 ulangan dengan jeda 15/30/60 detik untuk 429/5xx/timeout, lalu mirror Overpass.

```sh
npm run seed:osm -- --dry-run            # laporan saja, tanpa menulis (membandingkan dengan DB bila bisa)
npm run seed:osm -- --only=sleman        # satu wilayah: yogyakarta, sleman, bantul, kulonprogo, gunungkidul
npm run seed:osm -- --refresh            # abaikan cache, ambil ulang dari Overpass
npm run seed:osm -- --export-template    # tulis seeds/enrichment-template.csv dari places (source = 'osm')
```

`seeds/enrichment-template.csv` (UTF-8 dengan BOM, bisa dibuka di Excel/Sheets) berisi `external_id,name,category,cuisine,lat,lng` sebagai konteks dan kolom enrichment `food_types,mood_tags,price_min,price_max,menu_utama,suasana,cocok_untuk` untuk diisi tim (nilai yang sudah ada di database ikut diekspor). `external_id` adalah kunci saat data diimpor kembali.

### Enrichment (CSV)

```sh
npm run seed:enrichment                              # baca seeds/enrichment-template.csv
npm run seed:enrichment -- --file=seeds/batch-1.csv  # file lain
npm run seed:enrichment -- --dry-run                 # validasi saja
```

- `food_types`: `makanan_berat`, `cemilan`, `minuman`, `dessert`; `mood_tags`: `pedas`, `manis`, `gurih`, `berkuah`, `segar`, `crispy`. Beberapa nilai dipisah titik koma (`gurih;berkuah`). Daftar ini sama dengan chip frontend (`src/config/tags.js`, dicek tes).
- `price_min`/`price_max`: Rupiah per orang (`12000` atau `Rp 12.000`). `menu_utama`, `suasana`, `cocok_untuk`: teks bebas ≤ 500 karakter.
- Baris yang kolom enrichment-nya kosong semua dilewati. Satu baris tidak valid = tidak ada yang ditulis (galat ditampilkan per nomor baris). Kolom OSM tidak pernah diubah; embedding tempat yang berubah dihapus agar `npm run embed:places` menghitungnya ulang.
- **Jangan mengarang data.** Draf boleh dibantu LLM dari nama/kategori/cuisine, tetapi wajib dicek tim; bila tidak tahu, kosongkan.

### Atribusi OpenStreetMap (wajib)

Data tempat berasal dari © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) dan dilisensikan di bawah [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/). Aplikasi **wajib** menampilkan atribusi "© OpenStreetMap contributors" yang terlihat oleh pengguna di tempat data ini ditampilkan (mis. kartu rekomendasi atau halaman Tentang), dengan tautan ke https://www.openstreetmap.org/copyright. Database turunan yang dibagikan ke publik juga harus memakai ODbL.

## Pengujian

```sh
createdb maumakan_test
TEST_DATABASE_URL=postgresql://localhost:5432/maumakan_test npm test   # atau taruh TEST_DATABASE_URL di .env
npm run test:unit                                                       # tanpa database
```

- `test/unit/`: scoring, queryParser (≥ 15 kalimat), similarity, ranking, placeText, embedding (loader di-stub), geo, validator, geocoder Nominatim (fetch di-stub), impor enrichment, kesamaan tag dengan frontend, config, rate limit, middleware auth, kecocokan OpenAPI dengan router, dan pemeriksaan bahwa semua SQL berparameter.
- `test/integration/`: HTTP dan PostgreSQL sungguhan dengan **model embedding di-stub** (`test/integration/testApp.js`, tanpa mengunduh model): auth, sesi preferensi, rekomendasi (Top 5, alternatif, "more", Surprise Me, pengecualian, pelonggaran radius, cadangan saat embedding gagal), `embed:places`, Like/Skip, riwayat, favorit, statistik, migrasi/seed, header keamanan, rate limit, dan isi log.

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
| `src/clients/` | Geocoder lokasi teks: titik populer + Nominatim (OpenStreetMap) |
| `src/ai/` | Fungsi murni tanpa akses DB: skor, embedding, parser kueri, kemiripan, teks tempat, ranking |
| `src/config/tags.js`, `src/config/aiWeights.json` | Daftar tag chip; bobot skor w1–w5 |
| `src/db/` | Pool, helper transaksi, runner migrasi/seed, CLI metrik |
| `src/utils/` | `HttpError`, logger, jarak Haversine, helper HTTP |

Error dilempar sebagai `HttpError` dan diubah menjadi respons hanya di `src/middlewares/error.middleware.js`. Nama file mengikuti pola `<nama>.<peran>.js`.

## API

Ringkasan; detail input, respons, dan error ada di [`docs/openapi.yaml`](docs/openapi.yaml). Semua respons JSON (kecuali 204), error berbentuk `{ "message": "..." }`. Endpoint selain `/health` dan register/login/guest membutuhkan `Authorization: Bearer <token>`.

| Method | Endpoint | Fungsi |
|---|---|---|
| GET | `/health` | Cek server, database (200/503), dan status model embedding |
| POST | `/auth/register`, `/auth/login`, `/auth/guest` | Masuk; respons `{ user, token, expires_at }` |
| GET | `/auth/me` | User dari token |
| POST | `/auth/logout` | Cabut token yang dipakai |
| POST | `/sessions` | Simpan preferensi (chip, teks bebas, slider) dan lokasi → `{ session_id }` |
| POST | `/recommendations` | Top 5 + alternatif (6–10), `understood`, `relaxed` |
| POST | `/recommendations/more` | 5 item berikutnya dari daftar tersimpan, tanpa menghitung ulang |
| POST | `/recommendations/surprise` | Surprise Me: satu tempat, lokasi opsional |
| POST | `/swipes` | Like/Skip satu item (`item_id`) |
| GET, POST | `/history` | Riwayat Like/Skip/pilihan; catat item yang akhirnya dipilih |
| GET, POST | `/favorites` | Daftar / tambah favorit (`place_id`) |
| DELETE | `/favorites/{place_id}` | Hapus favorit |
| GET | `/stats` | Statistik Profil: jumlah Like, Skip, pilihan, favorit, dan mood terbanyak dari Like |

Contoh alur: `POST /auth/guest` → `POST /sessions { "lat": -7.77, "lng": 110.37, "query_text": "pengen yang kuah hangat, di bawah 25rb", "mood": ["gurih"], "budget_max": null, "radius_km": null }` → `POST /recommendations { "session_id": "..." }` → `POST /swipes { "item_id": "...", "action": "like" }`.

Catatan kontrak (lengkapnya di `docs/PENYESUAIAN-FE-BE.md` bagian 4):

- `food_type` salah satu dari `makanan_berat, cemilan, minuman, dessert`; `mood` daftar dari `pedas, manis, gurih, berkuah, segar, crispy`. Mode `search` wajib lokasi dan wajib `mood` atau `query_text`.
- Slider yang tidak disentuh dikirim `null`; angka di teks bebas ("maks 30rb", "2 km", "dekat") lalu dipakai. Bila keduanya ada, slider menang.
- Lokasi teks (`location_text`) diubah ke koordinat lewat daftar titik populer (UGM, UNY, Malioboro, Tugu, Godean, Bantul) lalu [Nominatim](https://nominatim.org/) yang dibatasi ke DIY, sesuai [kebijakan pemakaian](https://operations.osmfoundation.org/policies/nominatim/): maksimal 1 permintaan per detik (antrean serial), User-Agent aplikasi, dan hasil di-cache di memori.
- Item: `item_id`, `role`, `rank`, `match_percent` (skor backend dibulatkan; `null` untuk Surprise Me), `distance_m`, `maps_url` (tautan Google Maps dari koordinat, tanpa API key), `place` (nama, kategori, cuisine, koordinat, tag, harga boleh `null`), dan `menu` lokal. Tidak ada alasan.
- Data hanya bisa dibaca dan diubah pemiliknya (dicek dari token); sesi atau item milik orang lain → 404. Guest mendapat identitas baru setiap masuk, sehingga datanya hanya berlaku selama sesi login guest itu.

## Keamanan

- **Akun**: password di-hash scrypt (N=32768, r=8, p=1) dengan salt acak; login dengan email tak dikenal tetap menghitung hash agar waktunya setara. Token acak 32 byte berlaku 24 jam; database hanya menyimpan SHA-256-nya.
- **Input**: setiap endpoint memvalidasi input di `src/validators/`. Body wajib `application/json`, maksimal 16 KB. Server memutus request yang header-nya lebih dari 20 detik atau total lebih dari 30 detik.
- **SQL**: semua query berparameter. Interpolasi hanya untuk konstanta daftar kolom, dan `test/unit/sqlSafety.test.js` menggagalkan tes bila ada yang lain.
- **CORS**: hanya `FRONTEND_ORIGIN`; origin lain → 403.
- **Header**: `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Strict-Transport-Security`, `Cache-Control: no-store`.
- **Rate limit** per IP per menit: 30 bersama untuk register/login/guest; 30 untuk `/sessions`; 10 bersama untuk `/recommendations*` (embedding memakai CPU); 120 bersama untuk Like/Skip, riwayat, favorit, dan statistik. Penghitungnya di memori satu proses.
- **Log**: JSON satu baris berisi metode, path tanpa query string, status, durasi, dan kode error saja. Tidak ada body, header, token, email, nama, id user, koordinat, atau **teks bebas pengguna**; `test/integration/logPrivacy.test.js` memeriksanya lewat alur pengguna lengkap (termasuk saat embedding gagal).

## AI: cara kerja rekomendasi

Rencana lengkap ada di `docs/MILESTONE-AI.md`. Model: satu model **embedding pra-latih** (`Xenova/multilingual-e5-small`, ONNX q8, ±130 MB, CPU), tanpa training sendiri. Angka diambil dengan regex, bukan model.

```
OFFLINE  npm run seed:osm → npm run seed:enrichment → npm run embed:places
         OSM + CSV + menu lokal → teks deskripsi (src/ai/placeText.js) → embedding "passage: " → places.embedding

ONLINE   POST /recommendations (src/services/recommendation.service.js)
         sesi → src/ai/queryParser.js (budget, radius, "jangan ...", gabung chip)
              → place.repository.findCandidates (kotak koordinat + Haversine, price_min ≤ budget × 1,3, tanpa harga tetap ikut)
              → buang kandidat yang memuat kata dikecualikan
              → embedding "query: " → cosine → min-max antar kandidat   (src/ai/embedding.js, similarity.js)
              → skor 0–100 (src/ai/scoring.js) → 20 teratas, alternatif divariasikan (src/ai/ranking.js)
              → recommendation_items → respons (top 1–5, alternatives 6–10)
```

| Komponen | Bobot awal | Nilai |
|---|---|---|
| `similarity` (w3) | 0,45 | Kemiripan makna kueri ↔ deskripsi tempat, dinormalisasi min-max antar kandidat |
| `distance` (w2) | 0,20 | 1 − jarak/radius |
| `chip` (w5) | 0,20 | Rata-rata cocok tipe makanan (1/0) dan bagian mood yang cocok; tag tempat kosong = 0,5 |
| `budget` (w1) | 0,15 | 1 bila harga ≤ budget, turun linear sampai 0 di budget × 1,3; harga tidak diketahui = 0,5 |
| `rating` (w4) | 0 | Belum ada sumber data |

Bobot ada di `src/config/aiWeights.json`. Cadangan: kandidat < 5 → radius × 1,5 dan budget + 20%, maksimal 3 kali (`relaxed: true`); model gagal/nonaktif atau tempat belum di-embed → w3 = 0 dan bobot lain dinormalisasi ulang. Vektor dari model lain (`embedding_model` berbeda) diabaikan. Model dimuat saat server start (warm-up, status di `GET /health`); `test/` tidak pernah memuat model sungguhan.

**"more"** mengambil 5 item berikutnya yang belum dikirim (`shown_at` kosong) dari 20 item tersimpan. **Surprise Me** tidak memakai embedding: dengan lokasi, acak berbobot 1/(1 + jarak km) dalam radius sesi atau 5 km; tanpa lokasi, acak dari tempat yang sudah diperkaya. Like/Skip hanya untuk evaluasi, tidak membentuk profil selera.

Ganti model: ubah `EMBEDDING_MODEL` dan `EMBEDDING_DIM` di `.env`, jalankan `npm run embed:check` lalu `npm run embed:places` (vektor model lama otomatis dihitung ulang).

**Metrik**: `npm run metrics` (opsional `-- --since=2026-11-01`) mencetak `like_rate_percent` (Like ÷ item Top 5 yang diberi feedback), `like_rate_of_shown_percent` (Like ÷ semua item Top 5), serta jumlah sesi dan item. Query-nya `top5LikeMetrics` di `src/repositories/recommendation.repository.js` dan bisa difilter per user.

Konstanta lain (toleransi budget, pelonggaran, radius bawaan 3 km, "dekat" = 1 km) ada di `src/ai/` dan `src/services/recommendation.service.js`.

## Skema data

Skema penuh ada di `erd/mau_makan_apa_schema.sql` (gambar ERD di `erd/` belum memuat perubahan migrasi 003–012). Catatan penting:

- `users`: akun wajib email + hash password; guest punya UUID sendiri dengan `is_guest = true`, tanpa email dan password. Email unik tanpa membedakan huruf besar-kecil.
- `auth_sessions` adalah sesi login; `sessions` adalah satu kali input **preferensi makan**. Menghapus user ikut menghapus sesi loginnya.
- `places` adalah katalog lengkap dari OSM (nama, koordinat, kategori, cuisine), ditambah enrichment dan embedding. `google_place_id` hanya ada di data lama dan boleh kosong.
- `recommendation_items` (merujuk `place_id`), `swipes`, `history`, dan `favorites` menyimpan hasil dan umpan balik per sesi/user.

## Riwayat pengerjaan

- Oktober 2026: [#4 skema User & Auth](https://github.com/theoimmanuel/MauMakan/issues/4), [#5 API Login/Daftar](https://github.com/theoimmanuel/MauMakan/issues/5), serta #14 dan #15 pencarian Google Places dengan Place ID stabil dan menu lokal. Diverifikasi dengan PostgreSQL nyata dan browser headless; catatan verifikasi rinci ada di riwayat git berkas ini.
- November 2026: restrukturisasi ke struktur folder fiks dan milestone M0–M7 serta M9 (migrasi/seed, preferensi dan lokasi, skor dan alasan, Like/Skip, riwayat, favorit, personalisasi, keamanan, OpenAPI). M8 (speech-to-text) ditunda.
- 30 November 2026: penyesuaian `docs/PENYESUAIAN-FE-BE.md` — Google Places diganti data OpenStreetMap, AI embedding (A0–A5, A7), tanpa alasan dan tanpa personalisasi, kontrak API baru.

Rujukan: [Node.js crypto](https://nodejs.org/api/crypto.html), [parameterized queries node-postgres](https://node-postgres.com/features/queries).
