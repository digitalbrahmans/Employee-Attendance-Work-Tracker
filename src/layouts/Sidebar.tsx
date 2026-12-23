import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { BrandMark } from '@/src/assets/BrandMark';
import { EmployeeAvatar } from '@/src/components/domain/employees/EmployeeAvatar';
import { EmployeeIdChip, StatusBadge } from '@/src/components/ui';
import { NavIcon } from '@/src/components/navigation/NavIcon';
import { APP_NAME, APP_SUBTITLE } from '@/src/constants/app';
import { NAVIGATION_ITEMS, type NavItem } from '@/src/constants/navigation';
import { ROUTES } from '@/src/constants/routes';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { cn } from '@/src/utils/cn';

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapsed: () => void;
  onCloseMobile: () => void;
}

const SECTION_LABELS: Array<{ key: NavItem['section']; label: string }> = [
  { key: 'workspace', label: 'Workspace' },
  { key: 'administration', label: 'Administration' },
  { key: 'account', label: 'Account' },
];

export function Sidebar({
  collapsed,
  mobileOpen,
  onToggleCollapsed,
  onCloseMobile,
}: SidebarProps) {
  const navigate = useNavigate();
  const { profile, role, logout } = useAuth();
  const { showToast } = useToast();
  const [signingOut, setSigningOut] = useState(false);
  const mobileCloseBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      mobileCloseBtnRef.current?.focus();
    }, 0);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus();
    };
  }, [mobileOpen, onCloseMobile]);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      onCloseMobile();
      showToast({
        variant: 'info',
        title: 'Signed out',
        description: 'Your session has been cleared.',
      });
      navigate(ROUTES.login, { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  const visibleItems = NAVIGATION_ITEMS.filter((item) => {
    if (item.path === ROUTES.login) {
      return false;
    }
    if (item.section === 'administration' && role !== 'admin') {
      return false;
    }
    return true;
  });

  const renderNavContent = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;

    return (
      <div className="flex h-full flex-col bg-white">
        <div
          className={cn(
            'flex h-16 shrink-0 items-center border-b border-slate-200 px-4',
            isCompact ? 'justify-center' : 'justify-between gap-2',
          )}
        >
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark />
            {!isCompact ? (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{APP_NAME}</p>
                <p className="truncate text-xs text-slate-500">{APP_SUBTITLE}</p>
              </div>
            ) : null}
          </div>

          {isMobileDrawer ? (
            <button
              ref={mobileCloseBtnRef}
              type="button"
              onClick={onCloseMobile}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-expanded={!collapsed}
              className={cn(
                'hidden h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:inline-flex',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600',
              )}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          {SECTION_LABELS.map((section) => {
            const items = visibleItems.filter((item) => item.section === section.key);
            if (items.length === 0) {
              return null;
            }
            return (
              <div key={section.key}>
                {!isCompact ? (
                  <p className="mb-2 px-2.5 text-xs font-medium text-slate-500">
                    {section.label}
                  </p>
                ) : null}
                <ul className="space-y-1">
                  {items.map((item) => (
                    <li key={item.id}>
                      <NavLink
                        to={item.path}
                        onClick={isMobileDrawer ? onCloseMobile : undefined}
                        title={isCompact ? item.label : undefined}
                        aria-label={isCompact ? item.label : undefined}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-3 rounded-lg px-2.5 py-2.5 text-sm font-medium transition-colors duration-150',
                            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600',
                            isCompact && 'justify-center px-2',
                            isActive
                              ? 'bg-blue-50 text-blue-700'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                          )
                        }
                      >
                        <NavIcon name={item.icon} className="h-[18px] w-[18px] shrink-0" />
                        {!isCompact ? (
                          <span className="truncate whitespace-nowrap">{item.label}</span>
                        ) : null}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-slate-200 p-3">
          {profile ? (
            !isCompact ? (
              <div className="space-y-2.5">
                <div className="rounded-lg bg-slate-50 px-3 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <EmployeeAvatar
                      name={profile.name}
                      photoURL={profile.photoURL}
                      status={profile.status}
                      size="sm"
                      shape="circle"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {profile.name}
                        </p>
                        <EmployeeIdChip employeeId={profile.employeeId} />
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <span className="truncate text-xs text-slate-500">
                          {profile.designation?.trim() ? profile.designation : 'Team Member'}
                        </span>
                        <StatusBadge
                          tone={profile.role === 'admin' ? 'working' : 'available'}
                          label={profile.role === 'admin' ? 'Admin' : 'Employee'}
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  disabled={signingOut}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <Link
                  to={ROUTES.profile}
                  title={`My Profile (${profile.name})`}
                  aria-label="My Profile"
                  className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  <EmployeeAvatar
                    name={profile.name}
                    photoURL={profile.photoURL}
                    status={profile.status}
                    size="sm"
                    shape="circle"
                  />
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  disabled={signingOut}
                  title={`Sign out (${profile.employeeId})`}
                  aria-label="Sign out"
                  className="flex h-10 w-full items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            )
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={cn(
          'hidden shrink-0 border-r border-slate-200 bg-white transition-[width] duration-200 lg:block',
          collapsed ? 'w-[72px]' : 'w-64',
        )}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(false)}</div>
      </aside>

      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl">
            {renderNavContent(true)}
          </div>
        </div>
      ) : null}
    </>
  );
}
