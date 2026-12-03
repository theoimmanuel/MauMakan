# MauMakan: Milestone AI (Embedding)

Terakhir diperbarui: 30 November 2026 · Repo: `theoimmanuel/MauMakan` (`be/` dan `fe/`) · Letakkan di `docs/milestone-ai.md`

Pasangan file ini: `docs/penyesuaian-fe-be.md` (perubahan yang harus dilakukan di Milestone Backend M0–M10 dan Frontend F0–F10). Versi ini sudah diselaraskan dengan kedua milestone tersebut.

---

## 1. Perkenalan

**MauMakan** adalah aplikasi web rekomendasi tempat makan berdasarkan **budget, mood/selera, dan lokasi** untuk wilayah DIY (Kota Yogyakarta, Sleman termasuk Godean, Bantul, dan sekitarnya). Pengguna memilih chip atau menulis kalimat bebas, lalu aplikasi mengembalikan **5 tempat yang paling cocok**.

- Tim: Pelipur Junpro-Senpro (Juan: PM/Cloud, Amelia: SE/AI, Theo: UI/UX), Senior Project DTETI UGM.
- Stack: backend Node.js 22 (HTTP polos, tanpa framework) + PostgreSQL 16; frontend React 19 + Vite + Tailwind 4.
- Data tempat: impor sekali dari OpenStreetMap (atribusi OSM wajib), diperkaya CSV. Tanpa billing, tanpa Google Places API.

## 2. Yang sedang dikerjakan

Modul AI yang mencocokkan **maksud kalimat pengguna** dengan **deskripsi tiap tempat makan** memakai **model embedding**. Pengguna menulis "yang anget-anget pas hujan", dan sistem menemukan soto atau wedang walaupun kata "soto" tidak ada di kalimat.

## 3. Keputusan

| Topik | Keputusan |
|---|---|
| Model AI | Satu model **embedding pra-latih**, **tanpa training sendiri** |
| Tugas model | Teks menjadi vektor, lalu mengukur kemiripan permintaan dengan tempat |
| Angka (budget, radius) | Diambil **regex**, bukan model |
| Syarat keras | Filter SQL: radius, dan harga bila harganya diketahui |
| Pengambil keputusan | **Skor berbobot** (kemiripan makna adalah komponen terbesar) |
| Chip di aplikasi | **Tipe makanan** (Makanan berat, Cemilan, Minuman, Dessert) dan **mood rasa** (Pedas, Manis, Gurih, Berkuah, Segar, Crispy). Daftar ini mengikuti desain frontend |
| Suasana (santai, nongkrong, dan sejenisnya) | Bukan chip. Masuk ke deskripsi tempat dan ditangkap embedding dari teks bebas |
| Personalisasi | Tidak ada per pengguna. Like/Skip hanya untuk evaluasi dan penyetelan bobot |
| Output | Daftar tempat: Top 5 + alternatif + Surprise Me. **Tanpa alasan** |
| BERT klasifikasi | Tidak dipakai. Opsi cadangan bila embedding gagal pada uji bahasa Jogja |

## 4. Alur

```
OFFLINE (sekali, dan saat data tempat berubah)
  OSM + CSV enrichment → susun teks deskripsi → embedding "passage" → places.embedding

ONLINE (tiap permintaan, di recommendation.service.js)
  sesi (chip + teks bebas + lokasi)
    → regex: budget_max, radius_km, kata dikecualikan ("jangan pedas")   [ai/queryParser]
    → filter SQL: radius dan harga                                      [place.repository]
    → embedding "query" → kemiripan dengan kandidat                     [ai/embedding, ai/similarity]
    → skor = w1·budget + w2·jarak + w3·kemiripan + w4·rating + w5·chip  [ai/scoring]
    → urutkan: Top 5 + alternatif, Surprise Me                          [ai/ranking]
    → simpan ke recommendation_items → respons ke frontend
```

## 5. Keterkaitan dengan milestone Backend dan Frontend

