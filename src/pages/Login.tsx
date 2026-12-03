import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SafeImage } from '../components/SafeImage';
import { ApiError } from '../lib/api';
import { roleHomePath, useAuth } from '../lib/auth';
import { STITCH_IMAGES } from '../lib/media';

const DEMO_ACCOUNTS = [
  { label: 'Peternak', email: 'peternak@demo.id' },
  { label: 'Dokter Hewan', email: 'dokter@demo.id' },
  { label: 'Admin', email: 'admin@demo.id' },
];

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(email, password);
      navigate(roleHomePath(user.role), { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Gagal masuk. Periksa koneksi Anda.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword('demo1234');
    setError(null);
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
              className="w-40 h-auto object-contain drop-shadow-[0_0_2px_#ffffff]"
              fallbackIcon="verified"
              fallbackLabel="Smart Livestock"
            />
          </div>
        </div>
        <div className="bg-white pt-6 px-4 text-center flex flex-col gap-1">
          <h1 className="font-headline text-[28px] leading-[34px] font-bold tracking-[-0.3px] text-[#0F2A3D]">
            Masuk
          </h1>
          <p className="text-[16px] text-[#5B5F5F]">
            Belum punya akun?{' '}
            <Link
              to="/daftar"
              className="font-headline text-[16px] font-bold text-[#005231] hover:underline"
            >
              Daftar
            </Link>
          </p>
        </div>
      </header>

      <main className="max-w-[380px] mx-auto w-full px-4 pt-6 flex-1 flex flex-col justify-between gap-8">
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

          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="login-password"
                className="text-[18px] text-[#0F2A3D] font-semibold"
              >
                Kata Sandi:
              </label>
              <Link
                to="/lupa-kata-sandi"
                className="text-[14px] font-semibold text-[#005231] hover:underline"
              >
                Lupa kata sandi?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className="w-full min-h-[48px] rounded-[16px] bg-[#F4F7F6] border border-transparent px-4 text-[16px] text-[#1A202C] placeholder:text-[#5B5F5F] focus:outline-none focus:ring-2 focus:ring-[#4EE29A]"
            />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center min-h-[52px] px-6 rounded-full bg-[#4EE29A] text-[#0F2A3D] font-headline text-[16px] font-bold transition-colors hover:bg-[#2ECC71] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Memproses...' : 'Masuk'}
            </button>
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <span className="text-[12px] font-semibold text-[#5B5F5F] text-center">
              Isi Cepat Akun Demo Juri:
            </span>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemo(acc.email)}
                  className="min-h-[40px] px-2 py-1.5 rounded-xl bg-[#EEF1F0] text-[#0F2A3D] text-[12px] font-semibold hover:bg-[#E6F9F0] hover:text-[#005231] transition-colors cursor-pointer"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        </form>

        <footer className="text-center pb-2">
          <span className="text-[14px] text-[#5B5F5F]">
            Akses Peternak, Dokter Hewan &amp; Admin
          </span>
        </footer>
      </main>
    </div>
  );
}
