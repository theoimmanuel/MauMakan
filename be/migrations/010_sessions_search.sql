-- M3: sesi mengikuti kontrak POST /sessions baru.
--   mode       : search (cari dengan preferensi) | surprise (Surprise Me, tanpa preferensi)
--   query_text : teks bebas "Ceritain maunya apa", maksimal 200 karakter
-- mood (TEXT[]) dan radius_km sudah ada sejak migrasi 006; budget_max memang boleh kosong.
ALTER TABLE sessions ADD COLUMN mode VARCHAR(10) NOT NULL DEFAULT 'search' CHECK (mode IN ('search', 'surprise'));
ALTER TABLE sessions ADD COLUMN query_text TEXT CHECK (char_length(query_text) <= 200);
