-- Smart Livestock — Initial Supabase PostgreSQL Schema
-- Jalankan di Supabase SQL Editor atau via `supabase db push`

CREATE TABLE IF NOT EXISTS public.schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.users (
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

CREATE TABLE IF NOT EXISTS public.cows (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  breed TEXT NOT NULL,
  age_months INTEGER NOT NULL CHECK (age_months >= 0),
  photo_url TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.scans (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  cow_id TEXT NOT NULL REFERENCES public.cows(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending', 'done')),
  level TEXT CHECK (level IN ('hijau', 'kuning', 'merah')),
  label TEXT CHECK (label IN ('pmk', 'lsd', 'mastitis', 'normal', 'tidak_jelas')),
  confidence DOUBLE PRECISION,
  advice TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.scan_photos (
  id TEXT PRIMARY KEY,
  scan_id TEXT NOT NULL REFERENCES public.scans(id) ON DELETE CASCADE,
  body_part TEXT NOT NULL CHECK (body_part IN ('kulit', 'mulut', 'kuku', 'ambing')),
  file_key TEXT NOT NULL,
  mime TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.referrals (
  id TEXT PRIMARY KEY,
  scan_id TEXT UNIQUE NOT NULL REFERENCES public.scans(id) ON DELETE CASCADE,
  farmer_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'corrected')),
  consent INTEGER NOT NULL CHECK (consent IN (0, 1)),
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  location_note TEXT,
  reviewed_by TEXT REFERENCES public.users(id),
  reviewed_at TEXT,
  final_level TEXT CHECK (final_level IN ('hijau', 'kuning', 'merah')),
  final_label TEXT CHECK (final_label IN ('pmk', 'lsd', 'mastitis', 'normal', 'tidak_jelas')),
  vet_note TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.labeled_samples (
  id TEXT PRIMARY KEY,
  referral_id TEXT UNIQUE NOT NULL REFERENCES public.referrals(id) ON DELETE CASCADE,
  scan_id TEXT NOT NULL REFERENCES public.scans(id) ON DELETE CASCADE,
  vet_id TEXT NOT NULL REFERENCES public.users(id),
  ai_level TEXT NOT NULL CHECK (ai_level IN ('hijau', 'kuning', 'merah')),
  ai_label TEXT NOT NULL CHECK (ai_label IN ('pmk', 'lsd', 'mastitis', 'normal', 'tidak_jelas')),
  final_level TEXT NOT NULL CHECK (final_level IN ('hijau', 'kuning', 'merah')),
  final_label TEXT NOT NULL CHECK (final_label IN ('pmk', 'lsd', 'mastitis', 'normal', 'tidak_jelas')),
  corrected INTEGER NOT NULL CHECK (corrected IN (0, 1)),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.vaccinations (
  id TEXT PRIMARY KEY,
  cow_id TEXT NOT NULL REFERENCES public.cows(id) ON DELETE CASCADE,
  vaccine_name TEXT NOT NULL,
  due_date TEXT NOT NULL,
  done_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cows_owner ON public.cows(owner_id);
CREATE INDEX IF NOT EXISTS idx_scans_user_created ON public.scans(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_scans_cow ON public.scans(cow_id);
CREATE INDEX IF NOT EXISTS idx_referrals_status ON public.referrals(status);
CREATE INDEX IF NOT EXISTS idx_vaccinations_cow ON public.vaccinations(cow_id, due_date);

-- Aktifkan RLS agar Supabase anon/authenticated key dari browser tidak bisa mengakses data langsung.
-- Seluruh akses API melewati Express backend (DATABASE_URL / service_role) yang menegakkan RBAC & privasi.
ALTER TABLE public.schema_migrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scan_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.labeled_samples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vaccinations ENABLE ROW LEVEL SECURITY;
