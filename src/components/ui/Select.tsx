import { forwardRef, useId, type SelectHTMLAttributes } from 'react';
import { cn } from '@/src/utils/cn';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  labelSize?: 'sm' | 'xs';
  helperText?: string;
  error?: string;
  options: SelectOption[];
  placeholder?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  {
    label,
    labelSize = 'sm',
    helperText,
    error,
    options,
    placeholder,
    id,
    required,
    className,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const errorId = `${selectId}-error`;
  const helperId = `${selectId}-helper`;
  const describedBy = error ? errorId : helperText ? helperId : undefined;

  return (
    <div className="w-full">
      {label ? (
        <label
          htmlFor={selectId}
          className={cn(
            'mb-1.5 block font-medium',
            labelSize === 'xs' ? 'text-xs text-slate-600' : 'text-sm text-slate-700',
          )}
        >
          {label}
        </label>
      ) : null}
      <select
        ref={ref}
        id={selectId}
        required={required}
        aria-required={required ? 'true' : undefined}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        className={cn(
          'h-10 w-full rounded-lg border bg-white px-3 text-sm text-slate-900',
          'transition-colors duration-150 focus:outline-none focus:ring-2',
          error
            ? 'border-red-300 focus:border-red-600 focus:ring-red-600/15'
            : 'border-slate-300 focus:border-blue-600 focus:ring-blue-600/15',
          'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500',
          className,
        )}
        {...props}
      >
        {placeholder ? (
          <option value="" disabled>
            {placeholder}
          </option>
        ) : null}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
      {error ? (
        <p id={errorId} role="alert" className="mt-1 text-xs text-red-600">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="mt-1 text-xs text-slate-500">
          {helperText}
        </p>
      ) : null}
    </div>
  );
});
