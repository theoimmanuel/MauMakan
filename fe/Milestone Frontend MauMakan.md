# Milestone Frontend MauMakan

Nov 30, 2026 · @amelia ocha

## Acuan desain

Acuan milestone ini adalah dua file prototipe: versi mobile (375 × 760 px) dan versi desktop (minimal 1024 px). Keduanya dibuat menjadi satu aplikasi responsif: layout desktop mulai 1024 px, di bawahnya layout mobile. Milestone backend M8 (speech-to-text) dan M10 (Azure) dilewati, sehingga tidak ada milestone frontend untuk keduanya.

| Aspek | Isi dari desain |
| --- | --- |
| Warna | sambal `#FF5A36` (aksi utama), daun `#1FAA6B` (cocok, sukses), kunyit `#FFC93C` (aksen), krim `#FFF6E9` (latar), kopi `#2B1B17` (teks dan garis) |
| Font | Fredoka untuk judul dan tombol, Plus Jakarta Sans untuk isi |
| Ikon | Tabler Icons |
| Gaya | Garis kopi tebal 2,5-3 px, bayangan keras tanpa blur, sudut membulat (16, 24, 28 px, dan pill) |
| Layar | Masuk/Daftar, Home (preferensi), Loading, Hasil, Riwayat, Favorit, Profil, modal Cocok |
| Mobile | Navigasi bawah (Home, Riwayat, Favorit, Profil), kartu memenuhi layar |
| Desktop | Topbar (Home, Riwayat, Favorit, avatar ke Profil), halaman masuk dua kolom, panel "Daftar pilihan" di samping kartu, grid untuk Riwayat dan Favorit, shortcut ←, →, F |

## Struktur folder (fiks)

Struktur ini final dan dipakai sampai akhir proyek. Milestone hanya mengisi folder yang ada; folder `assets`, `components`, `data`, `lib`, dan `services` dipertahankan dari repo sekarang.

```
fe/
├── public/
├── src/
│   ├── main.jsx
│   ├── App.jsx                # hanya provider dan router
│   ├── index.css              # token desain (@theme) dan font
│   ├── assets/
│   ├── routes/                # daftar route dan ProtectedRoute
│   ├── layouts/               # AppShell, TopBar, BottomNav
│   ├── components/            # komponen UI umum (Button, Chip, Input, Slider, Modal, Toast)
│   ├── features/
│   │   ├── auth/
│   │   ├── preferences/
│   │   ├── recommendation/    # LoadingState, SwipeDeck, FoodCard, UpNextPanel, MatchModal
│   │   ├── history/
│   │   ├── favorites/
│   │   └── profile/
│   ├── hooks/                 # useMediaQuery, useKeyboardShortcuts, useSwipe
│   ├── context/               # AuthContext, ToastContext
│   ├── services/              # apiClient, authApi, sessionApi, recommendationApi, ...
│   ├── constants/             # opsi tipe makanan, mood, batas budget dan radius
│   ├── utils/                 # format rupiah, waktu makan, format jarak
│   ├── lib/                   # supabaseClient.js
│   └── data/                  # mockFoods.js (hanya untuk pengembangan)
├── test/
│   ├── unit/
│   └── e2e/
├── .env.example
├── index.html
├── package.json
└── README.md
```

Isi tiap folder `features/<nama>/`: `<Nama>Page.jsx`, folder `components/` khusus fitur, dan hook `use<Nama>.js`.

## Aturan dan pemetaan file

- Aliran satu arah: halaman fitur → komponen dan hook → `services`. Komponen tidak memanggil `fetch` langsung; semua request lewat `services/apiClient.js`.
- `components/` tidak mengimpor dari `features/`; fitur boleh mengimpor dari `components/`.
- Warna, font, dan radius hanya dari token di `index.css`, tidak menulis kode hex di komponen.
- Satu komponen satu file (PascalCase); hook diawali `use`.
- Opsi tipe makanan dan mood hanya didefinisikan di `constants/`.
- Navigasi memakai React Router, menggantikan perpindahan layar lewat state di `App.jsx`. Ini satu-satunya dependensi baru yang dibutuhkan.

