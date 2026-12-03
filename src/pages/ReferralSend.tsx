import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MaterialIcon } from '../components/MaterialIcon';
import { SafeImage } from '../components/SafeImage';
import { ApiError, request } from '../lib/api';
import { getPosition, type GeoCoords } from '../lib/geo';
import { STITCH_IMAGES } from '../lib/media';

export function ReferralSend() {
  const { scanId } = useParams<{ scanId: string }>();
  const navigate = useNavigate();

  const [coords, setCoords] = useState<GeoCoords | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);
  const [locationNote, setLocationNote] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function detectLocation() {
    setLocating(true);
    setLocationDenied(false);
    const pos = await getPosition(10000);
    setLocating(false);
    if (pos) {
      setCoords(pos);
    } else {
      setCoords(null);
      setLocationDenied(true);
    }
  }

  useEffect(() => {
    detectLocation();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!scanId || !consent) return;
    setError(null);
    setInfoMsg(null);
    setSubmitting(true);

    try {
      await request(`/api/scans/${scanId}/referral`, {
        method: 'POST',
        json: {
          consent: true,
          lat: coords?.lat ?? null,
          lng: coords?.lng ?? null,
          locationNote: locationNote.trim() || undefined,
        },
      });
      navigate(`/hasil/${scanId}`, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          setInfoMsg('Pemindaian ini sudah dirujuk ke dokter hewan.');
        } else {
          setError(err.message);
        }
      } else {
        setError('Gagal mengirim rujukan.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7F6] flex flex-col">
      <div className="w-full max-w-[430px] mx-auto flex-1 flex flex-col justify-between relative overflow-hidden bg-[#F4F7F6]">
        {/* Full-Bleed Pastel Vector Map Area */}
        <div className="relative flex-1 min-h-[340px] bg-[#EEF1F0] overflow-hidden">
          <svg
            viewBox="0 0 360 440"
            className="w-full h-full object-cover absolute inset-0"
            aria-label="Peta rute dari lokasi kandang ke klinik dokter hewan"
          >
            <rect width="360" height="440" fill="#E9EEF2" />
            <path d="M0,40 L110,40 L130,130 L0,150 Z" fill="#DDECE3" />
            <path d="M240,210 L360,180 L360,340 L210,320 Z" fill="#DDECE3" />
            <path d="M-10,90 L370,60" stroke="#FFFFFF" strokeWidth="8" fill="none" />
            <path d="M-10,210 L370,170" stroke="#FFFFFF" strokeWidth="10" fill="none" />
            <path d="M-10,310 L370,290" stroke="#FFFFFF" strokeWidth="7" fill="none" />
            <path d="M85,-10 L115,450" stroke="#FFFFFF" strokeWidth="8" fill="none" />
            <path d="M210,-10 L185,450" stroke="#FFFFFF" strokeWidth="10" fill="none" />
            <path d="M300,-10 L275,450" stroke="#FFFFFF" strokeWidth="6" fill="none" />
            <path
              d="M108,265 L196,245 L196,178 L252,140"
              stroke="#2ECC71"
              strokeWidth="4"
              strokeDasharray="8 6"
              strokeLinecap="round"
              fill="none"
            />
          </svg>

          <header className="relative z-10 px-4 pt-5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Kembali"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-white text-[#1A202C] shadow-sm transition-transform active:scale-95 cursor-pointer"
            >
              <MaterialIcon name="chevron_left" className="text-[22px]" />
            </button>

            <h1 className="font-headline text-[18px] font-bold text-[#1A202C] bg-white px-4 py-1.5 rounded-full shadow-sm">
              Kirim Rujukan
            </h1>

            <div className="w-11" aria-hidden="true" />
          </header>

          {/* Vet Clinic Pin */}
          <div className="absolute top-[96px] right-[52px] z-10 flex flex-col items-center">
            <div className="w-10 h-10 rounded-full bg-[#4EE29A] text-[#0F2A3D] flex items-center justify-center shadow-md border-2 border-white">
              <MaterialIcon name="local_hospital" className="text-[20px]" />
            </div>
            <span className="text-[12px] font-semibold bg-white text-[#1A202C] px-2.5 py-1 rounded-full shadow-sm mt-1">
              Klinik Puskeswan
            </span>
          </div>

          {/* Farmer Barn Pin Card */}
          <div className="absolute top-[195px] left-[20px] z-10 flex items-center gap-2.5 bg-white rounded-[16px] p-2.5 shadow-md max-w-[230px]">
            <div className="w-9 h-9 rounded-full bg-[#0F2A3D] text-white flex items-center justify-center shrink-0">
              <MaterialIcon name="home" className="text-[18px]" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-[14px] font-semibold text-[#1A202C] leading-tight">
                Lokasi Kandang
              </span>
              <span className="text-[12px] font-semibold text-[#005231]">
                {locating
                  ? 'Mencari GPS...'
                  : coords
                    ? 'Koordinat GPS Aktif'
                    : 'Patokan Lokasi Manual'}
              </span>
            </div>
          </div>
        </div>

        {/* Floating Vet Card + Dark Navy Bottom Sheet */}
        <div className="relative z-20 -mt-5 flex flex-col">
          <div className="px-4 mb-3">
            <div className="bg-white rounded-[24px] p-3.5 shadow-md flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <SafeImage
                  src={STITCH_IMAGES.vetAvatar}
                  alt="Drh. Hendra Wijaya"
                  className="w-11 h-11 rounded-full object-cover shrink-0"
                  fallbackIcon="person"
                />
                <div className="flex flex-col min-w-0">
                  <span className="font-headline text-[16px] font-bold text-[#1A202C] leading-tight truncate">
                    Drh. Hendra Wijaya
                  </span>
                  <span className="text-[12px] font-semibold text-[#005231]">
                    Dokter Hewan Siaga · 2,4 km
                  </span>
                </div>
              </div>
              <a
                href="tel:081200000002"
                aria-label="Telepon Dokter Hewan"
                className="w-10 h-10 rounded-full bg-[#4EE29A] text-[#0F2A3D] flex items-center justify-center shrink-0"
              >
                <MaterialIcon name="call" className="text-[20px]" />
              </a>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            aria-label="Detail Lokasi dan Persetujuan"
            className="bg-[#0F2A3D] text-white rounded-t-[28px] px-4 pt-6 pb-6 flex flex-col gap-4"
          >
            {infoMsg && (
              <div className="rounded-xl bg-[#E6F9F0] text-[#005231] px-4 py-3 text-[14px] font-semibold">
                {infoMsg}
              </div>
            )}
            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#FFEDEA] text-[#93000B] px-4 py-3 text-[14px] font-semibold"
              >
                {error}
              </div>
            )}

            {/* Row 1: GPS Coordinates */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <span className="w-10 h-10 rounded-full bg-[#E6F9F0] text-[#005231] flex items-center justify-center shrink-0">
                  <MaterialIcon name="my_location" className="text-[20px]" />
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="text-[13px] font-semibold text-[#95AEC6]">
                    {coords
                      ? 'Koordinat GPS Terkunci'
                      : locationDenied
                        ? 'GPS tidak aktif (tetap bisa kirim)'
                        : 'Mengambil koordinat GPS...'}
                  </span>
                  <span className="font-mono text-[13px] text-white tabular-nums truncate">
                    {coords
                      ? `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`
                      : 'Tanpa koordinat GPS'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={detectLocation}
                disabled={locating}
                className="px-3 py-1.5 rounded-full bg-white/10 text-[#4EE29A] text-[12px] font-semibold shrink-0 hover:bg-white/20 cursor-pointer"
              >
                {locating ? 'Mencari...' : 'Gunakan lokasi saya'}
              </button>
            </div>

            {/* Row 2: Location Note */}
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-[#95AEC6]">
                Patokan lokasi (desa/kecamatan)
              </span>
              <input
                type="text"
                maxLength={200}
                value={locationNote}
                onChange={(e) => setLocationNote(e.target.value)}
                placeholder="Contoh: Kandang Utara, Desa Sumbermakmur"
                className="w-full min-h-[46px] rounded-[14px] bg-white/10 border border-white/15 px-3.5 text-[15px] text-white placeholder:text-[#95AEC6] focus:outline-none focus:border-[#4EE29A]"
              />
            </label>

            {/* Mandatory Consent Checkbox */}
            <label className="flex items-center gap-3 cursor-pointer select-none min-h-[44px]">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="w-5 h-5 rounded border-0 bg-white text-[#4EE29A] focus:ring-[#4EE29A] shrink-0"
              />
              <span className="text-[14px] text-white text-pretty">
                Saya setuju foto dan lokasi dibagikan ke dokter hewan
              </span>
            </label>

            <button
              type="submit"
              disabled={!consent || submitting}
              className="w-full inline-flex items-center justify-center min-h-[52px] px-6 py-3 rounded-full bg-[#4EE29A] text-[#0F2A3D] font-headline text-[16px] font-bold hover:bg-[#2ECC71] transition-colors disabled:opacity-45 cursor-pointer"
            >
              {submitting ? 'Mengirim Rujukan...' : 'Kirim Rujukan Sekarang'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
