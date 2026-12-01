-- Katalog makanan awal. Aman dijalankan ulang: makanan dengan nama yang sama
-- (tanpa membedakan huruf besar-kecil) tidak ditambahkan dua kali dan data yang
-- sudah diubah tidak ditimpa. Baris lama yang belum punya food_type (sebelum
-- migrasi 006) diisi food_type dan mood_tags-nya.
--
-- Kosakata tetap (sama dengan src/validators/preference.validator.js):
--   category : nasi, mie, ayam, daging, seafood, berkuah, sayur, jajanan, dessert, minuman
--   food_type: makanan_berat, cemilan, minuman, dessert          (= "Tipe makanan" di frontend)
--   mood_tags: pedas, manis, gurih, berkuah, segar, crispy        (= "Mood" di frontend)
-- Harga dalam Rupiah, perkiraan rentang warung/resto di Yogyakarta.

WITH v(name, category, food_type, mood_tags, price_min, price_max, description) AS (VALUES
  ('Nasi Goreng',          'nasi',    'makanan_berat', ARRAY['gurih'],             15000, 30000, 'Nasi goreng kecap dengan telur dan kerupuk.'),
  ('Nasi Kucing',          'nasi',    'makanan_berat', ARRAY['gurih', 'pedas'],     3000,  8000, 'Nasi porsi kecil dengan sambal dan lauk sederhana khas angkringan.'),
  ('Nasi Padang',          'nasi',    'makanan_berat', ARRAY['pedas', 'gurih'],    18000, 40000, 'Nasi dengan rendang, gulai, atau lauk Padang lain.'),
  ('Nasi Uduk',            'nasi',    'makanan_berat', ARRAY['gurih'],             10000, 22000, 'Nasi santan dengan lauk ayam atau telur.'),
  ('Nasi Gudeg',           'nasi',    'makanan_berat', ARRAY['manis', 'gurih'],    15000, 35000, 'Gudeg nangka muda dengan krecek, telur, dan ayam.'),
  ('Nasi Pecel',           'nasi',    'makanan_berat', ARRAY['pedas', 'segar'],    10000, 18000, 'Sayur rebus dengan sambal kacang.'),
  ('Mie Ayam',             'mie',     'makanan_berat', ARRAY['gurih', 'berkuah'],  10000, 20000, 'Mie dengan topping ayam kecap dan kuah kaldu.'),
  ('Mie Goreng Jawa',      'mie',     'makanan_berat', ARRAY['gurih', 'manis'],    15000, 25000, 'Mie goreng bumbu Jawa dimasak di atas anglo.'),
  ('Mie Pedas Level',      'mie',     'makanan_berat', ARRAY['pedas'],             12000, 25000, 'Mie dengan tingkat kepedasan yang bisa dipilih.'),
  ('Bakmi Godhog',         'mie',     'makanan_berat', ARRAY['berkuah', 'gurih'],  15000, 25000, 'Bakmi rebus berkuah khas Jawa.'),
  ('Ayam Geprek',          'ayam',    'makanan_berat', ARRAY['pedas', 'crispy'],   12000, 25000, 'Ayam goreng tepung yang digeprek dengan sambal bawang.'),
  ('Ayam Bakar',           'ayam',    'makanan_berat', ARRAY['manis', 'gurih'],    18000, 35000, 'Ayam bakar bumbu kecap.'),
  ('Ayam Penyet',          'ayam',    'makanan_berat', ARRAY['pedas', 'gurih'],    15000, 28000, 'Ayam goreng penyet dengan sambal terasi.'),
  ('Sate Ayam',            'ayam',    'makanan_berat', ARRAY['manis', 'gurih'],    15000, 30000, 'Sate ayam bumbu kacang dengan lontong.'),
  ('Rendang',              'daging',  'makanan_berat', ARRAY['pedas', 'gurih'],    20000, 45000, 'Daging sapi dimasak lama dengan santan dan rempah.'),
  ('Sate Klathak',         'daging',  'makanan_berat', ARRAY['gurih'],             25000, 50000, 'Sate kambing khas Imogiri dengan tusuk jeruji besi.'),
  ('Bakso',                'berkuah', 'makanan_berat', ARRAY['berkuah', 'gurih'],  12000, 25000, 'Bakso sapi dengan kuah kaldu dan mie.'),
  ('Soto Ayam',            'berkuah', 'makanan_berat', ARRAY['berkuah', 'segar'],  10000, 20000, 'Soto ayam bening dengan nasi.'),
  ('Rawon',                'berkuah', 'makanan_berat', ARRAY['berkuah', 'gurih'],  18000, 35000, 'Sup daging berkuah hitam kluwek.'),
  ('Sop Buntut',           'berkuah', 'makanan_berat', ARRAY['berkuah', 'gurih'],  35000, 70000, 'Sup buntut sapi dengan sayuran.'),
  ('Tengkleng',            'berkuah', 'makanan_berat', ARRAY['berkuah', 'pedas'],  25000, 45000, 'Tulang kambing berkuah gulai pedas.'),
  ('Seblak',               'berkuah', 'makanan_berat', ARRAY['pedas', 'berkuah'],  10000, 22000, 'Kerupuk basah berkuah pedas kencur.'),
  ('Ikan Bakar',           'seafood', 'makanan_berat', ARRAY['gurih', 'pedas'],    25000, 60000, 'Ikan bakar dengan sambal dan lalapan.'),
  ('Cumi Goreng Tepung',   'seafood', 'makanan_berat', ARRAY['crispy', 'gurih'],   25000, 50000, 'Cumi goreng tepung renyah.'),
  ('Udang Saus Padang',    'seafood', 'makanan_berat', ARRAY['pedas', 'manis'],    35000, 75000, 'Udang dengan saus Padang pedas manis.'),
  ('Gado-Gado',            'sayur',   'makanan_berat', ARRAY['segar', 'gurih'],    12000, 22000, 'Sayuran, tahu, dan lontong dengan saus kacang.'),
  ('Karedok',              'sayur',   'cemilan',       ARRAY['segar', 'pedas'],    10000, 20000, 'Sayuran mentah dengan bumbu kacang kencur.'),
  ('Lotek',                'sayur',   'makanan_berat', ARRAY['pedas', 'segar'],    10000, 18000, 'Sayur rebus dengan bumbu kacang yang diulek.'),
  ('Martabak Telur',       'jajanan', 'cemilan',       ARRAY['gurih', 'crispy'],   20000, 40000, 'Martabak isi telur, daging, dan daun bawang.'),
  ('Cireng',               'jajanan', 'cemilan',       ARRAY['crispy', 'gurih'],    5000, 15000, 'Aci goreng dengan bumbu rujak.'),
  ('Batagor',              'jajanan', 'cemilan',       ARRAY['crispy', 'gurih'],   10000, 20000, 'Bakso tahu goreng dengan saus kacang.'),
  ('Martabak Manis',       'dessert', 'dessert',       ARRAY['manis'],             20000, 50000, 'Terang bulan dengan topping cokelat atau keju.'),
  ('Es Campur',            'dessert', 'dessert',       ARRAY['manis', 'segar'],    10000, 20000, 'Es serut dengan buah, cincau, dan sirup.'),
  ('Klepon',               'dessert', 'dessert',       ARRAY['manis'],              5000, 12000, 'Bola ketan isi gula merah dengan kelapa parut.'),
  ('Es Teh Manis',         'minuman', 'minuman',       ARRAY['manis', 'segar'],     3000,  8000, 'Teh manis dingin.'),
  ('Wedang Uwuh',          'minuman', 'minuman',       ARRAY['segar'],              5000, 12000, 'Minuman rempah hangat khas Imogiri.'),
  ('Kopi Joss',            'minuman', 'minuman',       ARRAY['manis'],              5000, 10000, 'Kopi hitam dengan arang membara khas angkringan.')
),
filled AS (
  UPDATE foods f SET food_type = v.food_type, mood_tags = v.mood_tags
  FROM v
  WHERE lower(f.name) = lower(v.name) AND f.food_type IS NULL
  RETURNING f.id
)
INSERT INTO foods (name, category, food_type, mood_tags, price_min, price_max, description)
SELECT v.name, v.category, v.food_type, v.mood_tags, v.price_min, v.price_max, v.description
FROM v
WHERE NOT EXISTS (SELECT 1 FROM foods f WHERE lower(f.name) = lower(v.name));
