-- A1/M5: hasil rekomendasi merujuk places.id (bukan Google Place ID), tanpa alasan dan tanpa tag profil selera.
--   role     : top (peringkat 1–5) | alt (6–20) | surprise (Surprise Me)
--   shown_at : kapan item dikirim ke frontend; POST /recommendations/more mengambil yang belum dikirim
ALTER TABLE recommendation_items ADD COLUMN place_id UUID REFERENCES places(id) ON DELETE CASCADE;
UPDATE recommendation_items ri SET place_id = p.id FROM places p WHERE p.google_place_id = ri.google_place_id;
DELETE FROM recommendation_items WHERE place_id IS NULL;
ALTER TABLE recommendation_items ALTER COLUMN place_id SET NOT NULL;
ALTER TABLE recommendation_items ALTER COLUMN google_place_id DROP NOT NULL;

ALTER TABLE recommendation_items ADD COLUMN role VARCHAR(10) NOT NULL DEFAULT 'alt' CHECK (role IN ('top', 'alt', 'surprise'));
UPDATE recommendation_items SET role = 'top' WHERE rank <= 5;
ALTER TABLE recommendation_items ALTER COLUMN role DROP DEFAULT;

-- Hasil lama sudah seluruhnya dikirim ke frontend.
ALTER TABLE recommendation_items ADD COLUMN shown_at TIMESTAMPTZ;
UPDATE recommendation_items SET shown_at = created_at;

ALTER TABLE recommendation_items DROP COLUMN reason;
ALTER TABLE recommendation_items DROP COLUMN tags;
CREATE UNIQUE INDEX recommendation_items_session_place_unique ON recommendation_items (session_id, place_id);
CREATE INDEX recommendation_items_place ON recommendation_items (place_id);
