import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AuthPhoto } from '../components/AuthPhoto';
import { LevelBadge } from '../components/LevelBadge';
import { MaterialIcon } from '../components/MaterialIcon';
import { QuotaBar, type QuotaInfo } from '../components/QuotaBar';
import { ApiError, request } from '../lib/api';
import {
  BODY_PART_LABEL,
  LABEL_SHORT,
  LABEL_TITLE,
  type BodyPart,
  type Label,
  type Level,
} from '../lib/media';

export interface ScanDetailDto {
  id: string;
  cowId: string;
  cowName: string;
  cowBreed: string;
  level: Level;
  label: Label;
  confidence: number;
  advice: string;
  disclaimer: string;
  createdAt: string;
  photos: Array<{ id: string; bodyPart: BodyPart }>;
  referral: null | {
    id: string;
    status: 'pending' | 'confirmed' | 'corrected';
    finalLevel: Level | null;
    finalLabel: Label | null;
    note: string | null;
  };
}

export function Result() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [scan, setScan] = useState<ScanDetailDto | null>(null);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const [scanRes, quotaRes] = await Promise.all([
        request<{ scan: ScanDetailDto }>(`/api/scans/${id}`),
        request<{ quota: QuotaInfo }>('/api/quota'),
      ]);
      setScan(scanRes.scan);
      setQuota(quotaRes.quota);
      setPhotoIdx(0);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Gagal memuat hasil pemindaian.');
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const currentPhoto = scan?.photos[photoIdx];

  const referralStatusText = scan?.referral
    ? scan.referral.status === 'pending'
      ? 'Menunggu dokter'
      : scan.referral.status === 'confirmed'
        ? 'Dikonfirmasi dokter'
        : `Dikoreksi dokter: ${scan.referral.finalLabel || scan.label}`
    : scan?.level === 'merah'
      ? 'Perlu Rujukan'
      : scan?.level === 'kuning'
        ? 'Pantau 24 Jam'
        : 'Tidak Perlu Rujukan';

  const levelDisplayName: Record<Level, string> = {
    hijau: 'Hijau',
    kuning: 'Kuning',
    merah: 'Merah',
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <div className="w-full max-w-[430px] mx-auto flex-1 flex flex-col justify-between pb-[96px]">
        {loading ? (
          <div className="p-6 flex flex-col gap-4">
            <div className="h-56 rounded-[24px] bg-[#EEF1F0] animate-pulse" />
            <div className="h-24 rounded-[24px] bg-[#EEF1F0] animate-pulse" />
          </div>
        ) : error || !scan ? (
          <div className="p-6 text-center flex flex-col items-center gap-3">
            <p className="text-[#BF0715] font-semibold">
              {error || 'Hasil pemindaian tidak ditemukan.'}
            </p>
            <Link to="/" className="text-[#005231] font-bold underline">
              Kembali ke Beranda
            </Link>
          </div>
        ) : (
          <>
            <header className="bg-white px-4 pt-5 pb-3 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/riwayat')}
                  aria-label="Kembali"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-white border border-[#E0E3E2] text-[#1A202C] transition-transform active:scale-95 cursor-pointer"
                >
                  <MaterialIcon name="chevron_left" className="text-[22px]" />
                </button>

                <QuotaBar quota={quota} compact />
              </div>

              <div className="relative rounded-[24px] overflow-hidden bg-[#F4F7F6]">
                <AuthPhoto
                  photoId={currentPhoto?.id}
                  alt={`Foto ${currentPhoto ? BODY_PART_LABEL[currentPhoto.bodyPart] : ''} ${scan.cowName}`}
                  className="w-full h-56 object-cover"
                />
                {currentPhoto && (
                  <span className="absolute bottom-3 left-3 bg-[#0F2A3D] text-white px-3 py-1 rounded-full text-[12px] font-semibold">
                    Bagian: {BODY_PART_LABEL[currentPhoto.bodyPart]}
                  </span>
                )}
              </div>

              {scan.photos.length > 1 && (
                <div
                  className="flex items-center justify-center gap-2"
                  aria-label="Indikator foto pemindaian"
                >
                  {scan.photos.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPhotoIdx(idx)}
                      aria-label={`Lihat foto ${idx + 1}`}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        idx === photoIdx ? 'w-5 bg-[#2ECC71]' : 'w-2 bg-[#E0E3E2]'
                      }`}
                    />
                  ))}
                </div>
              )}
            </header>

            <main className="bg-white px-4 pt-2 pb-6 flex flex-col gap-5 flex-1">
              {/* Title & Level Badge */}
              <section className="flex flex-col gap-1">
                <div className="flex items-start justify-between gap-3">
                  <h1 className="font-headline text-[22px] font-bold text-[#1A202C] leading-snug text-balance">
                    {LABEL_TITLE[scan.label]}
                  </h1>
                  <LevelBadge level={scan.level} size="md" />
                </div>
                <p className="text-[16px] text-[#5B5F5F]">
                  {scan.cowName} · Bagian:{' '}
                  {scan.photos.map((p) => BODY_PART_LABEL[p.bodyPart]).join(', ')}
                </p>
              </section>

              {/* 3-Column Summary Strip */}
              <section
                aria-label="Ringkasan Hasil AI"
                className="bg-[#F4F7F6] rounded-[24px] p-4 grid grid-cols-3 gap-2 text-center"
              >
                <div className="flex flex-col items-center gap-1.5">
                  <span
                    className={`w-9 h-9 rounded-full flex items-center justify-center ${
                      scan.level === 'merah'
                        ? 'bg-[#FFEDEA] text-[#93000B]'
                        : scan.level === 'kuning'
                          ? 'bg-[#FFEDE3] text-[#6E3900]'
                          : 'bg-[#E6F9F0] text-[#005231]'
                    }`}
                  >
                    <MaterialIcon
                      name={
                        scan.level === 'merah'
                          ? 'warning'
                          : scan.level === 'kuning'
                            ? 'error'
                            : 'check_circle'
                      }
                      className="text-[20px]"
                    />
                  </span>
                  <span className="text-[12px] font-semibold text-[#1A202C]">
                    Tingkat: {levelDisplayName[scan.level]}
                  </span>
                </div>

                <div className="flex flex-col items-center gap-1.5">
                  <span className="w-9 h-9 rounded-full bg-[#E6F9F0] text-[#005231] flex items-center justify-center">
                    <MaterialIcon name="analytics" className="text-[20px]" />
                  </span>
                  <span className="text-[12px] font-semibold text-[#1A202C] tabular-nums">
                    Akurasi: {Math.round(scan.confidence * 100)}%
                  </span>
                </div>

                <div className="flex flex-col items-center gap-1.5">
                  <span className="w-9 h-9 rounded-full bg-[#FFEDE3] text-[#6E3900] flex items-center justify-center">
                    <MaterialIcon name="local_hospital" className="text-[20px]" />
                  </span>
                  <span className="text-[12px] font-semibold text-[#1A202C] leading-tight">
                    {referralStatusText}
                  </span>
                </div>
              </section>

              {/* Vet review note if reviewed */}
              {scan.referral && scan.referral.status !== 'pending' && (
                <section className="rounded-[20px] bg-[#E6F9F0] text-[#005231] p-4 flex flex-col gap-1">
                  <span className="font-headline text-[15px] font-bold">
                    Tinjauan Dokter Hewan: {referralStatusText}
                  </span>
                  {scan.referral.finalLabel && (
                    <span className="text-[14px]">
                      Klasifikasi Akhir: {LABEL_SHORT[scan.referral.finalLabel]} (
                      {scan.referral.finalLevel?.toUpperCase()})
                    </span>
                  )}
                  {scan.referral.note && (
                    <p className="text-[14px] text-[#1A202C] mt-1">
                      Catatan: {scan.referral.note}
                    </p>
                  )}
                </section>
              )}

              {/* Saran Penanganan & Mandatory Disclaimer */}
              <section aria-label="Saran Penanganan" className="flex flex-col gap-3">
                <h2 className="font-headline text-[18px] font-bold text-[#1A202C]">
                  Saran Penanganan
                </h2>
                <p className="text-[18px] text-[#1A202C] text-pretty">{scan.advice}</p>

                <div className="rounded-[16px] border border-[#E0E3E2] bg-[#F4F7F6] p-3.5 flex items-center gap-2.5">
                  <MaterialIcon name="info" className="text-[20px] text-[#5B5F5F] shrink-0" />
                  <p className="text-[14px] text-[#5B5F5F] text-pretty">{scan.disclaimer}</p>
                </div>
              </section>

            </main>

            {/* Mobile Sticky Bottom Action Bar for Red Scan */}
            {scan.level === 'merah' && !scan.referral && (
              <footer className="bottom-nav bg-white border-t border-[#E0E3E2] px-4 py-3 flex items-center justify-between gap-3 z-30">
                <div className="flex flex-col">
                  <span className="text-[12px] font-semibold text-[#5B5F5F]">Prioritas</span>
                  <span className="font-headline text-[16px] font-bold text-[#BF0715] leading-tight">
                    Tindakan Darurat
                  </span>
                </div>
                <Link
                  to={`/rujukan/${scan.id}`}
                  className="inline-flex items-center justify-center min-h-[48px] px-5 py-2 rounded-full bg-[#4EE29A] text-[#0F2A3D] font-headline text-[14px] font-bold hover:bg-[#2ECC71] transition-colors shrink-0"
                >
                  Kirim ke Dokter Hewan
                </Link>
              </footer>
            )}
          </>
        )}
      </div>
    </div>
  );
}
