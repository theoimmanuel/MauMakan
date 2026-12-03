# MauMakan: Penyesuaian Milestone Backend dan Frontend

Terakhir diperbarui: 1 Desember 2026 (M0–M9 dan F0–F10 dikerjakan) · Letakkan di `docs/penyesuaian-fe-be.md` · Pasangan: `docs/milestone-ai.md`

---

## 1. Untuk apa file ini

Milestone Backend (M0–M10) dan Frontend (F0–F10) ditulis sebelum keputusan baru: **tanpa Google Places (data dari OpenStreetMap)**, **AI berupa embedding**, **tanpa alasan rekomendasi**, dan **tanpa personalisasi per pengguna**. File ini mencatat **apa yang harus diubah** di kedua milestone tersebut, supaya kode dan rencana kerja sejalan dengan `milestone-ai.md`.

Dokumen milestone aslinya tidak diubah. File ini yang menjadi acuan perubahan.

**Aturan kerja (untuk Claude Code):**
1. Cek repo dulu. Item yang sudah sesuai dilewati.
2. Kerjakan **satu milestone per sesi**, lalu laporkan hasilnya.
3. Struktur folder `be/` dan `fe/` tetap. Jangan menambah atau memindahkan folder.
4. Migrasi lama tidak diedit. Setiap perubahan skema = satu migrasi baru bernomor urut.
5. Jangan menghapus fitur yang sudah berjalan sebelum penggantinya selesai dan tes lulus.
6. Tidak ada dependensi baru tanpa bertanya.
7. Tandai: **[UBAH]** sudah ada tapi berubah · **[HAPUS]** dibuang · **[TAMBAH]** baru · **[TETAP]** tidak berubah.

## 2. Keputusan yang mendasari

| Keputusan | Dampak |
|---|---|
| Data tempat dari OSM, tanpa Google Places | `places` menjadi katalog lengkap (nama, koordinat, kategori), bukan hanya `google_place_id` |
| AI = embedding, tanpa training sendiri | Skor memakai kemiripan makna. Ada kolom teks bebas di aplikasi |
| Tanpa alasan rekomendasi | Hapus `reason.js` dan kolom alasan. Frontend tidak menampilkan alasan |
| Tanpa personalisasi per pengguna | Hapus `user_taste_profiles` dan `personalization.js`. Like/Skip hanya untuk evaluasi |
| Chip desain = tipe makanan + mood rasa | Daftar tag AI mengikuti chip frontend. Suasana hanya lewat teks bebas |
| Surprise Me = jalur sendiri | Endpoint sendiri, tanpa preferensi, lokasi opsional |
| M8 (speech) dan M10 (Azure) dilewati | Tetap dilewati. Catatan Azure di bagian 8 |

## 3. Ringkasan perubahan

| Milestone | Status | Inti perubahan |
|---|---|---|
| M0 | UBAH | Env: hapus kunci Google, tambah env embedding |
| M1 | UBAH | Migrasi tabel `places` untuk OSM, skrip seed OSM dan enrichment |
| M2 | TETAP | - |
| M3 | UBAH | Kolom sesi baru, validator tag, geocoding tanpa Google |
| M4 | UBAH BESAR | Google Places diganti impor OSM |
| M5 | DIGANTI | Digantikan A3, A4, A5 di `milestone-ai.md`. Tanpa alasan |
| M6 | UBAH KECIL | Merujuk `item_id` dan `place_id`, bukan `google_place_id` |
| M7 | UBAH | Tanpa taste profile. Sisa: more, Surprise Me, metrik |
| M8 | DILEWATI | - |
| M9 | UBAH KECIL | Tes dan rate limit menyesuaikan, OpenAPI kontrak baru |
| M10 | DILEWATI | Catatan model embedding |
| F0–F3 | TETAP | F2 dan F10 menambah atribusi OSM |
| F4 | UBAH | Tambah kolom teks bebas, aturan slider, lokasi |
| F5 | UBAH | Kartu dari kontrak baru, tanpa foto |
| F6 | UBAH KECIL | `maps_url` menggantikan `googleMapsUri`, Like/Skip memakai `item_id` |
| F7, F8 | UBAH KECIL | Julukan profil dihitung sederhana |
| F9 | UBAH | Tanpa alasan, tanpa profil selera, alternatif dan Surprise Me dari endpoint baru |
| F10 | TAMBAH | Atribusi OSM, tes baru |

