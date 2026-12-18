import {
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { FIRESTORE_COLLECTIONS } from '@/src/constants/app';
import { getFirebaseAuth, handleFirestoreError, OperationType } from '@/src/firebase';
import type { ActorIdentity } from '@/src/services/employeeService';
import { firebaseService, requireFirestoreDb } from '@/src/services/firebaseService';
import type { Website, WebsiteStatus } from '@/src/types';
import {
  isValidClientName,
  isValidEmail,
  isValidFirebaseUid,
  isValidHttpUrl,
  isValidWebsiteName,
  isValidWebsiteStatus,
} from '@/src/utils/validators';

export class WebsiteServiceError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'WebsiteServiceError';
    this.code = code;
  }
}

export const SELECTABLE_WEBSITE_STATUSES: readonly WebsiteStatus[] = ['active', 'maintenance'];
export const ALL_WEBSITE_STATUSES: readonly WebsiteStatus[] = [
  'active',
  'maintenance',
  'archived',
];

export const WEBSITE_STATUS_LABELS: Record<WebsiteStatus, string> = {
  active: 'Active',
  maintenance: 'Maintenance',
  archived: 'Archived',
};

export interface CreateWebsiteInput {
  name: string;
  url?: string;
  clientName?: string;
  status?: WebsiteStatus;
}

export interface UpdateWebsiteInput {
  id: string;
  name: string;
  url?: string;
  clientName?: string;
  status: WebsiteStatus;
}

