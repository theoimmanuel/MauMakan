-- A1/M1: tag, harga, dan teks enrichment untuk tempat dari OSM (diisi seeds/import-enrichment.js).
-- Semua boleh kosong: data yang tidak diketahui tidak dikarang.
--   food_types       : makanan_berat | cemilan | minuman | dessert          (= chip "Tipe makanan", src/config/tags.js)
--   mood_tags        : pedas | manis | gurih | berkuah | segar | crispy      (= chip "Mood")
--   price_min/max    : perkiraan Rupiah per orang
--   menu_utama, suasana, cocok_untuk : teks bebas dari CSV enrichment
--   description_text : teks deskripsi yang di-embed (disusun src/ai/placeText.js saat npm run embed:places)
ALTER TABLE places ADD COLUMN food_types TEXT[] NOT NULL DEFAULT '{}'
    CHECK (food_types <@ ARRAY['makanan_berat', 'cemilan', 'minuman', 'dessert']::TEXT[]);
ALTER TABLE places ADD COLUMN mood_tags TEXT[] NOT NULL DEFAULT '{}'
    CHECK (mood_tags <@ ARRAY['pedas', 'manis', 'gurih', 'berkuah', 'segar', 'crispy']::TEXT[]);
ALTER TABLE places ADD COLUMN price_min INTEGER CHECK (price_min >= 0);
ALTER TABLE places ADD COLUMN price_max INTEGER CHECK (price_max >= 0);
ALTER TABLE places ADD CONSTRAINT places_price_range_check CHECK (price_min IS NULL OR price_max IS NULL OR price_min <= price_max);
ALTER TABLE places ADD COLUMN menu_utama TEXT;
ALTER TABLE places ADD COLUMN suasana TEXT;
ALTER TABLE places ADD COLUMN cocok_untuk TEXT;
ALTER TABLE places ADD COLUMN description_text TEXT;
-- Kandidat dicari dengan bounding box koordinat (src/repositories/place.repository.js).
CREATE INDEX places_coordinates ON places (latitude, longitude);
