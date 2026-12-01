-- =========================================================
-- Skema Database: Mau Makan Apa? (Food Decision App)
-- Dialect: PostgreSQL
-- =========================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto"; -- untuk gen_random_uuid()

-- ---------------------------------------------------------
-- USERS
-- ---------------------------------------------------------
CREATE TABLE users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name          VARCHAR(100),
    email         VARCHAR(150) UNIQUE,
    password_hash VARCHAR(255),
    is_guest      BOOLEAN NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT users_identity_check CHECK (
        (is_guest AND email IS NULL AND password_hash IS NULL)
        OR (NOT is_guest AND email IS NOT NULL AND btrim(email) <> ''
            AND password_hash IS NOT NULL AND btrim(password_hash) <> '')
    )
);

-- Email unik tanpa membedakan huruf besar/kecil.
CREATE UNIQUE INDEX users_email_case_insensitive ON users (lower(email));
CREATE TABLE auth_sessions (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  CHAR(64) NOT NULL UNIQUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at  TIMESTAMPTZ NOT NULL,
    CONSTRAINT auth_sessions_expiry_check CHECK (expires_at > created_at)
);
CREATE INDEX idx_auth_sessions_user_id ON auth_sessions(user_id);
CREATE INDEX idx_auth_sessions_expires_at ON auth_sessions(expires_at);

-- ---------------------------------------------------------
-- FOODS
-- ---------------------------------------------------------
CREATE TABLE foods (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(150) NOT NULL,
    category    VARCHAR(100),      -- mis. "nasi", "mie", "dessert"
    price_min   INTEGER,
    price_max   INTEGER,
    image_url   VARCHAR(255),
    description TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    food_type   VARCHAR(20) CHECK (food_type IN ('makanan_berat', 'cemilan', 'minuman', 'dessert')), -- migrasi 006
    mood_tags   TEXT[] NOT NULL DEFAULT '{}' -- migrasi 006: pedas, manis, gurih, berkuah, segar, crispy
);

-- ---------------------------------------------------------
-- PLACES
-- ---------------------------------------------------------
CREATE TABLE places (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name             VARCHAR(150), -- nullable for Google ID-only records
    address          TEXT,
    latitude         DOUBLE PRECISION,
    longitude        DOUBLE PRECISION,
    google_place_id  VARCHAR(255),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    source           TEXT, -- migrasi 007: 'osm' untuk data OpenStreetMap
    external_id      TEXT, -- migrasi 007: '<type>/<id>' di sumber
    category         TEXT, -- migrasi 007: amenity OSM
    cuisine          TEXT, -- migrasi 007: tag cuisine OSM apa adanya
    -- migrasi 008: enrichment (CSV); kosong bila tidak diketahui
    food_types       TEXT[] NOT NULL DEFAULT '{}'
        CHECK (food_types <@ ARRAY['makanan_berat', 'cemilan', 'minuman', 'dessert']::TEXT[]),
    mood_tags        TEXT[] NOT NULL DEFAULT '{}'
        CHECK (mood_tags <@ ARRAY['pedas', 'manis', 'gurih', 'berkuah', 'segar', 'crispy']::TEXT[]),
    price_min        INTEGER CHECK (price_min >= 0), -- Rupiah per orang
    price_max        INTEGER CHECK (price_max >= 0),
    menu_utama       TEXT,
    suasana          TEXT,
    cocok_untuk      TEXT,
    description_text TEXT, -- teks yang di-embed (src/ai/placeText.js)
    -- migrasi 009: embedding (npm run embed:places)
    embedding            REAL[],
    embedding_model      TEXT,
    embedding_updated_at TIMESTAMPTZ,
    CONSTRAINT places_price_range_check CHECK (price_min IS NULL OR price_max IS NULL OR price_min <= price_max)
);

-- ---------------------------------------------------------
CREATE UNIQUE INDEX places_google_place_id_unique ON places (google_place_id);
CREATE UNIQUE INDEX places_source_external_id_unique ON places (source, external_id); -- migrasi 007
CREATE INDEX places_coordinates ON places (latitude, longitude); -- migrasi 008

-- FOOD_PLACES (junction: makanan tersedia di tempat mana, harga berapa)
-- ---------------------------------------------------------
CREATE TABLE food_places (
    id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    food_id  UUID NOT NULL REFERENCES foods(id)  ON DELETE CASCADE,
    place_id UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
    price    INTEGER,
    UNIQUE (food_id, place_id)
);

