# Panduan Penyesuaian Tampilan Mobile & Deployment (Vercel + Supabase)

Dokumen ini berisi catatan penyesuaian arsitektur dan tampilan antarmuka agar prototipe **Smart Livestock** berjalan optimal di lingkungan *serverless* Vercel dengan database/storage Supabase, serta tetap mempertahankan proporsi **mobile-first** (lebar acuan `360px` – `430px`) saat dibuka baik melalui smartphone maupun browser desktop saat sesi demo juri.

---

## 1. Penyesuaian Tampilan Mobile Frame (`client/`)

Secara bawaan, aplikasi web akan melebar mengikuti resolusi layar jika dibuka melalui laptop/desktop. Untuk mengunci tampilan agar selalu menyerupai aplikasi ponsel:

### A. Pastikan Meta Viewport Aktif (`client/index.html`)
Pastikan tag berikut terdapat di dalam `<head>` agar skala halaman tidak mengecil (*zoom-out*) saat diakses dari browser smartphone:

```html
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
```

### B. Kunci Lebar Container Utama (`client/src/styles.css`)
Tambahkan pembatas `max-width` pada `#root` dan atur `body` menggunakan *flexbox* agar frame aplikasi berada tepat di tengah layar saat dibuka di desktop:

```css
body {
  margin: 0;
  background-color: #e2e8f0; /* Latar belakang luar frame saat di desktop */
  display: flex;
  justify-content: center;
  min-height: 100vh;
}

#root {
  width: 100%;
  max-width: 430px; /* Lebar acuan mobile (360px - 430px) */
  min-height: 100vh;
  background-color: #ffffff;
  box-shadow: 0 0 24px rgba(0, 0, 0, 0.12);
  position: relative;
  overflow-x: hidden;
}
```

### C. Kunci Lebar Navigasi Bawah (`BottomNav.jsx`)
Elemen dengan `position: fixed` akan keluar dari batas lebar `#root` jika tidak dibatasi. Terapkan aturan berikut pada class navigasi bawah Anda:

```css
.bottom-nav {
  position: fixed;
  bottom: 0;
  width: 100%;
  max-width: 430px;
  left: 50%;
  transform: translateX(-50%);
}
```

---

## 2. Konfigurasi Environment Variables di Vercel

Karena Vercel bersifat *stateless/read-only*, penyimpanan lokal (`SQLITE_PATH` dan `UPLOAD_DIR`) digantikan sepenuhnya oleh layanan cloud Supabase. Pastikan variabel berikut sudah diatur pada menu **Settings > Environment Variables** di proyek Vercel Anda:

| Variabel | Contoh Nilai / Sumber | Fungsi |
| :--- | :--- | :--- |
| `DATABASE_URL` | `postgresql://postgres.[ref]:[pass]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres` | Koneksi ke database PostgreSQL Supabase (gunakan *Transaction Pooler* port `6543`). |
| `SUPABASE_URL` | `https://[project-ref].supabase.co` | Endpoint proyek Supabase untuk akses Storage. |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJhbGciOiJIUzI1NiIsInR5cCI6...` | Kunci akses penuh dari server untuk mengunggah/mengambil foto sapi dari bucket private. |
| `JWT_SECRET` | `smart-livestock-secret-key-2026` | Kunci rahasia untuk menandatangani dan memverifikasi token sesi login. |
| `VISION_API_KEY` | `sk-ant-...` / `AIza...` | API Key penyedia model AI Vision untuk analisis foto gejala penyakit sapi. |
| `SEED_PASSWORD` | `DemoJuri2026!` | Kata sandi bawaan (minimal 8 karakter) untuk pembuatan akun demo (`admin`, `dokter_hewan`, `peternak`). |

---

## 3. Daftar Cek Verifikasi Pasca-Deploy

Lakukan pengecekan berurutan di bawah ini sebelum memulai demo:

- [ ] **Health Check:** Akses `https://<domain-vercel-anda>/api/health` dan pastikan mengembalikan status `200 OK` dengan respons `{"ok":true}`.
- [ ] **Skema Database:** Pastikan ketujuh tabel (`users`, `cows`, `scans`, `scan_photos`, `referrals`, `labeled_samples`, `vaccinations`) telah dibuat di Supabase Table Editor.
- [ ] **Storage Bucket:** Pastikan bucket penyimpanan foto di Supabase sudah dibuat dan sesuai dengan nama bucket yang dipanggil pada `PhotoStore`.
- [ ] **Data Seed Demo:** Jalankan skrip `seed` sehingga akun `peternak@demo.id`, `dokter@demo.id`, dan `admin@demo.id` siap digunakan.
- [ ] **Uji Perangkat Mobile:** Buka URL aplikasi langsung melalui browser HP (HTTPS) untuk memverifikasi akses kamera, kompresi foto otomatis, geolokasi (serta fallback jika izin lokasi ditolak), dan tampilan peta sebaran di dashboard admin.