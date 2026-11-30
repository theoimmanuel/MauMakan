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
    created_at    TIMESTAMP NOT NULL DEFAULT NOW(),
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
    mood_tag    VARCHAR(100),      -- mis. "pedas", "hangat", "ringan"
    price_min   INTEGER,
    price_max   INTEGER,
    image_url   VARCHAR(255),
    description TEXT,
    created_at  TIMESTAMP NOT NULL DEFAULT NOW()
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
    created_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    source           TEXT, -- migrasi 007: 'osm' untuk data OpenStreetMap
    external_id      TEXT, -- migrasi 007: '<type>/<id>' di sumber
    category         TEXT, -- migrasi 007: amenity OSM
    cuisine          TEXT  -- migrasi 007: tag cuisine OSM apa adanya
);

-- ---------------------------------------------------------
CREATE UNIQUE INDEX places_google_place_id_unique ON places (google_place_id);
CREATE UNIQUE INDEX places_source_external_id_unique ON places (source, external_id); -- migrasi 007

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
    food_type     VARCHAR(100),
    mood          VARCHAR(100),
    location_lat  DOUBLE PRECISION,
    location_lng  DOUBLE PRECISION,
    created_at    TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------
-- SWIPES (hasil swipe skip/like per sesi)
-- ---------------------------------------------------------
CREATE TABLE swipes (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    food_id    UUID REFERENCES foods(id)             ON DELETE CASCADE,
    action     VARCHAR(10) NOT NULL CHECK (action IN ('like', 'skip')),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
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
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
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
    chosen_at  TIMESTAMP NOT NULL DEFAULT NOW(),
    session_id UUID REFERENCES sessions(id)        ON DELETE SET NULL -- migrasi 004
);
CREATE UNIQUE INDEX history_session_place_unique ON history (session_id, place_id)
    WHERE session_id IS NOT NULL AND place_id IS NOT NULL;

-- ---------------------------------------------------------
-- RECOMMENDATION_ITEMS (hasil rekomendasi per sesi, urut skor; migrasi 003)
-- ---------------------------------------------------------
CREATE TABLE recommendation_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id      UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    google_place_id VARCHAR(255) NOT NULL,
    rank            SMALLINT NOT NULL CHECK (rank >= 1),
    score           NUMERIC(5, 2) NOT NULL CHECK (score BETWEEN 0 AND 100),
    score_breakdown JSONB NOT NULL,
    reason          TEXT NOT NULL,
    action          VARCHAR(10) CHECK (action IN ('like', 'skip')), -- NULL sampai ada feedback
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    tags            TEXT[] NOT NULL DEFAULT '{}', -- migrasi 005: tag turunan MauMakan
    UNIQUE (session_id, rank),
    UNIQUE (session_id, google_place_id)
);

-- ---------------------------------------------------------
-- USER_TASTE_PROFILES (bobot selera per tag, dipelajari dari Like/Skip; migrasi 005)
-- ---------------------------------------------------------
CREATE TABLE user_taste_profiles (
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tag        VARCHAR(100) NOT NULL,
    weight     DOUBLE PRECISION NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, tag)
);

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
