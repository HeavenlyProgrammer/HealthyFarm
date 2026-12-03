# Smart Livestock Tahap 1 (Prototipe Juri) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membangun prototipe web seluler Smart Livestock (peternak, dokter hewan, admin) yang bisa didemokan end-to-end ke juri: foto sapi → hasil hijau/kuning/merah → rujukan → konfirmasi dokter hewan → dasbor admin.

**Architecture:** Monorepo dua paket: `server/` (Express + PostgreSQL, REST JSON, JWT) dan `client/` (React + Vite, mobile-first, Bahasa Indonesia). Analisis foto lewat API vision pihak ketiga yang dibungkus satu antarmuka `Classifier`, sehingga Tahap 2 (model sendiri) cukup mengganti satu file. Kuota, peran, dan kepemilikan data ditegakkan di server, bukan di UI.

**Tech Stack:** Node 20, Express 4, `pg`, `zod`, `bcryptjs`, `jsonwebtoken`, `multer`, `helmet`, `express-rate-limit`; React 18, Vite, `react-router-dom`, `react-leaflet` (OpenStreetMap); Vitest + Supertest (server, PostgreSQL asli), Vitest + React Testing Library (client); PostgreSQL 16 via Docker.

**Spec:** `/mnt/user-data/uploads/Proposal_Smart_Livestock.docx` (proposal) + keputusan Tahap 1 dari pengguna (pesan 2026-12-03: PERN, mobile web, peran peternak/dokter hewan/admin, kuota 3 pemindaian per bulan, premium hanya status, tanpa pembayaran nyata). Tahap 2 di luar rencana ini.

## Global Constraints

- Stack PERN, antarmuka **mobile web** (lebar acuan 360 px), seluruh teks UI Bahasa Indonesia.
- Hasil pemindaian hanya tiga tingkat: `hijau`, `kuning`, `merah`. Label model: `pmk`, `lsd`, `mastitis`, `normal`, `tidak_jelas`. Bagian tubuh: `kulit`, `mulut`, `kuku`, `ambing`.
- Setiap hasil menampilkan disclaimer persis: `Peringatan dini, bukan diagnosis. Hasil perlu dikonfirmasi dokter hewan.`
- Kuota gratis: **3 pemindaian per bulan kalender, zona waktu `Asia/Jakarta`**, ditegakkan di server. Premium (Rp15.000/bulan) hanya kolom `is_premium` di akun; **tidak ada integrasi pembayaran**. UI wajib menandai "Simulasi, pembayaran belum aktif".
- Rujukan hanya untuk hasil `merah`, membawa foto dan lokasi (lokasi boleh kosong bila izin ditolak).
- Hasil konfirmasi/koreksi dokter hewan disimpan sebagai data latih berlabel (`labeled_samples`).
- Pendaftaran publik hanya membuat peran `peternak`. Akun `dokter_hewan` dan `admin` dibuat lewat seed.
- Semua error API berbentuk `{ "error": { "code": string, "message": string } }` dengan `code` salah satu: `VALIDATION`(400), `UNAUTHENTICATED`(401), `FORBIDDEN`(403), `NOT_FOUND`(404), `CONFLICT`(409), `QUOTA_EXCEEDED`(403), `VISION_FAILED`(502).
- Foto: maksimal 4 per pemindaian, ≤ 5 MB per file, hanya JPEG/PNG/WebP (cek magic bytes, bukan hanya header).
- Produksi wajib HTTPS (kamera dan geolokasi HP butuh itu).

## Review Focus

Kondisi yang tidak disebut spec tetapi paling mungkin merusak demo atau data; masing-masing punya tes di task yang disebut.

1. Dua pemindaian bersamaan saat sisa kuota 1 → hanya satu yang lolos; pemindaian pukul 23:30 WIB akhir bulan dihitung ke bulan itu, bukan bulan UTC berikutnya. (Task 5)
2. API vision gagal, timeout, atau mengembalikan keluaran rusak → 502 `VISION_FAILED`, kuota tidak terpakai, tidak ada foto/baris tersisa. (Task 6)
3. Peternak A meminta sapi, pemindaian, atau foto milik peternak B lewat ID → 404 (bukan 403, agar ID tidak bisa ditebak). (Task 3, 6, 8)
4. Izin lokasi ditolak atau browser tanpa geolokasi → rujukan tetap bisa dikirim tanpa koordinat dan tidak merusak peta admin. (Task 8, 14, 16)
5. Keyakinan model rendah atau salah satu dari beberapa foto mencurigakan → tidak boleh menghasilkan `hijau`; hasil gabungan memakai foto terburuk. (Task 4)

## File Structure

```
smart-livestock/
  docker-compose.yml  .env.example  .gitignore
  server/
    package.json  vitest.config.js
    src/
      config.js  app.js  index.js
      db/        pool.js  migrate.js  migrations/001_init.sql  schema.test.js
      http/      errors.js  validate.js
      auth/      token.js  middleware.js  routes.js  auth.test.js
      cows/      routes.js  cows.test.js
      vision/    policy.js  classifier.js  fakeClassifier.js  policy.test.js
      quota/     service.js  routes.js  quota.test.js
      scans/     photoStore.js  routes.js  scans.test.js
      vaccinations/ routes.js  vaccinations.test.js
      referrals/ routes.js  referrals.test.js
      admin/     routes.js  admin.test.js
      seed.js  test/helpers.js
  client/
    package.json  vite.config.js
    src/
      main.jsx  App.jsx  styles.css
      lib/       api.js  auth.jsx  image.js  geo.js
      pages/     Login.jsx Register.jsx  CowList.jsx CowNew.jsx CowDetail.jsx
                 Scan.jsx Result.jsx History.jsx  VetInbox.jsx VetReview.jsx  AdminDashboard.jsx
      components/ LevelBadge.jsx  QuotaBar.jsx  ReferralDialog.jsx  BottomNav.jsx
```

