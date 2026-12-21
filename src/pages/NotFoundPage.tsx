import { Compass } from 'lucide-react';
import { ButtonLink, EmptyState } from '@/src/components/ui';
import { ROUTES } from '@/src/constants/routes';
import { useAuth } from '@/src/contexts/AuthContext';

export function NotFoundPage() {
  const { role } = useAuth();
  const homePath = role === 'admin' ? ROUTES.adminDashboard : ROUTES.employeeDashboard;

  return (
    <div className="py-12">
      <EmptyState
        icon={<Compass className="h-5 w-5" strokeWidth={1.75} />}
        title="Page not found"
        description="The requested route does not exist in this workspace."
        action={<ButtonLink to={homePath}>Return to Dashboard</ButtonLink>}
      />
    </div>
  );
}