| File sekarang | Lokasi di struktur fiks |
| --- | --- |
| `App.jsx` (semua state dan layar) | Dipecah ke `routes/`, `layouts/`, dan `features/*` |
| `components/AuthPanel.jsx` | `features/auth/` |
| `components/FoodCard.jsx` | `features/recommendation/` |
| `components/BottomTabs.jsx` | `layouts/BottomNav.jsx` |
| `components/ScreenTabs.jsx` | Dihapus jika hanya dipakai sebagai navigasi demo |
| `components/PhoneFrame.jsx` | Dihapus dari aplikasi (bingkai ponsel hanya milik prototipe) |
| `components/Button.jsx`, `Chip.jsx` | Tetap di `components/` |
| `services/authApi.js`, `recommendationApi.js` | Tetap di `services/`, memakai `apiClient.js` |
| `data/mockFoods.js` | Tetap, hanya untuk pengembangan |
| `lib/supabaseClient.js` | Tetap |

## Daftar milestone

Kerjakan berurutan dari F0. Di tiap milestone, centang item yang sudah ada di frontend kamu dan kerjakan sisanya. Status awal adalah perkiraan dari repo per 30 November 2026; cek ulang saat mengerjakan.

| Milestone | Tujuan | Backend terkait | Status awal |
| --- | --- | --- | --- |
| F0 Fondasi dan struktur | Folder, token desain, font, ikon | - | Sebagian: Vite, React 19, Tailwind 4 ada; struktur folder belum |
| F1 Design system | Komponen UI dasar | - | Sebagian: Button, Chip, FoodCard ada |
| F2 Layout dan routing | Navigasi mobile dan desktop | - | Sebagian: BottomTabs dan PhoneFrame ada; navigasi lewat state |
| F3 Autentikasi | Masuk, daftar, guest | M2 | Sebagian: AuthPanel dan authApi ada |
| F4 Preferensi | Budget, tipe, mood, lokasi | M3 | Sebagian: input ada, belum dikirim ke `/sessions` |
| F5 Loading dan hasil | Kartu rekomendasi dari API | M4, M5 | Sebagian: panggilan `/recommendations` dan kartu ada |
| F6 Aksi kartu | Like, Skip, Favorit, Share, modal Cocok | M6 | Sebagian: Like/Skip hanya di state |
| F7 Riwayat dan Favorit | Halaman daftar dari server | M6 | Sebagian: Riwayat dari state |
| F8 Profil | Kartu profil, statistik, keluar | M6 | Belum |
| F9 Personalisasi | Alasan, alternatif, Surprise Me | M7 | Belum |
| F10 Kualitas | Error, aksesibilitas, tes, dokumentasi | M9 | Belum |

## F0. Fondasi dan struktur

Tujuan: semua file berada di folder yang benar dan tampilan dasar mengikuti desain.

- [x] Buat semua folder sesuai struktur fiks (folder kosong diberi `.gitkeep`)
- [x] `index.css`: token warna (sambal, daun, kunyit, krim, kopi), radius, dan bayangan keras lewat `@theme` Tailwind 4
- [x] Muat font Fredoka (500-700) dan Plus Jakarta Sans (400-700)
- [x] Pasang Tabler Icons lewat paket npm, bukan CDN
- [x] `.env.example`: `VITE_API_BASE_URL` dan konfigurasi Supabase (opsional)
- [x] Alias impor `@/` ke `src/`
- [x] Script `dev`, `build`, `lint`, dan `test`

**Selesai jika:** `npm run dev` menampilkan halaman berlatar krim dengan font dan ikon yang benar, serta `npm run build` dan `npm run lint` lulus.

## F1. Design system dan komponen UI

Tujuan: komponen dasar sesuai prototipe, dipakai ulang di semua halaman.

