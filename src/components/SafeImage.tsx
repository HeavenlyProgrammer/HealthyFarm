import { useState } from 'react';
import { MaterialIcon } from './MaterialIcon';

interface SafeImageProps {
  src?: string | null;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  fallbackIcon?: string;
  fallbackLabel?: string;
}

function isStaleExternalUrl(url?: string | null): boolean {
  return Boolean(url && url.startsWith('https://lh3.googleusercontent.com/aida/'));
}

export function SafeImage({
  src,
  fallbackSrc,
  alt,
  className = '',
  fallbackIcon = 'pets',
  fallbackLabel,
}: SafeImageProps) {
  const [erroredSrc, setErroredSrc] = useState<string | null>(null);

  const initialSrc = isStaleExternalUrl(src) ? fallbackSrc : src || fallbackSrc;
  const hasErrored = Boolean(initialSrc && erroredSrc === initialSrc);
  const effectiveSrc = hasErrored ? fallbackSrc : initialSrc;

  if (!effectiveSrc || (hasErrored && (!fallbackSrc || effectiveSrc === fallbackSrc))) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`bg-gradient-to-br from-[#E6F9F0] to-[#EEF1F0] text-[#005231] flex flex-col items-center justify-center gap-1 select-none ${className}`}
      >
        <MaterialIcon name={fallbackIcon} className="text-[26px]" />
        {fallbackLabel && (
          <span className="text-[11px] font-semibold px-2 text-center truncate max-w-full">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={effectiveSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        if (initialSrc) setErroredSrc(initialSrc);
      }}
      className={className}
    />
  );
}
