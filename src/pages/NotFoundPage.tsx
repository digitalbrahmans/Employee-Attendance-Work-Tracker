import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button, EmptyState } from '@/src/components/ui';
import { ROUTES } from '@/src/constants/routes';

export function NotFoundPage() {
  return (
    <div className="py-12">
      <EmptyState
        icon={<Compass className="h-5 w-5" strokeWidth={1.75} />}
        title="Page not found"
        description="The requested route does not exist in this workspace."
        action={
          <Link to={ROUTES.employeeDashboard}>
            <Button>Return to Dashboard</Button>
          </Link>
        }
      />
    </div>
  );
}