---

## 4. Kontrak API final (acuan backend dan frontend)

Autentikasi dan error mengikuti M2 dan `HttpError` yang sudah ada. Path boleh disesuaikan dengan kode yang ada, tetapi bentuk datanya dipertahankan.

### POST /sessions (M3)

```json
{
  "mode": "search",
  "budget_max": 25000,
  "food_type": "makanan_berat",
  "mood": ["berkuah", "gurih"],
  "query_text": "capek habis kuliah, pengen yang hangat",
  "radius_km": 3,
  "lat": -7.77, "lng": 110.37,
  "location_text": null
}
```

- `mode`: `search` atau `surprise`.
- `budget_max`: `null` bila slider belum disentuh atau di "Rp 200.000+". `budget_min` tidak dikirim frontend.
- `radius_km`: `null` bila slider belum disentuh.
- `food_type`: salah satu `makanan_berat | cemilan | minuman | dessert`, atau `null`.
- `mood`: nilai dari `pedas | manis | gurih | berkuah | segar | crispy`.
- `query_text`: maksimal 200 karakter, boleh kosong.
- Mode `search`: wajib ada lokasi (`lat` dan `lng`, atau `location_text`), dan wajib ada `mood` atau `query_text`.
- Mode `surprise`: semuanya opsional.
- Respons: `201 { "session_id": 123 }`.

### POST /recommendations

Permintaan: `{ "session_id": 123 }`

```json
{
  "session_id": 123,
  "understood": { "budget_max": 25000, "radius_km": 3, "exclude_terms": [] },
  "relaxed": false,
  "top": [ /* 5 item */ ],
  "alternatives": [ /* sampai 5 item (peringkat 6–10) */ ]
}
```

### POST /recommendations/more

Permintaan: `{ "session_id": 123 }`. Respons: `{ "items": [ /* 5 item berikutnya, kosong bila habis */ ] }`. Diambil dari daftar yang sudah tersimpan (20 teratas), tanpa menghitung ulang.

### POST /recommendations/surprise

Permintaan: `{ "lat": -7.77, "lng": 110.37 }` (keduanya opsional). Respons: `{ "item": { } }`.

### Bentuk item

```json
{
  "item_id": 981,
  "role": "top",
  "rank": 1,
  "match_percent": 87,
  "distance_m": 850,
  "maps_url": "https://www.google.com/maps/search/?api=1&query=-7.77,110.37",
  "place": {
    "id": 45, "name": "Warung Soto Pak Dhe", "category": "restaurant", "cuisine": "soto",
    "lat": -7.77, "lng": 110.37,
    "food_types": ["makanan_berat"], "mood_tags": ["gurih", "berkuah"],
    "price_min": 12000, "price_max": 20000
  },
  "menu": [ { "food_id": 3, "name": "Soto ayam", "price": 15000 } ]
}
```

- `match_percent` dari skor backend (dibulatkan). Frontend tidak menghitung sendiri.
- `price_min` dan `price_max` boleh `null`. `menu` boleh kosong.
- **Tidak ada** field alasan.
- `maps_url` hanya tautan ke Google Maps dari koordinat. Tanpa API key dan tanpa billing.

### POST /swipes (M6)

`{ "item_id": 981, "action": "like" | "skip" }`. Memperbarui `recommendation_items.action`.

---

## 5. Perubahan Backend per milestone

### M0. Fondasi dan struktur [UBAH]
- [x] [HAPUS] `GOOGLE_PLACES_API_KEY` dari validasi `config/env.js` dan dari `.env.example`
- [x] [TAMBAH] `EMBEDDING_MODEL`, `EMBEDDING_DIM`, `MODEL_CACHE_DIR`, `AI_ENABLED` di `config/env.js` dan `.env.example`
- [x] [UBAH] `src/places.js` (kode Google) dipindah dulu ke `clients/googlePlaces.client.js` agar tes lama tetap lulus. Dihapus di M4 setelah OSM berjalan
- [x] [UBAH] Komentar di struktur: folder `ai/` berisi "skor, embedding, parser kueri" dan `clients/` tidak lagi memuat Google Places atau Azure Speech