- [x] `Button`: varian sambal, daun, putih, dan ghost (garis putus-putus), lebar penuh opsional, efek tekan
- [x] `Chip`: varian tipe makanan (hijau) dan mood (oranye), keadaan terpilih, animasi goyang
- [x] `Input`: label, kolom, dan pesan error di bawah field
- [x] `Slider`: rentang dengan pegangan kunyit dan label batas bawah-atas
- [x] `Tabs`: pil Masuk/Daftar yang bergeser
- [x] `Tag`, `Avatar`, `Card` (garis 3 px dan bayangan keras)
- [x] `Modal` dan `Toast` dengan `ToastContext`
- [x] `ProgressBar` bermotif garis miring
- [x] `EmptyState`: ikon besar, teks, dan tombol

**Selesai jika:** setiap komponen tampil dengan semua varian dan cocok dengan prototipe HTML saat dibandingkan berdampingan.

## F2. Layout, navigasi, dan routing

Tujuan: perpindahan halaman lewat URL, dengan layout yang menyesuaikan lebar layar.

- [x] React Router dengan rute `/masuk`, `/` (Home, preferensi), `/hasil`, `/riwayat`, `/favorit`, dan `/profil`
- [x] `ProtectedRoute`: tanpa sesi, pengguna diarahkan ke `/masuk`
- [x] `AppShell` memilih layout lewat `useMediaQuery` dengan batas 1024 px
- [x] Desktop: `TopBar` berisi logo, navigasi Home/Riwayat/Favorit dengan badge jumlah favorit, badge waktu makan, dan tombol avatar ke Profil
- [x] Mobile: `BottomNav` Home/Riwayat/Favorit/Profil, disembunyikan di halaman Masuk dan Loading
- [x] Hapus `PhoneFrame` dan navigasi demo dari aplikasi
- [x] Transisi halaman ringan (animasi "pop" seperti prototipe)

**Selesai jika:** pindah halaman lewat URL berfungsi di mobile dan desktop, dan memuat ulang halaman tetap di halaman yang sama.

## F3. Autentikasi

Tujuan: pengguna bisa masuk, daftar, atau lanjut sebagai guest. Terhubung ke backend M2.

- [x] `AuthPage`: desktop dua kolom (hero dan form), mobile satu kolom dengan logo
- [x] Tab Masuk/Daftar dengan pil yang bergeser
- [x] Validasi di klien: email valid, password terisi; saat daftar, nama terisi dan password minimal 8 karakter
- [x] `authApi.js`: register, login, guest, me, dan logout lewat `apiClient.js`
- [x] `AuthContext`: menyimpan user, memulihkan sesi lewat `/auth/me`, token di `sessionStorage`
- [x] Tombol "Lanjut tanpa akun (Guest)"
- [x] Pesan error dari server ditampilkan (kredensial salah, email sudah terdaftar, server tidak terjangkau)
- [x] Logout menghapus token dan kembali ke `/masuk`

Tombol Google/Apple, "Lupa password?", dan "Ingat saya" belum punya backend; lihat bagian keputusan di bawah.

**Selesai jika:** daftar, login, guest, muat ulang halaman, dan logout berjalan terhadap backend.

## F4. Halaman preferensi

Tujuan: pengguna mengisi preferensi dan terkirim ke server. Terhubung ke backend M3.

- [x] Sapaan "Hai {nama}, lagi laper apa?" dan badge waktu makan otomatis (sarapan, makan siang, ngemil sore, makan malam, begadang)
- [x] Slider budget Rp 10.000 sampai Rp 200.000 per 5.000; di batas atas tampil "Rp 200.000+"
- [x] Tipe makanan, pilih satu: Makanan berat, Cemilan, Minuman, Dessert
- [x] Mood, pilih satu atau lebih (minimal satu): Pedas, Manis, Gurih, Berkuah, Segar, Crispy
- [x] Lokasi: input teks, tombol GPS (Geolocation browser dengan status memuat dan penanganan izin ditolak), dan slider radius 1-10 km
- [x] Lokasi wajib untuk "Cari rekomendasi", opsional untuk "Surprise me!"
- [x] Semua opsi diambil dari `constants/`
- [x] Kirim ke `POST /sessions`, lalu pindah ke `/hasil`
- [x] Nilai terakhir diingat selama tab terbuka

