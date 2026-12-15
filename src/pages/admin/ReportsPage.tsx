import { BarChart3, Download } from 'lucide-react';
import { PageHeader } from '@/src/components/common/PageHeader';
import { Button, Card, CardHeader, EmptyState, StatusBadge } from '@/src/components/ui';

export function ReportsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Filterable attendance logs, session summaries, and CSV exports in Asia/Kolkata (IST)."
        actions={
          <Button variant="secondary" disabled leftIcon={<Download className="h-4 w-4" />}>
            Export CSV
          </Button>
        }
      />

      <Card>
        <CardHeader
          title="Attendance & Work Session Reports"
          description="Restricted to Admin role once authentication is enabled."
          action={<StatusBadge tone="planned" label="Phase 9 Reporting" />}
        />
        <div className="mt-5">
          <EmptyState
            icon={<BarChart3 className="h-5 w-5" strokeWidth={1.75} />}
            title="Reports and CSV export not yet active"
            description="IST date-range aggregations and attendance/session CSV downloads will be implemented in Phase 9."
          />
        </div>
      </Card>
    </div>
  );
}
