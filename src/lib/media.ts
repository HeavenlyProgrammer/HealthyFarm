import { LOCAL_SVG_IMAGES } from './localSvg';

export const STITCH_IMAGES = LOCAL_SVG_IMAGES;

export type Level = 'hijau' | 'kuning' | 'merah';
export type Label = 'pmk' | 'lsd' | 'mastitis' | 'normal' | 'tidak_jelas';
export type BodyPart = 'kulit' | 'mulut' | 'kuku' | 'ambing';

export const LABEL_TITLE: Record<Label, string> = {
  pmk: 'Curiga PMK (Penyakit Mulut & Kuku)',
  lsd: 'Curiga LSD (Lumpy Skin Disease)',
  mastitis: 'Curiga Mastitis',
  normal: 'Tidak Terlihat Tanda Penyakit',
  tidak_jelas: 'Hasil Belum Jelas',
};

export const LABEL_SHORT: Record<Label, string> = {
  pmk: 'PMK',
  lsd: 'LSD',
  mastitis: 'Mastitis',
  normal: 'Normal',
  tidak_jelas: 'Tidak Jelas',
};

export const BODY_PART_LABEL: Record<BodyPart, string> = {
  kulit: 'Kulit',
  mulut: 'Mulut',
  kuku: 'Kuku',
  ambing: 'Ambing',
};

export function formatAgeMonths(ageMonths: number): string {
  const years = Math.floor(ageMonths / 12);
  const months = ageMonths % 12;
  if (years === 0) return `${months} Bln`;
  if (months === 0) return `${years} Thn`;
  return `${years} Thn ${months} Bln`;
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Baru saja';
  if (mins < 60) return `${mins} mnt lalu`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} jam lalu`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} hari lalu`;
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
