import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { MaterialIcon } from '../components/MaterialIcon';
import { SafeImage } from '../components/SafeImage';
import { ApiError, request } from '../lib/api';
import { STITCH_IMAGES } from '../lib/media';

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await request<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        json: { email },
      });
      setSentMessage(res.message);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Gagal mengirim permintaan reset.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full min-h-screen bg-white flex flex-col justify-between pb-8">
      <header className="relative w-full">
        <div className="relative w-full h-44 overflow-hidden">
          <SafeImage
            src={STITCH_IMAGES.farmDawnBanner}
            alt="Ilustrasi peternakan sapi di pagi hari"
            className="w-full h-full object-cover block"
            fallbackIcon="agriculture"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-white/25 via-transparent to-transparent flex items-center justify-center pb-4">
            <SafeImage
              src={STITCH_IMAGES.healthyFarmLogo}
              alt="Logo Smart Livestock"
              className="w-44 h-auto object-contain drop-shadow-[0_0_2px_#ffffff]"
              fallbackIcon="verified"
              fallbackLabel="Smart Livestock"
            />
          </div>
        </div>
        <div className="bg-white pt-6 px-4 text-center flex flex-col gap-1 max-w-[380px] mx-auto">
          <h1 className="font-headline text-[28px] leading-[34px] font-bold tracking-[-0.3px] text-[#0F2A3D] text-balance">
            Lupa Kata Sandi
          </h1>
          <p className="text-[16px] text-[#5B5F5F] text-pretty">
            Masukkan email terdaftar untuk menerima tautan atur ulang kata sandi.
          </p>
        </div>
      </header>

      <main className="max-w-[380px] mx-auto w-full px-4 pt-6 flex-1 flex flex-col justify-between gap-8">
        <div className="flex flex-col gap-5">
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#FFEDEA] text-[#93000B] px-4 py-3 text-[14px] font-semibold"
              >
                {error}
              </div>
            )}

            <label className="flex flex-col gap-1.5">
              <span className="text-[18px] text-[#0F2A3D] font-semibold">Email:</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="budi@peternak.id"
                className="w-full min-h-[48px] rounded-[16px] bg-[#F4F7F6] border border-transparent px-4 text-[16px] text-[#1A202C] placeholder:text-[#5B5F5F] focus:outline-none focus:ring-2 focus:ring-[#4EE29A]"
              />
            </label>

            {sentMessage && (
              <div className="rounded-[16px] bg-[#E6F9F0] px-4 py-3 flex items-start gap-2.5">
                <MaterialIcon
                  name="check_circle"
                  className="text-[20px] text-[#005231] shrink-0 mt-0.5"
                  filled
                />
                <p className="text-[14px] text-[#005231] text-pretty">{sentMessage}</p>
              </div>
            )}

            <div className="pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center min-h-[52px] px-6 rounded-full bg-[#4EE29A] text-[#0F2A3D] font-headline text-[16px] font-bold transition-colors hover:bg-[#2ECC71] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Mengirim...' : 'Kirim Tautan Reset'}
              </button>
            </div>
          </form>

          <p className="text-[16px] text-[#5B5F5F] text-center">
            Ingat kata sandi?{' '}
            <Link
              to="/masuk"
              className="font-headline text-[16px] font-bold text-[#005231] hover:underline"
            >
              Kembali ke Masuk
            </Link>
          </p>
        </div>

        <footer className="text-center pb-2">
          <span className="text-[14px] text-[#5B5F5F]">
            Akses Peternak, Dokter Hewan &amp; Admin
          </span>
        </footer>
      </main>
    </div>
  );
}
