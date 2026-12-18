import type { ApiErrorPayload, HealthCheckResponse } from '@/src/types';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

export interface ServerAuthSessionResponse {
  authenticated: boolean;
  user: {
    uid: string;
    email: string;
    emailVerified: boolean;
    isBootstrappedAdmin: boolean;
    tokenRole: string | null;
  };
}

export interface AdminStatusResponse {
  authorized: boolean;
  adminEmail: string;
  projectId: string | null;
  databaseId: string;
  adminSdkIamReady: boolean;
  note: string;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const { token, headers, ...rest } = options;
  const mergedHeaders = new Headers(headers);
  if (!mergedHeaders.has('Content-Type') && rest.body) {
    mergedHeaders.set('Content-Type', 'application/json');
  }
  if (token) {
    mergedHeaders.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(path, {
    ...rest,
    headers: mergedHeaders,
  });

  if (!response.ok) {
    let errorCode = 'REQUEST_FAILED';
    let errorMessage = `Request failed with status ${response.status}`;
    try {
      const parsed = (await response.json()) as Partial<ApiErrorPayload>;
      if (parsed.error?.code) {
        errorCode = parsed.error.code;
      }
      if (parsed.error?.message) {
        errorMessage = parsed.error.message;
      }
    } catch {
      // Keep default HTTP status message when response body is not JSON.
    }
    throw new ApiClientError(errorMessage, response.status, errorCode);
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    throw new ApiClientError(
      'Received an unexpected non-JSON response from /api. Verify API function routing.',
      response.status,
      'INVALID_API_RESPONSE',
    );
  }

  return (await response.json()) as T;
}

export function fetchServerHealth(): Promise<HealthCheckResponse> {
  return apiFetch<HealthCheckResponse>('/api/health');
}

export function fetchServerAuthSession(token: string): Promise<ServerAuthSessionResponse> {
  return apiFetch<ServerAuthSessionResponse>('/api/auth/session', { token });
}

export function fetchAdminBackendStatus(token: string): Promise<AdminStatusResponse> {
  return apiFetch<AdminStatusResponse>('/api/admin/status', { token });
}
