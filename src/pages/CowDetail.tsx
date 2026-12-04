import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AuthPhoto } from '../components/AuthPhoto';
import { LevelBadge } from '../components/LevelBadge';
import { MaterialIcon } from '../components/MaterialIcon';
import { SafeImage } from '../components/SafeImage';
import { ApiError, request } from '../lib/api';
import {
  BODY_PART_LABEL,
  formatAgeMonths,
  formatRelativeTime,
  formatShortDate,
  LABEL_SHORT,
  STITCH_IMAGES,
  type BodyPart,
  type Label,
  type Level,
} from '../lib/media';

interface CowDetailData {
  id: string;
  name: string;
  breed: string;
  ageMonths: number;
  photoUrl: string | null;
  latestLevel?: Level | null;
}

interface VaccinationItem {
  id: string;
  cowId: string;
  cowName: string;
  vaccineName: string;
  dueDate: string;
  doneAt: string | null;
}

interface ScanSummary {
  id: string;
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

function getDaysDiff(dueDateStr: string): number {
  const now = new Date();
  const jakartaMs = now.getTime() + 7 * 60 * 60 * 1000;
  const todayStr = new Date(jakartaMs).toISOString().slice(0, 10);
  const [dy, dm, dd] = dueDateStr.split('-').map(Number);
  const [ty, tm, td] = todayStr.split('-').map(Number);
  return Math.round((Date.UTC(dy, dm - 1, dd) - Date.UTC(ty, tm - 1, td)) / 86400000);
}

export function CowDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [cow, setCow] = useState<CowDetailData | null>(null);
  const [vaccinations, setVaccinations] = useState<VaccinationItem[]>([]);
  const [scans, setScans] = useState<ScanSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showAddVaccine, setShowAddVaccine] = useState(false);
  const [vaccineName, setVaccineName] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [vacError, setVacError] = useState<string | null>(null);
  const [savingVac, setSavingVac] = useState(false);

  const loadAll = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const [cowRes, vacRes, scanRes] = await Promise.all([
        request<{ cow: CowDetailData }>(`/api/cows/${id}`),
        request<{ vaccinations: VaccinationItem[] }>(`/api/cows/${id}/vaccinations`),
        request<{ scans: ScanSummary[] }>(`/api/scans?cowId=${encodeURIComponent(id)}`),
      ]);
      setCow(cowRes.cow);
      setVaccinations(vacRes.vaccinations);
      setScans(scanRes.scans);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Gagal memuat detail sapi.');
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleAddVaccine(e: FormEvent) {
    e.preventDefault();
    if (!id) return;
    setVacError(null);
    setSavingVac(true);
    try {
      await request(`/api/cows/${id}/vaccinations`, {
        method: 'POST',
        json: { vaccineName: vaccineName.trim(), dueDate },
      });
      setVaccineName('');
      setDueDate('');
      setShowAddVaccine(false);
      await loadAll();
    } catch (err) {
      if (err instanceof ApiError) {
        setVacError(err.message);
      } else {
        setVacError('Gagal menambah jadwal vaksin.');
      }
    } finally {
      setSavingVac(false);
    }
  }

  async function handleMarkDone(vacId: string) {
    await request(`/api/vaccinations/${vacId}/done`, { method: 'PATCH' });
    await loadAll();
  }

  return (
    <div className="min-h-screen bg-[#F4F7F6] flex flex-col">
      <div className="w-full max-w-[430px] mx-auto flex-1 flex flex-col pb-12">
        <header className="px-4 pt-5 pb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="Kembali ke Daftar Sapi"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-white border border-[#E0E3E2] text-[#1A202C] transition-transform active:scale-95 cursor-pointer"
          >
            <MaterialIcon name="chevron_left" className="text-[22px]" />
          </button>

          <h1 className="font-headline text-[18px] font-bold text-[#1A202C]">Detail Sapi</h1>

          <Link
            to={cow ? `/pindai?cowId=${cow.id}` : '/pindai'}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#4EE29A] text-[#0F2A3D] min-h-[38px] text-[13px] font-bold"
          >
            <MaterialIcon name="photo_camera" className="text-[18px]" />
            <span>Pindai</span>
          </Link>
        </header>

        <main className="px-4 flex flex-col gap-6 flex-1">
          {loading ? (
            <div className="bg-white rounded-[24px] p-6 h-32 animate-pulse" />
          ) : error || !cow ? (
            <div className="bg-white rounded-[24px] p-6 text-center flex flex-col gap-3">
              <p className="text-[#BF0715] font-semibold">
                {error || 'Data sapi tidak ditemukan.'}
              </p>
              <Link to="/" className="text-[#005231] font-bold underline">
                Kembali ke Beranda
              </Link>
            </div>
          ) : (
            <>
              {/* Cow Profile Card */}
              <section
                aria-label="Profil Sapi"
                className="bg-white rounded-[24px] p-4 flex items-center gap-4"
              >
                <SafeImage
                  src={cow.photoUrl || STITCH_IMAGES.cowLimousin}
                  fallbackSrc={STITCH_IMAGES.cowLimousin}
                  alt={cow.name}
                  className="w-20 h-20 rounded-[16px] object-cover shrink-0"
                  fallbackIcon="pets"
                />
                <div className="flex flex-col gap-1 flex-1 min-w-0">
                  <h2 className="font-headline text-[18px] font-bold text-[#1A202C] leading-tight">
                    {cow.name}
                  </h2>
                  <p className="text-[14px] text-[#5B5F5F]">
                    {cow.breed} · {formatAgeMonths(cow.ageMonths)}
                  </p>
                  <div className="pt-0.5">
                    <LevelBadge
                      level={cow.latestLevel ?? 'hijau'}
                      text={
                        cow.latestLevel === 'merah'
                          ? 'Waspada'
                          : cow.latestLevel === 'kuning'
                            ? 'Pantau'
                            : 'Sehat'
                      }
                    />
                  </div>
                </div>
              </section>

              <div className="grid grid-cols-1 gap-6 items-start">
                {/* Jadwal Vaksinasi */}
                <section aria-label="Jadwal Vaksinasi" className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-headline text-[18px] font-bold text-[#1A202C]">
                      Jadwal Vaksinasi
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowAddVaccine((v) => !v)}
                      className="inline-flex items-center justify-center gap-1 min-h-[38px] px-4 py-1.5 rounded-full bg-[#0F2A3D] text-white text-[13px] font-semibold cursor-pointer"
                    >
                      <MaterialIcon name={showAddVaccine ? 'close' : 'add'} className="text-[16px]" />
                      <span>{showAddVaccine ? 'Batal' : 'Tambah'}</span>
                    </button>
                  </div>

                  {showAddVaccine && (
                    <form
                      onSubmit={handleAddVaccine}
                      className="bg-white rounded-[20px] p-4 flex flex-col gap-3 border border-[#E0E3E2]"
                    >
                      {vacError && (
                        <p className="text-[13px] text-[#BF0715] font-semibold">{vacError}</p>
                      )}
                      <label className="flex flex-col gap-1">
                        <span className="text-[13px] font-semibold text-[#1A202C]">Nama Vaksin</span>
                        <input
                          type="text"
                          required
                          value={vaccineName}
                          onChange={(e) => setVaccineName(e.target.value)}
                          placeholder="Contoh: Vaksin PMK (Booster)"
                          className="w-full min-h-[44px] rounded-xl bg-[#F4F7F6] border border-[#E0E3E2] px-3 text-[15px]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[13px] font-semibold text-[#1A202C]">
                          Tanggal Jatuh Tempo
                        </span>
                        <input
                          type="date"
                          required
                          value={dueDate}
                          onChange={(e) => setDueDate(e.target.value)}
                          className="w-full min-h-[44px] rounded-xl bg-[#F4F7F6] border border-[#E0E3E2] px-3 text-[15px]"
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={savingVac}
                        className="w-full min-h-[44px] rounded-full bg-[#4EE29A] text-[#0F2A3D] font-headline font-bold text-[14px] cursor-pointer"
                      >
                        {savingVac ? 'Menyimpan...' : 'Simpan Jadwal Vaksin'}
                      </button>
                    </form>
                  )}

                  {vaccinations.length === 0 ? (
                    <div className="bg-white rounded-[20px] p-5 text-center text-[14px] text-[#5B5F5F]">
                      Belum ada jadwal vaksinasi untuk sapi ini.
                    </div>
                  ) : (
                    vaccinations.map((v) => {
                      if (v.doneAt) {
                        return (
                          <article
                            key={v.id}
                            className="bg-white rounded-[20px] p-4 flex items-center justify-between gap-3"
                          >
                            <div className="flex flex-col gap-0.5 min-w-0">
                              <span className="text-[12px] font-semibold text-[#005231]">
                                Selesai · {formatShortDate(v.doneAt)}
                              </span>
                              <h3 className="font-headline text-[16px] font-bold text-[#1A202C] truncate">
                                {v.vaccineName}
                              </h3>
                            </div>
                            <span className="w-8 h-8 rounded-full bg-[#E6F9F0] text-[#005231] flex items-center justify-center shrink-0">
                              <MaterialIcon name="check" className="text-[18px]" />
                            </span>
                          </article>
                        );
                      }

                      const diff = getDaysDiff(v.dueDate);
                      const isOverdue = diff < 0;
                      const statusText = isOverdue
                        ? `Terlambat ${Math.abs(diff)} hari · ${formatShortDate(v.dueDate)}`
                        : diff === 0
                          ? `Hari ini · ${formatShortDate(v.dueDate)}`
                          : `${diff} hari lagi · ${formatShortDate(v.dueDate)}`;

                      return (
                        <article
                          key={v.id}
                          className={`rounded-[20px] p-4 flex items-center justify-between gap-3 ${
                            isOverdue ? 'bg-[#F2F6E8] text-[#1A202C]' : 'bg-white text-[#1A202C]'
                          }`}
                        >
                          <div className="flex flex-col gap-0.5 min-w-0">
                            <span
                              className={`text-[12px] font-semibold ${
                                isOverdue ? 'text-[#BF0715]' : 'text-[#6E3900]'
                              }`}
                            >
                              {statusText}
                            </span>
                            <h3 className="font-headline text-[16px] font-bold truncate">
                              {v.vaccineName}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleMarkDone(v.id)}
                            className={`inline-flex items-center justify-center min-h-[38px] px-3.5 py-1.5 rounded-full text-[12px] font-semibold shrink-0 cursor-pointer ${
                              isOverdue
                                ? 'bg-[#0F2A3D] text-white'
                                : 'bg-[#F4F7F6] text-[#1A202C] hover:bg-[#E6F9F0]'
                            }`}
                          >
                            Tandai Selesai
                          </button>
                        </article>
                      );
                    })
                  )}
                </section>

                {/* Riwayat Pemindaian Sapi */}
                <section aria-label="Riwayat Pemindaian" className="flex flex-col gap-3">
                  <h2 className="font-headline text-[18px] font-bold text-[#1A202C]">
                    Riwayat Pemindaian
                  </h2>

                  {scans.length === 0 ? (
                    <div className="bg-white rounded-[20px] p-5 text-center text-[14px] text-[#5B5F5F]">
                      Belum ada riwayat pemindaian untuk sapi ini.
                    </div>
                  ) : (
                    scans.map((s) => {
                      const firstPhoto = s.photos[0];
                      const partLabel = firstPhoto
                        ? BODY_PART_LABEL[firstPhoto.bodyPart]
                        : 'Foto';
                      const refText =
                        s.referral?.status === 'confirmed'
                          ? 'Dikonfirmasi Dokter'
                          : s.referral?.status === 'corrected'
                            ? `Dikoreksi: ${LABEL_SHORT[s.referral.finalLabel || s.label]}`
                            : s.referral?.status === 'pending'
                              ? 'Menunggu Dokter'
                              : s.level === 'hijau'
                                ? 'Sehat'
                                : 'Pantau';

                      return (
                        <Link
                          key={s.id}
                          to={`/hasil/${s.id}`}
                          className="bg-white rounded-[20px] p-3.5 flex items-center gap-3 hover:shadow-sm transition-shadow"
                        >
                          <AuthPhoto
                            photoId={firstPhoto?.id}
                            alt={`Foto ${partLabel}`}
                            className="w-16 h-16 rounded-[14px] object-cover shrink-0"
                          />
                          <div className="flex flex-col gap-1 flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-headline text-[15px] font-bold text-[#1A202C] truncate">
                                {partLabel} · {LABEL_SHORT[s.label]}
                              </span>
                              <span className="text-[12px] font-semibold text-[#5B5F5F] shrink-0">
                                {formatRelativeTime(s.createdAt)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <LevelBadge
                                level={s.level}
                                text={`${s.level.toUpperCase()} · ${refText}`}
                              />
                            </div>
                          </div>
                        </Link>
                      );
                    })
                  )}
                </section>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