### M1. Database dan migrasi [UBAH]
- [x] [TAMBAH] Migrasi baru untuk `places` versi OSM: `source`, `external_id`, `name`, `lat`, `lng`, `category`, `cuisine`, unik pada (`source`, `external_id`), dan `google_place_id` boleh kosong. Cek kolom yang sudah ada dulu
- [x] [TAMBAH] Migrasi tag dan harga: `food_types TEXT[]`, `mood_tags TEXT[]`, `price_min`, `price_max`, `menu_utama`, `suasana`, `cocok_untuk`, `description_text`
- [x] [TAMBAH] Migrasi embedding: `embedding REAL[]`, `embedding_model`, `embedding_updated_at`
- [x] [UBAH] Cari semua kolom dan FK yang memakai `google_place_id` (`food_places`, `swipes`, `favorites`, `history`, `recommendation_items`), lalu arahkan ke `places.id` lewat migrasi baru. `google_place_id` tetap ada tetapi kosong diperbolehkan
- [x] [TETAP] `001_user_auth.sql` dan `002_google_places.sql` tidak disentuh
- [x] [TAMBAH] Skrip npm: `seed:osm`, `seed:enrichment`, `embed:places`. `npm run seed` tetap hanya untuk `foods`
- [x] [UBAH] `erd/` diperbarui (`mau_makan_apa_schema.sql`; gambar PNG belum)

### M2. Autentikasi dan sesi [TETAP]

### M3. Preferensi dan lokasi [UBAH]
- [x] [UBAH] `sessions.mood` menjadi `TEXT[]`, tambah `radius_km`, `query_text`, `mode`, dan `budget_max` boleh kosong (migrasi baru)
- [x] [UBAH] `POST /sessions` mengikuti kontrak bagian 4
- [x] [UBAH] `validators/preference.validator.js`: tag dari `config/tags.js`, `query_text` ≤ 200 karakter, aturan wajib per `mode`
- [x] [UBAH] Lokasi teks: koordinat **tidak lagi** dari Google Places. Lihat keputusan terbuka nomor 1 (dipakai: titik populer + Nominatim, `clients/nominatim.client.js`)
- [x] [TETAP] `utils/geo.js` (Haversine). [TAMBAH] fungsi bounding box
- [x] [TAMBAH] `config/tags.js`, sama dengan `fe/src/constants/`

### M4. Data tempat makan dan katalog makanan [UBAH BESAR]
Judul baru: **Data tempat makan dari OSM dan katalog makanan**. Tujuan: kandidat tempat tersedia lengkap dengan koordinat dan menu lokal.
- [x] [HAPUS] `clients/googlePlaces.client.js`, field mask, bias lokasi Google, dan `test/places.test.js`
- [x] [TAMBAH] `seeds/import-osm-places.js` (impor Overpass: Kota Yogyakarta, Sleman, Bantul, Kulon Progo, Gunungkidul) dengan opsi `--dry-run`, `--only`, `--refresh`, `--export-template`
- [x] [TAMBAH] `seeds/import-enrichment.js` membaca CSV (lihat A2 di `milestone-ai.md`)
- [x] [UBAH] `repositories/place.repository.js`: menyimpan dan membaca katalog lengkap, plus `findCandidates` (radius, harga, embedding)
- [x] [TETAP] `repositories/food.repository.js`. Menu lokal per tempat dari `food_places`
- [x] [UBAH] **Selesai jika:** `npm run seed:osm` mengisi `places` tanpa baris ganda, dan `findCandidates` mengembalikan tempat dalam radius beserta koordinat dan menu lokal bila ada. (`POST /recommendations` tidak lagi diselesaikan di sini, melainkan di A5/A7)

