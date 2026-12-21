import { getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { FIRESTORE_COLLECTIONS } from '@/src/constants/app';
import { handleFirestoreError, OperationType } from '@/src/firebase';
import { parseEmployeeIdNumber } from '@/src/services/employeeService';
import { firebaseService } from '@/src/services/firebaseService';
import { resolveWebsiteDisplayName } from '@/src/services/websiteService';
import type {
  AccountStatus,
  AttendanceRecord,
  UserProfile,
  Website,
  WebsiteStatus,
  WorkSession,
  WorkSessionStatus,
} from '@/src/types';
import { buildCsvContent } from '@/src/utils/csvExport';
import { enumerateISTDateKeys, formatISTTime, toDate } from '@/src/utils/timezone';
import { isValidDateKey } from '@/src/utils/validators';

export const REPORT_QUERY_LIMIT = 500;
export const ABSENT_EXPANSION_MAX_DAYS = 31;

export class ReportServiceError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ReportServiceError';
    this.code = code;
  }
}

export interface ReportMember {
  uid: string;
  employeeId: string;
  name: string;
  designation: string;
  status: AccountStatus;
}

export interface AdminReportDataset {
  fromDateKey: string;
  toDateKey: string;
  members: ReportMember[];
  websites: Website[];
  attendanceRecords: AttendanceRecord[];
  workSessions: WorkSession[];
  attendanceTruncated: boolean;
  sessionsTruncated: boolean;
}

export type ReportAttendanceStatusFilter = 'all' | 'checked_in' | 'not_checked_in';
export type ReportSessionStatusFilter = 'all' | WorkSessionStatus;

export interface AttendanceReportRow {
  id: string;
  dateKey: string;
  uid: string;
  employeeId: string;
  employeeName: string;
  checkedIn: boolean;
  checkInTimeIST: string;
}

export interface WorkSessionReportRow {
  id: string;
  dateKey: string;
  uid: string;
  employeeId: string;
  employeeName: string;
  websiteId: string;
  websiteName: string;
  description: string;
  status: WorkSessionStatus;
}

export interface EmployeeSummaryRow {
  uid: string;
  employeeId: string;
  employeeName: string;
  checkInDays: number;
  totalTasks: number;
  activeTasks: number;
  completedTasks: number;
  websitesCount: number;
}

export interface WebsiteSummaryRow {
  websiteId: string;
  websiteName: string;
  websiteStatus: WebsiteStatus | 'archived';
  totalTasks: number;
  activeTasks: number;
  completedTasks: number;
  contributorCount: number;
}

function isPermissionDeniedError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error);
  return raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions');
}

function mapReportError(error: unknown, fallbackMessage: string): never {
  if (error instanceof ReportServiceError) {
    throw error;
  }
  if (isPermissionDeniedError(error)) {
    throw new ReportServiceError(
      'PERMISSION_DENIED',
      'Reports require verified Admin privileges under Firestore Security Rules.',
    );
  }
  throw new ReportServiceError('OPERATION_FAILED', fallbackMessage);
}

/**
 * Loads bounded, Admin-only non-PII datasets for the selected IST date range.
 * Uses teamPresence (no email/phoneNumber PII) and single-field dateKey range queries.
 */