**Selesai jika:** preferensi valid tersimpan di server, dan mood kosong atau lokasi kosong menampilkan pesan yang jelas.

## F5. Loading dan hasil rekomendasi

Tujuan: kartu rekomendasi tampil dari data nyata backend. Terhubung ke backend M4 dan M5.

- [x] `LoadingState`: wajan dan ikon yang melompat, bar progres, dan teks langkah ("Mencocokkan mood kamu", "Ngecek isi dompet", "Nyari warung terdekat", "Hampir siap!")
- [x] Loading mengikuti permintaan nyata ke `POST /recommendations`; di prototipe progres memakai timer palsu, di aplikasi bar tidak boleh selesai sebelum respons datang
- [x] `FoodCard`: ikon atau foto, persen "cocok", nama, rentang harga, jarak, tag mood dan tipe, serta "tempat terdekat yang jual"
- [x] `SwipeDeck`: geser kartu dengan pointer, stempel COCOK!/SKIP, ambang geser, dan kartu kedua di belakang
- [x] Titik progres dan penghitung "1/5"
- [x] Desktop: panel `UpNextPanel` ("Daftar pilihan") dan tombol "Ubah preferensi"; mobile: tombol kembali
- [x] Keadaan kosong "Udah semua!" dengan "Acak lagi" dan "Ubah preferensi"
- [x] Keadaan gagal dan hasil kosong, dengan pilihan "Coba lagi" dan "Ubah lokasi"
- [x] Data kartu dari respons API; `mockFoods.js` hanya untuk pengembangan

**Selesai jika:** dari preferensi sampai kartu hasil tampil dari data backend, di desktop dan mobile.

## F6. Aksi kartu: Like/Skip, Favorit, Share, modal Cocok

Tujuan: setiap aksi pada kartu tersimpan di server. Terhubung ke backend M6.

- [x] Tombol Skip, Cocok, Favorit, dan Share di bawah kartu
- [x] Like/Skip memanggil `POST /swipes`, kartu keluar dengan animasi
- [x] Like membuka `MatchModal` ("Cocok banget!", nama makanan, tempat, jarak) dengan confetti, tombol "Lihat rute" (membuka `googleMapsUri`) dan "Lihat lainnya"
- [x] Favorit memanggil `POST /favorites`; jika sudah ada, toast "Sudah ada di favorit"
- [x] Share menyalin tautan dan menampilkan toast
- [x] Shortcut desktop: ← skip, → cocok, F favorit, Esc menutup modal; nonaktif saat fokus di input
- [x] Petunjuk "Geser kartu ke kanan = cocok, ke kiri = skip" di mobile
- [x] Tombol tidak bisa ditekan ganda saat request berjalan

**Selesai jika:** Like, Skip, dan Favorit tersimpan di server dan terlihat di Riwayat dan Favorit setelah halaman dimuat ulang.

## F7. Riwayat dan Favorit

Tujuan: dua halaman daftar yang memuat data dari server. Terhubung ke backend M6.

- [x] Halaman Riwayat dari `GET /history`: grid kartu di desktop, daftar di mobile, menampilkan waktu dan nama tempat
- [x] Halaman Favorit dari `GET /favorites` dengan tombol hapus (`DELETE`)
- [x] Badge jumlah favorit di navigasi
- [x] Keadaan kosong dengan ikon, teks, dan tombol "Cari makanan"
- [x] Keadaan loading dan error saat memuat
- [x] Guest: tampilkan catatan bahwa riwayat hanya berlaku untuk sesi ini

**Selesai jika:** isi kedua halaman sama dengan database setelah muat ulang, dan menghapus favorit langsung memperbarui tampilan.

## F8. Profil

Tujuan: halaman profil dengan statistik dan tombol keluar. Data dari backend M6.