### M5. Rekomendasi v1 [DIGANTI]
Seluruh milestone diganti oleh **A3, A4, A5** di `milestone-ai.md`.
- [x] [HAPUS] `ai/reason.js` dan semua alasan di respons
- [x] [UBAH] `ai/scoring.js`: komponen budget, jarak, **kemiripan makna**, rating, chip (menggantikan "selera" dan "mood")
- [x] [UBAH] Migrasi `003_recommendation_items.sql`: bila belum dijalankan, ganti isinya dengan kolom di A1 (merujuk `place_id`, ada `role`, `score_breakdown`, `action`, tanpa alasan). Bila sudah dijalankan, ubah lewat migrasi baru
- [x] [UBAH] `services/recommendation.service.js` mengorkestrasi: parser → kandidat → embedding → skor → ranking → simpan
- [x] [UBAH] Tes unit: `scoring` (termasuk harga tidak diketahui), `queryParser`, `similarity`, `ranking`

### M6. Feedback, riwayat, dan favorit [UBAH KECIL]
- [x] [UBAH] `POST /swipes` menerima `item_id`
- [x] [UBAH] `history` dan `favorites` merujuk `place_id`
- [x] [TETAP] Endpoint dan aturan kepemilikan data lain

### M7. Alternatif, Surprise Me, dan metrik [UBAH]
Judul baru (sebelumnya "Personalisasi, alternatif, dan Surprise Me"):
- [x] [HAPUS] migrasi `004_user_taste_profiles.sql`, `ai/personalization.js`, dan komponen profil selera di skor (di repo bernomor 005 dan sudah diterapkan, jadi tabelnya dihapus lewat migrasi baru 012)
- [x] [UBAH] "Bukan ini" menjadi `POST /recommendations/more` (item berikutnya dari daftar tersimpan)
- [x] [TETAP] Alternatif divariasikan agar tidak berturut-turut sejenis
- [x] [UBAH] Surprise Me menjadi `POST /recommendations/surprise` (A5)
- [x] [TETAP] Metrik persentase Like dari 5 teratas (tetap `npm run metrics`, kini memakai `role = 'top'`)
- [x] **Selesai jika:** `more` mengembalikan item tanpa menghitung ulang, dan Surprise Me berjalan tanpa preferensi

### M8. Speech-to-text [DILEWATI]
Embedding menangani teks bebas. `ai/speechParser.js` dan `clients/azureSpeech.client.js` tidak dibuat.

### M9. Keamanan, pengujian, dan dokumentasi [UBAH KECIL]
- [x] [UBAH] Tes unit: `scoring`, `queryParser`, `similarity`, `ranking`, `geo` (menggantikan `personalization`)
- [x] [UBAH] Tes integrasi: Google Places di-mock diganti **model embedding di-stub**
- [x] [UBAH] Rate limit `/recommendations*` lebih ketat (pemakaian CPU embedding)
- [x] [TAMBAH] Teks bebas pengguna tidak masuk log
- [x] [UBAH] `docs/openapi.yaml` memakai kontrak bagian 4

### M10. Deployment Azure [DILEWATI]
Catatan: modul Senior Project menyebut produk akhir di-deploy di Azure departemen. Bila nanti dikerjakan, folder cache model embedding harus ikut di image, dan model kecil dipilih supaya muat.

---

## 6. Perubahan Frontend per milestone

### F0–F3 [TETAP]
- [x] F2: [TAMBAH] footer desktop dan menu "Tentang" di Profil (mobile) berisi atribusi **© OpenStreetMap contributors** dengan tautan ke `https://www.openstreetmap.org/copyright`

### F4. Halaman preferensi [UBAH]
- [x] [TAMBAH] Kolom teks bebas "Ceritain maunya apa" (opsional, maksimal 200 karakter, penghitung karakter, contoh di placeholder). **Perlu ditambahkan ke desain oleh UI/UX** (sudah dibuat sementara di bawah chip mood; desain final menunggu UI/UX)
- [x] [UBAH] Aturan wajib: mood minimal satu **atau** teks bebas terisi
- [x] [UBAH] Slider budget dan radius dikirim **hanya bila disentuh**, selain itu `null` (agar angka di teks bebas bisa dipakai). Di "Rp 200.000+" kirim `budget_max: null`
- [x] [UBAH] Muatan `POST /sessions` mengikuti bagian 4. `food_type` dan `mood` memakai kunci dari `constants/` (`makanan_berat`, `pedas`, dan seterusnya)
- [x] [UBAH] Lokasi: GPS, atau teks yang dikirim sebagai `location_text`. Pesan error bila lokasi tidak ditemukan. Lihat keputusan terbuka nomor 1
- [x] [TETAP] Sapaan, badge waktu makan, "Surprise me!" (kini memanggil `mode: "surprise"`)