| Milestone AI | Backend | Frontend |
|---|---|---|
| A0 Fondasi AI | M0 (env dan config) | - |
| A1 Skema database | M1 (migrasi), M3 (kolom sesi) | - |
| A2 Deskripsi tempat | M4 revisi (data OSM), M1 (`foods`, `food_places`) | - |
| A3 Embedding tempat | M4 revisi | - |
| A4 Memahami permintaan | M3 (validator, sesi) | F4 (kolom teks bebas, slider) |
| A5 Skor dan rekomendasi | **menggantikan M5** | F5 (kartu hasil) |
| A6 Evaluasi dan penyetelan | M9 (pengujian) | - |
| A7 Integrasi API | M5, M6, M7 revisi | F5, F6, F9 |
| A8 Dokumentasi | M9 (OpenAPI, README) | F10 (atribusi OSM) |

Dibatalkan karena keputusan baru: `ai/reason.js` (alasan), `ai/personalization.js`, tabel `user_taste_profiles`, `ai/speechParser.js` (M8 dilewati), dan `clients/googlePlaces.client.js`.

---

## 6. Aturan kerja (untuk Claude Code)

1. Baca seluruh file ini dan `docs/penyesuaian-fe-be.md`. **Cek repo dulu**: item yang sudah ada dicentang dan dilewati, bukan dibuat ulang.
2. Kerjakan **satu milestone per sesi**. Berhenti setelah "Selesai jika" terpenuhi, lalu laporkan hasilnya.
3. **Jangan menambah atau memindahkan folder** di `be/` dan `fe/`. Hanya tambah file di folder yang sudah ada.
4. Ikuti aturan layer backend: `routes → controllers → services → repositories / clients / ai`. Controller tidak menulis SQL. Repository tidak berisi aturan bisnis. **Folder `ai/` berisi fungsi murni tanpa akses DB.**
5. Nama file mengikuti backend: camelCase (`queryParser.js`), dan `<nama>.<peran>.js` untuk service, repository, controller, validator.
6. Env hanya dibaca di `config/env.js`. Error dilempar sebagai `HttpError`. Satu perubahan skema = satu file migrasi baru bernomor urut; migrasi lama tidak diedit.
7. Jangan menambah dependensi selain yang tertulis di milestone tanpa bertanya.
8. Jangan memakai layanan berbayar atau Google Places. Atribusi OSM dipertahankan.
9. **Jangan mengarang data tempat** (menu, harga, rating). Bila tidak diketahui, kosongkan.
10. Jangan mencatat teks bebas pengguna ke log.
11. Jalankan `lint` dan `test` sebelum commit. Satu commit per milestone, mis. `feat(ai): A3 embedding tempat`.
12. Centang item di file ini setelah selesai.

## 7. File AI di dalam struktur yang ada

```
be/
├── src/
│   ├── ai/                         # fungsi murni, tanpa akses DB
│   │   ├── embedding.js            # muat model, embedText()
│   │   ├── placeText.js            # susun teks deskripsi tempat
│   │   ├── queryParser.js          # regex budget/radius/negasi + gabung chip
│   │   ├── similarity.js           # cosine, normalisasi min-max
│   │   ├── scoring.js              # skor berbobot
│   │   └── ranking.js              # Top 5, alternatif, pilihan Surprise Me
│   ├── services/recommendation.service.js      # orkestrasi (sudah direncanakan di M5)
│   ├── repositories/place.repository.js        # kandidat, simpan embedding
│   ├── repositories/recommendation.repository.js
│   ├── validators/preference.validator.js
│   └── config/
│       ├── tags.js                 # daftar tag chip (sama dengan fe/src/constants/)
│       └── aiWeights.json          # bobot w1–w5
├── seeds/                          # import-osm-places.js, import-enrichment.js,
│                                   # build-place-embeddings.js, check-embedding.js
├── migrations/
├── test/                           # unit/, integration/, aiEvalSet.json, aiEval.js, aiReport.js
└── docs/                           # ai-evaluation.md, openapi.yaml
```

## 8. Istilah singkat

- **Embedding:** teks diubah menjadi deretan angka (vektor, mis. 384 angka) yang mewakili maknanya.
- **Cosine similarity:** kedekatan dua vektor, 0 sampai 1. Makin besar, makin mirip.
- **hit@5:** persentase permintaan uji yang punya minimal satu tempat benar di Top 5.
- **MRR:** rata-rata 1/peringkat tempat benar pertama. Makin tinggi, makin baik.

## 9. Daftar milestone

