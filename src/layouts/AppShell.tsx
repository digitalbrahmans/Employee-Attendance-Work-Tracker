import { Outlet } from 'react-router-dom';
import { TodayAttendanceProvider } from '@/src/contexts/AttendanceContext';
import { useSidebarState } from '@/src/hooks/useSidebarState';
import { Header } from '@/src/layouts/Header';
import { Sidebar } from '@/src/layouts/Sidebar';

export function AppShell() {
  const { collapsed, mobileOpen, toggleCollapsed, openMobile, closeMobile } = useSidebarState();

  return (
    <TodayAttendanceProvider>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-blue-600 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg focus:outline-none"
      >
        Skip to main content
      </a>
      <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
        <Sidebar
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          onToggleCollapsed={toggleCollapsed}
          onCloseMobile={closeMobile}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header onOpenMobileMenu={openMobile} />
          <main id="main-content" tabIndex={-1} className="flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8">
            <div className="mx-auto w-full max-w-7xl">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </TodayAttendanceProvider>
  );
}
