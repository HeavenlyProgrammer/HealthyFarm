import crypto from 'node:crypto';
import zlib from 'node:zlib';
import bcrypt from 'bcryptjs';
import { jakartaDateString, type Db } from './db/database.ts';
import type { PhotoStore } from './scans/photoStore.ts';
import { ADVICE, type BodyPart, type Label, type Level } from './vision/policy.ts';

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

export function createSeedPng(
  bg: [number, number, number],
  ring: [number, number, number],
): Buffer {
  const width = 160;
  const height = 120;
  const raw = Buffer.alloc((width * 3 + 1) * height);

  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 3 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const dx = x - width / 2;
      const dy = y - height / 2;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const isRing = dist >= 22 && dist <= 32;
      const isCenter = dist < 22;

      const idx = rowStart + 1 + x * 3;
      if (isRing) {
        raw[idx] = ring[0];
        raw[idx + 1] = ring[1];
        raw[idx + 2] = ring[2];
      } else if (isCenter) {
        raw[idx] = Math.min(255, bg[0] + 24);
        raw[idx + 1] = Math.min(255, bg[1] + 20);
        raw[idx + 2] = Math.min(255, bg[2] + 18);
      } else {
        const shade = Math.round(((x + y) / (width + height)) * 20);
        raw[idx] = Math.max(0, bg[0] - shade);
        raw[idx + 1] = Math.max(0, bg[1] - shade);
        raw[idx + 2] = Math.max(0, bg[2] - shade);
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw);
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

export async function seed(db: Db, photoStore: PhotoStore): Promise<void> {
  const existingAdmin = await db.queryOne<{ id: string }>(
    'SELECT id FROM users WHERE email = ?',
    ['admin@demo.id'],
  );

  if (existingAdmin) {
    return;
  }

  const seedPassword = process.env.SEED_PASSWORD || 'demo1234';
  const passwordHash = await bcrypt.hash(seedPassword, 10);
  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
  const todayStr = jakartaDateString(now);

  const redPngKey = await photoStore.save(createSeedPng([180, 120, 110], [191, 7, 21]), 'image/png');
  const yellowPngKey = await photoStore.save(
    createSeedPng([190, 165, 125], [181, 97, 0]),
    'image/png',
  );
  const greenPngKey = await photoStore.save(
    createSeedPng([145, 170, 150], [0, 137, 85]),
    'image/png',
  );

  const adminId = crypto.randomUUID();
  const vetId = crypto.randomUUID();
  const farmerId = crypto.randomUUID();
  const farmer2Id = crypto.randomUUID();

  try {
    await db.transaction(async (tx) => {
      const insertUserSql = `INSERT INTO users (id, email, name, phone, password_hash, role, is_premium, farm_location, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`;

      await tx.execute(insertUserSql, [
        adminId,
        'admin@demo.id',
        'Admin Dinas Peternakan',
        '081100000001',
        passwordHash,
        'admin',
        'Dinas Peternakan Jawa Timur',
        hoursAgo(200),
      ]);
      await tx.execute(insertUserSql, [
        vetId,
        'dokter@demo.id',
        'Drh. Hendra Wijaya',
        '081200000002',
        passwordHash,
        'dokter_hewan',
        'Klinik Puskeswan Sumbermakmur',
        hoursAgo(200),
      ]);
      await tx.execute(insertUserSql, [
        farmerId,
        'peternak@demo.id',
        'Pak Slamet',
        '081234567890',
        passwordHash,
        'peternak',
        'Desa Sumbermakmur, Jawa',
        hoursAgo(200),
      ]);
      await tx.execute(insertUserSql, [
        farmer2Id,
        'suryani@demo.id',
        'Ibu Suryani',
        '085790123341',
        passwordHash,
        'peternak',
        'Kec. Widang, Tuban',
        hoursAgo(180),
      ]);

      const cow1Id = crypto.randomUUID();
      const cow2Id = crypto.randomUUID();
      const cow3Id = crypto.randomUUID();
      const cow4Id = crypto.randomUUID();

      const insertCowSql = `INSERT INTO cows (id, owner_id, name, breed, age_months, photo_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`;

      await tx.execute(insertCowSql, [
        cow1Id,
        farmerId,
        'Sapi Limousin #01',
        'Limousin',
        27,
        'https://lh3.googleusercontent.com/aida/ALJJyrDMUkIGRI3bkVkAyQBnGtdY8q8spQU9w3Ioo-lbt6EzRRdGFH6yBL6n7qijcOydM2jdVRPB-OQI7WsZlbi12LYRabojYI5ub8eG03k-AkQnV0hp1AVxtcsVl2OF3WV0HnHO-avRcgP40vFQqGC37rqn_eSDV2124wNTheFfLe555pcrdx2ExSU8fEA1_EvVX-FC8Q7Qgvf7Cqxh_S5r6PiLGFL2Xj89hUOJzXbEk04iXil5zQo',
        hoursAgo(150),
      ]);
      await tx.execute(insertCowSql, [
        cow2Id,
        farmerId,
        'Sapi Simmental #02',
        'Simmental',
        20,
        'https://lh3.googleusercontent.com/aida/ALJJyrCqtnrhSb0mZbGuYAszepYO3ennRkXzO2PeU7TO02_gTjFpvJeSEV7d5OhnjIT1Uc5FdalDhwYR69rINrtKPRKVeS4JBaF2P-a0vYS44W_ywuHgzzViyWIskanRBL5T7rsRRtLyiUJRm_rPPKxi3hdvdk3T14aMbhm1Llr2RLQA-QA9wjAqrf82kyYAE1bCcR5wG51dSvGqw-_CR3NosfOGN4HFFnpIrRBwb74gT_vRDEf3Ewqw6w',
        hoursAgo(140),
      ]);
      await tx.execute(insertCowSql, [
        cow3Id,
        farmerId,
        'Sapi PO #03',
        'Sapi PO',
        34,
        null,
        hoursAgo(130),
      ]);
      await tx.execute(insertCowSql, [
        cow4Id,
        farmer2Id,
        'Sapi Brahman #04',
        'Brahman',
        24,
        null,
        hoursAgo(120),
      ]);

      const oldHoursBase = 24 * 35;
      const scanSpecs: Array<{
        id: string;
        userId: string;
        cowId: string;
        level: Level;
        label: Label;
        confidence: number;
        advice: string;
        bodyPart: BodyPart;
        fileKey: string;
        createdAt: string;
        referral?: {
          status: 'pending' | 'confirmed' | 'corrected';
          lat: number;
          lng: number;
          locationNote: string;
          finalLevel?: Level;
          finalLabel?: Label;
          vetNote?: string;
          hoursSince: number;
        };
      }> = [
        {
          id: crypto.randomUUID(),
          userId: farmerId,
          cowId: cow1Id,
          level: 'merah',
          label: 'pmk',
          confidence: 0.88,
          advice: ADVICE.merahPmk,
          bodyPart: 'mulut',
          fileKey: redPngKey,
          createdAt: hoursAgo(2),
          referral: {
            status: 'pending',
            lat: -6.9147,
            lng: 111.8832,
            locationNote: 'Kandang Utara, Desa Sumbermakmur',
            hoursSince: 1,
          },
        },
        {
          id: crypto.randomUUID(),
          userId: farmer2Id,
          cowId: cow4Id,
          level: 'merah',
          label: 'lsd',
          confidence: 0.84,
          advice: ADVICE.merahLsd,
          bodyPart: 'kulit',
          fileKey: redPngKey,
          createdAt: hoursAgo(5),
          referral: {
            status: 'pending',
            lat: -7.0521,
            lng: 112.1245,
            locationNote: 'Dusun Krajan RT 02, Kec. Widang',
            hoursSince: 4,
          },
        },
        {
          id: crypto.randomUUID(),
          userId: farmer2Id,
          cowId: cow4Id,
          level: 'merah',
          label: 'pmk',
          confidence: 0.91,
          advice: ADVICE.merahPmk,
          bodyPart: 'kuku',
          fileKey: redPngKey,
          createdAt: hoursAgo(30),
          referral: {
            status: 'confirmed',
            lat: -6.8834,
            lng: 111.7512,
            locationNote: 'Desa Ngampel, Dekat Balai Desa',
            finalLevel: 'merah',
            finalLabel: 'pmk',
            vetNote: 'Ditemukan lesi vesikular pada celah kuku, segera isolasi.',
            hoursSince: 20,
          },
        },
        {
          id: crypto.randomUUID(),
          userId: farmer2Id,
          cowId: cow4Id,
          level: 'merah',
          label: 'pmk',
          confidence: 0.72,
          advice: ADVICE.merahPmk,
          bodyPart: 'ambing',
          fileKey: yellowPngKey,
          createdAt: hoursAgo(48),
          referral: {
            status: 'corrected',
            lat: -7.1188,
            lng: 111.9541,
            locationNote: 'Kandang Selatan, Desa Plumpang',
            finalLevel: 'kuning',
            finalLabel: 'mastitis',
            vetNote:
              'Pembengkakan lokal pada ambing tanpa lesi mulut/kuku; mengarah ke mastitis.',
            hoursSince: 36,
          },
        },
        {
          id: crypto.randomUUID(),
          userId: farmerId,
          cowId: cow2Id,
          level: 'kuning',
          label: 'mastitis',
          confidence: 0.77,
          advice: ADVICE.kuningMastitis,
          bodyPart: 'ambing',
          fileKey: yellowPngKey,
          createdAt: hoursAgo(oldHoursBase + 24),
        },
        {
          id: crypto.randomUUID(),
          userId: farmerId,
          cowId: cow1Id,
          level: 'hijau',
          label: 'normal',
          confidence: 0.95,
          advice: ADVICE.hijau,
          bodyPart: 'kulit',
          fileKey: greenPngKey,
          createdAt: hoursAgo(oldHoursBase + 48),
        },
        {
          id: crypto.randomUUID(),
          userId: farmerId,
          cowId: cow3Id,
          level: 'hijau',
          label: 'normal',
          confidence: 0.92,
          advice: ADVICE.hijau,
          bodyPart: 'mulut',
          fileKey: greenPngKey,
          createdAt: hoursAgo(oldHoursBase + 72),
        },
        {
          id: crypto.randomUUID(),
          userId: farmerId,
          cowId: cow2Id,
          level: 'kuning',
          label: 'tidak_jelas',
          confidence: 0.45,
          advice: ADVICE.kuningUnclear,
          bodyPart: 'kuku',
          fileKey: yellowPngKey,
          createdAt: hoursAgo(oldHoursBase + 96),
        },
        {
          id: crypto.randomUUID(),
          userId: farmer2Id,
          cowId: cow4Id,
          level: 'hijau',
          label: 'normal',
          confidence: 0.89,
          advice: ADVICE.hijau,
          bodyPart: 'kulit',
          fileKey: greenPngKey,
          createdAt: hoursAgo(oldHoursBase + 120),
        },
        {
          id: crypto.randomUUID(),
          userId: farmerId,
          cowId: cow3Id,
          level: 'kuning',
          label: 'lsd',
          confidence: 0.54,
          advice: ADVICE.kuningSuspect,
          bodyPart: 'kulit',
          fileKey: yellowPngKey,
          createdAt: hoursAgo(oldHoursBase + 144),
        },
        {
          id: crypto.randomUUID(),
          userId: farmerId,
          cowId: cow1Id,
          level: 'hijau',
          label: 'normal',
          confidence: 0.94,
          advice: ADVICE.hijau,
          bodyPart: 'kuku',
          fileKey: greenPngKey,
          createdAt: hoursAgo(oldHoursBase + 168),
        },
        {
          id: crypto.randomUUID(),
          userId: farmer2Id,
          cowId: cow4Id,
          level: 'hijau',
          label: 'normal',
          confidence: 0.9,
          advice: ADVICE.hijau,
          bodyPart: 'mulut',
          fileKey: greenPngKey,
          createdAt: hoursAgo(oldHoursBase + 192),
        },
      ];

      for (const s of scanSpecs) {
        await tx.execute(
          `INSERT INTO scans (id, user_id, cow_id, status, level, label, confidence, advice, created_at)
           VALUES (?, ?, ?, 'done', ?, ?, ?, ?, ?)`,
          [s.id, s.userId, s.cowId, s.level, s.label, s.confidence, s.advice, s.createdAt],
        );
        await tx.execute(
          `INSERT INTO scan_photos (id, scan_id, body_part, file_key, mime, created_at)
           VALUES (?, ?, ?, ?, 'image/png', ?)`,
          [crypto.randomUUID(), s.id, s.bodyPart, s.fileKey, s.createdAt],
        );

        if (s.referral) {
          const refId = crypto.randomUUID();
          const refCreatedAt = hoursAgo(s.referral.hoursSince);
          const reviewed = s.referral.status !== 'pending';
          await tx.execute(
            `INSERT INTO referrals
             (id, scan_id, farmer_id, status, consent, lat, lng, location_note, reviewed_by, reviewed_at, final_level, final_label, vet_note, created_at)
             VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              refId,
              s.id,
              s.userId,
              s.referral.status,
              s.referral.lat,
              s.referral.lng,
              s.referral.locationNote,
              reviewed ? vetId : null,
              reviewed ? refCreatedAt : null,
              s.referral.finalLevel ?? null,
              s.referral.finalLabel ?? null,
              s.referral.vetNote ?? null,
              refCreatedAt,
            ],
          );

          if (reviewed && s.referral.finalLevel && s.referral.finalLabel) {
            await tx.execute(
              `INSERT INTO labeled_samples
               (id, referral_id, scan_id, vet_id, ai_level, ai_label, final_level, final_label, corrected, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                crypto.randomUUID(),
                refId,
                s.id,
                vetId,
                s.level,
                s.label,
                s.referral.finalLevel,
                s.referral.finalLabel,
                s.referral.status === 'corrected' ? 1 : 0,
                refCreatedAt,
              ],
            );
          }
        }
      }

      const insertVacSql = `INSERT INTO vaccinations (id, cow_id, vaccine_name, due_date, done_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`;

      await tx.execute(insertVacSql, [
        crypto.randomUUID(),
        cow1Id,
        'Vaksin PMK (Booster)',
        addDays(todayStr, -2),
        null,
        hoursAgo(240),
      ]);
      await tx.execute(insertVacSql, [
        crypto.randomUUID(),
        cow1Id,
        'Vaksin Anthrax',
        addDays(todayStr, 5),
        null,
        hoursAgo(240),
      ]);
      await tx.execute(insertVacSql, [
        crypto.randomUUID(),
        cow1Id,
        'Vitamin & Obat Cacing',
        addDays(todayStr, -20),
        addDays(todayStr, -20),
        hoursAgo(500),
      ]);
    });
  } catch (err) {
    // Handle race where two cold-start serverless instances seed concurrently
    await Promise.allSettled([
      photoStore.remove(redPngKey),
      photoStore.remove(yellowPngKey),
      photoStore.remove(greenPngKey),
    ]);
    const check = await db.queryOne<{ id: string }>('SELECT id FROM users WHERE email = ?', [
      'admin@demo.id',
    ]);
    if (!check) {
      throw err;
    }
  }
}

const isMain = process.argv[1]?.endsWith('seed.ts');
if (isMain) {
  const { loadConfig } = await import('./config.ts');
  const { openDatabase } = await import('./db/database.ts');
  const { createPhotoStore } = await import('./scans/photoStore.ts');

  const cfg = loadConfig();
  const db = await openDatabase({
    sqlitePath: cfg.sqlitePath,
    databaseUrl: cfg.databaseUrl,
    isVercel: cfg.isVercel,
  });
  const store = createPhotoStore(cfg);
  await seed(db, store);
  await db.close();
  console.log('Seed selesai.');
}
