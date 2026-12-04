import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LevelBadge } from '../components/LevelBadge';
import { MaterialIcon } from '../components/MaterialIcon';
import { BottomNav } from '../components/Navigation';
import { SafeImage } from '../components/SafeImage';
import { request } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatAgeMonths, STITCH_IMAGES, type BodyPart, type Level } from '../lib/media';

interface CowItem {
  id: string;
  name: string;
  breed: string;
  ageMonths: number;
  photoUrl: string | null;
  latestLevel?: Level | null;
}

interface ReminderItem {
  id: string;
  cowId: string;
  cowName: string;
  vaccineName: string;
  dueDate: string;
  daysUntilDue: number;
}

function reminderStatusLine(daysUntilDue: number): string {
  if (daysUntilDue < 0) {
    return `TERLAMBAT ${Math.abs(daysUntilDue)} HARI`;
  }
  if (daysUntilDue === 0) {
    return 'JATUH TEMPO HARI INI';
  }
  return `${daysUntilDue} HARI LAGI`;
}

function VaccineShieldIllustration({ className = 'w-20 h-20' }: { className?: string }) {
  return (
    <div
      aria-label="Ilustrasi vaksin dan perisai"
      role="img"
      className={`${className} rounded-[16px] bg-[#F7F5EE] flex items-center justify-center shrink-0`}
    >
      <svg viewBox="0 0 64 64" className="w-14 h-14" fill="none" xmlns="http://www.w3.org/2000/svg">
        {/* Syringe needle */}
        <path d="M18 8V16" stroke="#2ECC71" strokeWidth="2" strokeLinecap="round" />
        <path d="M14 16H22" stroke="#2ECC71" strokeWidth="2.4" strokeLinecap="round" />
        {/* Syringe barrel */}
        <rect
          x="13.5"
          y="18"
          width="9"
          height="21"
          rx="1.5"
          fill="#FFFFFF"
          stroke="#0F2A3D"
          strokeWidth="2"
        />
        {/* Fluid inside barrel */}
        <rect x="14.5" y="28" width="7" height="10" fill="#0F2A3D" />
        {/* Tick marks */}
        <path d="M13.5 22.5H17M13.5 26H16.5M13.5 29.5H17" stroke="#0F2A3D" strokeWidth="1.5" strokeLinecap="round" />
        {/* Finger flange */}
        <path d="M10.5 39H25.5" stroke="#2ECC71" strokeWidth="2.8" strokeLinecap="round" />
        {/* Plunger stem & base */}
        <path d="M18 39V46" stroke="#0F2A3D" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M13.5 46.5H22.5" stroke="#0F2A3D" strokeWidth="2.8" strokeLinecap="round" />

        {/* Shield outer */}
        <path
          d="M41.5 19L53 23.2V33.6C53 41.2 47.9 47.4 41.5 49.5C35.1 47.4 30 41.2 30 33.6V23.2L41.5 19Z"
          fill="#0F2A3D"
          stroke="#0F2A3D"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Shield inner accent */}
        <path
          d="M41.5 22.2L49.8 25.3V33.5C49.8 39.4 46.1 44.3 41.5 46.1C36.9 44.3 33.2 39.4 33.2 33.5V25.3L41.5 22.2Z"
          fill="#1B3B54"
          stroke="#6A89A7"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Green checkmark */}
        <path
          d="M36.8 33.8L40 37L46.4 30.2"
          stroke="#2ECC71"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

const BODY_PARTS: Array<{
  part: BodyPart;
  label: string;
  icon: string;
  bgClass: string;
}> = [
  { part: 'kulit', label: 'Kulit', icon: 'healing', bgClass: 'bg-[#E6F9F0] text-[#005231]' },
  {
    part: 'mulut',
    label: 'Mulut',
    icon: 'sentiment_satisfied',
    bgClass: 'bg-[#FFEDEA] text-[#93000B]',
  },
  { part: 'kuku', label: 'Kuku', icon: 'pets', bgClass: 'bg-[#F2F6E8] text-[#1A202C]' },
  {
    part: 'ambing',
    label: 'Ambing',
    icon: 'water_drop',
    bgClass: 'bg-[#FFEDE3] text-[#6E3900]',
  },
];

