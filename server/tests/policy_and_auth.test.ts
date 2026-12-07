import request from 'supertest';
import { describe, expect, test } from 'vitest';
import { loadConfig } from '../config.js';
import { translatePlaceholders } from '../db/client.js';
import { createPhotoStore, LocalDiskPhotoStore, SupabasePhotoStore } from '../scans/photoStore.js';
import { createTestContext, createTestUser } from '../test/helpers.js';
import { ADVICE, aggregate, applyPolicy } from '../vision/policy.js';

describe('vision policy & aggregation', () => {
  test.each([
    ['pmk', 0.6, 'merah'],
    ['pmk', 0.59, 'kuning'],
    ['lsd', 0.9, 'merah'],
    ['mastitis', 0.99, 'kuning'],
    ['normal', 0.8, 'hijau'],
    ['normal', 0.79, 'kuning'],
    ['tidak_jelas', 1, 'kuning'],
  ] as const)('applyPolicy(%s, %s) -> %s', (label, confidence, expectedLevel) => {
    expect(applyPolicy({ label, confidence }).level).toBe(expectedLevel);
  });

  test('normal dengan confidence rendah tidak pernah menghasilkan hijau', () => {
    expect(applyPolicy({ label: 'normal', confidence: 0.5 }).level).toBe('kuning');
  });

  test('aggregate([hijau, merah, hijau]) -> merah dari foto merah', () => {
    const res = aggregate([
      applyPolicy({ label: 'normal', confidence: 0.95 }),
      applyPolicy({ label: 'pmk', confidence: 0.85 }),
      applyPolicy({ label: 'normal', confidence: 0.9 }),
    ]);
    expect(res.level).toBe('merah');
    expect(res.label).toBe('pmk');
    expect(res.advice).toBe(ADVICE.merahPmk);
  });

  test('aggregate([hijau, kuning]) -> kuning', () => {
    const res = aggregate([
      applyPolicy({ label: 'normal', confidence: 0.95 }),
      applyPolicy({ label: 'tidak_jelas', confidence: 0.4 }),
    ]);
    expect(res.level).toBe('kuning');
  });
});

describe('vercel & supabase adapters', () => {
  test('translatePlaceholders mengubah ? menjadi $1, $2 tanpa menyentuh string literal', () => {
    const sql = `SELECT * FROM users WHERE email = ? AND bio != 'apa?' AND role = ?`;
    expect(translatePlaceholders(sql)).toBe(
      `SELECT * FROM users WHERE email = $1 AND bio != 'apa?' AND role = $2`,
    );
  });

  test('createPhotoStore memilih SupabasePhotoStore saat kredensial tersedia', () => {
    const baseCfg = loadConfig();
    const local = createPhotoStore({ ...baseCfg, supabaseUrl: '', supabaseServiceRoleKey: '' });
    expect(local).toBeInstanceOf(LocalDiskPhotoStore);

    const supa = createPhotoStore({
      ...baseCfg,
      supabaseUrl: 'https://demo.supabase.co',
      supabaseServiceRoleKey: 'service-role-key-placeholder',
    });
    expect(supa).toBeInstanceOf(SupabasePhotoStore);
  });
});

describe('schema, auth, cows, quota, scans, referrals, admin & seed', () => {
  test('GET /api/health -> 200 { ok: true, db }', async () => {
    const { app } = createTestContext();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, db: 'sqlite' });
  });

  test('register selalu membuat peternak walau body mengirim role admin', async () => {
    const { app } = createTestContext();
    const res = await request(app).post('/api/auth/register').send({
      name: 'Budi',
      email: 'budi@x.id',
      password: 'password123',
      role: 'admin',
    });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('peternak');
    expect(res.body.user.password_hash).toBeUndefined();
  });

  test('login gagal menampilkan pesan identik untuk email tidak dikenal & sandi salah', async () => {
    const { app } = createTestContext();
    await request(app).post('/api/auth/register').send({
      name: 'Budi',
      email: 'budi2@x.id',
      password: 'password123',
    });

    const r1 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'tidakada@x.id', password: 'password123' });
    const r2 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'budi2@x.id', password: 'salahpassword' });

    expect(r1.status).toBe(401);
    expect(r2.status).toBe(401);
    expect(r1.body.error.message).toBe(r2.body.error.message);
  });

  test('isolasi kepemilikan sapi & foto antar peternak -> 404', async () => {
    const { db, app } = createTestContext();
    const farmerA = await createTestUser(db, { role: 'peternak' });
    const farmerB = await createTestUser(db, { role: 'peternak' });

    const cowRes = await request(app)
      .post('/api/cows')
      .set('Authorization', `Bearer ${farmerA.token}`)
      .send({ name: 'Sapi A', breed: 'Limousin', ageMonths: 24 });
    expect(cowRes.status).toBe(201);

    const getByB = await request(app)
      .get(`/api/cows/${cowRes.body.cow.id}`)
      .set('Authorization', `Bearer ${farmerB.token}`);
    expect(getByB.status).toBe(404);
    expect(getByB.body.error.code).toBe('NOT_FOUND');
  });

  test('photoUrl dengan skema javascript: ditolak 400 VALIDATION', async () => {
    const { db, app } = createTestContext();
    const farmer = await createTestUser(db, { role: 'peternak' });
    const res = await request(app)
      .post('/api/cows')
      .set('Authorization', `Bearer ${farmer.token}`)
      .send({
        name: 'Sapi Test',
        breed: 'Limousin',
        ageMonths: 12,
        photoUrl: 'javascript:alert(1)',
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  test('cookie session membutuhkan header X-Requested-With atau Origin yang cocok pada mutasi', async () => {
    const { db, app } = createTestContext();
    const farmer = await createTestUser(db, { role: 'peternak' });
    const cookie = `sl_session=${encodeURIComponent(farmer.token)}`;

    const blocked = await request(app)
      .post('/api/cows')
      .set('Cookie', cookie)
      .send({ name: 'Sapi CSRF', breed: 'PO', ageMonths: 10 });
    expect(blocked.status).toBe(403);

    const allowed = await request(app)
      .post('/api/cows')
      .set('Cookie', cookie)
      .set('X-Requested-With', 'SmartLivestock')
      .send({ name: 'Sapi Aman', breed: 'PO', ageMonths: 10 });
    expect(allowed.status).toBe(201);
  });
});
