# Milestone Backend MauMakan

Nov 30, 2026 · @amelia ocha

## Struktur folder (fiks)

Struktur ini final dan dipakai sampai akhir proyek; milestone hanya mengisi folder yang ada, tidak menambah atau memindahkan folder. Folder erd/ dan migrations/ dipertahankan seperti di repo sekarang.

```
be/
├── src/
│ ├── server.js # titik masuk: menjalankan server HTTP
│ ├── app.js # merakit middleware dan routes
│ ├── config/ # env.js (satu-satunya tempat membaca env)
│ ├── routes/ # peta URL ke controller
│ ├── controllers/ # baca request, panggil service, kirim response
│ ├── services/ # logika bisnis
│ ├── repositories/ # semua query SQL
│ ├── middlewares/ # auth, rate limit, CORS, error handler
│ ├── validators/ # validasi input per endpoint
│ ├── clients/ # layanan luar: Google Places, Azure Speech
│ ├── ai/ # skor rekomendasi, personalisasi, parser suara
│ ├── db/ # pool dan helper transaksi PostgreSQL
│ └── utils/ # HttpError, logger, hitung jarak
├── migrations/ # 001_..., 002_..., urut dan tidak diubah
├── seeds/ # data awal (foods, food_places)
├── erd/ # skema penuh dan gambar ERD
├── test/
│ ├── unit/
│ └── integration/
├── docs/ # openapi.yaml
├── .env.example
├── Dockerfile
├── package.json
└── README.md
```

## Aturan layer dan pemetaan file

Aliran satu arah: routes → controllers → services → repositories, clients, atau ai. Layer tidak boleh memanggil layer di atasnya.

- Controller tidak menulis SQL, repository tidak berisi aturan bisnis.
- Nama file memakai pola `<nama>.<peran>.js`, misalnya auth.service.js dan user.repository.js.
- Env hanya dibaca di config/env.js; kode lain mengimpor dari sana.
- Satu perubahan skema = satu file migrasi baru bernomor urut; migrasi lama tidak diedit.
- Error dilempar sebagai HttpError dan ditangani satu tempat di middlewares/error.middleware.js.

Pemetaan file yang sudah ada ke struktur fiks:

| File sekarang                          | Lokasi di struktur fiks                                                      |
|----------------------------------------|------------------------------------------------------------------------------|
| src/server.js                          | Tetap di src/server.js                                                       |
| src/app.js (routing dan handler)       | src/app.js (perakit) + routes/ + controllers/                                |
| src/auth.js (hash, sesi, HttpError)    | services/auth.service.js, middlewares/auth.middleware.js, utils/httpError.js |
| src/places.js                          | clients/googlePlaces.client.js                                               |
| test/auth.test.js, test/places.test.js | test/integration/ atau test/unit/                                            |
| erd/, migrations/                      | Tetap                                                                        |

## Daftar milestone

Kerjakan berurutan dari M0. Di tiap milestone, centang item yang sudah ada di backend kamu dan kerjakan sisanya. Status awal di bawah berasal dari pembacaan repo MauMakan per 30 November 2026.

| Milestone                     | Tujuan                                  | Status awal di repo                                          |
|-------------------------------|-----------------------------------------|--------------------------------------------------------------|
| M0 Fondasi dan struktur       | Struktur folder, config, error handling | Sebagian: kode masih di app.js, auth.js, places.js           |
| M1 Database dan migrasi       | Skema, migrasi, seed                    | Sebagian: skema dan migrasi 001-002 ada, seed belum          |
| M2 Autentikasi dan sesi       | Daftar, login, guest, sesi              | Sudah ada                                                    |
| M3 Preferensi dan lokasi      | Simpan input preferensi dan koordinat   | Belum                                                        |
| M4 Data tempat makan          | Google Places dan katalog makanan       | Sebagian: pencarian Places dan Place ID sudah ada            |
| M5 Rekomendasi v1             | Skor aturan dan alasan                  | Belum                                                        |
| M6 Feedback dan riwayat       | Like/Skip, riwayat, favorit             | Sebagian: tabel ada, endpoint belum                          |
| M7 Personalisasi              | Profil selera, alternatif, Surprise Me  | Belum                                                        |
| M8 Speech-to-text             | Suara menjadi filter (opsional)         | Belum                                                        |
| M9 Keamanan, tes, dokumentasi | Hardening, pengujian, OpenAPI           | Sebagian: rate limit, hash password, tes auth dan Places ada |
| M10 Deployment Azure          | Container, database, CI/CD              | Belum                                                        |

## M0. Fondasi dan struktur proyek

Tujuan: semua kode berada di folder yang benar sebelum fitur baru ditambah.

