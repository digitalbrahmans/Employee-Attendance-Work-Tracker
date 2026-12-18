import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/src/contexts/AuthContext';
import {
  isWebsiteSelectable,
  resolveWebsiteDisplayName,
  subscribeToWebsites,
} from '@/src/services/websiteService';
import type { Website } from '@/src/types';

export interface UseWebsitesOptions {
  /**
   * When true, includes `archived` websites alongside `active` and `maintenance`
   * (intended for Admin management views and historical lookup tables).
   * Defaults to false so work-session selectors exclude archived websites.
   */
  includeArchived?: boolean;
}

export interface UseWebsitesResult {
  websites: Website[];
  selectableWebsites: Website[];
  activeWebsites: Website[];
  maintenanceWebsites: Website[];
  archivedWebsites: Website[];
  websitesById: ReadonlyMap<string, Website>;
  getWebsiteLabel: (websiteId?: string | null, denormalizedName?: string | null) => string;
  loading: boolean;
  error: string | null;
  retry: () => void;
}

export function useWebsites(options: UseWebsitesOptions = {}): UseWebsitesResult {
  const includeArchived = options.includeArchived ?? false;
  const { authReady, firebaseUser, profile } = useAuth();

  const [websites, setWebsites] = useState<Website[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const canSubscribe = Boolean(authReady && firebaseUser?.uid && profile?.status === 'active');

  const retry = useCallback(() => {
    setRetryNonce((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!authReady) {
      setLoading(true);
      return;
    }

    if (!canSubscribe) {
      setWebsites([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    const unsubscribe = subscribeToWebsites(
      { includeArchived },
      (list) => {
        setWebsites(list);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message || 'Unable to load client websites from Firestore.');
        setLoading(false);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [authReady, canSubscribe, includeArchived, retryNonce]);

  const selectableWebsites = useMemo(
    () => websites.filter((website) => isWebsiteSelectable(website)),
    [websites],
  );

  const activeWebsites = useMemo(
    () => websites.filter((website) => website.status === 'active'),
    [websites],
  );

  const maintenanceWebsites = useMemo(
    () => websites.filter((website) => website.status === 'maintenance'),
    [websites],
  );

  const archivedWebsites = useMemo(
    () => websites.filter((website) => website.status === 'archived'),
    [websites],
  );

  const websitesById = useMemo(() => {
    const map = new Map<string, Website>();
    for (const website of websites) {
      map.set(website.id, website);
    }
    return map;
  }, [websites]);

  const getWebsiteLabel = useCallback(
    (websiteId?: string | null, denormalizedName?: string | null) =>
      resolveWebsiteDisplayName({
        websiteId,
        websiteName: denormalizedName,
        websitesById,
      }),
    [websitesById],
  );

  return {
    websites,
    selectableWebsites,
    activeWebsites,
    maintenanceWebsites,
    archivedWebsites,
    websitesById,
    getWebsiteLabel,
    loading,
    error,
    retry,
  };
}
