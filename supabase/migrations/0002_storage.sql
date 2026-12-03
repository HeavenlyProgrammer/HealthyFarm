-- Smart Livestock — Private Supabase Storage Bucket untuk foto pemindaian sapi
-- Akses foto dikontrol ketat oleh /api/photos/:id (Admin = 403, Peternak = hanya miliknya, Dokter = hanya kasus rujukan)

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'scan-photos',
  'scan-photos',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;
