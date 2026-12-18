import serverless from 'serverless-http';
import { createApiApp } from '../../server/app.ts';

const apiApp = createApiApp();
const serverlessHandler = serverless(apiApp);

export interface NetlifyLambdaEvent {
  httpMethod?: string;
  path?: string;
  requestPath?: string;
  rawUrl?: string;
  headers?: Record<string, string | undefined>;
  multiValueHeaders?: Record<string, string[] | undefined>;
  queryStringParameters?: Record<string, string | undefined> | null;
  multiValueQueryStringParameters?: Record<string, string[] | undefined> | null;
  body?: string | null;
  isBase64Encoded?: boolean;
  requestContext?: Record<string, unknown>;
}

const NETLIFY_FUNCTION_PREFIX = '/.netlify/functions/api';

export function normalizeNetlifyApiPath(rawPath?: string): string {
  const pathWithoutQuery = (rawPath || '/').split('?')[0] || '/';
  let normalized = pathWithoutQuery;

  if (normalized === NETLIFY_FUNCTION_PREFIX || normalized === `${NETLIFY_FUNCTION_PREFIX}/`) {
    return '/api';
  }
  if (normalized.startsWith(`${NETLIFY_FUNCTION_PREFIX}/`)) {
    normalized = normalized.slice(NETLIFY_FUNCTION_PREFIX.length);
  }

  if (normalized === '/api' || normalized.startsWith('/api/')) {
    return normalized;
  }

  return normalized.startsWith('/') ? `/api${normalized}` : `/api/${normalized}`;
}

function normalizeHeaders(
  headers?: Record<string, string | undefined>,
  multiValueHeaders?: Record<string, string[] | undefined>,
): Record<string, string | undefined> {
  const merged: Record<string, string | undefined> = {};

  if (multiValueHeaders) {
    for (const [key, values] of Object.entries(multiValueHeaders)) {
      if (Array.isArray(values) && values.length > 0) {
        merged[key.toLowerCase()] = values.join(', ');
      }
    }
  }

  if (headers) {
    for (const [key, value] of Object.entries(headers)) {
      if (value !== undefined) {
        merged[key.toLowerCase()] = value;
      }
    }
  }

  return merged;
}

export async function handler(event: NetlifyLambdaEvent, context: Record<string, unknown> = {}) {
  const sourcePath = event.path || event.requestPath || '/';
  const normalizedEvent: NetlifyLambdaEvent = {
    ...event,
    path: normalizeNetlifyApiPath(sourcePath),
    headers: normalizeHeaders(event.headers, event.multiValueHeaders),
  };

  return serverlessHandler(normalizedEvent, context);
}
