import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useIstClock } from '@/src/hooks/useIstClock';
import {
  buildAttendanceReportCsv,
  buildAttendanceReportRows,
  buildReportSummaries,
  buildWorkSessionReportRows,
  buildWorkSessionsReportCsv,
  fetchAdminReportDataset,
  type AdminReportDataset,
  type AttendanceReportRow,
  type EmployeeSummaryRow,
  type ReportAttendanceStatusFilter,
  type ReportSessionStatusFilter,
  type WebsiteSummaryRow,
  type WorkSessionReportRow,
} from '@/src/services/reportService';
import type { Website } from '@/src/types';
import { downloadCsvFile } from '@/src/utils/csvExport';
import { getISTMonthStartDateKey, shiftISTDateKey } from '@/src/utils/timezone';
import { isValidDateKey } from '@/src/utils/validators';

export type ReportDatePreset = 'today' | 'last_7_days' | 'last_30_days' | 'this_month' | 'custom';
export type ReportActiveTab = 'attendance' | 'sessions' | 'summary';

export interface ReportKpiStats {
  checkInCount: number;
  notCheckedInCount: number;
  totalTasks: number;
  activeTasks: number;
  completedTasks: number;
  websitesWorkedCount: number;
}

export function useAdminReports() {
  const { authReady, firebaseUser, profile } = useAuth();
  const { showToast } = useToast();
  const { dateKey: todayDateKey } = useIstClock();

  const [preset, setPreset] = useState<ReportDatePreset>('last_7_days');
  const [fromDateKey, setFromDateKey] = useState<string>(() => shiftISTDateKey(todayDateKey, -6));
  const [toDateKey, setToDateKey] = useState<string>(() => todayDateKey);

  const [activeTab, setActiveTab] = useState<ReportActiveTab>('attendance');
  const [employeeUid, setEmployeeUid] = useState<string>('all');
  const [websiteId, setWebsiteId] = useState<string>('all');
  const [attendanceStatus, setAttendanceStatus] = useState<ReportAttendanceStatusFilter>('all');
  const [sessionStatus, setSessionStatus] = useState<ReportSessionStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [dataset, setDataset] = useState<AdminReportDataset | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState<number>(0);

  const [exportingAttendance, setExportingAttendance] = useState<boolean>(false);
  const [exportingSessions, setExportingSessions] = useState<boolean>(false);

  const isActiveAdmin = Boolean(
    authReady && firebaseUser?.uid && profile?.status === 'active' && profile.role === 'admin',
  );

  const dateValidationError = useMemo(() => {
    if (!isValidDateKey(fromDateKey) || !isValidDateKey(toDateKey)) {
      return 'Select valid From and To dates in YYYY-MM-DD (IST) format.';
    }
    if (fromDateKey > toDateKey) {
      return 'From Date cannot be later than To Date.';
    }
    return null;
  }, [fromDateKey, toDateKey]);

  const applyPreset = useCallback(
    (nextPreset: Exclude<ReportDatePreset, 'custom'>) => {
      setPreset(nextPreset);
      switch (nextPreset) {
        case 'today':
          setFromDateKey(todayDateKey);
          setToDateKey(todayDateKey);
          break;
        case 'last_7_days':
          setFromDateKey(shiftISTDateKey(todayDateKey, -6));
          setToDateKey(todayDateKey);
          break;
        case 'last_30_days':
          setFromDateKey(shiftISTDateKey(todayDateKey, -29));
          setToDateKey(todayDateKey);
          break;
        case 'this_month':
          setFromDateKey(getISTMonthStartDateKey(todayDateKey));
          setToDateKey(todayDateKey);
          break;
      }
    },
    [todayDateKey],
  );

  const updateFromDate = useCallback((value: string) => {
    setPreset('custom');
    setFromDateKey(value);
  }, []);

  const updateToDate = useCallback((value: string) => {
    setPreset('custom');
    setToDateKey(value);
  }, []);

  const refresh = useCallback(() => {
    setRefreshNonce((prev) => prev + 1);
  }, []);

  const resetFilters = useCallback(() => {
    setEmployeeUid('all');
    setWebsiteId('all');
    setAttendanceStatus('all');
    setSessionStatus('all');
    setSearchQuery('');
  }, []);

  useEffect(() => {
    if (!authReady) {
      setLoading(true);
      return;
    }

    if (!isActiveAdmin) {
      setDataset(null);
      setLoading(false);
      setError(null);
      return;
    }

    if (dateValidationError) {
      setLoading(false);
      setError(dateValidationError);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    void fetchAdminReportDataset({
      fromDateKey,
      toDateKey,
      actor: profile,
    })
      .then((result) => {
        if (cancelled) return;
        setDataset(result);
        setLoading(false);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoading(false);
        setError(err instanceof Error ? err.message : 'Unable to load reports.');
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, isActiveAdmin, profile, fromDateKey, toDateKey, dateValidationError, refreshNonce]);

  const websitesById = useMemo(() => {
    const map = new Map<string, Website>();
    if (!dataset) return map;
    for (const site of dataset.websites) {
      map.set(site.id, site);
    }
    return map;
  }, [dataset]);

  const { rows: attendanceRows, includesNotCheckedInExpansion } = useMemo<{
    rows: AttendanceReportRow[];
    includesNotCheckedInExpansion: boolean;
  }>(() => {
    if (!dataset) {
      return { rows: [], includesNotCheckedInExpansion: false };
    }
    return buildAttendanceReportRows({
      members: dataset.members,
      attendanceRecords: dataset.attendanceRecords,
      fromDateKey: dataset.fromDateKey,
      toDateKey: dataset.toDateKey,
      todayDateKey,
      employeeUid,
      attendanceStatusFilter: attendanceStatus,
      searchQuery,
    });
  }, [dataset, todayDateKey, employeeUid, attendanceStatus, searchQuery]);

  const sessionRows = useMemo<WorkSessionReportRow[]>(() => {
    if (!dataset) return [];
    return buildWorkSessionReportRows({
      workSessions: dataset.workSessions,
      websitesById,
      employeeUid,
      websiteId,
      sessionStatusFilter: sessionStatus,
      searchQuery,
    });
  }, [dataset, websitesById, employeeUid, websiteId, sessionStatus, searchQuery]);

  const { employeeSummaries, websiteSummaries } = useMemo<{
    employeeSummaries: EmployeeSummaryRow[];
    websiteSummaries: WebsiteSummaryRow[];
  }>(() => {
    if (!dataset) {
      return { employeeSummaries: [], websiteSummaries: [] };
    }
    return buildReportSummaries({
      members: dataset.members,
      websitesById,
      attendanceRows,
      sessionRows,
      employeeUid,
      websiteId,
    });
  }, [dataset, websitesById, attendanceRows, sessionRows, employeeUid, websiteId]);

  const stats = useMemo<ReportKpiStats>(() => {
    let checkInCount = 0;
    let notCheckedInCount = 0;
    for (const row of attendanceRows) {
      if (row.checkedIn) {
        checkInCount += 1;
      } else {
        notCheckedInCount += 1;
      }
    }

    let activeTasks = 0;
    let completedTasks = 0;
    const distinctWebsites = new Set<string>();
    for (const row of sessionRows) {
      if (row.status === 'active') activeTasks += 1;
      else completedTasks += 1;
      distinctWebsites.add(row.websiteId);
    }

    return {
      checkInCount,
      notCheckedInCount,
      totalTasks: sessionRows.length,
      activeTasks,
      completedTasks,
      websitesWorkedCount: distinctWebsites.size,
    };
  }, [attendanceRows, sessionRows]);

  const exportAttendanceCsv = useCallback(() => {
    if (!isActiveAdmin) {
      showToast({
        variant: 'error',
        title: 'Access denied',
        description: 'Only active Admins can export attendance CSV reports.',
      });
      return;
    }

    if (attendanceRows.length === 0) {
      showToast({
        variant: 'info',
        title: 'No attendance rows to export',
        description: 'Adjust the IST date range or filters before exporting Attendance CSV.',
      });
      return;
    }

    setExportingAttendance(true);
    try {
      const csv = buildAttendanceReportCsv(attendanceRows);
      const rangeSuffix =
        fromDateKey === toDateKey ? fromDateKey : `${fromDateKey}-to-${toDateKey}`;
      downloadCsvFile(`digital-brahmans-attendance-${rangeSuffix}.csv`, csv);
      showToast({
        variant: 'success',
        title: 'Attendance CSV exported',
        description: `Downloaded ${attendanceRows.length} attendance row(s) for ${fromDateKey} to ${toDateKey} (IST).`,
      });
    } finally {
      setExportingAttendance(false);
    }
  }, [isActiveAdmin, attendanceRows, fromDateKey, toDateKey, showToast]);

  const exportWorkSessionsCsv = useCallback(() => {
    if (!isActiveAdmin) {
      showToast({
        variant: 'error',
        title: 'Access denied',
        description: 'Only active Admins can export work session CSV reports.',
      });
      return;
    }

    if (sessionRows.length === 0) {
      showToast({
        variant: 'info',
        title: 'No work session rows to export',
        description: 'Adjust the IST date range or filters before exporting Work Sessions CSV.',
      });
      return;
    }

    setExportingSessions(true);
    try {
      const csv = buildWorkSessionsReportCsv(sessionRows);
      const rangeSuffix =
        fromDateKey === toDateKey ? fromDateKey : `${fromDateKey}-to-${toDateKey}`;
      downloadCsvFile(`digital-brahmans-work-sessions-${rangeSuffix}.csv`, csv);
      showToast({
        variant: 'success',
        title: 'Work Sessions CSV exported',
        description: `Downloaded ${sessionRows.length} work session row(s) for ${fromDateKey} to ${toDateKey} (IST).`,
      });
    } finally {
      setExportingSessions(false);
    }
  }, [isActiveAdmin, sessionRows, fromDateKey, toDateKey, showToast]);

  return {
    todayDateKey,
    preset,
    fromDateKey,
    toDateKey,
    applyPreset,
    updateFromDate,
    updateToDate,
    activeTab,
    setActiveTab,
    employeeUid,
    setEmployeeUid,
    websiteId,
    setWebsiteId,
    attendanceStatus,
    setAttendanceStatus,
    sessionStatus,
    setSessionStatus,
    searchQuery,
    setSearchQuery,
    resetFilters,
    refresh,
    dataset,
    members: dataset?.members ?? [],
    websites: dataset?.websites ?? [],
    websitesById,
    attendanceRows,
    includesNotCheckedInExpansion,
    sessionRows,
    employeeSummaries,
    websiteSummaries,
    stats,
    loading,
    error,
    exportingAttendance,
    exportingSessions,
    exportAttendanceCsv,
    exportWorkSessionsCsv,
  };
}