Satu file = satu tanggung jawab. Rute tiap domain tinggal di folder domainnya, logika yang dipakai lintas rute (kuota, kebijakan hasil) di service terpisah.

---

## Task 1: Scaffold server, skema DB, harness tes

**Files:**
- Create: semua file `server/` dan root di File Structure kecuali yang bertanda task lain. `.env.example` berisi `DATABASE_URL`, `DATABASE_URL_TEST`, `JWT_SECRET`, `VISION_API_KEY`, `UPLOAD_DIR`, `PORT`.
- Test: `server/src/db/schema.test.js`

**Interfaces:**
- Produces:
  - `config = { port, databaseUrl, jwtSecret, visionApiKey, uploadDir, freeScansPerMonth: 3, tz: 'Asia/Jakarta' }`
  - `createApp({ pool, classifier, photoStore }): Express` (dependency injection; rute ditambahkan task berikutnya)
  - `class AppError extends Error { constructor(status: number, code: string, message: string) }`; `errorHandler` mengubahnya ke bentuk error global; error tak dikenal → 500 `INTERNAL`.
  - `validate(schema: ZodSchema, source: 'body'|'query'|'params' = 'body'): RequestHandler` (gagal → `AppError(400,'VALIDATION',…)`).
  - `migrate(pool): Promise<void>` menjalankan `migrations/*.sql` berurutan, dicatat di tabel `schema_migrations`.
  - Helpers tes: `testPool`, `resetDb(): Promise<void>` (TRUNCATE semua tabel), `createUser({ role='peternak', email?, isPremium=false }): Promise<{ user, token }>` (Task 2 melengkapi `token`), `createTestApp({ classifier?, photoStore? }): Express`.
  - Skema (`001_init.sql`), semua `id uuid default gen_random_uuid()`, `created_at timestamptz default now()`:
    - `users(email unique, name, phone null, password_hash, role check in ('peternak','dokter_hewan','admin'), is_premium bool default false)`
    - `cows(owner_id → users, name, breed, age_months int check >= 0)`
    - `scans(user_id → users, cow_id → cows, status check in ('pending','done'), level check in ('hijau','kuning','merah') null, label null, confidence numeric null, advice text null)`
    - `scan_photos(scan_id → scans on delete cascade, body_part check in ('kulit','mulut','kuku','ambing'), file_key, mime)`
    - `referrals(scan_id unique → scans, farmer_id → users, status check in ('pending','confirmed','corrected') default 'pending', consent bool not null, lat double null, lng double null, location_note text null, reviewed_by → users null, reviewed_at null, final_level null, final_label null, vet_note null)`
    - `labeled_samples(referral_id unique → referrals, scan_id, vet_id, ai_level, ai_label, final_level, final_label, corrected bool)`
    - `vaccinations(cow_id → cows on delete cascade, vaccine_name, due_date date, done_at date null)`
  - `vitest.config.js`: `fileParallelism: false` (semua file tes berbagi satu DB), `setupFiles` menjalankan `migrate(testPool)` sekali.

- [ ] **Step 1: Tulis tes yang gagal** di `schema.test.js`
```js
test('semua tabel ada', async () => {
  const { rows } = await testPool.query(
    "select table_name from information_schema.tables where table_schema='public'");
  for (const t of ['users','cows','scans','scan_photos','referrals','labeled_samples','vaccinations'])
    expect(rows.map(r => r.table_name)).toContain(t);
});
test('role di luar daftar ditolak DB', async () =>
  expect(insertUser({ role: 'hacker' })).rejects.toThrow(/check/));
test('referrals.scan_id unik', async () => { /* dua rujukan satu scan → rejects /unique/ */ });
test('GET /api/health → 200 {ok:true}', async () =>
  expect((await request(createTestApp()).get('/api/health')).body).toEqual({ ok: true }));
```
- [ ] **Step 2: Jalankan, pastikan gagal.** Run: `docker compose up -d db && npm --prefix server test -- schema` → Expected: FAIL (tabel/`createApp` belum ada).
- [ ] **Step 3: Implementasi** semua file Interfaces di atas. `app.js` memakai `helmet`, `express.json({ limit: '100kb' })`, `GET /api/health`, lalu `errorHandler` terakhir. `docker-compose.yml`: `postgres:16` dengan DB `smartlivestock` dan `smartlivestock_test`.
- [ ] **Step 4: Jalankan, pastikan lulus.** Run: `npm --prefix server test -- schema` → Expected: PASS (4 tes).
- [ ] **Step 5: Commit**
```bash
git add . && git commit -m "chore: scaffold server, schema, test harness"
```

## Task 2: Autentikasi dan peran

**Files:**
- Create: `server/src/auth/token.js`, `middleware.js`, `routes.js`
- Modify: `server/src/app.js` (mount `/api/auth`), `server/src/test/helpers.js` (`createUser` mengembalikan token)
- Test: `server/src/auth/auth.test.js`

**Interfaces:**
- Consumes: `AppError`, `validate`, `config.jwtSecret`, tabel `users`.
- Produces:
  - `signToken(user: {id, role}): string` (berlaku 7 hari), `verifyToken(token): {id, role}`.
  - `requireAuth: RequestHandler` mengisi `req.user = { id, role }`; tanpa/keliru token → 401 `UNAUTHENTICATED`.
  - `requireRole(...roles: string[]): RequestHandler` → 403 `FORBIDDEN`.
  - `POST /api/auth/register { name, email, password(min 8), phone? }` → 201 `{ token, user }`; `user = { id, name, email, phone, role, isPremium }`. Email duplikat → 409.
  - `POST /api/auth/login { email, password }` → 200 `{ token, user }`; salah → 401 pesan yang sama untuk email tak dikenal dan password salah. Dibatasi `express-rate-limit` 10 percobaan/menit per IP.
  - `GET /api/auth/me` → `{ user }`.