function buildWebsiteAuditLogId(prefix: string, websiteId: string): string {
  const safeId = websiteId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'site';
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${safeId}_${Date.now()}_${rand}`.slice(0, 128);
}

function mapWebsiteError(error: unknown, fallbackMessage: string): never {
  if (error instanceof WebsiteServiceError) {
    throw error;
  }
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    throw new WebsiteServiceError(
      'PERMISSION_DENIED',
      'Your Admin permissions could not be verified by Firestore Security Rules.',
    );
  }
  throw new WebsiteServiceError('OPERATION_FAILED', fallbackMessage);
}

async function resolveVerifiedActor(actor: ActorIdentity): Promise<{ uid: string; email: string }> {
  const uid = actor.uid.trim();
  if (!isValidFirebaseUid(uid)) {
    throw new WebsiteServiceError('UNAUTHORIZED', 'Valid Admin identity is required.');
  }

  const auth = getFirebaseAuth();
  const authUser = auth?.currentUser ?? null;

  if (authUser) {
    if (authUser.uid !== uid) {
      throw new WebsiteServiceError(
        'UNAUTHORIZED',
        'Authenticated Firebase session does not match the active Admin UID.',
      );
    }

    const tokenResult = await authUser.getIdTokenResult();
    const tokenEmail =
      typeof tokenResult.claims.email === 'string' ? tokenResult.claims.email : '';
    const resolvedEmail = tokenEmail || authUser.email || actor.email.trim();

    if (!isValidEmail(resolvedEmail)) {
      throw new WebsiteServiceError('UNAUTHORIZED', 'Valid Admin token email is required.');
    }

    return { uid, email: resolvedEmail };
  }

  const fallbackEmail = actor.email.trim();
  if (!isValidEmail(fallbackEmail)) {
    throw new WebsiteServiceError('UNAUTHORIZED', 'Valid Admin identity is required.');
  }
  return { uid, email: fallbackEmail };
}

function normalizeAndValidateWebsiteFields(input: {
  name: string;
  url?: string;
  clientName?: string;
  status: WebsiteStatus;
}): {
  name: string;
  url: string;
  clientName: string;
  status: WebsiteStatus;
} {
  const name = input.name.trim();
  const url = (input.url ?? '').trim();
  const clientName = (input.clientName ?? '').trim();
  const status = input.status;

  if (!isValidWebsiteName(name)) {
    throw new WebsiteServiceError(
      'INVALID_NAME',
      'Website name must be between 2 and 120 characters.',
    );
  }
  if (!isValidHttpUrl(url)) {
    throw new WebsiteServiceError(
      'INVALID_URL',
      'Enter a valid HTTP/HTTPS URL (max 500 characters) or leave blank.',
    );
  }
  if (!isValidClientName(clientName)) {
    throw new WebsiteServiceError(
      'INVALID_CLIENT_NAME',
      'Client name must be 100 characters or fewer.',
    );
  }
  if (!isValidWebsiteStatus(status)) {
    throw new WebsiteServiceError(
      'INVALID_STATUS',
      'Status must be active, maintenance, or archived.',
    );
  }

  return { name, url, clientName, status };
}

export function isWebsiteSelectable(website: Pick<Website, 'status'>): boolean {
  return website.status === 'active' || website.status === 'maintenance';
}

/**
 * Resolves a human-readable website label for historical work sessions and UI views,
 * prioritizing the denormalized `websiteName` stored on the session record so archived
 * websites never leave missing or broken labels.
 */
export function resolveWebsiteDisplayName(params: {
  websiteId?: string | null;
  websiteName?: string | null;
  websitesById?: ReadonlyMap<string, Website>;
}): string {
  const denormalized = (params.websiteName ?? '').trim();
  if (denormalized) {
    return denormalized;
  }
  const websiteId = (params.websiteId ?? '').trim();
  if (websiteId && params.websitesById) {
    const matched = params.websitesById.get(websiteId);
    if (matched?.name?.trim()) {
      return matched.name.trim();
    }
  }
  return 'Unknown Website';
}

export function subscribeToWebsites(
  options: { includeArchived?: boolean },
  onData: (websites: Website[]) => void,
  onError: (error: Error) => void,
): () => void {
  const statuses = options.includeArchived ? ALL_WEBSITE_STATUSES : SELECTABLE_WEBSITE_STATUSES;
  const websitesQuery = query(
    firebaseService.websitesCollection(),
    where('status', 'in', [...statuses]),
    limit(200),
  );

  return onSnapshot(
    websitesQuery,
    (snapshot) => {
      const list = snapshot.docs
        .map((docSnap) => docSnap.data())
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.websites);
      } catch (wrapped) {
        onError(
          wrapped instanceof Error
            ? wrapped
            : new Error('Unable to load client websites from Firestore.'),
        );
      }
    },
  );
}

export async function createWebsite(
  input: CreateWebsiteInput,
  actor: ActorIdentity,
): Promise<Website> {
  const verifiedActor = await resolveVerifiedActor(actor);
  const validated = normalizeAndValidateWebsiteFields({
    name: input.name,
    url: input.url,
    clientName: input.clientName,
    status: input.status ?? 'active',
  });

  const db = requireFirestoreDb();
  const websiteRef = doc(firebaseService.websitesCollection());
  const websiteId = websiteRef.id;

  try {
    await runTransaction(db, async (transaction) => {
      const now = serverTimestamp();
      const logId = buildWebsiteAuditLogId('site_create', websiteId);

      transaction.set(websiteRef, {
        id: websiteId,
        name: validated.name,
        url: validated.url,
        clientName: validated.clientName,
        status: validated.status,
        createdAt: now,
        updatedAt: now,
        createdBy: verifiedActor.uid,
      });

      transaction.set(firebaseService.activityLogDoc(logId), {
        id: logId,
        actorUid: verifiedActor.uid,
        actorEmail: verifiedActor.email,
        action: 'website_created',
        targetType: 'website',
        targetId: websiteId,
        details: `Created website "${validated.name}" (${validated.status}).`.slice(0, 500),
        createdAt: now,
      });
    });

    const createdSnap = await getDoc(websiteRef);
    if (!createdSnap.exists()) {
      throw new WebsiteServiceError(
        'READ_AFTER_WRITE_FAILED',
        `Website "${validated.name}" was saved, but the confirmation record could not be loaded.`,
      );
    }
    return createdSnap.data();
  } catch (error) {
    if (error instanceof WebsiteServiceError) {
      throw error;
    }
    try {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `${FIRESTORE_COLLECTIONS.websites}/${websiteId}`,
      );
    } catch (wrapped) {
      mapWebsiteError(wrapped, 'Failed to create website record in Firestore.');
    }
  }
}

export async function updateWebsite(
  input: UpdateWebsiteInput,
  actor: ActorIdentity,
): Promise<Website> {
  const verifiedActor = await resolveVerifiedActor(actor);
  const websiteId = input.id.trim();
  if (!isValidFirebaseUid(websiteId)) {
    throw new WebsiteServiceError('INVALID_ID', 'Invalid website identifier.');
  }

  const validated = normalizeAndValidateWebsiteFields({
    name: input.name,
    url: input.url,
    clientName: input.clientName,
    status: input.status,
  });

  const db = requireFirestoreDb();
  const websiteRef = firebaseService.websiteDoc(websiteId);

  try {
    await runTransaction(db, async (transaction) => {
      const existingSnap = await transaction.get(websiteRef);
      if (!existingSnap.exists()) {
        throw new WebsiteServiceError('NOT_FOUND', 'Website record was not found.');
      }

      const existing = existingSnap.data();
      const now = serverTimestamp();

      transaction.update(websiteRef, {
        name: validated.name,
        url: validated.url,
        clientName: validated.clientName,
        status: validated.status,
        updatedAt: now,
      });

      const action =
        existing.status !== 'archived' && validated.status === 'archived'
          ? 'website_archived'
          : existing.status === 'archived' && validated.status !== 'archived'
            ? 'website_restored'
            : 'website_updated';

      const logId = buildWebsiteAuditLogId('site_update', websiteId);
      transaction.set(firebaseService.activityLogDoc(logId), {
        id: logId,
        actorUid: verifiedActor.uid,
        actorEmail: verifiedActor.email,
        action,
        targetType: 'website',
        targetId: websiteId,
        details: `Updated website "${validated.name}" (status: ${validated.status}).`.slice(0, 500),
        createdAt: now,
      });
    });

    const updatedSnap = await getDoc(websiteRef);
    if (!updatedSnap.exists()) {
      throw new WebsiteServiceError('NOT_FOUND', 'Updated website record could not be loaded.');
    }
    return updatedSnap.data();
  } catch (error) {
    if (error instanceof WebsiteServiceError) {
      throw error;
    }
    try {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${FIRESTORE_COLLECTIONS.websites}/${websiteId}`,
      );
    } catch (wrapped) {
      mapWebsiteError(wrapped, 'Failed to update website record.');
    }
  }
}