export function CowList() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [cows, setCows] = useState<CowItem[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [activeReminderIdx, setActiveReminderIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [cowsRes, remRes] = await Promise.all([
        request<{ cows: CowItem[] }>('/api/cows'),
        request<{ reminders: ReminderItem[] }>('/api/reminders'),
      ]);
      setCows(cowsRes.cows);
      setReminders(remRes.reminders);
      setActiveReminderIdx(0);
    } catch {
      setError('Gagal memuat data ternak.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleMarkDone(reminderId: string) {
    setMarkingId(reminderId);
    try {
      await request(`/api/vaccinations/${reminderId}/done`, { method: 'PATCH' });
      await loadData();
    } finally {
      setMarkingId(null);
    }
  }

  const activeReminder = reminders[activeReminderIdx] ?? null;

  return (
    <div className="min-h-screen bg-[#F4F7F6] flex flex-col">
      <div className="w-full max-w-[430px] mx-auto flex-1 flex flex-col pb-[96px]">
        {/* Top Header */}
        <header className="px-4 pt-5 pb-3 flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <span className="text-[12px] font-semibold text-[#5B5F5F]">Peternakan Saya</span>
            <div className="inline-flex items-center gap-1">
              <span className="font-headline text-[18px] font-bold text-[#1A202C]">
                {user?.farmLocation || 'Desa Sumbermakmur, Jawa'}
              </span>
              <MaterialIcon name="keyboard_arrow_down" className="text-[20px] text-[#1A202C]" />
            </div>
          </div>

          <Link to="/akun" aria-label="Profil Peternak" className="shrink-0">
            <SafeImage
              src={STITCH_IMAGES.farmerAvatar}
              alt="Profil Peternak"
              className="w-11 h-11 rounded-full object-cover border-2 border-white shadow-sm"
              fallbackIcon="person"
            />
          </Link>
        </header>

        <main className="px-4 flex flex-col gap-6 flex-1">
          {error && (
            <div className="rounded-xl bg-[#FFEDEA] text-[#93000B] px-4 py-3 text-[14px] font-semibold">
              {error}
            </div>
          )}

          {/* Action Cards + Reminder Banner */}
          <div className="grid grid-cols-1 gap-5 items-stretch">
            {/* Two Side-by-Side Mint Green Action Cards */}
            <section
              aria-label="Aksi Utama"
              className="grid grid-cols-2 gap-3 items-stretch"
            >
              <Link
                to="/pindai"
                className="bg-[#4EE29A] text-[#0F2A3D] rounded-[20px] px-3.5 py-3 flex flex-row items-center justify-between gap-2 min-h-[82px] h-full overflow-hidden transition-transform duration-150 active:scale-[0.98] hover:bg-[#2ECC71]"
              >
                <span className="font-headline text-[14px] font-bold uppercase leading-tight">
                  PINDAI
                  <br />
                  SAPI
                </span>
                <SafeImage
                  src={STITCH_IMAGES.illusScanCow}
                  alt="Ilustrasi pindai sapi"
                  className="w-12 h-12 rounded-[8px] object-cover shrink-0"
                  fallbackIcon="photo_camera"
                />
              </Link>

              <Link
                to="/sapi/baru"
                className="bg-[#4EE29A] text-[#0F2A3D] rounded-[20px] px-3.5 py-3 flex flex-row items-center justify-between gap-2 min-h-[82px] h-full overflow-hidden transition-transform duration-150 active:scale-[0.98] hover:bg-[#2ECC71]"
              >
                <span className="font-headline text-[14px] font-bold uppercase leading-tight">
                  TAMBAH
                  <br />
                  SAPI
                </span>
                <SafeImage
                  src={STITCH_IMAGES.illusAddBarn}
                  alt="Ilustrasi tambah kandang sapi"
                  className="w-12 h-12 rounded-[8px] object-cover shrink-0"
                  fallbackIcon="add"
                />
              </Link>
            </section>

            {/* Wide Soft-Cream Hero Vaccine Banner */}
            <section aria-label="Pengingat Vaksin" className="flex flex-col gap-2">
              {activeReminder ? (
                <>
                  <article className="bg-[#F2F6E8] text-[#1A202C] rounded-[24px] p-4 flex items-center justify-between gap-4 flex-1">
                    <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                      <span
                        className={`text-[14px] font-semibold leading-tight ${
                          activeReminder.daysUntilDue < 0 ? 'text-[#BF0715]' : 'text-[#6E3900]'
                        }`}
                      >
                        Pengingat Vaksin!
                      </span>
                      <h2 className="font-headline text-[18px] font-bold text-[#1A202C] leading-[1.25] tracking-[-0.01em] uppercase">
                        {activeReminder.vaccineName}
                        <br />
                        {reminderStatusLine(activeReminder.daysUntilDue)}
                      </h2>
                      <div className="pt-1">
                        <button
                          type="button"
                          disabled={markingId === activeReminder.id}
                          onClick={() => handleMarkDone(activeReminder.id)}
                          className="inline-flex items-center justify-center min-h-[34px] px-4 py-1.5 rounded-full bg-[#0F2A3D] text-white font-headline text-[12px] font-bold transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer"
                        >
                          {markingId === activeReminder.id ? 'Menyimpan...' : 'Tandai Selesai'}
                        </button>
                      </div>
                    </div>
                    <VaccineShieldIllustration className="w-20 h-20" />
                  </article>

                  {reminders.length > 1 && (
                    <div
                      className="flex items-center justify-center gap-1.5"
                      aria-label="Indikator slide pengingat"
                    >
                      {reminders.map((r, idx) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setActiveReminderIdx(idx)}
                          aria-label={`Pengingat ${idx + 1}`}
                          className={`h-2 rounded-full transition-all cursor-pointer ${
                            idx === activeReminderIdx
                              ? 'w-5 bg-[#2ECC71]'
                              : 'w-2 bg-[#E0E3E2]'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <article className="bg-[#E6F9F0] text-[#005231] rounded-[24px] p-4 flex items-center justify-between gap-3 flex-1">
                  <div className="flex flex-col gap-1">
                    <span className="text-[13px] font-semibold">Jadwal Vaksinasi</span>
                    <h2 className="font-headline text-[18px] font-bold leading-snug">
                      Tidak ada vaksin mendesak 7 hari ke depan
                    </h2>
                    <Link
                      to="/vaksin"
                      className="text-[13px] font-bold underline underline-offset-4 mt-1 self-start"
                    >
                      Kelola jadwal vaksin
                    </Link>
                  </div>
                  <VaccineShieldIllustration className="w-16 h-16" />
                </article>
              )}
            </section>
          </div>

          {/* Bagian Tubuh Pindai */}
          <section aria-label="Bagian Tubuh Pindai" className="flex flex-col gap-3">
            <h2 className="font-headline text-[18px] font-bold text-[#1A202C]">
              Bagian Tubuh Pindai
            </h2>
            <div className="grid grid-cols-4 gap-2">
              {BODY_PARTS.map((item) => (
                <button
                  key={item.part}
                  type="button"
                  onClick={() => navigate(`/pindai?part=${item.part}`)}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer"
                >
                  <span
                    className={`w-16 h-16 rounded-[16px] flex items-center justify-center transition-transform duration-150 group-active:scale-95 ${item.bgClass}`}
                  >
                    <MaterialIcon name={item.icon} className="text-[28px]" />
                  </span>
                  <span className="text-[14px] font-semibold text-[#1A202C]">{item.label}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Daftar Sapi Saya */}
          <section aria-label="Daftar Sapi Saya" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-[18px] font-bold text-[#1A202C]">
                Daftar Sapi Saya
              </h2>
              <Link
                to="/sapi/baru"
                className="text-[14px] font-semibold text-[#005231] hover:underline"
              >
                + Tambah sapi
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-2 gap-3">
                {[1, 2].map((n) => (
                  <div key={n} className="bg-white rounded-[24px] p-3 h-44 animate-pulse" />
                ))}
              </div>
            ) : cows.length === 0 ? (
              <div className="bg-white rounded-[24px] p-6 text-center flex flex-col items-center gap-3">
                <MaterialIcon name="pets" className="text-[36px] text-[#005231]" />
                <p className="text-[16px] font-semibold text-[#1A202C]">
                  Tambah sapi pertama Anda
                </p>
                <p className="text-[14px] text-[#5B5F5F] max-w-xs">
                  Catat data sapi untuk mulai memindai gejala penyakit dan mengatur jadwal vaksin.
                </p>
                <Link
                  to="/sapi/baru"
                  className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-full bg-[#4EE29A] text-[#0F2A3D] font-headline text-[14px] font-bold"
                >
                  Tambah Sapi
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 items-stretch">
                {cows.map((cow, idx) => {
                  const fallbackImg =
                    idx % 2 === 0 ? STITCH_IMAGES.cowLimousin : STITCH_IMAGES.cowSimmental;
                  const level = cow.latestLevel;
                  const statusLabel =
                    level === 'merah'
                      ? 'Waspada'
                      : level === 'kuning'
                        ? 'Pantau'
                        : 'Sehat';

                  return (
                    <Link
                      key={cow.id}
                      to={`/sapi/${cow.id}`}
                      className="bg-white text-[#1A202C] rounded-[24px] p-3 flex flex-col gap-2.5 h-full hover:shadow-sm transition-shadow"
                    >
                      <div className="relative rounded-[16px] overflow-hidden bg-[#EEF1F0]">
                        <SafeImage
                          src={cow.photoUrl || fallbackImg}
                          fallbackSrc={fallbackImg}
                          alt={cow.name}
                          className="w-full h-24 object-cover"
                          fallbackIcon="pets"
                        />
                        <div className="absolute top-1.5 left-1.5">
                          <LevelBadge level={level ?? 'hijau'} text={statusLabel} size="sm" />
                        </div>
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <h3 className="font-headline text-[16px] font-bold text-[#1A202C] leading-snug truncate">
                          {cow.name}
                        </h3>
                        <p className="text-[14px] text-[#5B5F5F] truncate">
                          {cow.breed} · {formatAgeMonths(cow.ageMonths)}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