- [ ] **Step 1: Tulis tes yang gagal**
```js
test('register membuat peternak walau body mengirim role dokter_hewan', async () => {
  const r = await post('/api/auth/register', { name:'Budi', email:'b@x.id', password:'rahasia123', role:'admin' });
  expect(r.status).toBe(201); expect(r.body.user.role).toBe('peternak');
});
test('email duplikat → 409 CONFLICT');
test('password 7 karakter → 400 VALIDATION');
test('login salah password dan email tak dikenal → 401 dengan message identik');
test('GET /me tanpa token → 401; token rusak → 401');
test('requireRole("admin") dengan token peternak → 403');
test('respons user tidak pernah memuat password_hash');
```
- [ ] **Step 2: Jalankan, pastikan gagal.** Run: `npm --prefix server test -- auth` → Expected: FAIL.
- [ ] **Step 3: Implementasi** sesuai Interfaces; `bcryptjs` cost 10; role selalu di-hardcode `'peternak'` di register (abaikan input).
- [ ] **Step 4: Jalankan, pastikan lulus.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(auth): register, login, roles"`

## Task 3: Data sapi

**Files:**
- Create: `server/src/cows/routes.js`
- Modify: `server/src/app.js`
- Test: `server/src/cows/cows.test.js`

**Interfaces:**
- Consumes: `requireAuth`, `requireRole('peternak')`, `validate`.
- Produces: `CowDto = { id, name, breed, ageMonths, createdAt }`
  - `POST /api/cows { name(1..60), breed(1..60), ageMonths(int 0..600) }` → 201 `{ cow }`
  - `GET /api/cows` → `{ cows: CowDto[] }` hanya milik pemanggil, terbaru dulu
  - `GET /api/cows/:id` → `{ cow }`; bukan milik pemanggil atau tidak ada → 404
  - Helper internal `findOwnedCow(db, cowId, userId): Promise<CowRow|null>` dipakai Task 6, 7.

- [ ] **Step 1: Tulis tes yang gagal**
```js
test('peternak membuat sapi lalu muncul di daftar miliknya saja');
test('GET /api/cows/:id milik peternak lain → 404 NOT_FOUND');   // Review Focus 3
test('ageMonths -1 → 400; name kosong → 400');
test('token dokter_hewan di POST /api/cows → 403');
```
- [ ] **Step 2:** Run `npm --prefix server test -- cows` → FAIL.
- [ ] **Step 3: Implementasi** rute dan `findOwnedCow`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(cows): create/list/get with ownership"`

## Task 4: Antarmuka classifier dan kebijakan hasil

**Files:**
- Create: `server/src/vision/policy.js`, `classifier.js`, `fakeClassifier.js`
- Modify: `server/src/test/helpers.js` (default `classifier` = `FakeClassifier`)
- Test: `server/src/vision/policy.test.js`

**Interfaces:**
- Produces:
  - Tipe: `Level = 'hijau'|'kuning'|'merah'`; `Label = 'pmk'|'lsd'|'mastitis'|'normal'|'tidak_jelas'`; `BodyPart`; `RawResult = { label: Label, confidence: number /*0..1*/ }`; `PolicyResult = { level: Level, label: Label, confidence: number, advice: string }`.
  - `interface Classifier { classify(input: { image: Buffer, mime: string, bodyPart: BodyPart }): Promise<RawResult> }`; gagal apa pun → `throw new VisionError(message)` (diterjemahkan Task 6 ke 502).
  - `class AnthropicClassifier implements Classifier` (konstruktor `{ apiKey, model, timeoutMs = 20000 }`): kirim gambar + `bodyPart` ke API vision, prompt memaksa keluaran JSON `{label, confidence}`, parse dengan zod; JSON rusak, label di luar daftar, atau timeout → `VisionError`. Penyedia boleh diganti, antarmuka tetap.
  - `class FakeClassifier implements Classifier` dengan `setNext(raw | Error)` dan `setNextSequence([...])` untuk tes.
  - `applyPolicy(raw: RawResult): PolicyResult` dengan aturan **persis**:

    | label | kondisi | level |
    |---|---|---|
    | `pmk` / `lsd` | confidence ≥ 0.6 | `merah` |
    | `pmk` / `lsd` | confidence < 0.6 | `kuning` |
    | `mastitis` | berapa pun | `kuning` |
    | `normal` | confidence ≥ 0.8 | `hijau` |
    | `normal` | confidence < 0.8 | `kuning` |
    | `tidak_jelas` | berapa pun | `kuning` |

  - `aggregate(results: PolicyResult[]): PolicyResult` mengambil yang paling berat (`merah` > `kuning` > `hijau`); seri → confidence tertinggi.
  - `ADVICE` (teks persis): merah/pmk `Curiga PMK. Pisahkan sapi, hubungi petugas.`; merah/lsd `Curiga LSD. Pisahkan sapi, hubungi petugas.`; kuning/mastitis `Curiga mastitis. Periksa ambing, jangan campur susu dengan susu sehat, hubungi petugas bila memburuk.`; kuning/pmk|lsd `Ada tanda yang perlu dipantau. Pisahkan sapi sementara dan foto ulang dalam 24 jam.`; kuning/normal|tidak_jelas `Hasil belum jelas. Foto ulang dengan cahaya cukup dan jarak dekat.`; hijau `Tidak terlihat tanda penyakit pada foto ini. Tetap pantau sapi.`
  - `DISCLAIMER = 'Peringatan dini, bukan diagnosis. Hasil perlu dikonfirmasi dokter hewan.'`

