import { CalendarCheck } from 'lucide-react';
import { PageHeader } from '@/src/components/common/PageHeader';
import { Card, CardHeader, EmptyState, StatusBadge } from '@/src/components/ui';
import { useIstClock } from '@/src/hooks/useIstClock';

export function AttendancePage() {
  const { dateKey } = useIstClock();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance"
        description="Server-authoritative daily check-ins recorded in Asia/Kolkata (IST)."
        actions={<StatusBadge tone="planned" label="Phase 5 Attendance" />}
      />

      <Card>
        <CardHeader
          title="Attendance Records"
          description={`Current IST date key: ${dateKey}`}
        />
        <div className="mt-5">
          <EmptyState
            icon={<CalendarCheck className="h-5 w-5" strokeWidth={1.75} />}
            title="No attendance records loaded"
            description="Daily check-in history and Admin date-range filters will appear here once Phase 5 backend endpoints and Firestore queries are implemented."
          />
        </div>
      </Card>
    </div>
  );
}
