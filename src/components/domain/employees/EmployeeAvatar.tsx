import { useEffect, useState } from 'react';
import { cn } from '@/src/utils/cn';
import { isValidPhotoUrl } from '@/src/utils/validators';
import type { AccountStatus } from '@/src/types';

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) {
    return 'DB';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function EmployeeAvatar({
  name,
  photoURL,
  status,
  size = 'md',
  shape = 'rounded',
  className,
  onImageStatusChange,
}: {
  name: string;
  photoURL?: string;
  status?: AccountStatus;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  shape?: 'rounded' | 'circle';
  className?: string;
  onImageStatusChange?: (status: 'idle' | 'loading' | 'loaded' | 'error') => void;
}) {
  const trimmedUrl = (photoURL ?? '').trim();
  const isUrlValid = Boolean(trimmedUrl && isValidPhotoUrl(trimmedUrl));
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
    if (!trimmedUrl) {
      onImageStatusChange?.('idle');
    } else if (!isUrlValid) {
      onImageStatusChange?.('error');
    } else {
      onImageStatusChange?.('loading');
    }
  }, [trimmedUrl, isUrlValid, onImageStatusChange]);

  const shapeClass =
    shape === 'circle'
      ? 'rounded-full'
      : size === 'lg' || size === 'xl'
        ? 'rounded-xl'
        : 'rounded-lg';

  const sizeClasses = {
    sm: 'h-9 w-9 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-16 w-16 text-lg',
    xl: 'h-20 w-20 text-xl',
  }[size];

  const canRenderImage = isUrlValid && !imageError;

  return (
    <div
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center border border-slate-200 bg-slate-900 font-semibold tracking-tight text-white select-none',
        sizeClasses,
        shapeClass,
        className,
      )}
      aria-hidden="true"
    >
      {canRenderImage ? (
        <img
          src={trimmedUrl}
          alt=""
          referrerPolicy="no-referrer"
          onLoad={() => onImageStatusChange?.('loaded')}
          onError={() => {
            setImageError(true);
            onImageStatusChange?.('error');
          }}
          className={cn('h-full w-full object-cover', shapeClass)}
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
      {status ? (
        <span
          className={cn(
            'absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-white',
            size === 'xl' && 'right-0.5 bottom-0.5 h-3.5 w-3.5',
            status === 'active' ? 'bg-emerald-500' : 'bg-red-500',
          )}
        />
      ) : null}
    </div>
  );
}