- [ ] **Step 1: Tulis tes yang gagal**
```js
test.each([
  ['pmk',0.6,'merah'],['pmk',0.59,'kuning'],['lsd',0.9,'merah'],
  ['mastitis',0.99,'kuning'],['normal',0.8,'hijau'],['normal',0.79,'kuning'],['tidak_jelas',1,'kuning'],
])('applyPolicy(%s, %s) → %s', (label, confidence, level) =>
  expect(applyPolicy({ label, confidence }).level).toBe(level));
test('normal 0.5 tidak pernah hijau');                                 // Review Focus 5
test('aggregate([hijau, merah, hijau]) → merah dan label dari foto merah'); // Review Focus 5
test('aggregate([hijau, kuning]) → kuning');
test('advice merah/pmk sama persis dengan konstanta ADVICE');
test('AnthropicClassifier: respons non-JSON → VisionError; label "ebola" → VisionError; timeout → VisionError'); // fetch di-mock
```
- [ ] **Step 2:** Run `npm --prefix server test -- policy` → FAIL.
- [ ] **Step 3: Implementasi** sesuai Interfaces. Batasi pemanggilan (`fetch`) dengan `AbortController` sebesar `timeoutMs`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(vision): classifier port, conservative result policy"`

## Task 5: Kuota dan status premium

**Files:**
- Create: `server/src/quota/service.js`, `routes.js`
- Modify: `server/src/app.js`
- Test: `server/src/quota/quota.test.js`

**Interfaces:**
- Consumes: `config.freeScansPerMonth`, `config.tz`, tabel `scans`, `users`.
- Produces:
  - `getQuota(db, userId): Promise<{ used: number, limit: number|null, isPremium: boolean, resetsAt: string /*ISO awal bulan depan WIB*/ }>`; `limit` `null` untuk premium.
  - `reserveScan(pool, { userId, cowId }): Promise<string /*scanId*/>`: dalam satu transaksi `SELECT … FROM users WHERE id=$1 FOR UPDATE`, hitung pemindaian bulan ini lalu `INSERT scans(status='pending')`. Yang dihitung: `status='done'` ditambah `pending` yang umurnya < 2 menit (pending basi karena server mati tidak mengunci kuota selamanya). Melebihi batas dan bukan premium → `AppError(403,'QUOTA_EXCEEDED','Kuota gratis bulan ini habis…')`.
  - `finalizeScan(db, scanId, result: PolicyResult, photos: { bodyPart, fileKey, mime }[]): Promise<void>` (set `done` + isi hasil + insert `scan_photos`, satu transaksi).
  - `releaseScan(db, scanId): Promise<void>` (hapus baris pending).
  - `GET /api/quota` → `{ quota }` (peternak). `POST /api/subscription/activate` dan `POST /api/subscription/cancel` → `{ user }` dengan `isPremium` true/false (peternak). Tidak ada pembayaran.

- [ ] **Step 1: Tulis tes yang gagal**
```js
test('3 pemindaian selesai → reserveScan ke-4 melempar QUOTA_EXCEEDED');
test('premium: 10 reserve berturut-turut semuanya lolos, limit null');
test('dua reserveScan serentak saat used=2 → tepat satu fulfilled, satu QUOTA_EXCEEDED', async () => {
  const r = await Promise.allSettled([reserveScan(pool, a), reserveScan(pool, a)]);
  expect(r.filter(x => x.status === 'fulfilled')).toHaveLength(1);   // Review Focus 1
});
test('releaseScan mengembalikan kuota (used turun 1)');
test('scan done pada 2026-11-30 23:30 WIB tidak dihitung di Desember; pada 2026-12-01 00:10 WIB dihitung'); // set created_at manual
test('pending berumur 3 menit tidak dihitung');
test('GET /api/quota → {used:0, limit:3}; activate → isPremium true; cancel → false');
test('dokter_hewan memanggil /api/subscription/activate → 403');
```
- [ ] **Step 2:** Run `npm --prefix server test -- quota` → FAIL.
- [ ] **Step 3: Implementasi.** Awal bulan WIB di SQL: `date_trunc('month', now() AT TIME ZONE 'Asia/Jakarta') AT TIME ZONE 'Asia/Jakarta'`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(quota): server-enforced monthly quota, premium flag"`

## Task 6: Pemindaian (unggah, analisis, riwayat, akses foto)

**Files:**
- Create: `server/src/scans/photoStore.js`, `server/src/scans/routes.js`
- Modify: `server/src/app.js`, `server/src/test/helpers.js` (default `photoStore` = `MemoryPhotoStore`)
- Test: `server/src/scans/scans.test.js`

**Interfaces:**
- Consumes: `findOwnedCow`, `reserveScan/finalizeScan/releaseScan`, `Classifier`, `applyPolicy`, `aggregate`, `DISCLAIMER`.
- Produces:
  - `interface PhotoStore { save(buf: Buffer, mime: string): Promise<string /*key*/>; get(key): Promise<Buffer>; remove(key): Promise<void> }` dengan `LocalDiskPhotoStore(uploadDir)` dan `MemoryPhotoStore`.
  - `ScanDto = { id, cowId, level, label, confidence, advice, disclaimer, createdAt, photos: {id, bodyPart}[], referral: null | { id, status, finalLevel, finalLabel, note } }`
  - `POST /api/scans` (peternak, multipart): field `cowId`, `photos` (1–4 file), `bodyParts` (diulang, satu per foto, urutan sama). Alur: validasi → `findOwnedCow` (404) → `reserveScan` → `Promise.all(classify)` → `aggregate(applyPolicy(...))` → simpan foto → `finalizeScan`. Kegagalan di langkah mana pun setelah reserve → `releaseScan` + hapus foto yang sudah tersimpan. Sukses → 201 `{ scan: ScanDto }`. `VisionError` → 502 `VISION_FAILED` pesan `Analisis gagal, coba lagi. Kuota Anda tidak terpakai.`
  - `GET /api/scans?cowId=` → `{ scans: ScanDto[] }` (hanya `done`, hanya milik pemanggil, terbaru dulu); `GET /api/scans/:id` → `{ scan }`; `GET /api/photos/:id` → bytes gambar, hanya pemilik (Task 8 menambah dokter hewan).