- [ ] Buat semua folder sesuai struktur fiks (folder kosong diberi .gitkeep)
- [ ] config/env.js membaca dan memvalidasi DATABASE_URL, FRONTEND_ORIGIN, GOOGLE_PLACES_API_KEY, dan port
- [ ] .env.example memuat semua variabel
- [ ] Pindahkan HttpError ke utils/httpError.js
- [ ] middlewares/error.middleware.js menjadi satu-satunya penanganan error
- [ ] utils/logger.js untuk log request dan error
- [ ] Pecah app.js menjadi perakit saja, routing ke routes/index.js
- [ ] Endpoint GET /health
- [ ] Script npm dev, start, test

**Selesai jika:** npm run dev berjalan, GET /health mengembalikan 200, dan semua endpoint lama serta tes lama tetap berfungsi.

## M1. Database dan migrasi

Tujuan: database bisa dibuat ulang dari nol dengan dua perintah.

- [ ] erd/mau_makan_apa_schema.sql memuat tabel users, auth_sessions, foods, places, food_places, sessions, swipes, favorites, history beserta indeks
- [ ] Migrasi 001_user_auth.sql dan 002_google_places.sql
- [ ] db/pool.js: satu pool PostgreSQL untuk seluruh aplikasi
- [ ] db/transaction.js: helper transaksi
- [ ] npm run migrate: menerapkan file di migrations/ berurutan dan mencatat yang sudah dijalankan
- [ ] seeds/foods.seed.sql: data makanan awal (nama, kategori, mood_tag, price_min, price_max)
- [ ] npm run seed: menjalankan seed

**Selesai jika:** pada database kosong, npm run migrate && npm run seed menghasilkan skema lengkap dan data makanan.

## M2. Autentikasi dan sesi

Tujuan: pengguna bisa daftar, login, atau masuk sebagai guest.

- [ ] POST /auth/register: nama, email unik tanpa membedakan huruf besar-kecil, password minimal 8 karakter
- [ ] POST /auth/login
- [ ] POST /auth/guest: tanpa email dan password
- [ ] GET /auth/me
- [ ] POST /auth/logout
- [ ] Password di-hash scrypt dengan salt acak; token acak 32 byte, hanya hash SHA-256 yang disimpan, berlaku 24 jam
- [ ] middlewares/auth.middleware.js memasang data user ke request
- [ ] Rate limit kredensial 30 permintaan per menit per IP
- [ ] Kode berada di auth.service.js, user.repository.js, dan session.repository.js

**Selesai jika:** tes auth lulus, token kedaluwarsa ditolak, dan guest tidak punya email maupun password.

## M3. Preferensi dan lokasi

Tujuan: input pengguna tersimpan dan jarak ke tempat makan bisa dihitung.

- [ ] POST /sessions: menyimpan budget_min, budget_max, food_type, mood, dan koordinat ke tabel sessions (user boleh kosong untuk guest)
- [ ] validators/preference.validator.js: budget berupa angka, tipe makanan dan mood dari daftar yang diizinkan
- [ ] Lokasi diterima sebagai koordinat dari browser atau teks; untuk teks, koordinat diambil dari hasil Google Places
- [ ] utils/geo.js: fungsi jarak Haversine dalam meter
- [ ] Lokasi opsional untuk mode Surprise Me

**Selesai jika:** satu sesi preferensi tersimpan dan jarak sesi ke koordinat tempat mana pun bisa dihitung.

## M4. Data tempat makan dan katalog makanan

Tujuan: kandidat tempat makan tersedia lengkap dengan koordinat dan menu lokal.

- [ ] clients/googlePlaces.client.js: searchText, field mask, batas waktu 10 detik, error 429, 502, dan 504 ditangani
- [ ] Tambahkan field location (lat/lng) ke field mask; saat ini belum ada dan diperlukan untuk jarak
- [ ] Pencarian memakai bias lokasi dari koordinat, tidak hanya teks
- [ ] repositories/place.repository.js: simpan hanya google_place_id (unik) di tabel places
- [ ] repositories/food.repository.js: ambil foods dan food_places (menu dan harga lokal)
- [ ] Gabungkan hasil Places dengan menu lokal per tempat

**Selesai jika:** POST /recommendations mengembalikan maksimal 20 tempat beserta koordinat dan menu lokal bila ada.

## M5. Rekomendasi v1: skor aturan dan alasan

Tujuan: hasil diurutkan berdasarkan skor dan setiap item punya alasan.

- [ ] ai/scoring.js: skor dari budget, jarak, selera, rating, dan mood; bobot disimpan sebagai konstanta
- [ ] ai/reason.js: kalimat alasan dari komponen skor tertinggi
- [ ] services/recommendation.service.js: kandidat, lalu skor, urutkan, ambil Top 5
- [ ] Migrasi 003_recommendation_items.sql: tabel recommendation_items (sesi, google_place_id, urutan, skor, rincian skor, alasan, aksi)
- [ ] repositories/recommendation.repository.js: simpan hasil per sesi
- [ ] Respons /recommendations memuat skor dan alasan
- [ ] Tes unit scoring: budget di luar rentang, tempat jauh, dan kasus tanpa data rating

