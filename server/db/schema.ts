export const SQLITE_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    phone TEXT,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('peternak', 'dokter_hewan', 'admin')),
    is_premium INTEGER NOT NULL DEFAULT 0 CHECK (is_premium IN (0, 1)),
    farm_location TEXT DEFAULT 'Desa Sumbermakmur, Jawa',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS cows (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    breed TEXT NOT NULL,
    age_months INTEGER NOT NULL CHECK (age_months >= 0),
    photo_url TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS scans (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    cow_id TEXT NOT NULL REFERENCES cows(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('pending', 'done')),
    level TEXT CHECK (level IN ('hijau', 'kuning', 'merah')),
    label TEXT CHECK (label IN ('pmk', 'lsd', 'mastitis', 'normal', 'tidak_jelas')),
    confidence REAL,
    advice TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS scan_photos (
    id TEXT PRIMARY KEY,
    scan_id TEXT NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    body_part TEXT NOT NULL CHECK (body_part IN ('kulit', 'mulut', 'kuku', 'ambing')),
    file_key TEXT NOT NULL,
    mime TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS referrals (
    id TEXT PRIMARY KEY,
    scan_id TEXT UNIQUE NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    farmer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'corrected')),
    consent INTEGER NOT NULL CHECK (consent IN (0, 1)),
    lat REAL,
    lng REAL,
    location_note TEXT,
    reviewed_by TEXT REFERENCES users(id),
    reviewed_at TEXT,
    final_level TEXT CHECK (final_level IN ('hijau', 'kuning', 'merah')),
    final_label TEXT CHECK (final_label IN ('pmk', 'lsd', 'mastitis', 'normal', 'tidak_jelas')),
    vet_note TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS labeled_samples (
    id TEXT PRIMARY KEY,
    referral_id TEXT UNIQUE NOT NULL REFERENCES referrals(id) ON DELETE CASCADE,
    scan_id TEXT NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    vet_id TEXT NOT NULL REFERENCES users(id),
    ai_level TEXT NOT NULL CHECK (ai_level IN ('hijau', 'kuning', 'merah')),
    ai_label TEXT NOT NULL CHECK (ai_label IN ('pmk', 'lsd', 'mastitis', 'normal', 'tidak_jelas')),
    final_level TEXT NOT NULL CHECK (final_level IN ('hijau', 'kuning', 'merah')),
    final_label TEXT NOT NULL CHECK (final_label IN ('pmk', 'lsd', 'mastitis', 'normal', 'tidak_jelas')),
    corrected INTEGER NOT NULL CHECK (corrected IN (0, 1)),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS vaccinations (
    id TEXT PRIMARY KEY,
    cow_id TEXT NOT NULL REFERENCES cows(id) ON DELETE CASCADE,
    vaccine_name TEXT NOT NULL,
    due_date TEXT NOT NULL,
    done_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_cows_owner ON cows(owner_id);
  CREATE INDEX IF NOT EXISTS idx_scans_user_created ON scans(user_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_scans_cow ON scans(cow_id);
  CREATE INDEX IF NOT EXISTS idx_referrals_status ON referrals(status);
  CREATE INDEX IF NOT EXISTS idx_vaccinations_cow ON vaccinations(cow_id, due_date);
`;

export const POSTGRES_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    phone TEXT,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('peternak', 'dokter_hewan', 'admin')),
    is_premium INTEGER NOT NULL DEFAULT 0 CHECK (is_premium IN (0, 1)),
    farm_location TEXT DEFAULT 'Desa Sumbermakmur, Jawa',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS cows (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    breed TEXT NOT NULL,
    age_months INTEGER NOT NULL CHECK (age_months >= 0),
    photo_url TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS scans (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    cow_id TEXT NOT NULL REFERENCES cows(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('pending', 'done')),
    level TEXT CHECK (level IN ('hijau', 'kuning', 'merah')),
    label TEXT CHECK (label IN ('pmk', 'lsd', 'mastitis', 'normal', 'tidak_jelas')),
    confidence DOUBLE PRECISION,
    advice TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS scan_photos (
    id TEXT PRIMARY KEY,
    scan_id TEXT NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    body_part TEXT NOT NULL CHECK (body_part IN ('kulit', 'mulut', 'kuku', 'ambing')),
    file_key TEXT NOT NULL,
    mime TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS referrals (
    id TEXT PRIMARY KEY,
    scan_id TEXT UNIQUE NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    farmer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'corrected')),
    consent INTEGER NOT NULL CHECK (consent IN (0, 1)),
    lat DOUBLE PRECISION,
    lng DOUBLE PRECISION,
    location_note TEXT,
    reviewed_by TEXT REFERENCES users(id),
    reviewed_at TEXT,
    final_level TEXT CHECK (final_level IN ('hijau', 'kuning', 'merah')),
    final_label TEXT CHECK (final_label IN ('pmk', 'lsd', 'mastitis', 'normal', 'tidak_jelas')),
    vet_note TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS labeled_samples (
    id TEXT PRIMARY KEY,
    referral_id TEXT UNIQUE NOT NULL REFERENCES referrals(id) ON DELETE CASCADE,
    scan_id TEXT NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    vet_id TEXT NOT NULL REFERENCES users(id),
    ai_level TEXT NOT NULL CHECK (ai_level IN ('hijau', 'kuning', 'merah')),
    ai_label TEXT NOT NULL CHECK (ai_label IN ('pmk', 'lsd', 'mastitis', 'normal', 'tidak_jelas')),
    final_level TEXT NOT NULL CHECK (final_level IN ('hijau', 'kuning', 'merah')),
    final_label TEXT NOT NULL CHECK (final_label IN ('pmk', 'lsd', 'mastitis', 'normal', 'tidak_jelas')),
    corrected INTEGER NOT NULL CHECK (corrected IN (0, 1)),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS vaccinations (
    id TEXT PRIMARY KEY,
    cow_id TEXT NOT NULL REFERENCES cows(id) ON DELETE CASCADE,
    vaccine_name TEXT NOT NULL,
    due_date TEXT NOT NULL,
    done_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_cows_owner ON cows(owner_id);
  CREATE INDEX IF NOT EXISTS idx_scans_user_created ON scans(user_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_scans_cow ON scans(cow_id);
  CREATE INDEX IF NOT EXISTS idx_referrals_status ON referrals(status);
  CREATE INDEX IF NOT EXISTS idx_vaccinations_cow ON vaccinations(cow_id, due_date);
`;