- [ ] **Step 1: Tulis tes yang gagal**
```js
test('1 foto kulit, classifier normal 0.95 → 201, level hijau, disclaimer persis, quota used=1');
test('4 foto, classifier [normal .9, pmk .8, normal .9, normal .9] → level merah, advice merah/pmk');
test('classifier melempar VisionError → 502 VISION_FAILED, quota used tetap 0, 0 baris scans, MemoryPhotoStore kosong'); // Review Focus 2
test('foto ke-3 gagal klasifikasi di antara 4 → seluruh scan gagal, tak ada scan_photos');                          // Review Focus 2
test('keluaran classifier rusak (bukan label dikenal) → 502');                                                       // Review Focus 2
test('pemindaian ke-4 bulan ini → 403 QUOTA_EXCEEDED dan classifier tidak dipanggil');
test('cowId milik peternak lain → 404 dan kuota tidak terpakai');                                                    // Review Focus 3
test('5 foto → 400; file 6 MB → 400; file .txt berpura-pura image/jpeg (magic bytes salah) → 400');
test('bodyParts berbeda panjang dengan photos → 400; bodyPart "kaki" → 400');
test('GET /api/photos/:id milik peternak lain → 404; admin → 403');                                                  // Review Focus 3
test('GET /api/scans?cowId= tidak memuat scan pending dan scan orang lain');
```
- [ ] **Step 2:** Run `npm --prefix server test -- scans` → FAIL.
- [ ] **Step 3: Implementasi.** `multer` memakai memory storage dengan `limits: { fileSize: 5*1024*1024, files: 4 }`; validasi magic bytes JPEG (`FF D8 FF`), PNG (`89 50 4E 47`), WebP (`RIFF…WEBP`). `LocalDiskPhotoStore` menulis ke `UPLOAD_DIR/<uuid>.<ext>`. Rute memilih `Classifier` dari `createApp({classifier})`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(scans): upload, analyze, history, photo access"`

## Task 7: Jadwal vaksin dan pengingat

**Files:**
- Create: `server/src/vaccinations/routes.js`
- Modify: `server/src/app.js`
- Test: `server/src/vaccinations/vaccinations.test.js`

**Interfaces:**
- Consumes: `findOwnedCow`, `config.tz`.
- Produces: `VaccinationDto = { id, cowId, cowName, vaccineName, dueDate /*YYYY-MM-DD*/, doneAt: string|null }`
  - `POST /api/cows/:cowId/vaccinations { vaccineName(1..80), dueDate }` → 201 `{ vaccination }`
  - `GET /api/cows/:cowId/vaccinations` → `{ vaccinations }` urut `dueDate`
  - `PATCH /api/vaccinations/:id/done` → `{ vaccination }` (`doneAt` = hari ini WIB); milik orang lain → 404
  - `GET /api/reminders` → `{ reminders: (VaccinationDto & { daysUntilDue: number })[] }`: belum selesai dan `dueDate` ≤ hari ini + 7 hari (WIB); `daysUntilDue` negatif = terlambat; urut paling mendesak dulu. Pengingat Tahap 1 = daftar ini + banner di UI (WhatsApp ada di Tahap 2).

- [ ] **Step 1: Tulis tes yang gagal**
```js
test('due hari ini → daysUntilDue 0; due kemarin → -1 (terlambat); due +8 hari → tidak muncul; due +7 → muncul');
test('yang sudah done tidak muncul di /reminders');
test('reminders hanya milik pemanggil; urut daysUntilDue naik');
test('PATCH done pada vaksin milik orang lain → 404');
test('dueDate "31-12-2026" atau "2026-02-30" → 400');
```
- [ ] **Step 2:** Run `npm --prefix server test -- vaccinations` → FAIL.
- [ ] **Step 3: Implementasi**; selisih hari dihitung di SQL dengan `(due_date - (now() AT TIME ZONE 'Asia/Jakarta')::date)`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(vaccinations): schedule, done, reminders"`

## Task 8: Rujukan oleh peternak

**Files:**
- Create: `server/src/referrals/routes.js` (bagian peternak)
- Modify: `server/src/app.js`, `server/src/scans/routes.js` (`GET /api/photos/:id` juga boleh untuk `dokter_hewan` bila scan-nya punya rujukan; `ScanDto.referral` terisi)
- Test: `server/src/referrals/referrals.test.js`

**Interfaces:**
- Consumes: `ScanDto`, tabel `referrals`.
- Produces: `POST /api/scans/:scanId/referral { consent: true, lat?: number(-90..90), lng?: number(-180..180), locationNote?: string(≤200) }` → 201 `{ referral: { id, scanId, status:'pending', lat, lng, locationNote, createdAt } }`.
  - `lat` dan `lng` harus ada berdua atau kosong berdua.
  - `consent` harus `true` (persetujuan berbagi foto dan lokasi, sesuai UU PDP di proposal); selain itu 400.
  - Hanya scan `merah` milik pemanggil; bukan merah → 400 `VALIDATION`; sudah ada rujukan → 409; scan orang lain → 404.

- [ ] **Step 1: Tulis tes yang gagal**
```js
test('rujukan scan merah dengan lat/lng → 201 status pending');
test('rujukan tanpa lat/lng tapi dengan locationNote → 201, lat null');                       // Review Focus 4
test('hanya lat tanpa lng → 400');
test('consent false atau tidak ada → 400');
test('scan kuning/hijau → 400; rujukan kedua pada scan sama → 409');
test('scan milik peternak lain → 404');                                                       // Review Focus 3
test('setelah rujukan, GET /api/scans/:id memuat referral {status:"pending"}');
test('dokter_hewan dapat GET /api/photos/:id untuk scan terrujuk, tidak untuk scan tak terrujuk (404)');
```
- [ ] **Step 2:** Run `npm --prefix server test -- referrals` → FAIL.
- [ ] **Step 3: Implementasi.**
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(referrals): farmer sends red case with photos and location"`

## Task 9: Peninjauan dokter hewan dan data latih

**Files:**
- Modify: `server/src/referrals/routes.js` (bagian dokter hewan), `server/src/referrals/referrals.test.js`
- Test: `server/src/referrals/referrals.test.js` (blok `describe('dokter hewan')`)

