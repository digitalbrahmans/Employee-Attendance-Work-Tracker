import { Router, type Request, type Response } from 'express';
import { getFirebaseDatabaseId, getFirebaseProjectId } from '../firebaseAdmin.ts';
import { requireAdmin, requireAuth } from '../middleware/auth.ts';

export const authRouter = Router();

authRouter.get('/auth/session', requireAuth, (req: Request, res: Response) => {
  res.json({
    authenticated: true,
    user: {
      uid: req.user!.uid,
      email: req.user!.email,
      emailVerified: req.user!.emailVerified,
      isBootstrappedAdmin: req.user!.isBootstrappedAdmin,
      tokenRole: req.user!.tokenRole,
    },
  });
});

authRouter.get('/admin/status', requireAuth, requireAdmin, (req: Request, res: Response) => {
  res.json({
    authorized: true,
    adminEmail: req.user!.email,
    projectId: getFirebaseProjectId(),
    databaseId: getFirebaseDatabaseId(),
    adminSdkIamReady: false,
    note: 'Stateless Firebase ID token verification is active. Privileged server-side Auth/Firestore Admin SDK calls remain disabled unless runtime IAM permissions are verified.',
  });
});
