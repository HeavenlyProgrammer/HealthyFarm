import type { Level } from '../lib/media';
import { MaterialIcon } from './MaterialIcon';

interface LevelBadgeProps {
  level: Level;
  text?: string;
  size?: 'sm' | 'md';
}

const LEVEL_STYLES: Record<
  Level,
  { container: string; icon: string; defaultText: string }
> = {
  hijau: {
    container: 'bg-[#E6F9F0] text-[#005231]',
    icon: 'check_circle',
    defaultText: 'HIJAU',
  },
  kuning: {
    container: 'bg-[#FFEDE3] text-[#6E3900]',
    icon: 'error',
    defaultText: 'KUNING',
  },
  merah: {
    container: 'bg-[#FFEDEA] text-[#93000B]',
    icon: 'warning',
    defaultText: 'MERAH',
  },
};

export function LevelBadge({ level, text, size = 'sm' }: LevelBadgeProps) {
  const cfg = LEVEL_STYLES[level];
  const padClass = size === 'md' ? 'px-3 py-1.5 text-[13px]' : 'px-2.5 py-1 text-[12px]';

  return (
    <span
      role="status"
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap shrink-0 ${cfg.container} ${padClass}`}
    >
      <MaterialIcon name={cfg.icon} className="text-[15px]" filled />
      <span>{text ?? cfg.defaultText}</span>
    </span>
  );
}
