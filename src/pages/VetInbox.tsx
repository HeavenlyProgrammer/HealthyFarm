import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthPhoto } from '../components/AuthPhoto';
import { LevelBadge } from '../components/LevelBadge';
import { MaterialIcon } from '../components/MaterialIcon';
import { SafeImage } from '../components/SafeImage';
import { request } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatRelativeTime, LABEL_SHORT, STITCH_IMAGES, type Label, type Level } from '../lib/media';

interface ReferralListItem {
  id: string;
  scanId: string;
  status: 'pending' | 'confirmed' | 'corrected';
  farmer: { name: string; phone: string | null };
  cow: { name: string; breed: string; ageMonths: number };
  aiLevel: Level;
  aiLabel: Label;
  locationNote: string | null;
  createdAt: string;
  photos: Array<{ id: string; bodyPart: string }>;
  review: null | {
    finalLevel: Level;
    finalLabel: Label;
    note: string | null;
    reviewedAt: string;
  };
}

export function VetInbox() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'pending' | 'confirmed' | 'corrected'>('pending');
  const [referrals, setReferrals] = useState<ReferralListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    request<{ referrals: ReferralListItem[] }>(`/api/referrals?status=${status}`)
      .then((res) => setReferrals(res.referrals))
      .finally(() => setLoading(false));
  }, [status]);

  return (
    <div className="min-h-screen bg-[#F4F7F6] flex flex-col">
      <div className="w-full max-w-[430px] mx-auto flex-1 flex flex-col pb-12">
        <header className="px-4 pt-5 pb-3 flex items-center justify-between gap-2">
          <div className="flex flex-col">
            <span className="text-[12px] font-semibold text-[#5B5F5F]">Dokter Hewan Siaga</span>
            <h1 className="font-headline text-[22px] font-bold text-[#1A202C]">Antrean Rujukan</h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <SafeImage
              src={STITCH_IMAGES.vetAvatar}
              alt="Drh. Hendra Wijaya"
              className="w-11 h-11 rounded-full object-cover border-2 border-white"
              fallbackIcon="person"
            />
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

        <main className="px-4 flex flex-col gap-4 flex-1">
          {/* Horizontal Filter Tabs */}
          <div
            role="tablist"
            aria-label="Filter Status Rujukan"
            className="flex items-center gap-2 overflow-x-auto pb-1"
          >
            {(
              [
                { key: 'pending', label: 'Menunggu' },
                { key: 'confirmed', label: 'Dikonfirmasi' },
                { key: 'corrected', label: 'Dikoreksi' },
              ] as const
            ).map((tab) => {
              const active = status === tab.key;
              return (
                <button
                  key={tab.key}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setStatus(tab.key)}
                  className={`px-4 py-2 rounded-full font-headline text-[14px] font-semibold whitespace-nowrap min-h-[40px] cursor-pointer transition-colors ${
                    active ? 'bg-[#0F2A3D] text-white' : 'bg-white text-[#5B5F5F] hover:text-[#1A202C]'
                  }`}
                >
                  {tab.label}
                  {active && !loading ? ` (${referrals.length})` : ''}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="flex flex-col gap-3">
              {[1, 2].map((n) => (
                <div key={n} className="bg-white rounded-[24px] p-4 h-28 animate-pulse" />
              ))}
            </div>
          ) : referrals.length === 0 ? (
            <div className="bg-white rounded-[24px] p-6 text-center text-[15px] text-[#5B5F5F]">
              Tidak ada rujukan pada status ini.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {referrals.map((ref) => {
                const firstPhoto = ref.photos[0];
                const badgeLevel = ref.review?.finalLevel ?? ref.aiLevel;
                const badgeLabel = ref.review?.finalLabel ?? ref.aiLabel;
                const badgePrefix =
                  ref.status === 'confirmed'
                    ? 'Dikonfirmasi'
                    : ref.status === 'corrected'
                      ? 'Dikoreksi'
                      : ref.cow.breed;

                return (
                  <Link
                    key={ref.id}
                    to={`/dokter/${ref.id}`}
                    className="bg-white rounded-[24px] p-4 flex gap-3.5 items-start hover:shadow-sm transition-shadow"
                  >
                    <AuthPhoto
                      photoId={firstPhoto?.id}
                      alt={`Foto ${ref.cow.name}`}
                      className="w-20 h-20 rounded-[16px] object-cover shrink-0"
                    />
                    <div className="flex flex-col gap-1 flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-headline text-[16px] font-bold text-[#1A202C] truncate">
                          {ref.farmer.name}
                        </span>
                        <span className="text-[12px] font-semibold text-[#5B5F5F] tabular-nums shrink-0">
                          {formatRelativeTime(ref.createdAt)}
                        </span>
                      </div>
                      {ref.farmer.phone && (
                        <span className="font-mono text-[13px] text-[#5B5F5F] tabular-nums">
                          {ref.farmer.phone}
                        </span>
                      )}
                      <div className="pt-0.5">
                        <LevelBadge
                          level={badgeLevel}
                          text={`${badgePrefix} · ${LABEL_SHORT[badgeLabel]}`}
                        />
                      </div>
                      <span className="text-[13px] text-[#5B5F5F] truncate">
                        {ref.locationNote || 'Lokasi belum dicantumkan'}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