### F5. Loading dan hasil rekomendasi [UBAH]
- [x] [UBAH] Kartu dibuat dari bentuk item bagian 4: nama tempat, rentang harga (atau "Harga belum tercatat" bila `null`), jarak, tag mood dan tipe, menu lokal bila ada
- [x] [UBAH] **Tanpa foto**: pakai ikon sesuai `food_types`. OSM tidak menyediakan foto
- [x] [UBAH] Persen "cocok" = `match_percent` dari backend
- [x] [TAMBAH] Bila `relaxed: true`, tampilkan toast "Radius diperluas biar ada hasil"
- [x] [TAMBAH] (Opsional) tampilkan apa yang terbaca dari teks, mis. "Budget Rp 25.000 · 2 km", dari `understood`
- [x] [UBAH] Bar loading menunggu respons nyata. Batas waktu dan tombol "Coba lagi" tetap. Permintaan pertama bisa lebih lambat saat model dimuat
- [x] [TETAP] SwipeDeck, penghitung, panel "Daftar pilihan", keadaan kosong

### F6. Aksi kartu [UBAH KECIL]
- [x] [UBAH] Like/Skip memanggil `POST /swipes` dengan `item_id`
- [x] [UBAH] "Lihat rute" dan Share memakai `maps_url` (menggantikan `googleMapsUri`)
- [x] [TETAP] Favorit, modal Cocok, shortcut keyboard

### F7. Riwayat dan Favorit [UBAH KECIL]
- [x] [UBAH] Item merujuk `place`. Tampilan yang bergantung pada data Google dihapus
- [x] [TETAP] Selebihnya

### F8. Profil [UBAH KECIL]
- [x] [UBAH] Julukan ("Pecinta pedas level dewa") dihitung sederhana dari tag `mood_tags` terbanyak pada riwayat Like. **Hanya tampilan, tidak memengaruhi rekomendasi.** Bila belum ada data, pakai teks sementara
- [x] [TETAP] Statistik, menu Keluar. Notifikasi dan Lokasi default tetap disembunyikan

### F9. Alternatif dan Surprise Me [UBAH]
Judul baru (sebelumnya "Personalisasi, alternatif, dan Surprise Me"):
- [x] [HAPUS] Menampilkan alasan rekomendasi
- [x] [HAPUS] Julukan dari profil selera server
- [x] [UBAH] Setelah kartu terakhir, panggil `POST /recommendations/more`. Bila `items` kosong, tampilkan "Udah semua!"
- [x] [UBAH] Surprise Me memanggil `POST /recommendations/surprise`
- [x] [TETAP] Hapus semua perhitungan skor lokal (`buildDeck`)

### F10. Kualitas [TAMBAH]
- [x] [TAMBAH] Atribusi OSM tampil di halaman yang benar (lihat F2)
- [x] [TAMBAH] Tes: slider tidak disentuh mengirim `null`, validasi teks 200 karakter, aturan "mood atau teks", dan keadaan `relaxed`
- [x] [TETAP] Selebihnya

### Tabel perbedaan desain dan backend (menggantikan tabel di Milestone Frontend)

| Di desain | Di backend | Keputusan |
|---|---|---|
| Mood bisa lebih dari satu | `sessions.mood` satu nilai | `TEXT[]` lewat migrasi M3 |
| Radius 1–10 km | Belum ada kolom | `radius_km` lewat migrasi M3 |
| Belum ada kolom teks bebas | Backend menerima `query_text` | Tambah kolom di F4 (desain perlu diperbarui) |
| Kartu: nama makanan dan tempat terdekat | Data dari OSM, makanan dari `foods` dan `food_places` | Kartu menampilkan nama tempat dan menu lokal bila ada |
| Foto di kartu | OSM tanpa foto | Ikon sesuai tipe makanan |
| Persen cocok dihitung lokal | Skor di backend | Pakai `match_percent` |
| Alasan rekomendasi | Dibatalkan | Tidak ditampilkan |
| `googleMapsUri` | Tidak ada | `maps_url` dari koordinat |
| Google/Apple, "Lupa password?", "Ingat saya" | Tidak ada endpoint | Sembunyikan |
| Notifikasi, Lokasi default | Tidak ada endpoint | Sembunyikan atau "Segera hadir" |

