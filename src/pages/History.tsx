import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthPhoto } from '../components/AuthPhoto';
import { LevelBadge } from '../components/LevelBadge';
import { MaterialIcon } from '../components/MaterialIcon';
import { BottomNav } from '../components/Navigation';
import { QuotaBar, type QuotaInfo } from '../components/QuotaBar';
import { request } from '../lib/api';
import { useAuth } from '../lib/auth';
import {
  BODY_PART_LABEL,
  formatRelativeTime,
  LABEL_SHORT,
  type BodyPart,
  type Label,
  type Level,
} from '../lib/media';

interface ScanItem {
  id: string;
  cowId: string;
  cowName: string;
  level: Level;
  label: Label;
  confidence: number;
  createdAt: string;
  photos: Array<{ id: string; bodyPart: BodyPart }>;
  referral: null | {
    status: 'pending' | 'confirmed' | 'corrected';
    finalLabel: Label | null;
  };
}

export function History() {
  const { user } = useAuth();
  const [scans, setScans] = useState<ScanItem[]>([]);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [filter, setFilter] = useState<'all' | Level>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      request<{ scans: ScanItem[] }>('/api/scans'),
      request<{ quota: QuotaInfo }>('/api/quota'),
    ])
      .then(([sRes, qRes]) => {
        setScans(sRes.scans);
        setQuota(qRes.quota);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = filter === 'all' ? scans : scans.filter((s) => s.level === filter);

  return (
    <div className="min-h-screen bg-[#F4F7F6] flex flex-col">
      <div className="w-full max-w-[430px] mx-auto flex-1 flex flex-col pb-[96px]">
        <header className="px-4 pt-5 pb-3 flex items-center justify-between gap-2">
          <div className="flex flex-col">
            <span className="text-[12px] font-semibold text-[#5B5F5F]">
              {user?.farmLocation || 'Desa Sumbermakmur'}
            </span>
            <h1 className="font-headline text-[22px] font-bold text-[#1A202C]">
              Riwayat Pemindaian
            </h1>
          </div>

          <QuotaBar quota={quota} compact />
        </header>

        <main className="px-4 flex flex-col gap-4 flex-1">
          {/* Level Filter Tabs */}
          <div
            className="flex items-center gap-2 overflow-x-auto pb-1"
            role="tablist"
            aria-label="Filter Tingkat Hasil"
          >
            {(
              [
                { key: 'all', label: `Semua (${scans.length})` },
                { key: 'merah', label: 'Merah' },
                { key: 'kuning', label: 'Kuning' },
                { key: 'hijau', label: 'Hijau' },
              ] as const
            ).map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={`px-4 py-1.5 rounded-full min-h-[38px] text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active ? 'bg-[#0F2A3D] text-white' : 'bg-white text-[#5B5F5F] hover:text-[#1A202C]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="flex flex-col gap-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="bg-white rounded-[24px] p-4 h-24 animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white rounded-[24px] p-6 text-center flex flex-col items-center gap-3">
              <MaterialIcon name="history" className="text-[36px] text-[#5B5F5F]" />
              <p className="text-[16px] font-semibold text-[#1A202C]">
                Belum ada riwayat pemindaian
              </p>
              <Link
                to="/pindai"
                className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-full bg-[#4EE29A] text-[#0F2A3D] font-headline text-[14px] font-bold"
              >
                Pindai Sapi Sekarang
              </Link>
            </div>
          ) : (
            <section
              aria-label="Daftar Riwayat Pemindaian"
              className="grid grid-cols-1 gap-3"
            >
              {filtered.map((s) => {
                const firstPhoto = s.photos[0];
                const partLabel = firstPhoto ? BODY_PART_LABEL[firstPhoto.bodyPart] : 'Foto';
                const statusLabel = s.referral
                  ? s.referral.status === 'confirmed'
                    ? 'Dikonfirmasi dokter'
                    : s.referral.status === 'corrected'
                      ? `Dikoreksi: ${s.referral.finalLabel || s.label}`
                      : 'Menunggu dokter'
                  : s.level === 'hijau'
                    ? 'Tidak ada gejala'
                    : 'Pantau sapi';

                return (
                  <Link
                    key={s.id}
                    to={`/hasil/${s.id}`}
                    className="bg-white rounded-[24px] p-3.5 flex gap-3 items-start hover:shadow-sm transition-shadow"
                  >
                    <AuthPhoto
                      photoId={firstPhoto?.id}
                      alt={`${s.cowName} bagian ${partLabel}`}
                      className="w-20 h-20 rounded-[16px] object-cover shrink-0"
                    />
                    <div className="flex flex-col gap-1 flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-headline text-[16px] font-bold text-[#1A202C] truncate">
                          {s.cowName}
                        </span>
                        <span className="text-[12px] font-semibold text-[#5B5F5F] shrink-0">
                          {formatRelativeTime(s.createdAt)}
                        </span>
                      </div>
                      <span className="text-[14px] text-[#5B5F5F] tabular-nums">
                        {partLabel} · {LABEL_SHORT[s.label]} ({Math.round(s.confidence * 100)}%)
                      </span>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <LevelBadge level={s.level} />
                        <span className="text-[12px] font-semibold text-[#5B5F5F]">
                          {statusLabel}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </section>
          )}
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
