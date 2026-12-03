import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AuthPhoto } from '../components/AuthPhoto';
import { LevelBadge } from '../components/LevelBadge';
import { MaterialIcon } from '../components/MaterialIcon';
import { SafeImage } from '../components/SafeImage';
import { ApiError, request } from '../lib/api';
import {
  BODY_PART_LABEL,
  formatAgeMonths,
  LABEL_SHORT,
  STITCH_IMAGES,
  type BodyPart,
  type Label,
  type Level,
} from '../lib/media';

interface ReferralDetail {
  id: string;
  scanId: string;
  status: 'pending' | 'confirmed' | 'corrected';
  farmer: { name: string; phone: string | null };
  cow: { name: string; breed: string; ageMonths: number };
  aiLevel: Level;
  aiLabel: Label;
  aiConfidence: number;
  lat: number | null;
  lng: number | null;
  locationNote: string | null;
  createdAt: string;
  photos: Array<{ id: string; bodyPart: BodyPart }>;
  review: null | {
    finalLevel: Level;
    finalLabel: Label;
    note: string | null;
    reviewedAt: string;
  };
}

export function VetReview() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [referral, setReferral] = useState<ReferralDetail | null>(null);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [conflictBanner, setConflictBanner] = useState<string | null>(null);

  const [showCorrect, setShowCorrect] = useState(false);
  const [finalLevel, setFinalLevel] = useState<Level>('kuning');
  const [finalLabel, setFinalLabel] = useState<Label | ''>('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!id) return;
    request<{ referral: ReferralDetail }>(`/api/referrals/${id}`)
      .then((res) => {
        setReferral(res.referral);
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Gagal memuat rujukan.');
      })
      .finally(() => setLoading(false));
  }, [id]);

  async function submitReview(payload: unknown) {
    if (!id) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await request<{ referral: ReferralDetail }>(`/api/referrals/${id}/review`, {
        method: 'POST',
        json: payload,
      });
      setReferral(res.referral);
      setShowCorrect(false);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          setConflictBanner('Sudah ditinjau dokter lain');
          setTimeout(() => navigate('/dokter', { replace: true }), 1200);
          return;
        }
        setError(err.message);
      } else {
        setError('Gagal menyimpan tinjauan.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  const currentPhoto = referral?.photos[photoIdx];
  const isIdenticalToAi =
    referral && finalLabel !== '' && finalLevel === referral.aiLevel && finalLabel === referral.aiLabel;

  return (
    <div className="min-h-screen bg-[#F4F7F6] flex flex-col">
      <div className="w-full max-w-[430px] mx-auto flex-1 flex flex-col justify-between">
        <header className="px-4 pt-5 pb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('/dokter')}
            aria-label="Kembali ke Antrean"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-white text-[#1A202C] shadow-sm transition-transform active:scale-95 cursor-pointer"
          >
            <MaterialIcon name="chevron_left" className="text-[22px]" />
          </button>
          <h1 className="font-headline text-[18px] font-bold text-[#1A202C]">Tinjauan Kasus</h1>
          <div className="w-11" aria-hidden="true" />
        </header>

        {loading ? (
          <div className="p-4">
            <div className="bg-white rounded-[24px] h-56 animate-pulse" />
          </div>
        ) : !referral ? (
          <div className="p-6 text-center text-[#BF0715] font-semibold">
            {error || 'Rujukan tidak ditemukan.'}
          </div>
        ) : (
          <>
            <main className="px-4 flex flex-col gap-3.5 pb-6 flex-1">
              {conflictBanner && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FFEDE3] text-[#6E3900] px-4 py-3 text-[14px] font-bold"
                >
                  {conflictBanner}
                </div>
              )}

              {/* Photo Viewer */}
              <section
                aria-label="Foto Bagian Tubuh Sapi"
                className="bg-white rounded-[24px] p-2.5 flex flex-col gap-2"
              >
                <div className="relative rounded-[16px] overflow-hidden bg-[#EEF1F0]">
                  <AuthPhoto
                    photoId={currentPhoto?.id}
                    alt={`Foto ${currentPhoto ? BODY_PART_LABEL[currentPhoto.bodyPart] : ''} ${referral.cow.name}`}
                    className="w-full h-52 object-cover"
                  />
                  {currentPhoto && (
                    <span className="absolute bottom-2.5 left-2.5 bg-[#0F2A3D] text-white px-3 py-1 rounded-full text-[12px] font-semibold">
                      Bagian: {BODY_PART_LABEL[currentPhoto.bodyPart]}
                    </span>
                  )}
                </div>

                {referral.photos.length > 1 && (
                  <div className="flex items-center justify-center gap-2 pb-1">
                    {referral.photos.map((p, idx) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPhotoIdx(idx)}
                        aria-label={`Foto ${idx + 1}`}
                        className={`h-2 rounded-full cursor-pointer ${
                          idx === photoIdx ? 'w-5 bg-[#2ECC71]' : 'w-2 bg-[#E0E3E2]'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* AI Result Card */}
              <section
                aria-label="Hasil Analisis AI"
                className="bg-white rounded-[24px] p-4 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-headline text-[18px] font-bold text-[#1A202C]">
                    Hasil AI: {referral.aiLevel.toUpperCase()} - {LABEL_SHORT[referral.aiLabel]}
                  </h2>
                  <LevelBadge
                    level={referral.aiLevel}
                    text={`${Math.round(referral.aiConfidence * 100)}%`}
                  />
                </div>
                <p className="text-[15px] text-[#5B5F5F]">
                  {referral.cow.name} · {referral.cow.breed} ·{' '}
                  {formatAgeMonths(referral.cow.ageMonths)}
                </p>
                <p className="text-[13px] text-[#5B5F5F]">
                  Peringatan dini, bukan diagnosis. Hasil perlu dikonfirmasi dokter hewan.
                </p>
              </section>

              {/* Farmer Contact Card */}
              <section
                aria-label="Kontak Peternak"
                className="bg-white rounded-[24px] p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <SafeImage
                    src={STITCH_IMAGES.farmerAvatar}
                    alt={referral.farmer.name}
                    className="w-11 h-11 rounded-full object-cover shrink-0"
                    fallbackIcon="person"
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="font-headline text-[16px] font-bold text-[#1A202C]">
                      {referral.farmer.name}
                    </span>
                    {referral.farmer.phone && (
                      <span className="font-mono text-[13px] text-[#5B5F5F] tabular-nums">
                        {referral.farmer.phone}
                      </span>
                    )}
                    <span className="text-[13px] text-[#5B5F5F]">
                      {referral.locationNote || 'Patokan lokasi tidak dicantumkan'}
                    </span>
                    {referral.lat !== null && referral.lng !== null && (
                      <a
                        href={`https://www.openstreetmap.org/?mlat=${referral.lat}&mlon=${referral.lng}#map=15/${referral.lat}/${referral.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[13px] font-semibold text-[#005231] hover:underline mt-0.5"
                      >
                        Lihat Peta ({referral.lat.toFixed(4)}, {referral.lng.toFixed(4)})
                      </a>
                    )}
                  </div>
                </div>

                {referral.farmer.phone && (
                  <a
                    href={`tel:${referral.farmer.phone}`}
                    aria-label={`Hubungi ${referral.farmer.name}`}
                    className="w-12 h-12 rounded-full bg-[#4EE29A] text-[#0F2A3D] flex items-center justify-center shrink-0"
                  >
                    <MaterialIcon name="call" className="text-[22px]" />
                  </a>
                )}
              </section>

              {referral.review && (
                <section className="bg-[#E6F9F0] text-[#005231] rounded-[24px] p-4 flex flex-col gap-1">
                  <span className="font-headline text-[16px] font-bold">
                    Status:{' '}
                    {referral.status === 'confirmed'
                      ? 'Dikonfirmasi'
                      : 'Dikoreksi'}
                  </span>
                  <span className="text-[14px]">
                    Keputusan Akhir: {referral.review.finalLevel.toUpperCase()} ·{' '}
                    {LABEL_SHORT[referral.review.finalLabel]}
                  </span>
                  {referral.review.note && (
                    <span className="text-[14px] text-[#1A202C]">
                      Catatan: {referral.review.note}
                    </span>
                  )}
                </section>
              )}
            </main>

            {/* Dark Navy Bottom Action Panel */}
            {referral.status === 'pending' && (
              <section
                aria-label="Keputusan Dokter Hewan"
                className="bg-[#0F2A3D] text-white rounded-t-[28px] px-4 pt-6 pb-6 flex flex-col gap-3"
              >
                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#FFEDEA] text-[#93000B] px-4 py-2.5 text-[14px] font-semibold"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitReview({ decision: 'confirm' })}
                  className="w-full inline-flex items-center justify-center min-h-[52px] px-6 py-3 rounded-full bg-[#4EE29A] text-[#0F2A3D] font-headline text-[16px] font-bold hover:bg-[#2ECC71] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Menyimpan...' : 'Konfirmasi Hasil AI'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowCorrect((v) => !v)}
                  className="w-full inline-flex items-center justify-center min-h-[52px] px-6 py-3 rounded-full border-2 border-white text-white bg-[#0F2A3D] font-headline text-[16px] font-bold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {showCorrect ? 'Tutup Form Koreksi' : 'Koreksi Diagnosis'}
                </button>

                {showCorrect && (
                  <div className="flex flex-col gap-3 pt-2 border-t border-white/20">
                    <div className="grid grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1">
                        <span className="text-[12px] font-semibold text-[#95AEC6]">
                          Tingkat Akhir
                        </span>
                        <select
                          aria-label="Tingkat Akhir"
                          value={finalLevel}
                          onChange={(e) => setFinalLevel(e.target.value as Level)}
                          className="rounded-[14px] bg-white text-[#1A202C] text-[14px] px-3 min-h-[44px]"
                        >
                          <option value="merah">Merah</option>
                          <option value="kuning">Kuning</option>
                          <option value="hijau">Hijau</option>
                        </select>
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="text-[12px] font-semibold text-[#95AEC6]">
                          Label Akhir
                        </span>
                        <select
                          aria-label="Label Akhir"
                          value={finalLabel}
                          onChange={(e) => setFinalLabel(e.target.value as Label | '')}
                          className="rounded-[14px] bg-white text-[#1A202C] text-[14px] px-3 min-h-[44px]"
                        >
                          <option value="">-- Pilih label --</option>
                          <option value="pmk">PMK</option>
                          <option value="lsd">LSD</option>
                          <option value="mastitis">Mastitis</option>
                          <option value="normal">Normal</option>
                          <option value="tidak_jelas">Tidak Jelas</option>
                        </select>
                      </label>
                    </div>

                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-[#95AEC6]">
                        Catatan Dokter
                      </span>
                      <textarea
                        rows={2}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Tulis catatan klinis untuk peternak dan data latih..."
                        className="rounded-[14px] bg-white text-[#1A202C] text-[14px] p-3"
                      />
                    </label>

                    {isIdenticalToAi && (
                      <p className="text-[12px] text-[#FFEDE3]">
                        Hasil sama dengan AI — silakan gunakan tombol Konfirmasi Hasil AI.
                      </p>
                    )}

                    <button
                      type="button"
                      disabled={!finalLabel || Boolean(isIdenticalToAi) || submitting}
                      onClick={() =>
                        submitReview({
                          decision: 'correct',
                          finalLevel,
                          finalLabel,
                          note: note.trim() || undefined,
                        })
                      }
                      className="w-full min-h-[48px] rounded-full bg-white text-[#0F2A3D] font-headline text-[15px] font-bold disabled:opacity-45 cursor-pointer"
                    >
                      Simpan Koreksi
                    </button>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
