import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/src/components/common/PageHeader';
import {
  Button,
  Card,
  CardHeader,
  EmployeeIdChip,
  EmptyState,
  Skeleton,
  StatusBadge,
} from '@/src/components/ui';
import { ROUTES } from '@/src/constants/routes';
import { useAuth } from '@/src/contexts/AuthContext';
import { useWebsites } from '@/src/hooks/useWebsites';

export function AdminDashboardPage() {
  const { profile } = useAuth();
  const { activeWebsites, loading: websitesLoading } = useWebsites();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        description="Operational KPIs, live active work monitor, and quick access to studio management."
        actions={
          <>
            <Link to={ROUTES.employees}>
              <Button variant="secondary">Manage Employees</Button>
            </Link>
            <Link to={ROUTES.websites}>
              <Button variant="secondary">Manage Websites</Button>
            </Link>
          </>
        }
      />

      <Card padding="md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-sm font-semibold text-slate-900">
              {profile?.name ?? 'Admin'}
            </span>
            <EmployeeIdChip employeeId={profile?.employeeId ?? 'DB001'} />
            <StatusBadge tone="working" label="Admin Session Verified" />
          </div>
          <Link to={ROUTES.settings}>
            <Button variant="ghost" size="sm">
              Check Backend Auth Status
            </Button>
          </Link>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Checked In Today</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">0</p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Active Work Sessions</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">0</p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Available Employees</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">0</p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-slate-500">Active Client Websites</p>
          {websitesLoading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {activeWebsites.length}
            </p>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Live Work Monitor"
          description="Real-time view of all active client website sessions across Digital Brahmans."
          action={<StatusBadge tone="planned" label="Phase 8 Monitor" />}
        />
        <div className="mt-5">
          <EmptyState
            icon={<ShieldCheck className="h-5 w-5" strokeWidth={1.75} />}
            title="Admin workspace ready"
            description="Employee provisioning (Phase 4), attendance check-in (Phase 5), website registry (Phase 6), and live monitoring (Phase 8) will populate this view."
          />
        </div>
      </Card>
    </div>
  );
}
