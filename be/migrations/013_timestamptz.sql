-- Ubah seluruh kolom TIMESTAMP bawaan 000_base_schema menjadi TIMESTAMPTZ agar zona waktu konsisten dengan migrasi lain dan node-postgres (pg).
ALTER TABLE users     ALTER COLUMN created_at TYPE TIMESTAMPTZ;
ALTER TABLE foods     ALTER COLUMN created_at TYPE TIMESTAMPTZ;
ALTER TABLE places    ALTER COLUMN created_at TYPE TIMESTAMPTZ;
ALTER TABLE sessions  ALTER COLUMN created_at TYPE TIMESTAMPTZ;
ALTER TABLE swipes    ALTER COLUMN created_at TYPE TIMESTAMPTZ;
ALTER TABLE favorites ALTER COLUMN created_at TYPE TIMESTAMPTZ;
ALTER TABLE history   ALTER COLUMN chosen_at  TYPE TIMESTAMPTZ;