---

## 7. Daftar migrasi baru

Nomor mengikuti urutan yang kosong di repo. Migrasi `004_user_taste_profiles.sql` **tidak dibuat**.

| Isi | Milestone |
|---|---|
| `places` versi OSM, `google_place_id` boleh kosong, unik (`source`, `external_id`) | M1 / M4 |
| `places`: tag, harga, teks enrichment | M1 / A1 |
| `places`: embedding | A1 |
| `sessions`: `mood TEXT[]`, `radius_km`, `query_text`, `mode`, `budget_max` boleh kosong | M3 |
| `recommendation_items` tanpa alasan, merujuk `place_id`, ada `role` dan `score_breakdown` | M5 / A1 |
| FK `google_place_id` di tabel lain diarahkan ke `places.id` | M1 |

## 8. Keputusan terbuka

| # | Pertanyaan | Usulan |
|---|---|---|
| 1 | Lokasi berupa teks, siapa yang mengubahnya jadi koordinat tanpa Google? | Nominatim (OSM, gratis) dibatasi ke DIY, dengan cache dan pembatasan 1 permintaan per detik. **Cek kebijakan pemakaian Nominatim.** Tambahkan juga daftar titik populer (UGM, UNY, Malioboro, Godean, Bantul) sebagai pilihan cepat |
| 2 | Desain belum punya kolom teks bebas | UI/UX menambahkannya di Home sebelum F4 dikerjakan |
| 3 | Mood wajib atau boleh diganti teks? | Mood **atau** teks (sudah dipakai di dokumen ini) |
| 4 | Tempat tanpa data harga | Tetap ikut dengan skor budget netral (sudah dipakai di A5) |
| 5 | Rating belum ada sumbernya | w4 = 0 dulu |
| 6 | Deploy Azure dilewati padahal modul menyebut deploy | Tanyakan ke asisten/dosen, lalu putuskan |

## 9. Urutan kerja gabungan

| Tahap | Backend | AI | Frontend |
|---|---|---|---|
| 1 | M0, M1, M2 | A0 | F0, F1, F2, F3 |
| 2 | M3 | A1 | F4 (setelah desain teks bebas) |
| 3 | M4 (impor OSM) | A2, A3 | - |
| 4 | - | A4 | - |
| 5 | M5 diganti | A5 | F5 |
| 6 | M6 | - | F6, F7, F8 |
| 7 | M7 | A6, A7 | F9 |
| 8 | M9 | A8 | F10 |

## 10. Prompt untuk Claude Code

**Backend** (ganti `M3` dengan milestone yang dikerjakan):

```
Baca docs/penyesuaian-fe-be.md (bagian 1, 4, 5 dan 7) dan docs/milestone-ai.md.
Cek repo be/ untuk melihat bagian mana dari penyesuaian milestone M3 yang sudah ada.
Kerjakan hanya penyesuaian M3 di backend sesuai aturan kerja, tanpa mengubah struktur
folder dan tanpa mengedit migrasi lama. Jalankan lint dan test. Centang item yang
selesai di docs/penyesuaian-fe-be.md, lalu laporkan hasilnya dan keputusan yang butuh
jawaban saya.
```

**Frontend** (ganti `F4` dengan milestone yang dikerjakan):

```
Baca docs/penyesuaian-fe-be.md (bagian 1, 4 dan 6). Cek repo fe/ untuk melihat bagian
mana dari penyesuaian milestone F4 yang sudah ada. Kerjakan hanya penyesuaian F4 di
frontend sesuai kontrak API bagian 4, tanpa mengubah struktur folder. Jalankan lint, test,
dan build. Centang item yang selesai, lalu laporkan hasilnya dan keputusan yang butuh
jawaban saya.
```
