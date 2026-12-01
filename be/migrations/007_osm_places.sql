-- Tempat makan dari OpenStreetMap (seeds/import-osm-places.js).
-- Kolom yang sudah ada dipakai ulang: latitude/longitude (koordinat), address (gabungan tag addr:*).
-- google_place_id sudah boleh kosong sejak skema awal; unique index-nya membolehkan banyak NULL.
--   source      : asal data, mis. 'osm' (baris lama dari Google tetap NULL)
--   external_id : id di sumber, untuk OSM '<type>/<id>' (mis. 'node/123456')
--   category    : tag amenity OSM (restaurant, cafe, fast_food, food_court)
--   cuisine     : tag cuisine OSM apa adanya (boleh kosong)
ALTER TABLE places ADD COLUMN source TEXT;
ALTER TABLE places ADD COLUMN external_id TEXT;
ALTER TABLE places ADD COLUMN category TEXT;
ALTER TABLE places ADD COLUMN cuisine TEXT;
CREATE UNIQUE INDEX places_source_external_id_unique ON places (source, external_id);
