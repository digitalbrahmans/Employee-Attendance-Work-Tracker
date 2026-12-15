import type { ReactNode } from 'react';
import { BrandMark } from '@/src/assets/BrandMark';
import { APP_NAME, APP_SUBTITLE } from '@/src/constants/app';

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 px-4 py-8 sm:px-6">
      <div />
      <main className="mx-auto my-8 w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <BrandMark className="h-9 w-9" />
          <div>
            <p className="text-base font-semibold text-slate-900">{APP_NAME}</p>
            <p className="text-xs text-slate-500">{APP_SUBTITLE}</p>
          </div>
        </div>
        {children}
      </main>

      <footer className="mx-auto w-full max-w-md text-center text-xs text-slate-500">
        Internal workspace · Standard timezone Asia/Kolkata (IST)
      </footer>
    </div>
  );
}
