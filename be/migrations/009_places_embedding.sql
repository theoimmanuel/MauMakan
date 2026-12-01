-- A1: vektor embedding tempat (npm run embed:places). Kemiripan dihitung di Node, jadi cukup REAL[].
-- embedding_model dicatat agar vektor dari model lain diabaikan saat permintaan masuk.
ALTER TABLE places ADD COLUMN embedding REAL[];
ALTER TABLE places ADD COLUMN embedding_model TEXT;
ALTER TABLE places ADD COLUMN embedding_updated_at TIMESTAMPTZ;
