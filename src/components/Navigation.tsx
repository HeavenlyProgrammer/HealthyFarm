import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MaterialIcon } from './MaterialIcon';

export function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;

  const isActive = (target: string) => {
    if (target === '/') return path === '/' || path.startsWith('/sapi');
    return path.startsWith(target);
  };

  return (
    <nav
      aria-label="Navigasi Utama"
      className="bottom-nav bg-white border-t border-[#E0E3E2] px-4 py-2 z-30"
    >
      <div className="grid grid-cols-5 items-center">
        <Link
          to="/"
          className={`flex flex-col items-center gap-1 min-h-[44px] justify-center ${
            isActive('/') ? 'text-[#005231]' : 'text-[#5B5F5F]'
          }`}
        >
          <MaterialIcon name="home" className="text-[24px]" filled={isActive('/')} />
          <span className="text-[12px] font-semibold leading-4">Beranda</span>
        </Link>

        <Link
          to="/riwayat"
          className={`flex flex-col items-center gap-1 min-h-[44px] justify-center ${
            isActive('/riwayat') ? 'text-[#005231]' : 'text-[#5B5F5F]'
          }`}
        >
          <MaterialIcon name="history" className="text-[24px]" filled={isActive('/riwayat')} />
          <span className="text-[12px] font-semibold leading-4">Riwayat</span>
        </Link>

        <div className="flex justify-center -mt-6">
          <button
            type="button"
            onClick={() => navigate('/pindai')}
            aria-label="Pindai Sapi Sekarang"
            className="w-14 h-14 rounded-full bg-[#0F2A3D] text-white flex items-center justify-center shadow-md border-4 border-white transition-transform duration-150 active:scale-95 cursor-pointer"
          >
            <MaterialIcon name="photo_camera" className="text-[26px]" />
          </button>
        </div>

        <Link
          to="/vaksin"
          className={`flex flex-col items-center gap-1 min-h-[44px] justify-center ${
            isActive('/vaksin') ? 'text-[#005231]' : 'text-[#5B5F5F]'
          }`}
        >
          <MaterialIcon name="vaccines" className="text-[24px]" filled={isActive('/vaksin')} />
          <span className="text-[12px] font-semibold leading-4">Vaksin</span>
        </Link>

        <Link
          to="/akun"
          className={`flex flex-col items-center gap-1 min-h-[44px] justify-center ${
            isActive('/akun') ? 'text-[#005231]' : 'text-[#5B5F5F]'
          }`}
        >
          <MaterialIcon name="person" className="text-[24px]" filled={isActive('/akun')} />
          <span className="text-[12px] font-semibold leading-4">Akun</span>
        </Link>
      </div>
    </nav>
  );
}