**Selesai jika:** hasil urut menurut skor, setiap item punya alasan, dan hasilnya tersimpan di database.

## M6. Feedback, riwayat, dan favorit

Tujuan: Like/Skip dan riwayat tersimpan di server, bukan hanya di state frontend.

- [ ] POST /swipes: simpan Like/Skip ke swipes dan perbarui recommendation_items.action
- [ ] GET /history: daftar yang disukai dan dilewati milik pengguna
- [ ] POST /history: tempat yang akhirnya dipilih (misalnya saat membuka Google Maps)
- [ ] GET, POST, dan DELETE /favorites
- [ ] Hanya pemilik data yang boleh membaca dan mengubah, dicek dari token
- [ ] Guest: riwayat hanya berlaku per sesi

**Selesai jika:** frontend dapat memuat tab Riwayat dari server dan data tetap ada setelah halaman dimuat ulang.

## M7. Personalisasi, alternatif, dan Surprise Me

Tujuan: rekomendasi belajar dari feedback dan pilihan lain tersedia tanpa memanggil Google lagi.

- [ ] Migrasi 004_user_taste_profiles.sql: tabel user_taste_profiles (user, tag, bobot, waktu pembaruan)
- [ ] ai/personalization.js: Like menaikkan dan Skip menurunkan bobot tag dan rentang harga, bobot lama meluruh seiring waktu
- [ ] Skor di ai/scoring.js menambah komponen profil selera
- [ ] Endpoint "Bukan ini": mengambil urutan berikutnya dari recommendation_items
- [ ] Alternatif divariasikan agar tidak berturut-turut sejenis
- [ ] Surprise Me sebagai jalur sendiri: tanpa preferensi, lokasi opsional, pilihan acak berbobot dari Top-N
- [ ] Query metrik: persentase Like dari 5 rekomendasi teratas

**Selesai jika:** setelah beberapa Like/Skip urutan hasil berubah, dan alternatif muncul tanpa panggilan ke Google Places.

## M8. Speech-to-text (opsional)

Tujuan: pengguna bisa menyebut kebutuhan makan lewat suara. Kerjakan hanya jika M0-M7 selesai.

- [ ] clients/azureSpeech.client.js: kirim audio, terima teks
- [ ] POST /speech/transcribe dengan batas ukuran audio
- [ ] ai/speechParser.js: ubah teks menjadi filter budget, selera, dan jarak
- [ ] Kunci layanan dibaca dari env (di Azure dari Key Vault)
- [ ] Jika gagal, kirim pesan error dan input manual tetap bisa dipakai

**Selesai jika:** kalimat "makan pedas murah dekat sini" menghasilkan filter yang bisa diteruskan ke /recommendations.

## M9. Keamanan, pengujian, dan dokumentasi API

Tujuan: backend aman, teruji, dan terdokumentasi sebelum deployment.

- [ ] Validasi input semua endpoint di validators/
- [ ] CORS hanya untuk FRONTEND_ORIGIN, header keamanan, dan batas ukuran body
- [ ] Semua query SQL berparameter, tanpa string yang digabung manual
- [ ] Rate limit juga untuk /recommendations dan endpoint sensitif lain
- [ ] Log tidak memuat password, token, atau data pribadi
- [ ] Tes unit: scoring, personalization, geo
- [ ] Tes integrasi: auth, recommendations, swipes, history (Google Places di-mock)
- [ ] docs/openapi.yaml memuat semua endpoint
- [ ] README.md berisi cara menjalankan, variabel env, migrasi, dan tes

**Selesai jika:** npm test lulus dan setiap endpoint tercantum di OpenAPI.

## M10. Deployment Azure

Tujuan: backend berjalan di akun Azure departemen dan dipakai frontend produksi.

- [ ] Dockerfile berbasis Node 22
- [ ] Azure Database for PostgreSQL, lalu jalankan npm run migrate dan npm run seed di sana
- [ ] Backend di Azure App Service atau Container Apps; konfigurasi dari App Settings, rahasia dari Key Vault
- [ ] Jaringan: VNet, private endpoint untuk database, dan HTTPS
- [ ] Rate limit memakai memori satu proses; jalankan satu instans, atau pindahkan ke penyimpanan bersama jika instans lebih dari satu
- [ ] Application Insights untuk log dan monitoring
- [ ] GitHub Actions: tes, build image, dan deploy
- [ ] GET /health dipakai sebagai health check

**Selesai jika:** frontend produksi memanggil API di Azure lewat HTTPS dan alur utama (login, preferensi, rekomendasi, Like/Skip) berjalan.
