import { useState } from 'react';
import { CalendarCheck, Users } from 'lucide-react';
import { PageHeader } from '@/src/components/common/PageHeader';
import { AdminAttendanceDashboard } from '@/src/components/domain/attendance/AdminAttendanceDashboard';
import { CheckInCard } from '@/src/components/domain/attendance/CheckInCard';
import { EmployeeAttendanceHistory } from '@/src/components/domain/attendance/EmployeeAttendanceHistory';
import { StatusBadge } from '@/src/components/ui';
import { useAuth } from '@/src/contexts/AuthContext';
import { useIstClock } from '@/src/hooks/useIstClock';

type AdminTab = 'team' | 'personal';

export function AttendancePage() {
  const { role } = useAuth();
  const { dateKey } = useIstClock();
  const [adminTab, setAdminTab] = useState<AdminTab>('team');

  const isAdmin = role === 'admin';

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAdmin ? 'Attendance Monitor' : 'My Attendance'}
        description="Daily check-in attendance records locked to Asia/Kolkata (IST). Check-in only under v1.0 policy."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="working" label={`IST · ${dateKey}`} />
            {isAdmin ? (
              <div
                className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5"
                role="tablist"
                aria-label="Attendance view"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={adminTab === 'team'}
                  onClick={() => setAdminTab('team')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    adminTab === 'team'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Team Attendance
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={adminTab === 'personal'}
                  onClick={() => setAdminTab('personal')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    adminTab === 'personal'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CalendarCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  My Attendance
                </button>
              </div>
            ) : null}
          </div>
        }
      />

      {isAdmin && adminTab === 'team' ? (
        <AdminAttendanceDashboard />
      ) : (
        <div className="space-y-6">
          <CheckInCard />
          <EmployeeAttendanceHistory />
        </div>
      )}
    </div>
  );
}
