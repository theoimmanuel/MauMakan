-- F4: kosakata preferensi mengikuti desain frontend.
--   sessions.food_type : makanan_berat | cemilan | minuman | dessert (pilih satu)
--   sessions.mood      : daftar dari pedas, manis, gurih, berkuah, segar, crispy (bisa lebih dari satu)
--   sessions.radius_km : radius pencarian 1–10 km
-- Nilai sesi lama tetap disimpan apa adanya (mood lama menjadi daftar satu elemen).
ALTER TABLE sessions ALTER COLUMN mood TYPE TEXT[] USING CASE WHEN mood IS NULL THEN NULL ELSE ARRAY[mood] END;
ALTER TABLE sessions ADD COLUMN radius_km SMALLINT CHECK (radius_km BETWEEN 1 AND 10);

-- foods: mood_tag tunggal (pedas/manis/berat/ringan) diganti tipe makanan + daftar mood.
-- Isinya diisi oleh seeds/foods.seed.sql (npm run seed), yang hanya mengisi baris yang masih kosong.
ALTER TABLE foods ADD COLUMN food_type VARCHAR(20) CHECK (food_type IN ('makanan_berat', 'cemilan', 'minuman', 'dessert'));
ALTER TABLE foods ADD COLUMN mood_tags TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE foods DROP COLUMN mood_tag;
