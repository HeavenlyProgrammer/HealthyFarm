import crypto from 'node:crypto';

export interface AppConfig {
  port: number;
  isVercel: boolean;
  sqlitePath: string;
  databaseUrl: string;
  jwtSecret: string;
  geminiApiKey: string;
  uploadDir: string;
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
  supabaseStorageBucket: string;
  enableDemoSeed: boolean;
  freeScansPerMonth: number;
  tz: string;
}

const runtimeFallbackJwtSecret = crypto.randomBytes(32).toString('hex');

export function loadConfig(): AppConfig {
  const isVercel = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
  const jwtSecret = process.env.JWT_SECRET?.trim() || runtimeFallbackJwtSecret;

  if (!process.env.JWT_SECRET?.trim() && process.env.NODE_ENV === 'production') {
    console.warn(
      'PERINGATAN: JWT_SECRET belum diatur. Menggunakan kunci sementara di memori; sesi akan reset saat cold start.',
    );
  }

  return {
    port: Number(process.env.PORT || 3000),
    isVercel,
    sqlitePath:
      process.env.SQLITE_PATH?.trim() ||
      (isVercel ? '/tmp/smart_livestock.db' : './data/smart_livestock.db'),
    databaseUrl: process.env.DATABASE_URL?.trim() || '',
    jwtSecret,
    geminiApiKey:
      process.env.GEMINI_API_KEY?.trim() ||
      process.env.VISION_API_KEY?.trim() ||
      '',
    uploadDir:
      process.env.UPLOAD_DIR?.trim() || (isVercel ? '/tmp/uploads' : './uploads'),
    supabaseUrl: process.env.SUPABASE_URL?.trim() || '',
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '',
    supabaseStorageBucket:
      process.env.SUPABASE_STORAGE_BUCKET?.trim() || 'scan-photos',
    enableDemoSeed: process.env.ENABLE_DEMO_SEED !== 'false',
    freeScansPerMonth: 3,
    tz: 'Asia/Jakarta',
  };
}
