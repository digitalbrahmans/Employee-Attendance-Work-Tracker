import { cn } from '@/src/utils/cn';

interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className }: BrandMarkProps) {
  return (
    <div
      className={cn(
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white',
        className,
      )}
      aria-hidden="true"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M4.5 5.5H8.5C11.2614 5.5 13 7.23858 13 10V14C13 16.7614 11.2614 18.5 8.5 18.5H4.5V5.5Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M14.5 5.5H17.5C19.1569 5.5 20.5 6.84315 20.5 8.5C20.5 9.88071 19.6 11 18.2 11.5C19.8 11.9 20.75 13.15 20.75 14.75C20.75 16.8211 19.0711 18.5 17 18.5H14.5V5.5Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
