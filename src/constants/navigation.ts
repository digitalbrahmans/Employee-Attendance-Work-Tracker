import { ROUTES, type AppRoutePath } from '@/src/constants/routes';

export interface NavItem {
  id: string;
  label: string;
  path: AppRoutePath;
  icon:
    | 'layout-dashboard'
    | 'users'
    | 'calendar-check'
    | 'clock'
    | 'globe'
    | 'activity'
    | 'bar-chart-3'
    | 'user'
    | 'settings'
    | 'shield-check'
    | 'log-in';
  section: 'workspace' | 'administration' | 'account';
  description: string;
}

export const NAVIGATION_ITEMS: NavItem[] = [
  {
    id: 'employee-dashboard',
    label: 'Employee Dashboard',
    path: ROUTES.employeeDashboard,
    icon: 'layout-dashboard',
    section: 'workspace',
    description: 'Daily check-in and active website work sessions',
  },
  {
    id: 'team-activity',
    label: 'Team Activity',
    path: ROUTES.teamActivity,
    icon: 'activity',
    section: 'workspace',
    description: 'Live attendance and active client website tasks',
  },
  {
    id: 'attendance',
    label: 'Attendance',
    path: ROUTES.attendance,
    icon: 'calendar-check',
    section: 'workspace',
    description: 'Asia/Kolkata daily check-in logs and history',
  },
  {
    id: 'work-history',
    label: 'My Work History',
    path: ROUTES.workHistory,
    icon: 'clock',
    section: 'workspace',
    description: 'Personal website work tasks and session log',
  },
  {
    id: 'admin-dashboard',
    label: 'Admin Dashboard',
    path: ROUTES.adminDashboard,
    icon: 'shield-check',
    section: 'administration',
    description: 'Operational KPIs and live studio overview',
  },
  {
    id: 'employees',
    label: 'Employees',
    path: ROUTES.employees,
    icon: 'users',
    section: 'administration',
    description: 'Employee directory and DB-prefixed ID management',
  },
  {
    id: 'websites',
    label: 'Websites / Projects',
    path: ROUTES.websites,
    icon: 'globe',
    section: 'administration',
    description: 'Client website registry and status controls',
  },
  {
    id: 'reports',
    label: 'Reports',
    path: ROUTES.reports,
    icon: 'bar-chart-3',
    section: 'administration',
    description: 'Attendance and work session summaries with CSV export',
  },
  {
    id: 'my-profile',
    label: 'My Profile',
    path: ROUTES.profile,
    icon: 'user',
    section: 'account',
    description: 'View account details and edit your display name',
  },
  {
    id: 'settings',
    label: 'Settings',
    path: ROUTES.settings,
    icon: 'settings',
    section: 'account',
    description: 'Workspace configuration and environment readiness',
  },
  {
    id: 'login',
    label: 'Login',
    path: ROUTES.login,
    icon: 'log-in',
    section: 'account',
    description: 'Internal team authentication portal',
  },
];

export const ROUTE_TITLES: Record<string, { title: string; subtitle: string }> = {
  [ROUTES.employeeDashboard]: {
    title: 'Employee Dashboard',
    subtitle: 'Daily check-in and concurrent website work tracking',
  },
  [ROUTES.adminDashboard]: {
    title: 'Admin Dashboard',
    subtitle: 'Studio operations overview and live work monitor',
  },
  [ROUTES.employees]: {
    title: 'Employees',
    subtitle: 'Manage team accounts and DB-prefixed employee IDs',
  },
  [ROUTES.attendance]: {
    title: 'Attendance',
    subtitle: 'Check-in only attendance records in Asia/Kolkata (IST)',
  },
  [ROUTES.workHistory]: {
    title: 'My Work History',
    subtitle: 'Completed and active client website sessions in Asia/Kolkata (IST)',
  },
  [ROUTES.websites]: {
    title: 'Websites / Projects',
    subtitle: 'Client website registry and tracking availability',
  },
  [ROUTES.teamActivity]: {
    title: 'Team Activity',
    subtitle: 'Real-time team availability and active website assignments',
  },
  [ROUTES.reports]: {
    title: 'Reports',
    subtitle: 'Historical attendance, session aggregations, and CSV exports',
  },
  [ROUTES.profile]: {
    title: 'My Profile',
    subtitle: 'Personal identity details and self-service profile settings',
  },
  [ROUTES.settings]: {
    title: 'Settings',
    subtitle: 'Workspace standards, timezone lock, and service readiness',
  },
  [ROUTES.login]: {
    title: 'Sign In',
    subtitle: 'Digital Brahmans internal authentication',
  },
  [ROUTES.unauthorized]: {
    title: 'Unauthorized',
    subtitle: 'Role-restricted access boundary',
  },
};
