import { Calendar, Globe, Square } from 'lucide-react';
import { Button, Card, StatusBadge } from '@/src/components/ui';
import { resolveWebsiteDisplayName } from '@/src/services/websiteService';
import type { Website, WorkSession } from '@/src/types';

interface WorkSessionCardProps {
  session: WorkSession;
  websitesById?: ReadonlyMap<string, Website>;
  stopping?: boolean;
  onStop: (sessionId: string) => void;
}

export function WorkSessionCard({
  session,
  websitesById,
  stopping = false,
  onStop,
}: WorkSessionCardProps) {
  const matchedWebsite = websitesById?.get(session.websiteId);
  const websiteLabel = resolveWebsiteDisplayName({
    websiteId: session.websiteId,
    websiteName: session.websiteName,
    websitesById,
  });

  return (
    <Card padding="md" className="flex h-full flex-col justify-between gap-4 border-blue-200/80">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 shrink-0 text-blue-600" strokeWidth={1.75} />
              <h3 className="truncate text-sm font-semibold text-slate-900" title={websiteLabel}>
                {websiteLabel}
              </h3>
            </div>
            {matchedWebsite?.clientName?.trim() ? (
              <p className="mt-0.5 truncate pl-6 text-xs text-slate-500">
                {matchedWebsite.clientName}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {matchedWebsite?.status === 'maintenance' ? (
              <StatusBadge tone="maintenance" label="Maintenance" />
            ) : null}
            <StatusBadge tone="working" label="Active" />
          </div>
        </div>

        <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700 break-words">
          {session.description}
        </p>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-500 tabular-nums">
          <Calendar className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
          <span>IST Date: {session.dateKey}</span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-3">
        <span className="text-xs font-medium text-slate-500">Active task</span>

        <Button
          type="button"
          variant="danger"
          size="sm"
          isLoading={stopping}
          disabled={stopping}
          onClick={() => onStop(session.id)}
          leftIcon={<Square className="h-3.5 w-3.5 fill-current" />}
        >
          {stopping ? 'Stopping...' : 'Stop Session'}
        </Button>
      </div>
    </Card>
  );
}