export async function fetchAdminReportDataset(params: {
  fromDateKey: string;
  toDateKey: string;
  actor: UserProfile | null;
}): Promise<AdminReportDataset> {
  const { actor } = params;
  const fromDateKey = params.fromDateKey.trim();
  const toDateKey = params.toDateKey.trim();

  if (!actor || actor.role !== 'admin' || actor.status !== 'active') {
    throw new ReportServiceError(
      'FORBIDDEN',
      'Only active Admin accounts are permitted to access company-wide reports.',
    );
  }

  if (!isValidDateKey(fromDateKey) || !isValidDateKey(toDateKey)) {
    throw new ReportServiceError(
      'INVALID_DATE_RANGE',
      'Select valid From and To dates in YYYY-MM-DD (IST) format.',
    );
  }

  if (fromDateKey > toDateKey) {
    throw new ReportServiceError(
      'INVALID_DATE_RANGE',
      'From Date cannot be later than To Date.',
    );
  }

  const presenceQuery = query(firebaseService.teamPresenceCollection(), limit(200));
  const websitesQuery = query(firebaseService.websitesCollection(), limit(200));
  const attendanceQuery = query(
    firebaseService.attendanceCollection(),
    where('dateKey', '>=', fromDateKey),
    where('dateKey', '<=', toDateKey),
    orderBy('dateKey', 'desc'),
    limit(REPORT_QUERY_LIMIT + 1),
  );
  const workSessionsQuery = query(
    firebaseService.workSessionsCollection(),
    where('dateKey', '>=', fromDateKey),
    where('dateKey', '<=', toDateKey),
    orderBy('dateKey', 'desc'),
    limit(REPORT_QUERY_LIMIT + 1),
  );

  try {
    const [presenceSnap, websitesSnap, attendanceSnap, sessionsSnap] = await Promise.all([
      getDocs(presenceQuery),
      getDocs(websitesQuery),
      getDocs(attendanceQuery),
      getDocs(workSessionsQuery),
    ]);

    const membersMap = new Map<string, ReportMember>();
    for (const docSnap of presenceSnap.docs) {
      const p = docSnap.data();
      membersMap.set(p.uid, {
        uid: p.uid,
        employeeId: p.employeeId,
        name: p.name,
        designation: p.designation,
        status: p.status,
      });
    }

    const attendanceTruncated = attendanceSnap.docs.length > REPORT_QUERY_LIMIT;
    const attendanceRecords = attendanceSnap.docs
      .slice(0, REPORT_QUERY_LIMIT)
      .map((docSnap) => docSnap.data());

    const sessionsTruncated = sessionsSnap.docs.length > REPORT_QUERY_LIMIT;
    const workSessions = sessionsSnap.docs
      .slice(0, REPORT_QUERY_LIMIT)
      .map((docSnap) => docSnap.data());

    // Include any historical uid present in records even if absent from teamPresence.
    for (const rec of attendanceRecords) {
      if (!membersMap.has(rec.uid)) {
        membersMap.set(rec.uid, {
          uid: rec.uid,
          employeeId: rec.employeeId,
          name: rec.employeeName,
          designation: '',
          status: 'inactive',
        });
      }
    }
    for (const session of workSessions) {
      if (!membersMap.has(session.uid)) {
        membersMap.set(session.uid, {
          uid: session.uid,
          employeeId: session.employeeId,
          name: session.employeeName,
          designation: '',
          status: 'inactive',
        });
      }
    }

    const members = Array.from(membersMap.values()).sort((a, b) => {
      const idDiff = parseEmployeeIdNumber(a.employeeId) - parseEmployeeIdNumber(b.employeeId);
      if (idDiff !== 0) {
        return idDiff;
      }
      return a.name.localeCompare(b.name);
    });

    const websites = websitesSnap.docs
      .map((docSnap) => docSnap.data())
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));

    return {
      fromDateKey,
      toDateKey,
      members,
      websites,
      attendanceRecords,
      workSessions,
      attendanceTruncated,
      sessionsTruncated,
    };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.workSessions);
    } catch (wrapped) {
      mapReportError(wrapped, 'Unable to load report data from Firestore.');
    }
  }
}

export function buildAttendanceReportRows(params: {
  members: ReportMember[];
  attendanceRecords: AttendanceRecord[];
  fromDateKey: string;
  toDateKey: string;
  todayDateKey: string;
  employeeUid: string;
  attendanceStatusFilter: ReportAttendanceStatusFilter;
  searchQuery: string;
}): { rows: AttendanceReportRow[]; includesNotCheckedInExpansion: boolean } {
  const {
    members,
    attendanceRecords,
    fromDateKey,
    toDateKey,
    todayDateKey,
    employeeUid,
    attendanceStatusFilter,
    searchQuery,
  } = params;

  const effectiveTo = toDateKey > todayDateKey ? todayDateKey : toDateKey;
  const dateKeys =
    fromDateKey <= effectiveTo
      ? enumerateISTDateKeys(fromDateKey, effectiveTo, ABSENT_EXPANSION_MAX_DAYS + 1)
      : [];
  const canExpandNotCheckedIn =
    dateKeys.length > 0 && dateKeys.length <= ABSENT_EXPANSION_MAX_DAYS;

  const recordByComposite = new Map<string, AttendanceRecord>();
  const rows: AttendanceReportRow[] = [];

  for (const record of attendanceRecords) {
    const key = `${record.uid}_${record.dateKey}`;
    recordByComposite.set(key, record);
    rows.push({
      id: record.id,
      dateKey: record.dateKey,
      uid: record.uid,
      employeeId: record.employeeId,
      employeeName: record.employeeName,
      checkedIn: true,
      checkInTimeIST: formatISTTime(record.checkedInAt),
    });
  }

  if (canExpandNotCheckedIn) {
    const activeMembers = members.filter((member) => member.status === 'active');
    for (const dayKey of dateKeys) {
      for (const member of activeMembers) {
        const compositeKey = `${member.uid}_${dayKey}`;
        if (!recordByComposite.has(compositeKey)) {
          rows.push({
            id: `absent_${compositeKey}`,
            dateKey: dayKey,
            uid: member.uid,
            employeeId: member.employeeId,
            employeeName: member.name,
            checkedIn: false,
            checkInTimeIST: '—',
          });
        }
      }
    }
  }

  const needle = searchQuery.trim().toLowerCase();

  const filtered = rows.filter((row) => {
    if (employeeUid !== 'all' && row.uid !== employeeUid) {
      return false;
    }
    if (attendanceStatusFilter === 'checked_in' && !row.checkedIn) {
      return false;
    }
    if (attendanceStatusFilter === 'not_checked_in' && row.checkedIn) {
      return false;
    }
    if (needle) {
      const statusText = row.checkedIn ? 'checked in' : 'not checked in';
      const haystack = `${row.employeeName} ${row.employeeId} ${row.dateKey} ${statusText} ${row.checkInTimeIST}`.toLowerCase();
      if (!haystack.includes(needle)) {
        return false;
      }
    }
    return true;
  });

  filtered.sort((a, b) => {
    const dateDiff = b.dateKey.localeCompare(a.dateKey);
    if (dateDiff !== 0) {
      return dateDiff;
    }
    const idDiff = parseEmployeeIdNumber(a.employeeId) - parseEmployeeIdNumber(b.employeeId);
    if (idDiff !== 0) {
      return idDiff;
    }
    return a.employeeName.localeCompare(b.employeeName);
  });

  return {
    rows: filtered,
    includesNotCheckedInExpansion: canExpandNotCheckedIn,
  };
}