export async function archiveWebsite(
  websiteIdInput: string,
  actor: ActorIdentity,
): Promise<Website> {
  const verifiedActor = await resolveVerifiedActor(actor);
  const websiteId = websiteIdInput.trim();
  if (!isValidFirebaseUid(websiteId)) {
    throw new WebsiteServiceError('INVALID_ID', 'Invalid website identifier.');
  }

  const db = requireFirestoreDb();
  const websiteRef = firebaseService.websiteDoc(websiteId);

  try {
    await runTransaction(db, async (transaction) => {
      const existingSnap = await transaction.get(websiteRef);
      if (!existingSnap.exists()) {
        throw new WebsiteServiceError('NOT_FOUND', 'Website record was not found.');
      }

      const existing = existingSnap.data();
      if (existing.status === 'archived') {
        return;
      }

      const now = serverTimestamp();
      transaction.update(websiteRef, {
        status: 'archived',
        updatedAt: now,
      });

      const logId = buildWebsiteAuditLogId('site_archive', websiteId);
      transaction.set(firebaseService.activityLogDoc(logId), {
        id: logId,
        actorUid: verifiedActor.uid,
        actorEmail: verifiedActor.email,
        action: 'website_archived',
        targetType: 'website',
        targetId: websiteId,
        details: `Archived website "${existing.name}". Existing work sessions remain preserved.`.slice(
          0,
          500,
        ),
        createdAt: now,
      });
    });

    const updatedSnap = await getDoc(websiteRef);
    if (!updatedSnap.exists()) {
      throw new WebsiteServiceError('NOT_FOUND', 'Archived website record could not be reloaded.');
    }
    return updatedSnap.data();
  } catch (error) {
    if (error instanceof WebsiteServiceError) {
      throw error;
    }
    try {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${FIRESTORE_COLLECTIONS.websites}/${websiteId}`,
      );
    } catch (wrapped) {
      mapWebsiteError(wrapped, 'Failed to archive website.');
    }
  }
}
