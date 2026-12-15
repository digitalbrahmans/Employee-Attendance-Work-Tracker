import { cn } from '@/src/utils/cn';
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
  status,
  size = 'md',
  className,
}: {
  name: string;
  status?: AccountStatus;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizeClasses = {
    sm: 'h-9 w-9 text-xs rounded-lg',
    md: 'h-10 w-10 text-sm rounded-lg',
    lg: 'h-16 w-16 text-lg rounded-xl',
  }[size];

  return (
    <div
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center border border-slate-200 bg-slate-900 font-semibold tracking-tight text-white select-none',
        sizeClasses,
        className,
      )}
      aria-hidden="true"
    >
      <span>{getInitials(name)}</span>
      {status ? (
        <span
          className={cn(
            'absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-white',
            status === 'active' ? 'bg-emerald-500' : 'bg-red-500',
          )}
        />
      ) : null}
    </div>
  );
}