**Interfaces:**
- Consumes: `requireRole('dokter_hewan')`, `labeled_samples`.
- Produces: `ReferralDto = { id, scanId, status, farmer: { name, phone }, cow: { name, breed, ageMonths }, aiLevel, aiLabel, lat, lng, locationNote, createdAt, photos: {id, bodyPart}[], review: null | { finalLevel, finalLabel, note, reviewedAt } }`
  - `GET /api/referrals?status=pending|confirmed|corrected` (default `pending`; pending urut terlama dulu) → `{ referrals }`
  - `GET /api/referrals/:id` → `{ referral }`
  - `POST /api/referrals/:id/review` body `{ decision: 'confirm' } | { decision: 'correct', finalLevel, finalLabel, note?(≤500) }` → 200 `{ referral }`. Satu transaksi: `UPDATE referrals … WHERE id=$1 AND status='pending'` (0 baris → 409), isi `reviewed_by/at/final_*`, insert `labeled_samples` (`corrected` true bila `correct`). `confirm` → `final_*` = hasil AI. `correct` dengan level dan label sama seperti AI → 400 (pakai `confirm`).

- [ ] **Step 1: Tulis tes yang gagal**
```js
test('daftar pending hanya berisi rujukan pending, terlama dulu');
test('confirm → status confirmed, 1 baris labeled_samples dengan corrected=false, final = ai');
test('correct merah→kuning/mastitis → status corrected, labeled_samples.corrected=true, final_level kuning');
test('dua dokter menekan review serentak → satu 200, satu 409, labeled_samples tepat 1 baris');
test('review ulang rujukan yang sudah confirmed → 409');
test('correct tanpa finalLabel → 400; correct identik dengan AI → 400');
test('peternak memanggil GET /api/referrals → 403; admin → 403');
test('detail rujukan memuat farmer.phone dan photos; peternak pemilik melihat review di ScanDto.referral');
```
- [ ] **Step 2:** Run `npm --prefix server test -- referrals` → FAIL.
- [ ] **Step 3: Implementasi.**
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(referrals): vet review writes labeled training samples"`

## Task 10: API dasbor admin

**Files:**
- Create: `server/src/admin/routes.js`
- Modify: `server/src/app.js`
- Test: `server/src/admin/admin.test.js`

**Interfaces:**
- Produces (peran `admin` saja):
  - `GET /api/admin/summary` → `{ summary: { totalScans, byLevel: {hijau,kuning,merah}, byLabel: {pmk,lsd,mastitis,normal,tidak_jelas}, referrals: {pending,confirmed,corrected}, labeledSamples } }`; kunci yang tak punya data bernilai 0.
  - `GET /api/admin/map` → `{ points: { lat, lng, level, label, status, createdAt }[] }`: hanya rujukan berkoordinat; koordinat **dibulatkan 2 desimal** (~1 km) demi privasi; `level/label` = hasil dokter bila sudah ditinjau, kalau belum hasil AI.
  - Tidak ada nama peternak, nama sapi, atau URL foto di respons admin.

- [ ] **Step 1: Tulis tes yang gagal**
```js
test('summary menghitung scan done saja; pending tidak masuk');
test('summary.labeledSamples bertambah setelah review dokter');
test('map melewati rujukan tanpa koordinat dan tetap 200');                       // Review Focus 4
test('map membulatkan lat -6.914744 → -6.91');
test('level di map memakai final_level setelah dikoreksi dokter');
test('respons admin tidak mengandung "farmer", "cow", atau "photos" (JSON.stringify tidak cocok /photo|farmer|owner/)');
test('peternak dan dokter_hewan → 403');
```
- [ ] **Step 2:** Run `npm --prefix server test -- admin` → FAIL.
- [ ] **Step 3: Implementasi** dengan agregasi SQL (`GROUP BY`), tanpa menarik semua baris ke memori.
- [ ] **Step 4:** Run → PASS. Lalu jalankan seluruh suite: `npm --prefix server test` → semua PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(admin): summary and anonymized case map API"`

## Task 11: Scaffold client, API client, login/daftar, routing per peran

**Files:**
- Create: `client/` (Vite + React), `lib/api.js`, `lib/auth.jsx`, `pages/Login.jsx`, `pages/Register.jsx`, `components/BottomNav.jsx`, `App.jsx`, `styles.css`
- Test: `client/src/lib/api.test.js`, `client/src/pages/Login.test.jsx`

**Interfaces:**
- Produces:
  - `request(path: string, opts?: { method?, json?, formData? }): Promise<any>`: menambah `Authorization` dari `localStorage['sl_token']`, melempar `ApiError { status, code, message }` dari bentuk error global; 401 → hapus token dan kirim event `sl:logout`.
  - `AuthProvider` + `useAuth(): { user, login(email, password), register(data), logout(), loading }`.
  - Rute: `/masuk`, `/daftar`; setelah login redirect sesuai peran: `peternak → /`, `dokter_hewan → /dokter`, `admin → /admin`; akses ke rute peran lain → redirect ke beranda perannya.
  - Gaya: mobile-first, tombol minimal 48 px, font dasar 18 px (peternak 30–60 tahun), kontras tinggi.

- [ ] **Step 1: Tulis tes yang gagal**
```js
test('request menyertakan Bearer token dari localStorage');
test('respons error {error:{code:"QUOTA_EXCEEDED",message}} → ApiError dengan code itu');
test('login sukses sebagai dokter_hewan → navigasi ke /dokter');
test('login gagal menampilkan pesan error dari server, bukan "undefined"');
test('peternak yang membuka /admin diarahkan ke /');
```
- [ ] **Step 2:** Run `npm --prefix client test` → FAIL.
- [ ] **Step 3: Implementasi.** Proxy `/api` ke `localhost:3000` di `vite.config.js`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(client): scaffold, auth, role routing"`

## Task 12: UI sapi, vaksin, dan pengingat

