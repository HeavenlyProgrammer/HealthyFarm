import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppConfig } from '../config.js';

export type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export function detectImageMime(buf: Buffer): AllowedImageMime | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export interface PhotoStore {
  save(buf: Buffer, mime: AllowedImageMime): Promise<string>;
  get(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
}

const EXT_MAP: Record<AllowedImageMime, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function sanitizePhotoKey(key: string): string {
  const safeKey = path.posix.basename(key);
  if (!safeKey || safeKey === '.' || safeKey === '..' || safeKey !== key) {
    throw new Error('Invalid photo key');
  }
  return safeKey;
}

export class LocalDiskPhotoStore implements PhotoStore {
  private dir: string;

  constructor(uploadDir: string) {
    this.dir = path.resolve(uploadDir);
  }

  async save(buf: Buffer, mime: AllowedImageMime): Promise<string> {
    await fs.mkdir(this.dir, { recursive: true });
    const key = `${crypto.randomUUID()}.${EXT_MAP[mime]}`;
    const targetPath = path.resolve(this.dir, key);
    if (!targetPath.startsWith(this.dir + path.sep)) {
      throw new Error('Invalid photo path');
    }
    await fs.writeFile(targetPath, buf);
    return key;
  }

  async get(key: string): Promise<Buffer> {
    const safeKey = sanitizePhotoKey(key);
    const targetPath = path.resolve(this.dir, safeKey);
    if (!targetPath.startsWith(this.dir + path.sep)) {
      throw new Error('Invalid photo path');
    }
    return fs.readFile(targetPath);
  }

  async remove(key: string): Promise<void> {
    const safeKey = sanitizePhotoKey(key);
    const targetPath = path.resolve(this.dir, safeKey);
    if (!targetPath.startsWith(this.dir + path.sep)) {
      throw new Error('Invalid photo path');
    }
    await fs.rm(targetPath, { force: true });
  }
}

export class SupabasePhotoStore implements PhotoStore {
  private client: SupabaseClient;
  private bucket: string;

  constructor(opts: { url: string; serviceRoleKey: string; bucket: string }) {
    this.client = createClient(opts.url, opts.serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    this.bucket = opts.bucket;
  }

  async save(buf: Buffer, mime: AllowedImageMime): Promise<string> {
    const key = `${crypto.randomUUID()}.${EXT_MAP[mime]}`;
    const { error } = await this.client.storage.from(this.bucket).upload(key, buf, {
      contentType: mime,
      upsert: false,
    });
    if (error) {
      throw new Error(`Supabase Storage upload failed: ${error.message}`);
    }
    return key;
  }

  async get(key: string): Promise<Buffer> {
    const safeKey = sanitizePhotoKey(key);
    const { data, error } = await this.client.storage.from(this.bucket).download(safeKey);
    if (error || !data) {
      throw new Error(`Supabase Storage download failed: ${error?.message ?? 'missing file'}`);
    }
    return Buffer.from(await data.arrayBuffer());
  }

  async remove(key: string): Promise<void> {
    const safeKey = sanitizePhotoKey(key);
    await this.client.storage.from(this.bucket).remove([safeKey]);
  }
}

export class MemoryPhotoStore implements PhotoStore {
  private files = new Map<string, Buffer>();

  async save(buf: Buffer, mime: AllowedImageMime): Promise<string> {
    const key = `${crypto.randomUUID()}.${EXT_MAP[mime]}`;
    this.files.set(key, Buffer.from(buf));
    return key;
  }

  async get(key: string): Promise<Buffer> {
    const buf = this.files.get(key);
    if (!buf) {
      throw new Error(`Photo not found: ${key}`);
    }
    return buf;
  }

  async remove(key: string): Promise<void> {
    this.files.delete(key);
  }

  size(): number {
    return this.files.size;
  }
}

export function createPhotoStore(config: AppConfig): PhotoStore {
  if (config.supabaseUrl && config.supabaseServiceRoleKey) {
    return new SupabasePhotoStore({
      url: config.supabaseUrl,
      serviceRoleKey: config.supabaseServiceRoleKey,
      bucket: config.supabaseStorageBucket,
    });
  }
  return new LocalDiskPhotoStore(config.uploadDir);
}
