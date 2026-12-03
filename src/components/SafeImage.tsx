import { useState } from 'react';
import { MaterialIcon } from './MaterialIcon';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackIcon?: string;
  fallbackLabel?: string;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackIcon = 'pets',
  fallbackLabel,
}: SafeImageProps) {
  const [errored, setErrored] = useState(false);

  if (!src || errored) {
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
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={className}
    />
  );
}
