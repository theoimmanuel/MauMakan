-- M6: Like/Skip, pilihan akhir, dan favorit untuk TEMPAT (places.id ↔ Google Place ID).
-- Skema awal mengaitkan swipes/history/favorites hanya ke foods; sekarang target boleh tempat atau makanan.
ALTER TABLE swipes ALTER COLUMN food_id DROP NOT NULL;
ALTER TABLE swipes ADD COLUMN place_id UUID REFERENCES places(id) ON DELETE CASCADE;
ALTER TABLE swipes ADD CONSTRAINT swipes_target_check CHECK (food_id IS NOT NULL OR place_id IS NOT NULL);
-- Satu Like/Skip per tempat per sesi; mengubah pilihan memperbarui baris yang sama.
CREATE UNIQUE INDEX swipes_session_place_unique ON swipes (session_id, place_id) WHERE place_id IS NOT NULL;

-- history.place_id sudah ada (ON DELETE SET NULL), jadi tidak diberi CHECK target agar penghapusan tempat tetap bisa.
ALTER TABLE history ALTER COLUMN food_id DROP NOT NULL;
ALTER TABLE history ADD COLUMN session_id UUID REFERENCES sessions(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX history_session_place_unique ON history (session_id, place_id)
    WHERE session_id IS NOT NULL AND place_id IS NOT NULL;

ALTER TABLE favorites ALTER COLUMN food_id DROP NOT NULL;
ALTER TABLE favorites ADD COLUMN place_id UUID REFERENCES places(id) ON DELETE CASCADE;
ALTER TABLE favorites ADD CONSTRAINT favorites_target_check CHECK (food_id IS NOT NULL OR place_id IS NOT NULL);
CREATE UNIQUE INDEX favorites_user_place_unique ON favorites (user_id, place_id) WHERE place_id IS NOT NULL;