**Files:**
- Create: `pages/CowList.jsx`, `pages/CowNew.jsx`, `pages/CowDetail.jsx`
- Modify: `App.jsx` (rute `/`, `/sapi/baru`, `/sapi/:id`)
- Test: `client/src/pages/CowList.test.jsx`

**Interfaces:**
- Consumes: `request`, endpoint Task 3 dan 7.
- Produces: `CowList` menampilkan banner pengingat dari `GET /api/reminders` (merah bila `daysUntilDue < 0`, teks `Terlambat N hari` / `Hari ini` / `N hari lagi`), daftar sapi, tombol `Tambah sapi` dan `Pindai`. `CowNew` memakai input umur dua kolom (tahun, bulan) yang dikirim sebagai `ageMonths`. `CowDetail` memuat riwayat pemindaian sapi itu dan jadwal vaksin (tambah, tandai selesai).

- [ ] **Step 1: Tulis tes yang gagal**
```js
test('banner menampilkan "Terlambat 2 hari" untuk daysUntilDue -2 dan "Hari ini" untuk 0');
test('tanpa sapi → ajakan "Tambah sapi pertama Anda"');
test('form umur 2 tahun 3 bulan mengirim ageMonths 27');
test('error server pada tambah sapi tampil sebagai pesan, form tidak hilang');
```
- [ ] **Step 2:** Run → FAIL. **Step 3: Implementasi.** **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(client): cows, vaccines, reminders"`

## Task 13: Alur pemindaian, hasil, riwayat, dan kuota

**Files:**
- Create: `lib/image.js`, `components/LevelBadge.jsx`, `components/QuotaBar.jsx`, `pages/Scan.jsx`, `pages/Result.jsx`, `pages/History.jsx`
- Modify: `App.jsx`
- Test: `client/src/lib/image.test.js`, `client/src/pages/Scan.test.jsx`, `client/src/pages/Result.test.jsx`

**Interfaces:**
- Consumes: `POST /api/scans`, `GET /api/quota`, `POST /api/subscription/activate`, `ScanDto`.
- Produces:
  - `fitWithin(w: number, h: number, maxSide: number): { w: number, h: number }` (murni; tidak pernah memperbesar).
  - `compressImage(file: File, opts = { maxSide: 1280, quality: 0.8 }): Promise<Blob>` (canvas → JPEG) agar unggahan ringan di sinyal lemah.
  - Alur `Scan`: pilih sapi → empat slot foto (`kulit`, `mulut`, `kuku`, `ambing`, minimal satu terisi; `<input type="file" accept="image/*" capture="environment">`) → layar `Menganalisis...` → navigasi ke `/hasil/:id`. `QuotaBar` menampilkan `Sisa N dari 3 bulan ini`. Bila `QUOTA_EXCEEDED`: tampilkan layar `Kuota habis` dengan tombol `Berlangganan Rp15.000/bulan (simulasi, pembayaran belum aktif)` yang memanggil activate lalu mengulang.
  - `Result`: `LevelBadge` besar (🟢/🟡/🔴 plus teks, jangan hanya warna agar terbaca buta warna), label, `advice`, `disclaimer`; untuk `merah` tombol `Kirim ke dokter hewan`; bila `referral` ada tampilkan statusnya (`Menunggu dokter`, `Dikonfirmasi dokter`, `Dikoreksi dokter: <finalLabel>`).
  - `History`: daftar `ScanDto` terbaru dulu.

- [ ] **Step 1: Tulis tes yang gagal**
```js
test('fitWithin(4000,3000,1280) → {w:1280,h:960}; fitWithin(800,600,1280) → {w:800,h:600}');
test('tombol Analisis nonaktif sampai minimal satu foto dipilih');
test('hasil merah/pmk menampilkan teks "Curiga PMK. Pisahkan sapi, hubungi petugas." dan disclaimer persis');
test('hasil hijau tidak menampilkan tombol "Kirim ke dokter hewan"');
test('QUOTA_EXCEEDED menampilkan layar kuota dengan label "simulasi"; klik berlangganan memanggil activate');
test('VISION_FAILED menampilkan "Kuota Anda tidak terpakai" dan foto yang sudah dipilih tetap ada untuk dicoba lagi');
test('referral.status corrected menampilkan "Dikoreksi dokter: mastitis"');
```
- [ ] **Step 2:** Run → FAIL. **Step 3: Implementasi.** Foto dikompres sebelum `FormData`. **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(client): scan flow, result, history, quota UI"`

## Task 14: UI kirim rujukan dengan geolokasi

**Files:**
- Create: `lib/geo.js`, `components/ReferralDialog.jsx`
- Modify: `pages/Result.jsx`
- Test: `client/src/lib/geo.test.js`, `client/src/components/ReferralDialog.test.jsx`

**Interfaces:**
- Consumes: `POST /api/scans/:scanId/referral`.
- Produces: `getPosition(timeoutMs = 10000): Promise<{ lat: number, lng: number } | null>` (null bila tidak didukung, ditolak, atau timeout; tidak pernah melempar). `ReferralDialog({ scanId, onSent })`: kotak persetujuan wajib (`Saya setuju foto dan lokasi dibagikan ke dokter hewan`), tombol `Gunakan lokasi saya`, kolom `Patokan lokasi (desa/kecamatan)` sebagai cadangan, kirim.

- [ ] **Step 1: Tulis tes yang gagal**
```js
test('getPosition → null saat navigator.geolocation tidak ada');                          // Review Focus 4
test('getPosition → null saat izin ditolak (error code 1) dan saat timeout');             // Review Focus 4
test('tombol Kirim nonaktif sampai kotak persetujuan dicentang');
test('lokasi ditolak: dialog menampilkan kolom patokan lokasi dan tetap bisa kirim tanpa lat/lng');
test('sukses → onSent dipanggil; 409 "sudah dirujuk" ditampilkan sebagai info, bukan crash');
```
- [ ] **Step 2:** Run → FAIL. **Step 3: Implementasi.** **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(client): referral dialog with graceful geolocation fallback"`

