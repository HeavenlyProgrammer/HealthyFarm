import { MaterialIcon } from './MaterialIcon';

export interface QuotaInfo {
  used: number;
  limit: number | null;
  isPremium: boolean;
  resetsAt: string;
}

interface QuotaBarProps {
  quota: QuotaInfo | null;
  compact?: boolean;
  onClick?: () => void;
}

export function QuotaBar({ quota, compact = false, onClick }: QuotaBarProps) {
  if (!quota) {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EEF1F0] text-[#5B5F5F] text-[12px] font-semibold tabular-nums">
        Memuat kuota...
      </span>
    );
  }

  if (quota.isPremium || quota.limit === null) {
    const content = (
      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0F2A3D] text-[#4EE29A] text-[12px] font-semibold whitespace-nowrap shrink-0">
        <MaterialIcon name="workspace_premium" className="text-[16px]" />
        <span>Premium Tanpa Batas</span>
      </span>
    );
    return onClick ? (
      <button type="button" onClick={onClick} className="cursor-pointer">
        {content}
      </button>
    ) : (
      content
    );
  }

  const remaining = Math.max(0, quota.limit - quota.used);
  const exhausted = remaining === 0;
  const label = compact
    ? exhausted
      ? `Kuota Habis (0/${quota.limit})`
      : `Sisa ${remaining}/${quota.limit} Kuota`
    : `Sisa ${remaining} dari ${quota.limit} bulan ini`;

  const classes = exhausted
    ? 'bg-[#FFEDEA] text-[#93000B]'
    : 'bg-[#E6F9F0] text-[#005231]';

  const inner = (
    <span
      role="status"
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold tabular-nums whitespace-nowrap shrink-0 ${classes}`}
    >
      <span>{label}</span>
    </span>
  );

  return onClick ? (
    <button type="button" onClick={onClick} className="cursor-pointer">
      {inner}
    </button>
  ) : (
    inner
  );
}
