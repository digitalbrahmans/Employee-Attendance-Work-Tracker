import { cn } from '@/src/utils/cn';

export type StatusTone =
  | 'checked_in'
  | 'not_checked_in'
  | 'working'
  | 'available'
  | 'completed'
  | 'maintenance'
  | 'archived'
  | 'active'
  | 'inactive'
  | 'planned';

const TONE_CLASSES: Record<StatusTone, string> = {
  checked_in: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  working: 'bg-blue-50 text-blue-700 border-blue-200',
  planned: 'bg-blue-50 text-blue-700 border-blue-200',
  maintenance: 'bg-amber-50 text-amber-800 border-amber-200',
  inactive: 'bg-red-50 text-red-700 border-red-200',
  not_checked_in: 'bg-slate-100 text-slate-600 border-slate-200',
  completed: 'bg-slate-100 text-slate-700 border-slate-200',
  archived: 'bg-slate-100 text-slate-600 border-slate-200',
};

export interface StatusBadgeProps {
  tone: StatusTone;
  label: string;
  className?: string;
}

export function StatusBadge({ tone, label, className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {label}
    </span>
  );
}

export function EmployeeIdChip({
  employeeId,
  className,
}: {
  employeeId: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800 tabular-nums',
        className,
      )}
    >
      {employeeId}
    </span>
  );
}
