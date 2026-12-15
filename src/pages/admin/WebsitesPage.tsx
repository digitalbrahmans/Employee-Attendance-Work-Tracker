import { Globe, Plus } from 'lucide-react';
import { PageHeader } from '@/src/components/common/PageHeader';
import { Button, Card, CardHeader, EmptyState, StatusBadge } from '@/src/components/ui';

export function WebsitesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Websites / Projects"
        description="Client website registry used for work session tracking and conflict warnings."
        actions={
          <Button disabled leftIcon={<Plus className="h-4 w-4" />}>
            Add Website
          </Button>
        }
      />

      <Card>
        <CardHeader
          title="Client Websites Registry"
          description="Supports active, maintenance, and archived website states."
          action={<StatusBadge tone="planned" label="Phase 6 Registry" />}
        />
        <div className="mt-5">
          <EmptyState
            icon={<Globe className="h-5 w-5" strokeWidth={1.75} />}
            title="No client websites registered"
            description="Client websites and status controls will be connected to Firestore in Phase 6."
          />
        </div>
      </Card>
    </div>
  );
}