| Milestone | Tujuan | Prasyarat | Status awal |
|---|---|---|---|
| A0 Fondasi AI | Model embedding bisa dipanggil dari Node | M0 | Belum |
| A1 Skema database | Kolom embedding, tag, harga, dan hasil rekomendasi | M1, M3 | Belum |
| A2 Deskripsi tempat | Teks deskripsi dan enrichment tiap tempat | M4 revisi (impor OSM) | Belum |
| A3 Embedding tempat | Vektor semua tempat tersimpan | A0, A1, A2 | Belum |
| A4 Memahami permintaan | Regex dan embedding permintaan | A0, M3 | Belum |
| A5 Skor dan rekomendasi | Top 5 + alternatif + Surprise Me (menggantikan M5) | A3, A4 | Belum |
| A6 Evaluasi dan penyetelan | hit@5, pilih model, setel bobot | A5 | Belum |
| A7 Integrasi API | Kontrak API ke frontend, Like/Skip, metrik | A5, M6 | Belum |
| A8 Dokumentasi | README, OpenAPI, bahan laporan | A6, A7 | Belum |

Status awal adalah perkiraan. Cek repo saat mengerjakan.

---

## A0. Fondasi AI

Tujuan: model embedding bisa dipanggil dari Node dan hasilnya masuk akal.

- [x] Cek prasyarat: M0 selesai dan `config/env.js` sudah ada
- [x] Buat file kosong di `src/ai/` sesuai bagian 7
- [x] Pasang satu dependensi untuk menjalankan model ONNX di Node (`@huggingface/transformers`; cek nama dan versi terbaru)
- [x] `config/env.js` memvalidasi `EMBEDDING_MODEL` (awal: `Xenova/multilingual-e5-small`), `EMBEDDING_DIM`, `MODEL_CACHE_DIR`, `AI_ENABLED`. Perbarui `.env.example`
- [x] `ai/embedding.js`: `loadModel()` (sekali, lazy) dan `embedText(text, { type: 'query' | 'passage' })` yang mengembalikan vektor ternormalisasi
- [x] Model keluarga e5 butuh awalan `query: ` dan `passage: `. Tambahkan otomatis sesuai `type`
- [x] `seeds/check-embedding.js`: cetak dimensi vektor dan kemiripan beberapa pasang kalimat

**Selesai jika:** skrip cek menampilkan dimensi yang benar, dan "yang anget-anget pas hujan" lebih mirip "soto ayam kuah hangat" daripada "burger goreng renyah".

## A1. Skema database

Tujuan: tempat menyimpan tag, harga, vektor, dan hasil rekomendasi. Detail kolom ada di `penyesuaian-fe-be.md` bagian 5.

- [x] Cek dulu kolom yang sudah ada di `places`, `sessions`, dan `recommendation_items` (jangan buat kolom ganda)
- [x] `places`: `food_types TEXT[]`, `mood_tags TEXT[]`, `price_min`, `price_max` (rupiah per orang, boleh kosong), `menu_utama`, `suasana`, `cocok_untuk`, `description_text`
- [x] `places`: `embedding REAL[]`, `embedding_model TEXT`, `embedding_updated_at TIMESTAMPTZ`
- [x] `sessions` (bila belum dikerjakan di M3): `mood TEXT[]`, `radius_km`, `query_text`, `mode` (`search` / `surprise`), `budget_max` boleh kosong
- [x] `recommendation_items`: `session_id`, `place_id`, `rank`, `role` (`top` / `alt` / `surprise`), `score`, `score_breakdown JSONB`, `action`. **Tanpa kolom alasan, dan merujuk `place_id`, bukan `google_place_id`**
- [x] Bila migrasi `recommendation_items` sudah ada, ubah lewat migrasi baru. Migrasi lama tidak diedit
- [x] Repository: ambil kandidat beserta embedding, simpan embedding, simpan dan baca `recommendation_items`
- [x] Perbarui `erd/`

Vektor disimpan sebagai `REAL[]` dan kemiripan dihitung di Node. Untuk beberapa ribu tempat itu cukup. `pgvector` hanya dipertimbangkan bila data jauh lebih besar.

**Selesai jika:** migrasi berjalan di DB bersih dan DB yang sudah ada tanpa error, dan fungsi repository lulus tes integrasi.

## A2. Deskripsi tempat

Tujuan: setiap tempat punya teks yang menggambarkan menu dan suasananya. **Kualitas AI sangat bergantung pada langkah ini.**

