-- M5: hasil rekomendasi per sesi preferensi, urut menurut skor.
-- Semua kandidat disimpan (bukan hanya Top 5) agar alternatif berikutnya (M7) bisa diambil tanpa Google.
-- Hanya Google Place ID yang disimpan, sesuai kebijakan Places API.
CREATE TABLE recommendation_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id      UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    google_place_id VARCHAR(255) NOT NULL,
    rank            SMALLINT NOT NULL CHECK (rank >= 1),
    score           NUMERIC(5, 2) NOT NULL CHECK (score BETWEEN 0 AND 100),
    score_breakdown JSONB NOT NULL,
    reason          TEXT NOT NULL,
    action          VARCHAR(10) CHECK (action IN ('like', 'skip')), -- NULL sampai ada feedback (M6)
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (session_id, rank),
    UNIQUE (session_id, google_place_id)
);
