import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { MaterialIcon } from '../components/MaterialIcon';
import { QuotaBar, type QuotaInfo } from '../components/QuotaBar';
import { SafeImage } from '../components/SafeImage';
import { ApiError, request } from '../lib/api';
import { useAuth } from '../lib/auth';
import { compressImage } from '../lib/image';
import { BODY_PART_LABEL, formatAgeMonths, STITCH_IMAGES, type BodyPart } from '../lib/media';

interface CowItem {
  id: string;
  name: string;
  breed: string;
  ageMonths: number;
  photoUrl: string | null;
}

interface SlotPhoto {
  blob: Blob;
  previewUrl: string;
  fileName: string;
}

const SLOTS: Array<{ part: BodyPart; iconBg: string }> = [
  { part: 'kulit', iconBg: 'bg-[#E6F9F0] text-[#005231]' },
  { part: 'mulut', iconBg: 'bg-[#FFEDEA] text-[#93000B]' },
  { part: 'kuku', iconBg: 'bg-[#F2F6E8] text-[#1A202C]' },
  { part: 'ambing', iconBg: 'bg-[#FFEDE3] text-[#6E3900]' },
];

export function Scan() {
  const { setUserDirect } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedCowId = searchParams.get('cowId');
  const highlightedPart = searchParams.get('part') as BodyPart | null;

  const [cows, setCows] = useState<CowItem[]>([]);
  const [selectedCowId, setSelectedCowId] = useState<string>('');
  const [showCowPicker, setShowCowPicker] = useState(false);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [slots, setSlots] = useState<Partial<Record<BodyPart, SlotPhoto>>>({});

  const [loadingInit, setLoadingInit] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [activatingPremium, setActivatingPremium] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadInit = useCallback(async () => {
    try {
      const [cowsRes, quotaRes] = await Promise.all([
        request<{ cows: CowItem[] }>('/api/cows'),
        request<{ quota: QuotaInfo }>('/api/quota'),
      ]);
      setCows(cowsRes.cows);
      setQuota(quotaRes.quota);
      if (cowsRes.cows.length > 0) {
        const matched = preselectedCowId
          ? cowsRes.cows.find((c) => c.id === preselectedCowId)
          : undefined;
        setSelectedCowId(matched ? matched.id : cowsRes.cows[0].id);
      }
      const q = quotaRes.quota;
      if (!q.isPremium && q.limit !== null && q.used >= q.limit) {
        setQuotaExceeded(true);
      } else {
        setQuotaExceeded(false);
      }
    } catch {
      setError('Gagal memuat data sapi dan kuota.');
    } finally {
      setLoadingInit(false);
    }
  }, [preselectedCowId]);

  useEffect(() => {
    loadInit();
  }, [loadInit]);

  useEffect(() => {
    return () => {
      Object.values(slots).forEach((s) => {
        if (s?.previewUrl) URL.revokeObjectURL(s.previewUrl);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleFileSelect(part: BodyPart, file: File | undefined) {
    if (!file) return;
    setError(null);
    const compressed = await compressImage(file, { maxSide: 1280, quality: 0.8 });
    const previewUrl = URL.createObjectURL(compressed);

    setSlots((prev) => {
      if (prev[part]?.previewUrl) {
        URL.revokeObjectURL(prev[part]!.previewUrl);
      }
      return {
        ...prev,
        [part]: {
          blob: compressed,
          previewUrl,
          fileName: `${part}.jpg`,
        },
      };
    });
  }

  function removeSlot(part: BodyPart) {
    setSlots((prev) => {
      const current = prev[part];
      if (current?.previewUrl) URL.revokeObjectURL(current.previewUrl);
      const copy = { ...prev };
      delete copy[part];
      return copy;
    });
  }

  const filledEntries = SLOTS.map((s) => ({
    part: s.part,
    photo: slots[s.part],
  })).filter((x): x is { part: BodyPart; photo: SlotPhoto } => Boolean(x.photo));

  const selectedCow = cows.find((c) => c.id === selectedCowId) ?? null;

  async function runScan() {
    if (!selectedCow || filledEntries.length === 0) return;
    setError(null);
    setAnalyzing(true);
    try {
      const fd = new FormData();
      fd.append('cowId', selectedCow.id);
      for (const entry of filledEntries) {
        fd.append('photos', entry.photo.blob, entry.photo.fileName);
        fd.append('bodyParts', entry.part);
      }

      const res = await request<{ scan: { id: string } }>('/api/scans', {
        method: 'POST',
        formData: fd,
      });
      navigate(`/hasil/${res.scan.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'QUOTA_EXCEEDED') {
          setQuotaExceeded(true);
        } else {
          setError(err.message);
        }
      } else {
        setError('Analisis gagal, coba lagi. Kuota Anda tidak terpakai.');
      }
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleActivatePremium() {
    setActivatingPremium(true);
    setError(null);
    try {
      const res = await request<{ user: Parameters<typeof setUserDirect>[0] }>(
        '/api/subscription/activate',
        { method: 'POST' },
      );
      setUserDirect(res.user);
      const qRes = await request<{ quota: QuotaInfo }>('/api/quota');
      setQuota(qRes.quota);
      setQuotaExceeded(false);
      if (selectedCow && filledEntries.length > 0) {
        await runScan();
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      }
    } finally {
      setActivatingPremium(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7F6] flex flex-col">
      <div className="w-full max-w-[430px] mx-auto flex-1 flex flex-col justify-between pb-[110px]">
        <header className="px-4 pt-5 pb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="Kembali ke Beranda"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-white border border-[#E0E3E2] text-[#1A202C] transition-transform active:scale-95 cursor-pointer"
          >
            <MaterialIcon name="chevron_left" className="text-[22px]" />
          </button>

          <h1 className="font-headline text-[18px] font-bold text-[#1A202C]">Pemindaian Sapi</h1>

          <QuotaBar quota={quota} compact onClick={() => navigate('/akun')} />
        </header>

        <main className="px-4 flex flex-col gap-5 flex-1">
          {loadingInit ? (
            <div className="bg-white rounded-[24px] p-6 h-40 animate-pulse" />
          ) : cows.length === 0 ? (
            <div className="bg-white rounded-[24px] p-6 text-center flex flex-col items-center gap-3">
              <MaterialIcon name="pets" className="text-[36px] text-[#005231]" />
              <p className="font-headline text-[18px] font-bold text-[#1A202C]">
                Belum ada data sapi
              </p>
              <p className="text-[14px] text-[#5B5F5F]">
                Tambahkan sapi terlebih dahulu sebelum melakukan pemindaian.
              </p>
              <Link
                to="/sapi/baru"
                className="inline-flex items-center justify-center min-h-[48px] px-6 rounded-full bg-[#4EE29A] text-[#0F2A3D] font-headline font-bold"
              >
                Tambah Sapi Sekarang
              </Link>
            </div>
          ) : (
            <>
              {/* Selected Cow Card */}
              <section
                aria-label="Pilih Sapi"
                className="bg-white rounded-[24px] p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <SafeImage
                      src={selectedCow?.photoUrl || STITCH_IMAGES.cowLimousin}
                      fallbackSrc={STITCH_IMAGES.cowLimousin}
                      alt={selectedCow?.name || 'Sapi'}
                      className="w-12 h-12 rounded-[14px] object-cover shrink-0"
                      fallbackIcon="pets"
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="text-[12px] font-semibold text-[#5B5F5F]">Sapi Dipilih</span>
                      <span className="font-headline text-[16px] font-bold text-[#1A202C] truncate">
                        {selectedCow?.name}
                      </span>
                      <span className="text-[14px] text-[#5B5F5F] truncate">
                        {selectedCow
                          ? `${selectedCow.breed} · ${formatAgeMonths(selectedCow.ageMonths)}`
                          : ''}
                      </span>
                    </div>
                  </div>
                  {cows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setShowCowPicker((v) => !v)}
                      className="px-3.5 py-1.5 rounded-full bg-[#F4F7F6] text-[#1A202C] min-h-[38px] text-[13px] font-semibold shrink-0 cursor-pointer"
                    >
                      {showCowPicker ? 'Tutup' : 'Ganti'}
                    </button>
                  )}
                </div>

                {showCowPicker && (
                  <div className="flex flex-col gap-2 pt-2 border-t border-[#E0E3E2]">
                    {cows.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSelectedCowId(c.id);
                          setShowCowPicker(false);
                        }}
                        className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-left cursor-pointer ${
                          c.id === selectedCowId
                            ? 'bg-[#E6F9F0] text-[#005231] font-bold'
                            : 'bg-[#F4F7F6] text-[#1A202C]'
                        }`}
                      >
                        <span className="text-[14px]">
                          {c.name} ({c.breed})
                        </span>
                        {c.id === selectedCowId && (
                          <MaterialIcon name="check" className="text-[18px]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FFEDEA] text-[#93000B] px-4 py-3 text-[14px] font-semibold flex items-start gap-2"
                >
                  <MaterialIcon name="error" className="text-[20px] shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* 4-Slot Body Part Photo Grid */}
              <section aria-label="Unggah Foto Bagian Tubuh" className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-headline text-[18px] font-bold text-[#1A202C]">
                    Foto Bagian Tubuh
                  </h2>
                  <span className="text-[13px] font-semibold text-[#5B5F5F] tabular-nums">
                    {filledEntries.length}/4 terisi
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 items-stretch">
                  {SLOTS.map(({ part, iconBg }) => {
                    const filled = slots[part];
                    const isHighlighted = highlightedPart === part;

                    if (filled) {
                      return (
                        <div
                          key={part}
                          className="bg-white rounded-[24px] p-2.5 flex flex-col gap-1.5 min-h-[144px] border-2 border-[#2ECC71] relative"
                        >
                          <div className="relative rounded-[14px] overflow-hidden flex-1 bg-[#EEF1F0]">
                            <img
                              src={filled.previewUrl}
                              alt={`Foto bagian ${BODY_PART_LABEL[part]} sapi`}
                              className="w-full h-24 object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => removeSlot(part)}
                              aria-label={`Hapus foto ${BODY_PART_LABEL[part]}`}
                              className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-[#0F2A3D]/80 text-white flex items-center justify-center cursor-pointer"
                            >
                              <MaterialIcon name="close" className="text-[16px]" />
                            </button>
                          </div>
                          <div className="flex items-center justify-between px-1">
                            <span className="text-[14px] font-semibold text-[#1A202C]">
                              {BODY_PART_LABEL[part]}
                            </span>
                            <span className="text-[12px] font-semibold text-[#005231]">Siap</span>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <label
                        key={part}
                        className={`bg-white rounded-[24px] p-4 flex flex-col items-center justify-center gap-2 min-h-[144px] border-2 border-dashed cursor-pointer text-center transition-colors ${
                          isHighlighted
                            ? 'border-[#2ECC71] bg-[#E6F9F0]/30'
                            : 'border-[#E0E3E2] hover:border-[#8E9191]'
                        }`}
                      >
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          aria-label={`Unggah foto ${BODY_PART_LABEL[part]}`}
                          className="sr-only"
                          onChange={(e) => {
                            handleFileSelect(part, e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                        <span
                          className={`w-11 h-11 rounded-full flex items-center justify-center ${iconBg}`}
                        >
                          <MaterialIcon name="add_a_photo" className="text-[24px]" />
                        </span>
                        <div className="flex flex-col">
                          <span className="font-headline text-[16px] font-bold text-[#1A202C]">
                            {BODY_PART_LABEL[part]}
                          </span>
                          <span className="text-[13px] text-[#5B5F5F]">Ketuk untuk foto</span>
                        </div>
                      </label>
                    );
                  })}
                </div>

                <div className="rounded-[16px] bg-white p-3.5 flex items-center gap-2.5">
                  <MaterialIcon
                    name="wb_sunny"
                    className="text-[20px] text-[#005231] shrink-0"
                  />
                  <p className="text-[14px] text-[#5B5F5F] text-pretty">
                    Minimal 1 foto bagian tubuh. Pastikan cahaya cukup dan fokus jelas (maks. 5 MB).
                  </p>
                </div>
              </section>

              {/* Quota Exceeded Card */}
              {quotaExceeded && (
                <section
                  aria-label="Kuota Habis"
                  className="bg-[#0F2A3D] text-white rounded-[24px] p-5 flex flex-col gap-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[12px] font-semibold text-[#4EE29A]">
                        Status Kuota Gratis
                      </span>
                      <h2 className="font-headline text-[18px] font-bold text-white">
                        Kuota Bulan Ini Habis (0/{quota?.limit ?? 3})
                      </h2>
                    </div>
                    <span className="w-10 h-10 rounded-full bg-[#E6F9F0] text-[#005231] flex items-center justify-center shrink-0">
                      <MaterialIcon name="workspace_premium" className="text-[22px]" />
                    </span>
                  </div>

                  <p className="text-[14px] text-[#95AEC6] text-pretty">
                    Aktifkan status Premium untuk pemindaian tanpa batas selama 1 bulan.
                  </p>

                  <button
                    type="button"
                    disabled={activatingPremium}
                    onClick={handleActivatePremium}
                    className="w-full inline-flex items-center justify-center min-h-[48px] px-5 py-2.5 rounded-full bg-[#4EE29A] text-[#0F2A3D] font-headline text-[14px] font-bold hover:bg-[#2ECC71] transition-colors cursor-pointer"
                  >
                    {activatingPremium
                      ? 'Mengaktifkan...'
                      : 'Berlangganan Rp15.000/bulan (simulasi, pembayaran belum aktif)'}
                  </button>

                  <p className="text-[12px] font-semibold text-[#95AEC6] text-center">
                    Simulasi, pembayaran belum aktif
                  </p>
                </section>
              )}

            </>
          )}
        </main>

        {cows.length > 0 && (
          <footer className="bottom-nav bg-white border-t border-[#E0E3E2] px-4 py-3 z-30">
            <button
              type="button"
              disabled={filledEntries.length === 0 || analyzing}
              onClick={runScan}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-2 rounded-full bg-[#4EE29A] text-[#0F2A3D] font-headline text-[16px] font-bold hover:bg-[#2ECC71] transition-colors disabled:opacity-50 cursor-pointer"
            >
              <MaterialIcon name="photo_camera" className="text-[20px]" />
              <span>{analyzing ? 'Menganalisis...' : 'Analisis Foto Sekarang'}</span>
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}