- [x] `config/tags.js`: daftar tag sama persis dengan chip frontend
  - tipe makanan: `makanan_berat`, `cemilan`, `minuman`, `dessert`
  - mood rasa: `pedas`, `manis`, `gurih`, `berkuah`, `segar`, `crispy`
- [x] Pastikan daftar identik dengan `fe/src/constants/` (cek manual atau dengan tes)
- [x] `ai/placeText.js`: `buildPlaceText(place, menus)` menyusun teks, contoh:
  `Warung Soto Pak Dhe. Warung makan di Godean, Sleman. Makanan berat: soto ayam, nasi. Rasa: gurih, berkuah. Suasana: sederhana, tenang, cocok untuk makan santai. Harga sekitar Rp 12.000 sampai Rp 20.000.`
- [x] Menu per tempat diambil dari `food_places` bila ada (nama makanan dan harga), selain dari kolom CSV
- [x] Kolom CSV enrichment: `external_id, food_types, mood_tags, price_min, price_max, menu_utama, suasana, cocok_untuk`. Validasi isi `food_types` dan `mood_tags` terhadap `config/tags.js`
- [x] Perbarui `seeds/import-enrichment.js` agar membaca kolom di atas
- [ ] (tugas tim: isi CSV) Dahulukan 300–500 tempat paling ramai (sekitar kampus, Kaliurang, Godean, Bantul kota, Malioboro)
- [ ] Draft isi dengan bantuan LLM dari nama, kategori, dan cuisine, lalu **dicek manual oleh tim**. Bila tidak tahu, kosongkan
- [x] Tempat tanpa enrichment tetap punya teks dasar (nama, kategori, cuisine, area dari OSM)
- [x] Laporan jumlah tempat: teks dasar vs diperkaya

**Selesai jika:** minimal 300 tempat punya deskripsi diperkaya, `buildPlaceText` punya unit test, dan nilai tag di CSV semuanya lolos validasi.

## A3. Embedding tempat (offline)

Tujuan: semua tempat punya vektor.

- [x] `seeds/build-place-embeddings.js`: proses per batch (mis. 32), awalan `passage: `, simpan ke `places.embedding` dan `embedding_model`
- [x] Opsi `--force` (hitung ulang semua) dan `--model` (nama model)
- [x] Lewati tempat yang sudah punya embedding dari model yang sama
- [x] Script npm `embed:places`
- [x] Tampilkan progres dan total waktu
- [x] Saat permintaan masuk, abaikan vektor yang `embedding_model`-nya berbeda dengan model aktif

**Selesai jika:** semua tempat ber-teks punya embedding, `embedding_model` seragam, dan dimensi sesuai `EMBEDDING_DIM`.

## A4. Memahami permintaan

Tujuan: mengubah sesi pengguna menjadi query terstruktur dan vektor. Masukan berasal dari `POST /sessions` (M3): `budget_max`, `food_type`, `mood[]`, `query_text`, `radius_km`, lokasi.

- [x] `validators/preference.validator.js`: `query_text` di-trim dan maksimal 200 karakter, `mood` dan `food_type` dari `config/tags.js`
- [x] `ai/queryParser.js`: ambil `budget_max` dari teks ("25rb", "25k", "25 ribu", "Rp25.000", "maks 30rb")
- [x] Ambil `radius_km` dari teks ("2 km", "500 m", "dekat" = 1 km, bisa diatur)
- [x] Ambil kata dikecualikan setelah "jangan", "tanpa", "gak pake", "nggak mau"
- [x] Bersihkan teks: hapus frasa budget, radius, dan negasi sebelum di-embed
- [x] Gabung dengan chip: **chip menang bila bentrok**. Slider budget dan radius yang tidak disentuh dikirim frontend sebagai `null`, sehingga angka dari teks bisa dipakai
- [x] Bangun `query_text` akhir: teks bersih + frasa dari chip (mis. "makanan berat, rasa pedas dan berkuah")
- [x] `embedQuery()` memakai awalan `query: `
- [x] Unit test minimal 15 kalimat, termasuk kasus hanya chip dan chip bentrok dengan teks

Contoh yang harus lulus:

