import type { ReactNode } from 'react';
import { cn } from '@/src/utils/cn';

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  embedded?: boolean;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  embedded = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center px-6 py-10 text-center',
        !embedded && 'rounded-xl border border-dashed border-slate-200 bg-white',
        className,
      )}
    >
      <div
        className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500"
        aria-hidden="true"
      >
        {icon}
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
