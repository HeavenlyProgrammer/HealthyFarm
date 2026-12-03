import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { MaterialIcon } from '../components/MaterialIcon';
import { SafeImage } from '../components/SafeImage';
import { ApiError, request } from '../lib/api';
import { STITCH_IMAGES } from '../lib/media';

const QUICK_BREEDS = ['Limousin', 'Simmental', 'Sapi PO', 'Brahman'];

export function CowNew() {
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [breed, setBreed] = useState('Limousin');
  const [years, setYears] = useState(2);
  const [months, setMonths] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const totalMonths = Math.max(0, years * 12 + months);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await request<{ cow: { id: string } }>('/api/cows', {
        method: 'POST',
        json: {
          name: name.trim(),
          breed: breed.trim(),
          ageMonths: totalMonths,
        },
      });
      navigate(`/sapi/${res.cow.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Gagal menyimpan data sapi.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7F6] flex flex-col">
      <div className="w-full max-w-[430px] mx-auto flex-1 flex flex-col justify-between pb-[100px]">
        <header className="px-4 pt-5 pb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="Kembali ke Beranda"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-white border border-[#E0E3E2] text-[#1A202C] transition-transform active:scale-95 cursor-pointer"
          >
            <MaterialIcon name="chevron_left" className="text-[22px]" />
          </button>

          <h1 className="font-headline text-[18px] font-bold text-[#1A202C]">Tambah Sapi Baru</h1>

          <div className="w-11" aria-hidden="true" />
        </header>

        <main className="px-4 flex flex-col gap-5 flex-1">
          <section className="bg-[#E6F9F0] text-[#005231] rounded-[24px] p-3.5 flex items-center gap-3">
            <SafeImage
              src={STITCH_IMAGES.illusAddBarn}
              alt="Ilustrasi kandang sapi"
              className="w-14 h-14 rounded-[16px] object-cover shrink-0"
              fallbackIcon="pets"
            />
            <div className="flex flex-col gap-0.5">
              <span className="font-headline text-[16px] font-bold text-[#005231]">
                Catat Ternak Anda
              </span>
              <span className="text-[14px] text-[#005231]">
                Data sapi membantu memantau riwayat pindai dan jadwal vaksin.
              </span>
            </div>
          </section>

          <form id="cow-new-form" onSubmit={handleSubmit} className="bg-white rounded-[24px] p-5 flex flex-col gap-5">
            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#FFEDEA] text-[#93000B] px-4 py-3 text-[14px] font-semibold"
              >
                {error}
              </div>
            )}

            <label className="flex flex-col gap-1.5">
              <span className="text-[14px] font-semibold text-[#1A202C]">Nama / Kode Sapi</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Sapi Limousin #03"
                className="w-full min-h-[48px] rounded-[16px] bg-[#F4F7F6] border border-[#E0E3E2] px-4 text-[16px] text-[#1A202C] focus:outline-none focus:border-[#0F2A3D]"
              />
            </label>

            <div className="flex flex-col gap-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-[14px] font-semibold text-[#1A202C]">Jenis / Ras Sapi</span>
                <input
                  type="text"
                  required
                  value={breed}
                  onChange={(e) => setBreed(e.target.value)}
                  placeholder="Contoh: Limousin, Simmental, PO"
                  className="w-full min-h-[48px] rounded-[16px] bg-[#F4F7F6] border border-[#E0E3E2] px-4 text-[16px] text-[#1A202C] focus:outline-none focus:border-[#0F2A3D]"
                />
              </label>

              <div className="flex flex-wrap gap-1.5" aria-label="Pilihan ras cepat">
                {QUICK_BREEDS.map((item) => {
                  const selected = breed === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setBreed(item)}
                      className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold min-h-[36px] cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#0F2A3D] text-white'
                          : 'bg-[#F4F7F6] text-[#5B5F5F] hover:text-[#1A202C]'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[14px] font-semibold text-[#1A202C]">Perkiraan Umur Sapi</span>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-[#5B5F5F]">Tahun</span>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={years}
                    onChange={(e) => setYears(Math.max(0, Number(e.target.value) || 0))}
                    aria-label="Umur Tahun"
                    className="w-full min-h-[48px] rounded-[16px] bg-[#F4F7F6] border border-[#E0E3E2] px-4 text-[18px] text-[#1A202C] tabular-nums focus:outline-none focus:border-[#0F2A3D]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-[#5B5F5F]">Bulan</span>
                  <input
                    type="number"
                    min={0}
                    max={11}
                    value={months}
                    onChange={(e) => setMonths(Math.max(0, Math.min(11, Number(e.target.value) || 0)))}
                    aria-label="Umur Bulan"
                    className="w-full min-h-[48px] rounded-[16px] bg-[#F4F7F6] border border-[#E0E3E2] px-4 text-[18px] text-[#1A202C] tabular-nums focus:outline-none focus:border-[#0F2A3D]"
                  />
                </label>
              </div>
              <span className="text-[14px] text-[#5B5F5F] tabular-nums">
                Total tercatat: {totalMonths} bulan
              </span>
            </div>

          </form>
        </main>

        <footer className="bottom-nav bg-white border-t border-[#E0E3E2] px-4 py-3 z-30">
          <button
            type="submit"
            form="cow-new-form"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-2 rounded-full bg-[#4EE29A] text-[#0F2A3D] font-headline text-[16px] font-bold hover:bg-[#2ECC71] transition-colors disabled:opacity-60 cursor-pointer"
          >
            <MaterialIcon name="check" className="text-[20px]" />
            <span>{submitting ? 'Menyimpan...' : 'Simpan Data Sapi'}</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