| Input | budget_max | radius_km | exclude | Teks untuk embedding |
|---|---|---|---|---|
| capek habis kuliah, pengen yang kuah hangat, di bawah 25rb | 25000 | - | - | capek habis kuliah, pengen yang kuah hangat |
| tempat adem buat ngerjain tugas, jangan pedas | - | - | pedas | tempat adem buat ngerjain tugas |
| makan malam 2 km dari sini maks 40 ribu | 40000 | 2 | - | makan malam |
| (teks kosong, chip: Berkuah + Gurih, Makanan berat) | - | - | - | makanan berat, rasa berkuah dan gurih |

**Selesai jika:** semua unit test lulus dan `embedQuery()` mengembalikan vektor berdimensi benar.

## A5. Skor dan rekomendasi (menggantikan M5)

Tujuan: dari sesi menjadi Top 5, alternatif, dan Surprise Me. Orkestrasi berada di `services/recommendation.service.js`. File di `ai/` hanya fungsi murni.

- [x] `place.repository.js`: `findCandidates({ lat, lng, radius_km, budget_cap })` memakai bounding box lalu Haversine dari `utils/geo.js`
- [x] Filter harga: bila `budget_max` ada, ambil tempat dengan `price_min ≤ budget_max × 1,3`. **Tempat tanpa data harga tetap ikut**, dengan skor budget netral
- [x] Buang kandidat yang teks atau tag-nya memuat kata dikecualikan
- [x] `ai/similarity.js`: cosine (dot product pada vektor ternormalisasi) dan normalisasi min-max antar kandidat. Kemiripan mentah cenderung sempit (sekitar 0,6–0,8), jadi **harus dinormalisasi**
- [x] `ai/scoring.js`: skor 0–100 = w1·budget + w2·jarak + w3·kemiripan + w4·rating + w5·chip
  - budget: 1,0 bila `price_min ≤ budget_max`, turun linear sampai 0 di budget × 1,3, dan 0,5 bila harga tidak diketahui
  - jarak: 1 − jarak/radius
  - chip: rata-rata kecocokan tipe makanan dan bagian mood yang cocok. Tag tempat kosong dihitung netral (0,5), tidak dihukum
  - rating: bobot 0 bila datanya belum ada
- [x] `config/aiWeights.json`, bobot awal: w3 kemiripan 0,45 · w2 jarak 0,20 · w5 chip 0,20 · w1 budget 0,15 · w4 rating 0 (disetel di A6)
- [x] `ai/ranking.js`: urutkan, ambil 20 teratas (peringkat 1–5 = `top`, 6–20 = `alt`). Alternatif divariasikan agar tidak lebih dari 2 berturut-turut bertipe makanan sama
- [x] **Surprise Me:** `pickSurprise()` tanpa embedding. Dengan lokasi: acak berbobot 1/(1+jarak). Tanpa lokasi: acak dari tempat yang sudah diperkaya
- [x] Cadangan: kandidat < 5 → longgarkan radius × 1,5 dan budget + 20% bertahap (maks 3 kali), tandai `relaxed: true`. Embedding gagal → w3 = 0, bobot lain dinormalisasi ulang
- [x] `recommendation.repository.js`: simpan 20 item per sesi beserta `score_breakdown`
- [x] Unit test `scoring`, `similarity`, `ranking`, dan tes cadangan (paksa embedding melempar error)

**Selesai jika:** service mengembalikan 5 tempat + alternatif dari DB nyata, Surprise Me berjalan tanpa preferensi, dan tes cadangan lulus.

## A6. Evaluasi dan penyetelan

Tujuan: membuktikan AI bekerja dan memilih model serta bobot berdasarkan angka. **Ini bahan utama penilaian komponen AI.**

- [ ] `test/aiEvalSet.json`: 40 permintaan uji dengan bentuk yang sama seperti input frontend (teks bebas, kombinasi chip, teks + chip, hanya chip, bahasa gaul, negasi), masing-masing dengan `relevant_place_ids` (1–5 tempat). **Dinilai manual oleh minimal 2 anggota tim**
- [ ] `test/aiEval.js` dengan opsi `--model` dan `--weights`: hitung hit@5, MRR, dan rata-rata waktu respons. Embedding tempat dihitung di memori, tidak menimpa DB
- [ ] **Baseline:** pencocokan tag/kata kunci saja (w3 = 0), sebagai pembanding
- [ ] Bandingkan 2–3 model embedding (mis. `multilingual-e5-small`, `multilingual-e5-base`, `paraphrase-multilingual-MiniLM-L12-v2`) pada kualitas, kecepatan, dan ukuran
- [ ] Setel bobot w1–w5 dengan grid sederhana (langkah 0,05). Setel pada 70% set uji, cek pada 30% sisanya
- [ ] Catat permintaan yang gagal dan penyebabnya (deskripsi tempat kurang, negasi, bahasa gaul)
- [ ] Simpan tabel hasil di `docs/ai-evaluation.md`
- [ ] Tetapkan model dan bobot final di `config`

