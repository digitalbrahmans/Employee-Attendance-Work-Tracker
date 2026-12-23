import {
  Activity,
  BarChart3,
  CalendarCheck,
  Clock,
  Globe,
  LayoutDashboard,
  LogIn,
  Settings,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import type { NavItem } from '@/src/constants/navigation';

export function NavIcon({ name, className }: { name: NavItem['icon']; className?: string }) {
  const props = { className, strokeWidth: 1.75 };
  switch (name) {
    case 'layout-dashboard':
      return <LayoutDashboard {...props} />;
    case 'users':
      return <Users {...props} />;
    case 'calendar-check':
      return <CalendarCheck {...props} />;
    case 'clock':
      return <Clock {...props} />;
    case 'globe':
      return <Globe {...props} />;
    case 'activity':
      return <Activity {...props} />;
    case 'bar-chart-3':
      return <BarChart3 {...props} />;
    case 'user':
      return <User {...props} />;
    case 'settings':
      return <Settings {...props} />;
    case 'shield-check':
      return <ShieldCheck {...props} />;
    case 'log-in':
      return <LogIn {...props} />;
  }
}
