import { useEffect, useState } from 'react';
import { fetchPhotoBlobUrl } from '../lib/api';
import { MaterialIcon } from './MaterialIcon';

interface AuthPhotoProps {
  photoId?: string | null;
  alt: string;
  className?: string;
}

export function AuthPhoto({ photoId, alt, className = '' }: AuthPhotoProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!photoId) {
      setBlobUrl(null);
      setFailed(true);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    setFailed(false);

    fetchPhotoBlobUrl(photoId)
      .then((url) => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setBlobUrl(url);
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [photoId]);

  if (failed || !blobUrl) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`bg-[#EEF1F0] text-[#5B5F5F] flex items-center justify-center ${className}`}
      >
        <MaterialIcon name={failed ? 'photo_camera' : 'hourglass_empty'} className="text-[24px]" />
      </div>
    );
  }

  return (
    <img
      src={blobUrl}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
    />
  );
}
