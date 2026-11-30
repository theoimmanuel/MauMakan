-- Katalog makanan awal. Aman dijalankan ulang: makanan dengan nama yang sama
-- (tanpa membedakan huruf besar-kecil) tidak ditambahkan dua kali.
--
-- Kosakata tetap:
--   category: nasi, mie, ayam, daging, seafood, berkuah, sayur, jajanan, dessert, minuman
--   mood_tag: pedas, manis, berat, ringan  (= pilihan "Tipe Makanan" di frontend,
--             sama dengan FOOD_TYPES di src/validators/preference.validator.js)
-- Harga dalam Rupiah, perkiraan rentang warung/resto di Yogyakarta.

INSERT INTO foods (name, category, mood_tag, price_min, price_max, description)
SELECT v.name, v.category, v.mood_tag, v.price_min, v.price_max, v.description
FROM (VALUES
  ('Nasi Goreng',          'nasi',    'berat',  15000, 30000, 'Nasi goreng kecap dengan telur dan kerupuk.'),
  ('Nasi Kucing',          'nasi',    'ringan',  3000,  8000, 'Nasi porsi kecil dengan sambal dan lauk sederhana khas angkringan.'),
  ('Nasi Padang',          'nasi',    'berat',  18000, 40000, 'Nasi dengan rendang, gulai, atau lauk Padang lain.'),
  ('Nasi Uduk',            'nasi',    'berat',  10000, 22000, 'Nasi santan dengan lauk ayam atau telur.'),
  ('Nasi Gudeg',           'nasi',    'manis',  15000, 35000, 'Gudeg nangka muda dengan krecek, telur, dan ayam.'),
  ('Nasi Pecel',           'nasi',    'pedas',  10000, 18000, 'Sayur rebus dengan sambal kacang.'),
  ('Mie Ayam',             'mie',     'berat',  10000, 20000, 'Mie dengan topping ayam kecap dan kuah kaldu.'),
  ('Mie Goreng Jawa',      'mie',     'berat',  15000, 25000, 'Mie goreng bumbu Jawa dimasak di atas anglo.'),
  ('Mie Pedas Level',      'mie',     'pedas',  12000, 25000, 'Mie dengan tingkat kepedasan yang bisa dipilih.'),
  ('Bakmi Godhog',         'mie',     'berat',  15000, 25000, 'Bakmi rebus berkuah khas Jawa.'),
  ('Ayam Geprek',          'ayam',    'pedas',  12000, 25000, 'Ayam goreng tepung yang digeprek dengan sambal bawang.'),
  ('Ayam Bakar',           'ayam',    'manis',  18000, 35000, 'Ayam bakar bumbu kecap.'),
  ('Ayam Penyet',          'ayam',    'pedas',  15000, 28000, 'Ayam goreng penyet dengan sambal terasi.'),
  ('Sate Ayam',            'ayam',    'manis',  15000, 30000, 'Sate ayam bumbu kacang dengan lontong.'),
  ('Rendang',              'daging',  'pedas',  20000, 45000, 'Daging sapi dimasak lama dengan santan dan rempah.'),
  ('Sate Klathak',         'daging',  'berat',  25000, 50000, 'Sate kambing khas Imogiri dengan tusuk jeruji besi.'),
  ('Bakso',                'berkuah', 'berat',  12000, 25000, 'Bakso sapi dengan kuah kaldu dan mie.'),
  ('Soto Ayam',            'berkuah', 'ringan', 10000, 20000, 'Soto ayam bening dengan nasi.'),
  ('Rawon',                'berkuah', 'berat',  18000, 35000, 'Sup daging berkuah hitam kluwek.'),
  ('Sop Buntut',           'berkuah', 'berat',  35000, 70000, 'Sup buntut sapi dengan sayuran.'),
  ('Tengkleng',            'berkuah', 'pedas',  25000, 45000, 'Tulang kambing berkuah gulai pedas.'),
  ('Seblak',               'berkuah', 'pedas',  10000, 22000, 'Kerupuk basah berkuah pedas kencur.'),
  ('Ikan Bakar',           'seafood', 'berat',  25000, 60000, 'Ikan bakar dengan sambal dan lalapan.'),
  ('Cumi Goreng Tepung',   'seafood', 'berat',  25000, 50000, 'Cumi goreng tepung renyah.'),
  ('Udang Saus Padang',    'seafood', 'pedas',  35000, 75000, 'Udang dengan saus Padang pedas manis.'),
  ('Gado-Gado',            'sayur',   'ringan', 12000, 22000, 'Sayuran, tahu, dan lontong dengan saus kacang.'),
  ('Karedok',              'sayur',   'ringan', 10000, 20000, 'Sayuran mentah dengan bumbu kacang kencur.'),
  ('Lotek',                'sayur',   'pedas',  10000, 18000, 'Sayur rebus dengan bumbu kacang yang diulek.'),
  ('Martabak Telur',       'jajanan', 'berat',  20000, 40000, 'Martabak isi telur, daging, dan daun bawang.'),
  ('Cireng',               'jajanan', 'ringan',  5000, 15000, 'Aci goreng dengan bumbu rujak.'),
  ('Batagor',              'jajanan', 'ringan', 10000, 20000, 'Bakso tahu goreng dengan saus kacang.'),
  ('Martabak Manis',       'dessert', 'manis',  20000, 50000, 'Terang bulan dengan topping cokelat atau keju.'),
  ('Es Campur',            'dessert', 'manis',  10000, 20000, 'Es serut dengan buah, cincau, dan sirup.'),
  ('Klepon',               'dessert', 'manis',   5000, 12000, 'Bola ketan isi gula merah dengan kelapa parut.'),
  ('Es Teh Manis',         'minuman', 'manis',   3000,  8000, 'Teh manis dingin.'),
  ('Wedang Uwuh',          'minuman', 'ringan',  5000, 12000, 'Minuman rempah hangat khas Imogiri.'),
  ('Kopi Joss',            'minuman', 'ringan',  5000, 10000, 'Kopi hitam dengan arang membara khas angkringan.')
) AS v(name, category, mood_tag, price_min, price_max, description)
WHERE NOT EXISTS (SELECT 1 FROM foods f WHERE lower(f.name) = lower(v.name));
