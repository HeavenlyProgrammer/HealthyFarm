import request from 'supertest';
import { describe, expect, test } from 'vitest';
import { jakartaDateString } from '../db/database.ts';
import { getQuota, reserveScan } from '../quota/service.ts';
import { seed } from '../seed.ts';
import { createTestContext, createTestUser, makeJpegBuffer } from '../test/helpers.ts';
import { VisionError } from '../vision/classifier.ts';
import { DISCLAIMER } from '../vision/policy.ts';

describe('quota, scans, vaccinations, referrals, admin & seed end-to-end', () => {
  test('kuota 3/bulan Asia/Jakarta + batas 23:30 WIB akhir bulan vs 00:10 WIB bulan baru', async () => {
    const { db } = createTestContext();
    const { user } = await createTestUser(db, { role: 'peternak' });
    const cowId = 'cow-1';
    await db.execute(
      `INSERT INTO cows (id, owner_id, name, breed, age_months, created_at)
       VALUES (?, ?, 'Sapi Test', 'PO', 12, ?)`,
      [cowId, user.id, new Date().toISOString()],
    );

    // 2026-11-30 23:30 WIB == 2026-11-30T16:30:00.000Z
    const novEnd = new Date('2026-11-30T16:30:00.000Z');
    // 2026-12-01 00:10 WIB == 2026-11-30T17:10:00.000Z
    const decStart = new Date('2026-11-30T17:10:00.000Z');

    await reserveScan(db, { userId: user.id, cowId, now: novEnd });
    expect((await getQuota(db, user.id, 3, novEnd)).used).toBe(1);
    expect((await getQuota(db, user.id, 3, decStart)).used).toBe(0);

    await reserveScan(db, { userId: user.id, cowId, now: decStart });
    await reserveScan(db, { userId: user.id, cowId, now: decStart });
    await reserveScan(db, { userId: user.id, cowId, now: decStart });
    await expect(
      reserveScan(db, { userId: user.id, cowId, now: decStart }),
    ).rejects.toThrow(/Kuota gratis bulan ini habis/);
  });

  test('vision gagal -> 502 VISION_FAILED, kuota tidak terpakai, photoStore bersih', async () => {
    const { db, classifier, photoStore, app } = createTestContext();
    const farmer = await createTestUser(db, { role: 'peternak' });
    const cowRes = await request(app)
      .post('/api/cows')
      .set('Authorization', `Bearer ${farmer.token}`)
      .send({ name: 'Sapi Uji', breed: 'Limousin', ageMonths: 20 });

    classifier.setNext(new VisionError('API timeout'));

    const res = await request(app)
      .post('/api/scans')
      .set('Authorization', `Bearer ${farmer.token}`)
      .field('cowId', cowRes.body.cow.id)
      .field('bodyParts', 'mulut')
      .attach('photos', makeJpegBuffer(), 'foto.jpg');

    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('VISION_FAILED');
    expect(res.body.error.message).toContain('Kuota Anda tidak terpakai');
    expect((await getQuota(db, farmer.user.id)).used).toBe(0);
    expect(photoStore.size()).toBe(0);
  });

  test('magic bytes palsu (.txt berpura-pura JPEG) ditolak 400', async () => {
    const { db, app } = createTestContext();
    const farmer = await createTestUser(db, { role: 'peternak' });
    const cowRes = await request(app)
      .post('/api/cows')
      .set('Authorization', `Bearer ${farmer.token}`)
      .send({ name: 'Sapi Uji', breed: 'Limousin', ageMonths: 20 });

    const res = await request(app)
      .post('/api/scans')
      .set('Authorization', `Bearer ${farmer.token}`)
      .field('cowId', cowRes.body.cow.id)
      .field('bodyParts', 'kulit')
      .attach('photos', Buffer.from('not an image at all'), 'fake.jpg');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  test('alur penuh: scan merah -> rujukan tanpa GPS -> tinjauan dokter -> admin map & labeledSamples', async () => {
    const { db, classifier, app } = createTestContext();
    const farmer = await createTestUser(db, { role: 'peternak' });
    const vet1 = await createTestUser(db, { role: 'dokter_hewan' });
    const vet2 = await createTestUser(db, { role: 'dokter_hewan' });
    const admin = await createTestUser(db, { role: 'admin' });

    const cowRes = await request(app)
      .post('/api/cows')
      .set('Authorization', `Bearer ${farmer.token}`)
      .send({ name: 'Sapi Merah', breed: 'Simmental', ageMonths: 24 });

    classifier.setNext({ label: 'pmk', confidence: 0.89 });
    const scanRes = await request(app)
      .post('/api/scans')
      .set('Authorization', `Bearer ${farmer.token}`)
      .field('cowId', cowRes.body.cow.id)
      .field('bodyParts', 'mulut')
      .attach('photos', makeJpegBuffer(), 'mulut.jpg');

    expect(scanRes.status).toBe(201);
    expect(scanRes.body.scan.level).toBe('merah');
    expect(scanRes.body.scan.disclaimer).toBe(DISCLAIMER);

    const refRes = await request(app)
      .post(`/api/scans/${scanRes.body.scan.id}/referral`)
      .set('Authorization', `Bearer ${farmer.token}`)
      .send({ consent: true, locationNote: 'Desa Makmur' });
    expect(refRes.status).toBe(201);
    expect(refRes.body.referral.lat).toBeNull();

    const photoId = scanRes.body.scan.photos[0].id;
    const adminPhoto = await request(app)
      .get(`/api/photos/${photoId}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminPhoto.status).toBe(403);

    const vetPhoto = await request(app)
      .get(`/api/photos/${photoId}`)
      .set('Authorization', `Bearer ${vet1.token}`);
    expect(vetPhoto.status).toBe(200);

    const rev1 = await request(app)
      .post(`/api/referrals/${refRes.body.referral.id}/review`)
      .set('Authorization', `Bearer ${vet1.token}`)
      .send({
        decision: 'correct',
        finalLevel: 'kuning',
        finalLabel: 'mastitis',
        note: 'Bukan PMK',
      });
    expect(rev1.status).toBe(200);
    expect(rev1.body.referral.status).toBe('corrected');

    const rev2 = await request(app)
      .post(`/api/referrals/${refRes.body.referral.id}/review`)
      .set('Authorization', `Bearer ${vet2.token}`)
      .send({ decision: 'confirm' });
    expect(rev2.status).toBe(409);

    const sumRes = await request(app)
      .get('/api/admin/summary')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(sumRes.status).toBe(200);
    expect(sumRes.body.summary.labeledSamples).toBe(1);
    expect(JSON.stringify(sumRes.body)).not.toMatch(/photo|farmer|owner/i);

    const mapRes = await request(app)
      .get('/api/admin/map')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(mapRes.status).toBe(200);
    expect(mapRes.body.points).toEqual([]);
  });

  test('reminders vaksin menghitung daysUntilDue dan menyaring yang sudah done', async () => {
    const { db, app } = createTestContext();
    const farmer = await createTestUser(db, { role: 'peternak' });
    const cowRes = await request(app)
      .post('/api/cows')
      .set('Authorization', `Bearer ${farmer.token}`)
      .send({ name: 'Sapi Vaksin', breed: 'PO', ageMonths: 18 });

    const todayStr = jakartaDateString();
    const addDays = (delta: number) => {
      const [y, m, d] = todayStr.split('-').map(Number);
      return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
    };

    const v1 = await request(app)
      .post(`/api/cows/${cowRes.body.cow.id}/vaccinations`)
      .set('Authorization', `Bearer ${farmer.token}`)
      .send({ vaccineName: 'PMK Terlambat', dueDate: addDays(-1) });
    await request(app)
      .post(`/api/cows/${cowRes.body.cow.id}/vaccinations`)
      .set('Authorization', `Bearer ${farmer.token}`)
      .send({ vaccineName: 'Anthrax +7', dueDate: addDays(7) });
    await request(app)
      .post(`/api/cows/${cowRes.body.cow.id}/vaccinations`)
      .set('Authorization', `Bearer ${farmer.token}`)
      .send({ vaccineName: 'Jauh +8', dueDate: addDays(8) });

    const remRes = await request(app)
      .get('/api/reminders')
      .set('Authorization', `Bearer ${farmer.token}`);
    expect(remRes.status).toBe(200);
    expect(remRes.body.reminders.map((r: { daysUntilDue: number }) => r.daysUntilDue)).toEqual([
      -1, 7,
    ]);

    await request(app)
      .patch(`/api/vaccinations/${v1.body.vaccination.id}/done`)
      .set('Authorization', `Bearer ${farmer.token}`);
    const remAfter = await request(app)
      .get('/api/reminders')
      .set('Authorization', `Bearer ${farmer.token}`);
    expect(remAfter.body.reminders).toHaveLength(1);

    const unauthRem = await request(app).get('/api/reminders');
    expect(unauthRem.status).toBe(401);
    const vet = await createTestUser(db, { role: 'dokter_hewan' });
    const vetRem = await request(app)
      .get('/api/reminders')
      .set('Authorization', `Bearer ${vet.token}`);
    expect(vetRem.status).toBe(403);
  });

  test('dua request POST /api/scans paralel saat kuota tersisa 1 hanya mengizinkan satu scan', async () => {
    const { db, app } = createTestContext();
    const farmer = await createTestUser(db, { role: 'peternak' });
    const cowRes = await request(app)
      .post('/api/cows')
      .set('Authorization', `Bearer ${farmer.token}`)
      .send({ name: 'Sapi Kuota', breed: 'PO', ageMonths: 14 });

    await reserveScan(db, { userId: farmer.user.id, cowId: cowRes.body.cow.id });
    await reserveScan(db, { userId: farmer.user.id, cowId: cowRes.body.cow.id });
    expect((await getQuota(db, farmer.user.id)).used).toBe(2);

    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/scans')
        .set('Authorization', `Bearer ${farmer.token}`)
        .field('cowId', cowRes.body.cow.id)
        .field('bodyParts', 'kulit')
        .attach('photos', makeJpegBuffer(), 'a.jpg'),
      request(app)
        .post('/api/scans')
        .set('Authorization', `Bearer ${farmer.token}`)
        .field('cowId', cowRes.body.cow.id)
        .field('bodyParts', 'kulit')
        .attach('photos', makeJpegBuffer(), 'b.jpg'),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 403]);
    const rejected = r1.status === 403 ? r1 : r2;
    expect(rejected.body.error.code).toBe('QUOTA_EXCEEDED');
    expect((await getQuota(db, farmer.user.id)).used).toBe(3);
  });

  test('seed idempoten dan menghasilkan data admin yang valid', async () => {
    const { db, photoStore, app } = createTestContext();
    await seed(db, photoStore);
    const count1 = Number(
      (await db.queryOne<{ c: number | string }>('SELECT COUNT(*) AS c FROM users'))?.c ?? 0,
    );
    await seed(db, photoStore);
    const count2 = Number(
      (await db.queryOne<{ c: number | string }>('SELECT COUNT(*) AS c FROM users'))?.c ?? 0,
    );
    expect(count1).toBe(count2);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@demo.id', password: process.env.SEED_PASSWORD || 'demo1234' });
    expect(loginRes.status).toBe(200);

    const sumRes = await request(app)
      .get('/api/admin/summary')
      .set('Authorization', `Bearer ${loginRes.body.token}`);
    expect(sumRes.body.summary.labeledSamples).toBeGreaterThanOrEqual(2);

    const mapRes = await request(app)
      .get('/api/admin/map')
      .set('Authorization', `Bearer ${loginRes.body.token}`);
    expect(mapRes.body.points.length).toBeGreaterThanOrEqual(4);
    expect(mapRes.body.points[0].lat).toBe(Math.round(mapRes.body.points[0].lat * 100) / 100);
  });
});