export function buildWorkSessionReportRows(params: {
  workSessions: WorkSession[];
  websitesById: ReadonlyMap<string, Website>;
  employeeUid: string;
  websiteId: string;
  sessionStatusFilter: ReportSessionStatusFilter;
  searchQuery: string;
}): WorkSessionReportRow[] {
  const {
    workSessions,
    websitesById,
    employeeUid,
    websiteId,
    sessionStatusFilter,
    searchQuery,
  } = params;

  const needle = searchQuery.trim().toLowerCase();

  const sortedSessions = [...workSessions].sort((a, b) => {
    const dateDiff = b.dateKey.localeCompare(a.dateKey);
    if (dateDiff !== 0) {
      return dateDiff;
    }
    const aMs = toDate(a.startedAt)?.getTime() ?? 0;
    const bMs = toDate(b.startedAt)?.getTime() ?? 0;
    return bMs - aMs;
  });

  const rows: WorkSessionReportRow[] = [];

  for (const session of sortedSessions) {
    if (employeeUid !== 'all' && session.uid !== employeeUid) {
      continue;
    }
    if (websiteId !== 'all' && session.websiteId !== websiteId) {
      continue;
    }
    if (sessionStatusFilter !== 'all' && session.status !== sessionStatusFilter) {
      continue;
    }

    const websiteName = resolveWebsiteDisplayName({
      websiteId: session.websiteId,
      websiteName: session.websiteName,
      websitesById,
    });

    if (needle) {
      const haystack = `${session.employeeName} ${session.employeeId} ${websiteName} ${session.description} ${session.dateKey} ${session.status}`.toLowerCase();
      if (!haystack.includes(needle)) {
        continue;
      }
    }

    rows.push({
      id: session.id,
      dateKey: session.dateKey,
      uid: session.uid,
      employeeId: session.employeeId,
      employeeName: session.employeeName,
      websiteId: session.websiteId,
      websiteName,
      description: session.description,
      status: session.status,
    });
  }

  return rows;
}

