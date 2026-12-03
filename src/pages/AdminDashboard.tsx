import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CaseMap, type MapPoint } from '../components/CaseMap';
import { MaterialIcon } from '../components/MaterialIcon';
import { request } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Label, Level } from '../lib/media';

interface AdminSummary {
  totalScans: number;
  byLevel: Record<Level, number>;
  byLabel: Record<Label, number>;
  referrals: {
    pending: number;
    confirmed: number;
    corrected: number;
  };
  labeledSamples: number;
}

const DIST_BARS: Array<{ key: Label; name: string; colorClass: string }> = [
  { key: 'pmk', name: 'PMK', colorClass: 'bg-[#BF0715]' },
  { key: 'lsd', name: 'LSD', colorClass: 'bg-[#B56100]' },
  { key: 'mastitis', name: 'Mastitis', colorClass: 'bg-[#0F2A3D]' },
  { key: 'normal', name: 'Normal', colorClass: 'bg-[#2ECC71]' },
  { key: 'tidak_jelas', name: 'Tidak Jelas', colorClass: 'bg-[#8E9191]' },
];

export function AdminDashboard() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [points, setPoints] = useState<MapPoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      request<{ summary: AdminSummary }>('/api/admin/summary'),
      request<{ points: MapPoint[] }>('/api/admin/map'),
    ])
      .then(([sRes, mRes]) => {
        setSummary(sRes.summary);
        setPoints(mRes.points);
      })
      .finally(() => setLoading(false));
  }, []);

  const total = summary?.totalScans ?? 0;

  return (
    <div className="min-h-screen bg-[#F4F7F6] flex flex-col">
      <div className="w-full max-w-[430px] mx-auto flex-1 flex flex-col pb-12">
        <header className="px-4 pt-5 pb-3 flex items-center justify-between gap-2">
          <div className="flex flex-col">
            <span className="text-[12px] font-semibold text-[#5B5F5F]">
              Admin Dinas Peternakan
            </span>
            <h1 className="font-headline text-[22px] font-bold text-[#1A202C] leading-snug">
              Dasbor Pemantauan Wilayah
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="w-11 h-11 rounded-full bg-[#0F2A3D] text-white flex items-center justify-center shrink-0">
              <MaterialIcon name="monitoring" className="text-[22px]" />
            </span>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/masuk');
              }}
              aria-label="Keluar"
              className="w-11 h-11 rounded-full bg-white border border-[#E0E3E2] text-[#1A202C] flex items-center justify-center cursor-pointer"
            >
              <MaterialIcon name="logout" className="text-[20px]" />
            </button>
          </div>
        </header>

        <main className="px-4 flex flex-col gap-5 flex-1">
          {loading || !summary ? (
            <div className="grid grid-cols-2 gap-3">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="bg-white rounded-[24px] p-4 h-24 animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              {/* Metric Summary Cards */}
              <section
                aria-label="Ringkasan Metrik"
                className="grid grid-cols-2 gap-3 items-stretch"
              >
                <article className="bg-white rounded-[24px] p-4 flex flex-col justify-between gap-1 h-full">
                  <span className="text-[12px] font-semibold text-[#5B5F5F]">
                    Total Pemindaian
                  </span>
                  <span className="font-headline text-[28px] leading-[34px] font-bold text-[#1A202C] tabular-nums">
                    {summary.totalScans}
                  </span>
                </article>

                <article className="bg-[#FFEDEA] text-[#93000B] rounded-[24px] p-4 flex flex-col justify-between gap-1 h-full">
                  <span className="text-[12px] font-semibold text-[#93000B]">Kasus Merah</span>
                  <span className="font-headline text-[28px] leading-[34px] font-bold text-[#BF0715] tabular-nums">
                    {summary.byLevel.merah}
                  </span>
                </article>

                <article className="bg-white rounded-[24px] p-4 flex flex-col justify-between gap-1 h-full">
                  <span className="text-[12px] font-semibold text-[#5B5F5F]">
                    Rujukan Menunggu
                  </span>
                  <span className="font-headline text-[28px] leading-[34px] font-bold text-[#B56100] tabular-nums">
                    {summary.referrals.pending}
                  </span>
                </article>

                <article className="bg-[#E6F9F0] text-[#005231] rounded-[24px] p-4 flex flex-col justify-between gap-1 h-full">
                  <span className="text-[12px] font-semibold text-[#005231]">
                    Data Latih Terkumpul
                  </span>
                  <span className="font-headline text-[28px] leading-[34px] font-bold text-[#005231] tabular-nums">
                    {summary.labeledSamples}
                  </span>
                </article>
              </section>

              <div className="grid grid-cols-1 gap-5 items-stretch">
                {/* Disease Distribution Progress Bars Card */}
                <section
                  aria-label="Distribusi Penyakit"
                  className="bg-white rounded-[24px] p-5 flex flex-col gap-4"
                >
                  <h2 className="font-headline text-[18px] font-bold text-[#1A202C]">
                    Distribusi Hasil Pemindaian
                  </h2>

                  <div className="flex flex-col gap-3.5">
                    {DIST_BARS.map((bar) => {
                      const count = summary.byLabel[bar.key] ?? 0;
                      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                      return (
                        <div key={bar.key} className="flex flex-col gap-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[14px] font-semibold text-[#1A202C]">
                              {bar.name}
                            </span>
                            <span className="font-mono text-[13px] text-[#5B5F5F] tabular-nums">
                              {count} kasus ({pct}%)
                            </span>
                          </div>
                          <div className="w-full h-2.5 rounded-full bg-[#EEF1F0] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${bar.colorClass}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Anonymized Case Map Card */}
                <section
                  aria-label="Peta Sebaran Kasus Anonim"
                  className="bg-white rounded-[24px] p-5 flex flex-col gap-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-headline text-[18px] font-bold text-[#1A202C]">
                      Peta Sebaran Kasus (Anonim)
                    </h2>
                    <MaterialIcon name="map" className="text-[20px] text-[#5B5F5F]" />
                  </div>

                  {points.length === 0 ? (
                    <div className="rounded-[16px] bg-[#EEF1F0] h-48 flex flex-col items-center justify-center gap-2 text-center px-4">
                      <MaterialIcon name="location_off" className="text-[28px] text-[#5B5F5F]" />
                      <p className="text-[15px] font-semibold text-[#5B5F5F]">
                        Belum ada kasus berlokasi
                      </p>
                    </div>
                  ) : (
                    <CaseMap points={points} />
                  )}

                  <div className="flex items-center justify-around pt-1">
                    <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#1A202C]">
                      <span className="w-3 h-3 rounded-full bg-[#008955]" aria-hidden="true" />
                      <span>Hijau ({summary.byLevel.hijau})</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#1A202C]">
                      <span className="w-3 h-3 rounded-full bg-[#B56100]" aria-hidden="true" />
                      <span>Kuning ({summary.byLevel.kuning})</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#1A202C]">
                      <span className="w-3 h-3 rounded-full bg-[#BF0715]" aria-hidden="true" />
                      <span>Merah ({summary.byLevel.merah})</span>
                    </span>
                  </div>
                </section>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
