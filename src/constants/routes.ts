export const ROUTES = {
  root: '/',
  login: '/login',
  employeeDashboard: '/dashboard',
  adminDashboard: '/admin',
  employees: '/employees',
  employeeProfile: '/employees/:uid',
  attendance: '/attendance',
  workHistory: '/work-history',
  websites: '/websites',
  teamActivity: '/team-activity',
  reports: '/reports',
  profile: '/profile',
  settings: '/settings',
  unauthorized: '/unauthorized',
} as const;

export function getEmployeeProfileRoute(uid: string): string {
  return `/employees/${encodeURIComponent(uid)}`;
}

export type AppRoutePath = (typeof ROUTES)[keyof typeof ROUTES];