export function buildReportSummaries(params: {
  members: ReportMember[];
  websitesById: ReadonlyMap<string, Website>;
  attendanceRows: AttendanceReportRow[];
  sessionRows: WorkSessionReportRow[];
  employeeUid: string;
  websiteId: string;
}): {
  employeeSummaries: EmployeeSummaryRow[];
  websiteSummaries: WebsiteSummaryRow[];
} {
  const { members, websitesById, attendanceRows, sessionRows, employeeUid, websiteId } = params;

  const empMap = new Map<
    string,
    EmployeeSummaryRow & { _websites: Set<string>; _checkInDates: Set<string> }
  >();

  for (const member of members) {
    if (employeeUid !== 'all' && member.uid !== employeeUid) {
      continue;
    }
    if (member.status === 'active') {
      empMap.set(member.uid, {
        uid: member.uid,
        employeeId: member.employeeId,
        employeeName: member.name,
        checkInDays: 0,
        totalTasks: 0,
        activeTasks: 0,
        completedTasks: 0,
        websitesCount: 0,
        _websites: new Set<string>(),
        _checkInDates: new Set<string>(),
      });
    }
  }

  for (const row of attendanceRows) {
    if (!row.checkedIn) {
      continue;
    }
    let entry = empMap.get(row.uid);
    if (!entry) {
      entry = {
        uid: row.uid,
        employeeId: row.employeeId,
        employeeName: row.employeeName,
        checkInDays: 0,
        totalTasks: 0,
        activeTasks: 0,
        completedTasks: 0,
        websitesCount: 0,
        _websites: new Set<string>(),
        _checkInDates: new Set<string>(),
      };
      empMap.set(row.uid, entry);
    }
    entry._checkInDates.add(row.dateKey);
  }

  const siteMap = new Map<string, WebsiteSummaryRow & { _contributors: Set<string> }>();

  for (const row of sessionRows) {
    let empEntry = empMap.get(row.uid);
    if (!empEntry) {
      empEntry = {
        uid: row.uid,
        employeeId: row.employeeId,
        employeeName: row.employeeName,
        checkInDays: 0,
        totalTasks: 0,
        activeTasks: 0,
        completedTasks: 0,
        websitesCount: 0,
        _websites: new Set<string>(),
        _checkInDates: new Set<string>(),
      };
      empMap.set(row.uid, empEntry);
    }
    empEntry.totalTasks += 1;
    if (row.status === 'active') {
      empEntry.activeTasks += 1;
    } else {
      empEntry.completedTasks += 1;
    }
    empEntry._websites.add(row.websiteId);

    if (websiteId !== 'all' && row.websiteId !== websiteId) {
      continue;
    }

    let siteEntry = siteMap.get(row.websiteId);
    if (!siteEntry) {
      const siteMeta = websitesById.get(row.websiteId);
      siteEntry = {
        websiteId: row.websiteId,
        websiteName: row.websiteName,
        websiteStatus: siteMeta?.status ?? 'archived',
        totalTasks: 0,
        activeTasks: 0,
        completedTasks: 0,
        contributorCount: 0,
        _contributors: new Set<string>(),
      };
      siteMap.set(row.websiteId, siteEntry);
    }
    siteEntry.totalTasks += 1;
    if (row.status === 'active') {
      siteEntry.activeTasks += 1;
    } else {
      siteEntry.completedTasks += 1;
    }
    siteEntry._contributors.add(row.uid);
  }

  const employeeSummaries: EmployeeSummaryRow[] = Array.from(empMap.values())
    .map((entry) => ({
      uid: entry.uid,
      employeeId: entry.employeeId,
      employeeName: entry.employeeName,
      checkInDays: entry._checkInDates.size,
      totalTasks: entry.totalTasks,
      activeTasks: entry.activeTasks,
      completedTasks: entry.completedTasks,
      websitesCount: entry._websites.size,
    }))
    .sort((a, b) => {
      const idDiff = parseEmployeeIdNumber(a.employeeId) - parseEmployeeIdNumber(b.employeeId);
      if (idDiff !== 0) {
        return idDiff;
      }
      return a.employeeName.localeCompare(b.employeeName);
    });

  const websiteSummaries: WebsiteSummaryRow[] = Array.from(siteMap.values())
    .map((entry) => ({
      websiteId: entry.websiteId,
      websiteName: entry.websiteName,
      websiteStatus: entry.websiteStatus,
      totalTasks: entry.totalTasks,
      activeTasks: entry.activeTasks,
      completedTasks: entry.completedTasks,
      contributorCount: entry._contributors.size,
    }))
    .sort((a, b) => b.totalTasks - a.totalTasks || a.websiteName.localeCompare(b.websiteName));

  return { employeeSummaries, websiteSummaries };
}

export function buildAttendanceReportCsv(rows: AttendanceReportRow[]): string {
  const headers = [
    'Date (IST)',
    'Employee ID',
    'Employee Name',
    'Check-In Status',
    'Check-In Time (IST)',
  ];

  const data = rows.map((row) => [
    row.dateKey,
    row.employeeId,
    row.employeeName,
    row.checkedIn ? 'Checked In' : 'Not Checked In',
    row.checkedIn ? row.checkInTimeIST : '',
  ]);

  return buildCsvContent(headers, data);
}

export function buildWorkSessionsReportCsv(rows: WorkSessionReportRow[]): string {
  const headers = [
    'Date (IST)',
    'Employee ID',
    'Employee Name',
    'Website',
    'Task Description',
    'Status',
  ];

  const data = rows.map((row) => [
    row.dateKey,
    row.employeeId,
    row.employeeName,
    row.websiteName,
    row.description,
    row.status === 'active' ? 'Active' : 'Completed',
  ]);

  return buildCsvContent(headers, data);
}