**Selesai jika:** tabel baseline vs tiap model (hit@5, MRR, waktu) tersimpan, model dan bobot final terpilih, dan hasil embedding lebih baik dari baseline. Target hit@5 ditetapkan tim setelah baseline terukur (usulan awal: ≥ 0,70).

## A7. Integrasi API

Tujuan: frontend memakai hasil AI. Kontrak lengkap ada di `docs/penyesuaian-fe-be.md` bagian 4.

- [x] `POST /recommendations`: Top 5 + alternatif + `understood` (budget, radius, kata dikecualikan yang terbaca) + `relaxed`
- [x] `POST /recommendations/more`: 5 item berikutnya dari daftar yang sudah tersimpan, tanpa menghitung ulang
- [x] `POST /recommendations/surprise`: satu tempat, lokasi opsional
- [x] Setiap item memuat `item_id`, `match_percent` (dari skor backend), `maps_url`, jarak, harga, tag, dan menu lokal bila ada. **Tanpa alasan**
- [x] Rate limit `/recommendations*` lebih ketat dari endpoint biasa
- [x] Muat model saat server start (warm-up). Tampilkan status model di `GET /health`
- [x] Like/Skip (M6) merujuk `item_id`
- [ ] `test/aiReport.js`: hitung % Like di Top 5 dari data swipes (metrik di M7) — sementara memakai `npm run metrics` (`src/db/metrics.js`)
- [x] Tes integrasi dari sesi sampai respons, dengan model embedding di-stub

**Selesai jika:** dari frontend atau `curl`, teks bebas menghasilkan 5 + alternatif, "more" dan Surprise Me berjalan, tes integrasi lulus, dan waktu respons wajar setelah model hangat (usulan < 2 detik).

## A8. Dokumentasi dan bahan laporan

- [x] `docs/openapi.yaml`: tiga endpoint rekomendasi dan skema item
- [x] `be/README.md` bagian AI: alur, cara menjalankan A3 dan A6, variabel env
- [x] Atribusi OpenStreetMap contributors tampil di frontend (F10) dan tercantum di README
- [ ] Catatan keputusan: alasan memilih embedding, model terpilih, hasil evaluasi
- [ ] Bahan presentasi: tabel baseline vs embedding, 3 contoh berhasil, 3 contoh gagal, keterbatasan
- [ ] Rencana lanjutan: fine-tune embedding dari Like/Skip, `pgvector`, sumber rating

**Selesai jika:** orang di luar tim bisa menjalankan seluruh alur AI hanya dengan membaca README.

---

## 10. Risiko dan keputusan terbuka

| Risiko | Penanganan |
|---|---|
| Bahasa gaul Jogja kurang dikenali model | Uji di A6, bandingkan beberapa model |
| Negasi lemah ("jangan pedas") | Aturan pengecualian di A4 |
| Deskripsi tempat kosong atau karangan | A2: isi manual, jangan mengarang data |
| Harga hampir tidak ada di OSM | Tempat tanpa harga tetap ikut dengan skor netral |
| Rating belum punya sumber | w4 = 0 dulu. Isi dari CSV atau dari Like/Skip nanti |
| Latensi permintaan pertama | Warm-up model saat server start |
| Ukuran model di server Azure departemen | Pilih model kecil. Modul Senior Project menyebut produk akhir di-deploy di Azure, sedangkan M10 saat ini dilewati: cek ulang |
| Penilai bertanya kontribusi AI | A6: baseline, perbandingan model, set uji, penyetelan bobot |

## 11. Contoh prompt untuk Claude Code

```
Baca docs/milestone-ai.md dan docs/penyesuaian-fe-be.md. Cek repo untuk melihat bagian
mana dari milestone A0 yang sudah ada. Kerjakan hanya milestone A0 sesuai aturan kerja
di bagian 6, centang item yang selesai, lalu laporkan hasilnya.
```