-- ---------------------------------------------------------
-- SESSIONS (satu kali input preferensi user)
-- ---------------------------------------------------------
CREATE TABLE sessions (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID REFERENCES users(id) ON DELETE SET NULL, -- nullable utk guest
    budget_min    INTEGER,
    budget_max    INTEGER,
    food_type     VARCHAR(100),     -- makanan_berat | cemilan | minuman | dessert
    mood          TEXT[],           -- migrasi 006: daftar mood (pedas, manis, gurih, berkuah, segar, crispy)
    location_lat  DOUBLE PRECISION,
    location_lng  DOUBLE PRECISION,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    radius_km     SMALLINT CHECK (radius_km BETWEEN 1 AND 10), -- migrasi 006
    mode          VARCHAR(10) NOT NULL DEFAULT 'search' CHECK (mode IN ('search', 'surprise')), -- migrasi 010
    query_text    TEXT CHECK (char_length(query_text) <= 200) -- migrasi 010: teks bebas pengguna
);

-- ---------------------------------------------------------
-- SWIPES (hasil swipe skip/like per sesi)
-- ---------------------------------------------------------
CREATE TABLE swipes (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    food_id    UUID REFERENCES foods(id)             ON DELETE CASCADE,
    action     VARCHAR(10) NOT NULL CHECK (action IN ('like', 'skip')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    place_id   UUID REFERENCES places(id)            ON DELETE CASCADE, -- migrasi 004
    CONSTRAINT swipes_target_check CHECK (food_id IS NOT NULL OR place_id IS NOT NULL)
);
CREATE UNIQUE INDEX swipes_session_place_unique ON swipes (session_id, place_id) WHERE place_id IS NOT NULL;

-- ---------------------------------------------------------
-- FAVORITES
-- ---------------------------------------------------------
CREATE TABLE favorites (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    food_id    UUID REFERENCES foods(id)           ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    place_id   UUID REFERENCES places(id)          ON DELETE CASCADE, -- migrasi 004
    UNIQUE (user_id, food_id),
    CONSTRAINT favorites_target_check CHECK (food_id IS NOT NULL OR place_id IS NOT NULL)
);
CREATE UNIQUE INDEX favorites_user_place_unique ON favorites (user_id, place_id) WHERE place_id IS NOT NULL;

-- ---------------------------------------------------------
-- HISTORY (rekam jejak makanan yang akhirnya dipilih)
-- ---------------------------------------------------------
CREATE TABLE history (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
    food_id    UUID REFERENCES foods(id)           ON DELETE CASCADE,
    place_id   UUID REFERENCES places(id)          ON DELETE SET NULL,
    chosen_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    session_id UUID REFERENCES sessions(id)        ON DELETE SET NULL -- migrasi 004
);
CREATE UNIQUE INDEX history_session_place_unique ON history (session_id, place_id)
    WHERE session_id IS NOT NULL AND place_id IS NOT NULL;

-- ---------------------------------------------------------
-- RECOMMENDATION_ITEMS (hasil rekomendasi per sesi, urut skor; migrasi 003, 011)
-- ---------------------------------------------------------
CREATE TABLE recommendation_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id      UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    google_place_id VARCHAR(255), -- data lama sebelum OSM; baris baru NULL
    rank            SMALLINT NOT NULL CHECK (rank >= 1),
    score           NUMERIC(5, 2) NOT NULL CHECK (score BETWEEN 0 AND 100),
    score_breakdown JSONB NOT NULL,
    action          VARCHAR(10) CHECK (action IN ('like', 'skip')), -- NULL sampai ada feedback
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    place_id        UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE, -- migrasi 011
    role            VARCHAR(10) NOT NULL CHECK (role IN ('top', 'alt', 'surprise')), -- migrasi 011
    shown_at        TIMESTAMPTZ, -- migrasi 011: kapan dikirim ke frontend
    UNIQUE (session_id, rank),
    UNIQUE (session_id, google_place_id)
);
CREATE UNIQUE INDEX recommendation_items_session_place_unique ON recommendation_items (session_id, place_id);
CREATE INDEX recommendation_items_place ON recommendation_items (place_id);

-- ---------------------------------------------------------
-- Index tambahan untuk query yang sering dipakai
-- ---------------------------------------------------------
CREATE INDEX idx_sessions_user_id   ON sessions(user_id);
CREATE INDEX idx_swipes_session_id  ON swipes(session_id);
CREATE INDEX idx_swipes_food_id     ON swipes(food_id);
CREATE INDEX idx_food_places_food   ON food_places(food_id);
CREATE INDEX idx_food_places_place  ON food_places(place_id);
CREATE INDEX idx_favorites_user_id  ON favorites(user_id);
CREATE INDEX idx_history_user_id    ON history(user_id);
