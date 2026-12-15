import { Activity } from 'lucide-react';
import { PageHeader } from '@/src/components/common/PageHeader';
import { Card, CardHeader, EmptyState, StatusBadge } from '@/src/components/ui';

export function TeamActivityPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Activity"
        description="Real-time view of checked-in employees, available staff, and active client website tasks."
        actions={<StatusBadge tone="planned" label="Phase 8 Real-Time Sync" />}
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card padding="sm">
          <p className="text-xs font-medium text-slate-500">Total Team</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">0</p>
        </Card>
        <Card padding="sm">
          <p className="text-xs font-medium text-slate-500">Checked In</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">0</p>
        </Card>
        <Card padding="sm">
          <p className="text-xs font-medium text-slate-500">Working</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">0</p>
        </Card>
        <Card padding="sm">
          <p className="text-xs font-medium text-slate-500">Available</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">0</p>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Live Team Board"
          description="Synchronized across connected clients via Firestore listeners."
        />
        <div className="mt-5">
          <EmptyState
            icon={<Activity className="h-5 w-5" strokeWidth={1.75} />}
            title="Live team board awaiting Firestore connection"
            description="No placeholder employee records are displayed. Real-time team status will populate automatically once Phase 2 and Phase 8 listeners are active."
          />
        </div>
      </Card>
    </div>
  );
}
