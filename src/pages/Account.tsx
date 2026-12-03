import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MaterialIcon } from '../components/MaterialIcon';
import { BottomNav } from '../components/Navigation';
import { QuotaBar, type QuotaInfo } from '../components/QuotaBar';
import { SafeImage } from '../components/SafeImage';
import { request } from '../lib/api';
import { useAuth } from '../lib/auth';
import { STITCH_IMAGES } from '../lib/media';

export function Account() {
  const { user, logout, setUserDirect } = useAuth();
  const navigate = useNavigate();

  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [busy, setBusy] = useState(false);

  async function loadQuota() {
    const res = await request<{ quota: QuotaInfo }>('/api/quota');
    setQuota(res.quota);
  }

  useEffect(() => {
    loadQuota();
  }, []);

  async function toggleSubscription() {
    setBusy(true);
    try {
      const endpoint = user?.isPremium
        ? '/api/subscription/cancel'
        : '/api/subscription/activate';
      const res = await request<{ user: NonNullable<typeof user> }>(endpoint, {
        method: 'POST',
      });
      setUserDirect(res.user);
      await loadQuota();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7F6] flex flex-col">
      <div className="w-full max-w-[430px] mx-auto flex-1 flex flex-col pb-[96px]">
        <header className="px-4 pt-5 pb-3">
          <span className="text-[12px] font-semibold text-[#5B5F5F]">Pengaturan Akun</span>
          <h1 className="font-headline text-[22px] font-bold text-[#1A202C]">Akun &amp; Kuota</h1>
        </header>

        <main className="px-4 flex flex-col gap-5 flex-1">
          <section className="bg-white rounded-[24px] p-4 flex items-center gap-4">
            <SafeImage
              src={STITCH_IMAGES.farmerAvatar}
              alt={user?.name || 'Peternak'}
              className="w-16 h-16 rounded-full object-cover shrink-0"
              fallbackIcon="person"
            />
            <div className="flex flex-col min-w-0">
              <h2 className="font-headline text-[18px] font-bold text-[#1A202C] truncate">
                {user?.name}
              </h2>
              <span className="text-[14px] text-[#5B5F5F] truncate">{user?.email}</span>
              {user?.phone && (
                <span className="font-mono text-[13px] text-[#5B5F5F] tabular-nums">
                  {user.phone}
                </span>
              )}
            </div>
          </section>

          <section className="bg-[#0F2A3D] text-white rounded-[24px] p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col">
                <span className="text-[12px] font-semibold text-[#4EE29A]">Kuota Pemindaian</span>
                <h2 className="font-headline text-[18px] font-bold">
                  {user?.isPremium ? 'Status Premium Aktif' : 'Paket Gratis (3x/bulan)'}
                </h2>
              </div>
              <QuotaBar quota={quota} />
            </div>

            <p className="text-[14px] text-[#95AEC6]">
              {user?.isPremium
                ? 'Pemindaian foto AI tanpa batas aktif di akun Anda.'
                : 'Upgrade ke Premium Rp15.000/bulan untuk pemindaian tanpa batas.'}
            </p>

            <button
              type="button"
              disabled={busy}
              onClick={toggleSubscription}
              className={`w-full min-h-[48px] px-5 rounded-full font-headline text-[15px] font-bold transition-colors cursor-pointer ${
                user?.isPremium
                  ? 'bg-white/15 text-white hover:bg-white/25'
                  : 'bg-[#4EE29A] text-[#0F2A3D] hover:bg-[#2ECC71]'
              }`}
            >
              {busy
                ? 'Memproses...'
                : user?.isPremium
                  ? 'Batalkan Premium (Simulasi)'
                  : 'Berlangganan Rp15.000/bulan (simulasi, pembayaran belum aktif)'}
            </button>

            <span className="text-[12px] font-semibold text-[#95AEC6] text-center">
              Simulasi, pembayaran belum aktif
            </span>
          </section>

          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/masuk', { replace: true });
            }}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-full bg-white border border-[#E0E3E2] text-[#BF0715] font-headline text-[15px] font-bold hover:bg-[#FFEDEA] transition-colors cursor-pointer"
          >
            <MaterialIcon name="logout" className="text-[20px]" />
            <span>Keluar dari Akun</span>
          </button>
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
