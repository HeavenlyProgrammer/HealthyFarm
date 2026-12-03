import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MaterialIcon } from '../components/MaterialIcon';
import { SafeImage } from '../components/SafeImage';
import { ApiError } from '../lib/api';
import { roleHomePath, useAuth } from '../lib/auth';
import { STITCH_IMAGES } from '../lib/media';

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await register({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        password,
      });
      navigate(roleHomePath(user.role), { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Pendaftaran gagal. Coba lagi.');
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
              className="w-40 h-auto object-contain drop-shadow-[0_0_2px_#ffffff]"
              fallbackIcon="verified"
              fallbackLabel="Smart Livestock"
            />
          </div>
        </div>
        <div className="bg-white pt-6 px-4 text-center flex flex-col gap-1">
          <h1 className="font-headline text-[28px] leading-[34px] font-bold tracking-[-0.3px] text-[#0F2A3D]">
            Daftar
          </h1>
          <p className="text-[16px] text-[#5B5F5F]">
            Sudah punya akun?{' '}
            <Link
              to="/masuk"
              className="font-headline text-[16px] font-bold text-[#005231] hover:underline"
            >
              Masuk
            </Link>
          </p>
        </div>
      </header>

      <main className="max-w-[380px] mx-auto w-full px-4 pt-5 flex-1 flex flex-col justify-between gap-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl bg-[#FFEDEA] text-[#93000B] px-4 py-3 text-[14px] font-semibold"
            >
              {error}
            </div>
          )}

          <label className="flex flex-col gap-1">
            <span className="text-[17px] text-[#0F2A3D] font-semibold">Nama Lengkap:</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Budi Santoso"
              className="w-full min-h-[48px] rounded-[16px] bg-[#F4F7F6] border border-transparent px-4 text-[16px] text-[#1A202C] placeholder:text-[#5B5F5F] focus:outline-none focus:ring-2 focus:ring-[#4EE29A]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[17px] text-[#0F2A3D] font-semibold">Email:</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="budi@peternak.id"
              className="w-full min-h-[48px] rounded-[16px] bg-[#F4F7F6] border border-transparent px-4 text-[16px] text-[#1A202C] placeholder:text-[#5B5F5F] focus:outline-none focus:ring-2 focus:ring-[#4EE29A]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[17px] text-[#0F2A3D] font-semibold">No. HP (Opsional):</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0812xxxxxxxx"
              className="w-full min-h-[48px] rounded-[16px] bg-[#F4F7F6] border border-transparent px-4 text-[16px] text-[#1A202C] tabular-nums placeholder:text-[#5B5F5F] focus:outline-none focus:ring-2 focus:ring-[#4EE29A]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[17px] text-[#0F2A3D] font-semibold">
              Kata Sandi (min. 8 karakter):
            </span>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className="w-full min-h-[48px] rounded-[16px] bg-[#F4F7F6] border border-transparent px-4 text-[16px] text-[#1A202C] placeholder:text-[#5B5F5F] focus:outline-none focus:ring-2 focus:ring-[#4EE29A]"
            />
          </label>

          <div className="pt-3 flex justify-center">
            <button
              type="submit"
              disabled={submitting}
              aria-label="Lanjutkan Pendaftaran"
              className="w-full max-w-[240px] inline-flex items-center justify-center gap-2 min-h-[52px] px-6 rounded-full bg-[#0F2A3D] text-[#4EE29A] font-headline font-bold transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <span className="text-[15px]">Mendaftar...</span>
              ) : (
                <MaterialIcon name="arrow_forward" className="text-[26px]" />
              )}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
