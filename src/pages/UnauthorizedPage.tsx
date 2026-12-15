import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button, EmptyState } from '@/src/components/ui';
import { ROUTES } from '@/src/constants/routes';
import { useAuth } from '@/src/contexts/AuthContext';

export function UnauthorizedPage() {
  const { role } = useAuth();
  const homePath = role === 'admin' ? ROUTES.adminDashboard : ROUTES.employeeDashboard;

  return (
    <div className="py-12">
      <EmptyState
        icon={<ShieldAlert className="h-5 w-5" strokeWidth={1.75} />}
        title="Access restricted"
        description="You do not have permission to view this section. Administrative views are restricted to Admin accounts."
        action={
          <Link to={homePath}>
            <Button>Return to Your Dashboard</Button>
          </Link>
        }
      />
    </div>
  );
}
