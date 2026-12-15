import type { NextFunction, Request, Response } from 'express';
import { verifyFirebaseIdToken } from '../firebaseAdmin.ts';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'website.digitalbrahmans@gmail.com';

export interface AuthenticatedRequestUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  isBootstrappedAdmin: boolean;
  tokenRole: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedRequestUser;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication token is required.',
      },
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication token is empty.',
      },
    });
    return;
  }

  try {
    const decoded = await verifyFirebaseIdToken(token);
    const email = (decoded.email ?? '').trim().toLowerCase();
    const emailVerified = decoded.email_verified === true;

    if (!emailVerified) {
      res.status(403).json({
        error: {
          code: 'EMAIL_NOT_VERIFIED',
          message: 'Email verification is required before accessing protected resources.',
        },
      });
      return;
    }

    const tokenRole = typeof decoded.role === 'string' ? decoded.role : null;

    req.user = {
      uid: decoded.uid,
      email,
      emailVerified,
      isBootstrappedAdmin: email === BOOTSTRAPPED_ADMIN_EMAIL,
      tokenRole,
    };
    next();
  } catch {
    res.status(401).json({
      error: {
        code: 'INVALID_TOKEN',
        message: 'Invalid or expired authentication token.',
      },
    });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication is required.',
      },
    });
    return;
  }

  const hasAdminClaim = req.user.tokenRole === 'admin';
  if (!req.user.isBootstrappedAdmin && !hasAdminClaim) {
    res.status(403).json({
      error: {
        code: 'FORBIDDEN',
        message: 'Admin privileges are required to access this endpoint.',
      },
    });
    return;
  }

  next();
}
