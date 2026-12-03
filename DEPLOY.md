# Panduan Deploy ke Vercel & Integrasi Supabase

Aplikasi **Smart Livestock** mendukung mode lokal (SQLite + penyimpanan lokal) dan mode produksi (**Vercel Serverless + Supabase PostgreSQL + Supabase Storage**).

## 1. Siapkan Proyek Supabase

1. Buat proyek baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor** dan jalankan dua file migrasi secara berurutan:
   - `supabase/migrations/0001_init.sql` (tabel, indeks, dan aktivasi Row Level Security)
   - `supabase/migrations/0002_storage.sql` (bucket privat `scan-photos` maks. 5 MB)
3. Catat kredensial berikut dari dashboard Supabase:
   - **Settings → Database → Connection string (URI)**: pilih **Transaction Pooler (port 6543)** untuk `DATABASE_URL`.
   - **Settings → API**: salin **Project URL** (`SUPABASE_URL`) dan **service_role key** (`SUPABASE_SERVICE_ROLE_KEY`).

> **Catatan Keamanan:** Jangan pernah menaruh `SUPABASE_SERVICE_ROLE_KEY` atau `DATABASE_URL` dengan awalan `VITE_`. Seluruh akses database dan foto diproses di server (`/api/*`).

## 2. Deploy ke Vercel

1. Push repositori ini ke GitHub/GitLab/Bitbucket, lalu impor ke **Vercel**.
2. Vercel otomatis membaca `vercel.json` (`buildCommand: npm run build`, `outputDirectory: dist`, fungsi `/api/index.mjs`).
3. Tambahkan **Environment Variables** di Vercel Project Settings:
   - `GEMINI_API_KEY` (atau `VISION_API_KEY`) — API key Gemini untuk analisis foto ternak
   - `JWT_SECRET` — string acak minimal 32 karakter agar sesi login tetap valid antar cold start
   - `DATABASE_URL` — Connection URI Supabase PostgreSQL
   - `SUPABASE_URL` — URL proyek Supabase
   - `SUPABASE_SERVICE_ROLE_KEY` — Service Role Key Supabase
   - `SUPABASE_STORAGE_BUCKET` — `scan-photos`
   - `SEED_PASSWORD` *(opsional)* — kata sandi akun demo (`peternak@demo.id`, `dokter@demo.id`, `admin@demo.id`), default `demo1234`
   - `ENABLE_DEMO_SEED` *(opsional)* — isi `false` untuk menonaktifkan pembuatan data demo otomatis
4. Klik **Deploy**. Setelah live, cek `/api/health` — respons `{ "ok": true, "db": "postgres" }` menandakan Supabase sudah terhubung penuh.