- [x] Kartu profil: avatar inisial dan nama; julukan ("Pecinta pedas level dewa" di prototipe) memakai teks sementara sampai ada profil selera (F9)
- [x] Statistik Dipilih, Favorit, dan Di-skip dari data server
- [x] Menu: Preferensi makanan, Notifikasi, Lokasi default, dan Keluar; Keluar memanggil logout
- [x] Desktop: kartu profil di kiri, statistik dan menu di kanan; mobile: ditumpuk

Notifikasi dan Lokasi default belum punya backend; lihat bagian keputusan di bawah.

**Selesai jika:** angka statistik sesuai data dan "Keluar" mengakhiri sesi.

## F9. Personalisasi, alternatif, dan Surprise Me

Tujuan: hasil dari AI backend tampil di antarmuka. Terhubung ke backend M7.

- [x] Tampilkan alasan rekomendasi (`reason`) di kartu
- [x] Persen "cocok" diambil dari skor backend, bukan dihitung di frontend
- [x] Setelah kartu terakhir, muat alternatif berikutnya dari server tanpa kembali ke Home (menggantikan "Acak lagi" lokal)
- [x] "Surprise me!" sebagai jalur sendiri: tanpa preferensi, lokasi opsional, langsung ke loading
- [x] Julukan profil diambil dari tag teratas profil selera (opsional)
- [x] Hapus semua perhitungan skor lokal (`buildDeck`) dari frontend

**Selesai jika:** urutan hasil berubah setelah beberapa Like/Skip dan Surprise Me berjalan tanpa mengisi preferensi.

## F10. Kualitas: error, aksesibilitas, pengujian, dokumentasi

Tujuan: aplikasi stabil, bisa dipakai semua orang, dan siap didemokan.

- [ ] Error boundary dan halaman 404
- [ ] Sesi kedaluwarsa (401): kembali ke `/masuk` dengan pesan
- [ ] Aksesibilitas: label form, fokus terlihat, `aria-label` pada tombol ikon, kontras teks cukup, dan `prefers-reduced-motion` mematikan animasi
- [ ] Responsif diuji di 375, 768, 1024, dan 1440 px
- [ ] Tes unit: Button, Chip, validasi form, sapaan waktu makan, dan format rupiah
- [ ] Tes alur utama (login, preferensi, hasil, Like, Riwayat) dengan API di-mock
- [ ] `README.md` frontend: cara menjalankan, variabel env, dan struktur folder
- [ ] `npm run build` tanpa peringatan dan tanpa `console.log` tersisa

**Selesai jika:** lint, tes, dan build lulus, serta alur utama dapat didemokan di mobile dan desktop.

## Perbedaan desain dan backend yang perlu diputuskan

Beberapa hal di desain belum punya pasangan di rencana backend. Keputusan di kolom usulan bisa diubah; sebelum milestone terkait dikerjakan, pilih salah satu.

| Di desain | Di backend | Usulan |
| --- | --- | --- |
| Mood bisa lebih dari satu | `sessions.mood` hanya satu nilai (`VARCHAR`) | Ubah ke daftar (`TEXT[]`) lewat migrasi baru di M3 |
| Radius 1-10 km | Tidak ada kolom radius di `sessions` | Tambah kolom `radius_km` lewat migrasi di M3 |
| Kartu berisi nama makanan dan tempat terdekat | Google Places mengembalikan restoran; makanan dari `foods` dan `food_places` | Gabungkan menu lokal per tempat di M4; tanpa menu lokal, kartu menampilkan nama tempat |
| Persen "cocok" dihitung lokal | Skor dihitung di backend (M5) | Pakai skor backend di F9 |
| Masuk dengan Google/Apple, "Lupa password?", "Ingat saya" | Tidak ada endpoint | Sembunyikan sampai backend tersedia |
| "Notifikasi" dan "Lokasi default" di Profil | Tidak ada endpoint | Sembunyikan, atau tampilkan nonaktif dengan "Segera hadir"; "Preferensi makanan" mengarah ke Home |
| Tombol Share | Tidak ada endpoint | Salin `googleMapsUri` tempat ke clipboard |
