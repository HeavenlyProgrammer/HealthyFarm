-- Smart Livestock — Complete Supabase Row Level Security (RLS) Script
-- Jalankan di Supabase SQL Editor untuk memastikan seluruh tabel dan bucket storage terlindungi RLS.
-- Catatan: Express backend (/api/*) terhubung melalui DATABASE_URL (postgres) dan SUPABASE_SERVICE_ROLE_KEY
-- sehingga penegakan RBAC aplikasi tetap berjalan di server, sementara akses langsung via Supabase anon/authenticated key dibatasi ketat.

-- ============================================================================
-- 1. AKTIFKAN RLS PADA SELURUH TABEL DI SCHEMA PUBLIC
-- ============================================================================
ALTER TABLE public.schema_migrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scan_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.labeled_samples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vaccinations ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 2. PUBLIC.SCHEMA_MIGRATIONS (Internal only: blokir seluruh akses anon & authenticated)
-- ============================================================================
DROP POLICY IF EXISTS "schema_migrations_deny_all_anon" ON public.schema_migrations;
CREATE POLICY "schema_migrations_deny_all_anon"
  ON public.schema_migrations
  FOR ALL
  TO anon
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS "schema_migrations_deny_all_authenticated" ON public.schema_migrations;
CREATE POLICY "schema_migrations_deny_all_authenticated"
  ON public.schema_migrations
  FOR ALL
  TO authenticated
  USING (false)
  WITH CHECK (false);

-- ============================================================================
-- 3. PUBLIC.USERS (Hanya user pemilik akun yang dapat membaca/mengubah profilnya sendiri)
-- ============================================================================
DROP POLICY IF EXISTS "users_deny_anon" ON public.users;
CREATE POLICY "users_deny_anon"
  ON public.users
  FOR ALL
  TO anon
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS "users_select_own" ON public.users;
CREATE POLICY "users_select_own"
  ON public.users
  FOR SELECT
  TO authenticated
  USING (auth.uid()::text = id);

DROP POLICY IF EXISTS "users_insert_own" ON public.users;
CREATE POLICY "users_insert_own"
  ON public.users
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = id AND role = 'peternak' AND is_premium = 0);

DROP POLICY IF EXISTS "users_update_own" ON public.users;
CREATE POLICY "users_update_own"
  ON public.users
  FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = id)
  WITH CHECK (auth.uid()::text = id);

DROP POLICY IF EXISTS "users_delete_own" ON public.users;
CREATE POLICY "users_delete_own"
  ON public.users
  FOR DELETE
  TO authenticated
  USING (auth.uid()::text = id);

-- ============================================================================
-- 4. PUBLIC.COWS (Pemilik sapi hanya dapat CRUD sapi miliknya sendiri)
-- ============================================================================
DROP POLICY IF EXISTS "cows_deny_anon" ON public.cows;
CREATE POLICY "cows_deny_anon"
  ON public.cows
  FOR ALL
  TO anon
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS "cows_select_own" ON public.cows;
CREATE POLICY "cows_select_own"
  ON public.cows
  FOR SELECT
  TO authenticated
  USING (auth.uid()::text = owner_id);

DROP POLICY IF EXISTS "cows_insert_own" ON public.cows;
CREATE POLICY "cows_insert_own"
  ON public.cows
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = owner_id);

DROP POLICY IF EXISTS "cows_update_own" ON public.cows;
CREATE POLICY "cows_update_own"
  ON public.cows
  FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = owner_id)
  WITH CHECK (auth.uid()::text = owner_id);

DROP POLICY IF EXISTS "cows_delete_own" ON public.cows;
CREATE POLICY "cows_delete_own"
  ON public.cows
  FOR DELETE
  TO authenticated
  USING (auth.uid()::text = owner_id);

-- ============================================================================
-- 5. PUBLIC.SCANS (Pemilik scan hanya dapat CRUD pemindaian miliknya sendiri)
-- ============================================================================
DROP POLICY IF EXISTS "scans_deny_anon" ON public.scans;
CREATE POLICY "scans_deny_anon"
  ON public.scans
  FOR ALL
  TO anon
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS "scans_select_own" ON public.scans;
CREATE POLICY "scans_select_own"
  ON public.scans
  FOR SELECT
  TO authenticated
  USING (auth.uid()::text = user_id);

DROP POLICY IF EXISTS "scans_insert_own" ON public.scans;
CREATE POLICY "scans_insert_own"
  ON public.scans
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid()::text = user_id
    AND EXISTS (
      SELECT 1 FROM public.cows c
      WHERE c.id = cow_id AND c.owner_id = auth.uid()::text
    )
  );

DROP POLICY IF EXISTS "scans_update_own" ON public.scans;
CREATE POLICY "scans_update_own"
  ON public.scans
  FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = user_id)
  WITH CHECK (auth.uid()::text = user_id);

DROP POLICY IF EXISTS "scans_delete_own" ON public.scans;
CREATE POLICY "scans_delete_own"
  ON public.scans
  FOR DELETE
  TO authenticated
  USING (auth.uid()::text = user_id);

-- ============================================================================
-- 6. PUBLIC.SCAN_PHOTOS (Hanya pemilik scan; dokter hewan boleh baca jika ada rujukan)
-- ============================================================================
DROP POLICY IF EXISTS "scan_photos_deny_anon" ON public.scan_photos;
CREATE POLICY "scan_photos_deny_anon"
  ON public.scan_photos
  FOR ALL
  TO anon
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS "scan_photos_select_own_or_vet" ON public.scan_photos;
CREATE POLICY "scan_photos_select_own_or_vet"
  ON public.scan_photos
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.scans s
      WHERE s.id = scan_photos.scan_id AND s.user_id = auth.uid()::text
    )
    OR EXISTS (
      SELECT 1
      FROM public.referrals r
      JOIN public.users u ON u.id = auth.uid()::text
      WHERE r.scan_id = scan_photos.scan_id AND u.role = 'dokter_hewan'
    )
  );

DROP POLICY IF EXISTS "scan_photos_insert_own" ON public.scan_photos;
CREATE POLICY "scan_photos_insert_own"
  ON public.scan_photos
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.scans s
      WHERE s.id = scan_photos.scan_id AND s.user_id = auth.uid()::text
    )
  );

DROP POLICY IF EXISTS "scan_photos_update_own" ON public.scan_photos;
CREATE POLICY "scan_photos_update_own"
  ON public.scan_photos
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.scans s
      WHERE s.id = scan_photos.scan_id AND s.user_id = auth.uid()::text
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.scans s
      WHERE s.id = scan_photos.scan_id AND s.user_id = auth.uid()::text
    )
  );

DROP POLICY IF EXISTS "scan_photos_delete_own" ON public.scan_photos;
CREATE POLICY "scan_photos_delete_own"
  ON public.scan_photos
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.scans s
      WHERE s.id = scan_photos.scan_id AND s.user_id = auth.uid()::text
    )
  );

-- ============================================================================
-- 7. PUBLIC.REFERRALS (Peternak CRUD miliknya; dokter hewan dapat membaca & meninjau)
-- ============================================================================
DROP POLICY IF EXISTS "referrals_deny_anon" ON public.referrals;
CREATE POLICY "referrals_deny_anon"
  ON public.referrals
  FOR ALL
  TO anon
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS "referrals_select_farmer_or_vet" ON public.referrals;
CREATE POLICY "referrals_select_farmer_or_vet"
  ON public.referrals
  FOR SELECT
  TO authenticated
  USING (
    auth.uid()::text = farmer_id
    OR EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()::text AND u.role = 'dokter_hewan'
    )
  );

DROP POLICY IF EXISTS "referrals_insert_own" ON public.referrals;
CREATE POLICY "referrals_insert_own"
  ON public.referrals
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid()::text = farmer_id
    AND EXISTS (
      SELECT 1 FROM public.scans s
      WHERE s.id = scan_id AND s.user_id = auth.uid()::text
    )
  );

DROP POLICY IF EXISTS "referrals_update_own_or_vet" ON public.referrals;
CREATE POLICY "referrals_update_own_or_vet"
  ON public.referrals
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid()::text = farmer_id
    OR EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()::text AND u.role = 'dokter_hewan'
    )
  )
  WITH CHECK (
    auth.uid()::text = farmer_id
    OR EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()::text AND u.role = 'dokter_hewan'
    )
  );

DROP POLICY IF EXISTS "referrals_delete_own" ON public.referrals;
CREATE POLICY "referrals_delete_own"
  ON public.referrals
  FOR DELETE
  TO authenticated
  USING (auth.uid()::text = farmer_id);

-- ============================================================================
-- 8. PUBLIC.LABELED_SAMPLES (Hanya dokter hewan pembuat & admin untuk statistik)
-- ============================================================================
DROP POLICY IF EXISTS "labeled_samples_deny_anon" ON public.labeled_samples;
CREATE POLICY "labeled_samples_deny_anon"
  ON public.labeled_samples
  FOR ALL
  TO anon
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS "labeled_samples_select_vet_or_admin" ON public.labeled_samples;
CREATE POLICY "labeled_samples_select_vet_or_admin"
  ON public.labeled_samples
  FOR SELECT
  TO authenticated
  USING (
    auth.uid()::text = vet_id
    OR EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()::text AND u.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "labeled_samples_insert_vet" ON public.labeled_samples;
CREATE POLICY "labeled_samples_insert_vet"
  ON public.labeled_samples
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid()::text = vet_id
    AND EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()::text AND u.role = 'dokter_hewan'
    )
  );

DROP POLICY IF EXISTS "labeled_samples_update_vet" ON public.labeled_samples;
CREATE POLICY "labeled_samples_update_vet"
  ON public.labeled_samples
  FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = vet_id)
  WITH CHECK (auth.uid()::text = vet_id);

DROP POLICY IF EXISTS "labeled_samples_delete_vet" ON public.labeled_samples;
CREATE POLICY "labeled_samples_delete_vet"
  ON public.labeled_samples
  FOR DELETE
  TO authenticated
  USING (auth.uid()::text = vet_id);

-- ============================================================================
-- 9. PUBLIC.VACCINATIONS (Hanya pemilik sapi induk yang dapat CRUD jadwal vaksin)
-- ============================================================================
DROP POLICY IF EXISTS "vaccinations_deny_anon" ON public.vaccinations;
CREATE POLICY "vaccinations_deny_anon"
  ON public.vaccinations
  FOR ALL
  TO anon
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS "vaccinations_select_own" ON public.vaccinations;
CREATE POLICY "vaccinations_select_own"
  ON public.vaccinations
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.cows c
      WHERE c.id = vaccinations.cow_id AND c.owner_id = auth.uid()::text
    )
  );

DROP POLICY IF EXISTS "vaccinations_insert_own" ON public.vaccinations;
CREATE POLICY "vaccinations_insert_own"
  ON public.vaccinations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.cows c
      WHERE c.id = cow_id AND c.owner_id = auth.uid()::text
    )
  );

DROP POLICY IF EXISTS "vaccinations_update_own" ON public.vaccinations;
CREATE POLICY "vaccinations_update_own"
  ON public.vaccinations
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.cows c
      WHERE c.id = vaccinations.cow_id AND c.owner_id = auth.uid()::text
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.cows c
      WHERE c.id = cow_id AND c.owner_id = auth.uid()::text
    )
  );

DROP POLICY IF EXISTS "vaccinations_delete_own" ON public.vaccinations;
CREATE POLICY "vaccinations_delete_own"
  ON public.vaccinations
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.cows c
      WHERE c.id = vaccinations.cow_id AND c.owner_id = auth.uid()::text
    )
  );

-- ============================================================================
-- 10. STORAGE.OBJECTS (Blokir seluruh akses publik/langsung ke bucket privat 'scan-photos')
-- ============================================================================
DROP POLICY IF EXISTS "scan_photos_bucket_deny_anon" ON storage.objects;
CREATE POLICY "scan_photos_bucket_deny_anon"
  ON storage.objects
  FOR ALL
  TO anon
  USING (bucket_id <> 'scan-photos')
  WITH CHECK (bucket_id <> 'scan-photos');

DROP POLICY IF EXISTS "scan_photos_bucket_deny_direct_auth" ON storage.objects;
CREATE POLICY "scan_photos_bucket_deny_direct_auth"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (bucket_id <> 'scan-photos')
  WITH CHECK (bucket_id <> 'scan-photos');
