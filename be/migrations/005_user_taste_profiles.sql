-- M7: profil selera per user, dipelajari dari Like/Skip.
-- tag contoh: 'taste:pedas', 'category:ayam', 'price:murah'. weight positif = disukai, negatif = dihindari;
-- bobot meluruh seiring waktu sejak updated_at (lihat src/ai/personalization.js).
CREATE TABLE user_taste_profiles (
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tag        VARCHAR(100) NOT NULL,
    weight     DOUBLE PRECISION NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, tag)
);

-- Tag turunan MauMakan per item rekomendasi (dari menu lokal dan kata kunci), bukan konten Google.
-- Dipakai untuk memperbarui profil saat Like/Skip dan untuk memvariasikan alternatif.
ALTER TABLE recommendation_items ADD COLUMN tags TEXT[] NOT NULL DEFAULT '{}';