## Task 15: Antarmuka dokter hewan

**Files:**
- Create: `pages/VetInbox.jsx`, `pages/VetReview.jsx`
- Modify: `App.jsx` (rute `/dokter`, `/dokter/:id`)
- Test: `client/src/pages/VetReview.test.jsx`

**Interfaces:**
- Consumes: `GET /api/referrals`, `GET /api/referrals/:id`, `POST /api/referrals/:id/review`, `GET /api/photos/:id` (foto dimuat lewat `fetch` dengan Bearer lalu `URL.createObjectURL`, karena `<img src>` tidak mengirim header).
- Produces: `VetInbox` dengan tab `Menunggu / Dikonfirmasi / Dikoreksi`. `VetReview` menampilkan foto, hasil AI, data sapi, kontak peternak, lokasi (tautan peta bila ada koordinat); tombol `Konfirmasi` dan `Koreksi` (pilih level + label + catatan). 409 → pesan `Sudah ditinjau dokter lain` lalu kembali ke daftar.

- [ ] **Step 1: Tulis tes yang gagal**
```js
test('Konfirmasi mengirim {decision:"confirm"}');
test('Koreksi tanpa memilih label → tombol kirim nonaktif; terisi → body {decision:"correct", finalLevel, finalLabel, note}');
test('respons 409 menampilkan "Sudah ditinjau dokter lain" dan navigasi ke /dokter');
test('rujukan tanpa koordinat menampilkan patokan lokasi, tanpa tautan peta');
```
- [ ] **Step 2:** Run → FAIL. **Step 3: Implementasi.** **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(client): vet inbox and review"`

## Task 16: Dasbor admin dan peta sebaran

**Files:**
- Create: `pages/AdminDashboard.jsx`
- Modify: `App.jsx` (rute `/admin`)
- Test: `client/src/pages/AdminDashboard.test.jsx`

**Interfaces:**
- Consumes: `GET /api/admin/summary`, `GET /api/admin/map`.
- Produces: kartu angka (total pemindaian, hijau/kuning/merah, rujukan menunggu, data latih terkumpul), batang proporsi per label, peta Leaflet dengan penanda berwarna per `level`, legenda. Peta tanpa titik menampilkan teks `Belum ada kasus berlokasi`, bukan peta kosong rusak.

- [ ] **Step 1: Tulis tes yang gagal**
```js
test('menampilkan total, jumlah merah, dan labeledSamples dari summary');
test('points kosong → "Belum ada kasus berlokasi" dan komponen peta tidak dirender');    // Review Focus 4
test('3 points → 3 penanda; level merah memakai kelas warna merah'); // react-leaflet di-mock
```
- [ ] **Step 2:** Run → FAIL. **Step 3: Implementasi** (impor CSS Leaflet, perbaiki path ikon default marker). **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(client): admin dashboard and case map"`

## Task 17: Seed demo, uji alur penuh, siap deploy

**Files:**
- Create: `server/src/seed.js`, `docs/DEMO.md`, `Dockerfile` (server) dan catatan deploy di `docs/DEMO.md`
- Test: `server/src/seed.test.js`

**Interfaces:**
- Produces: `seed(pool): Promise<void>` idempoten (aman dijalankan dua kali): akun `admin@demo.id`, `dokter@demo.id`, `peternak@demo.id` (password dari env `SEED_PASSWORD`, bukan hardcode di repo), 3 sapi, 12 pemindaian bervariasi (termasuk 4 rujukan merah berkoordinat di sekitar sentra sapi Jawa, 2 sudah ditinjau), 2 vaksin jatuh tempo ≤ 7 hari. Skrip `npm --prefix server run seed`.
- `docs/DEMO.md`: urutan demo 5 menit untuk juri (peternak foto sapi → merah → rujukan → dokter koreksi → admin melihat peta dan angka data latih) dan daftar cek HTTPS/lingkungan.

- [ ] **Step 1: Tulis tes yang gagal**
```js
test('seed dua kali tidak menggandakan akun (count users sama)');
test('setelah seed, /api/admin/summary.labeledSamples >= 2 dan map.points.length >= 4');
```
- [ ] **Step 2:** Run `npm --prefix server test -- seed` → FAIL. **Step 3: Implementasi.** **Step 4:** Run → PASS; lalu `npm --prefix server test && npm --prefix client test` → semua PASS.
- [ ] **Step 5: Verifikasi manual di HP sungguhan** (tidak bisa diotomasi): deploy ke host ber-HTTPS dengan disk persisten untuk `UPLOAD_DIR`, lalu di HP Android jalankan alur `DEMO.md` dari awal: kamera terbuka dari slot foto, foto 4–8 MB terkompres dan terunggah di jaringan 3G, izin lokasi ditolak tetap bisa merujuk, peta admin tampil. Perbaiki temuan sebelum demo.
- [ ] **Step 6: Commit** `git commit -am "chore: demo seed, runbook, deploy notes"`

---

## Self-Review (sudah dijalankan)

1. **Cakupan spec:** daftar/masuk (2), tambah sapi (3, 12), foto→hijau/kuning/merah+saran (4, 6, 13), riwayat (6, 13), jadwal vaksin+pengingat (7, 12), rujukan merah+foto+lokasi (8, 14), daftar rujukan+konfirmasi/koreksi+data latih (9, 15), dasbor+peta (10, 16), kuota 3/bulan di server (5, 6), premium hanya status (5, 13). Tidak ada celah.
2. **Konsistensi nama:** `reserveScan/finalizeScan/releaseScan`, `findOwnedCow`, `applyPolicy/aggregate`, `ScanDto`, `ReferralDto`, `DISCLAIMER` dipakai sama di semua task.
3. **Proporsi:** kode hanya muncul sebagai nama tes dan aturan yang menentukan (tabel kebijakan, teks persis); tubuh fungsi tidak ditulis.
