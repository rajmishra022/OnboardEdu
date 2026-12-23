import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifyAdminSessionToken } from '../lib/admin-session.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export type DbUser = typeof users.$inferSelect;

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  dbUser?: DbUser;
}

const DEFAULT_ADMIN_EMAILS = ['rajmishra22aug@gmail.com'];

export function isConfiguredAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const envList = (process.env['ADMIN_EMAILS'] || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return DEFAULT_ADMIN_EMAILS.includes(normalized) || envList.includes(normalized);
}

export async function syncFirebaseUser(decoded: DecodedIdToken): Promise<DbUser> {
  const email = (decoded.email || '').trim().toLowerCase();
  const fullName = decoded.name || (email ? email.split('@')[0] : 'Applicant');
  const avatarUrl = decoded.picture || '';
  const shouldBeAdmin = email ? isConfiguredAdminEmail(email) : false;

  try {
    const existingRows = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);
    const existing = existingRows[0];

    if (existing) {
      const nextRole = shouldBeAdmin ? 'admin' : existing.role;
      const updated = await db
        .update(users)
        .set({
          email: email || existing.email,
          avatarUrl: avatarUrl || existing.avatarUrl,
          fullName: existing.fullName || fullName,
          role: nextRole,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existing.id))
        .returning();
      return updated[0];
    }

    const inserted = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        email: email || `${decoded.uid}@student.onboardedu.local`,
        fullName,
        avatarUrl,
        role: shouldBeAdmin ? 'admin' : 'student',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: email || `${decoded.uid}@student.onboardedu.local`,
          avatarUrl,
          updatedAt: new Date(),
        },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database user synchronization failed:', error);
    throw new Error('Unable to verify account record. Please try again.', { cause: error });
  }
}

export async function syncLocalAdminUser(adminUserId: string): Promise<DbUser> {
  const normalized = adminUserId.trim().toLowerCase();
  const uid = `admin-local:${normalized}`;
  const email = normalized.includes('@')
    ? normalized
    : `${normalized}@admin.onboardedu.edu`;

  try {
    const existingRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const existing = existingRows[0];
    if (existing) {
      if (existing.role !== 'admin') {
        const updated = await db
          .update(users)
          .set({ role: 'admin', updatedAt: new Date() })
          .where(eq(users.id, existing.id))
          .returning();
        return updated[0];
      }
      return existing;
    }

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        fullName: 'Admissions Administrator',
        avatarUrl: '',
        role: 'admin',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          role: 'admin',
          updatedAt: new Date(),
        },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Local admin user synchronization failed:', error);
    throw new Error('Unable to verify administrator account record.', { cause: error });
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.' });
    return;
  }

  if (token.startsWith('adm.')) {
    const adminPayload = verifyAdminSessionToken(token);
    if (!adminPayload) {
      res.status(401).json({ error: 'Invalid or expired administrator session. Please sign in again.' });
      return;
    }
    try {
      req.dbUser = await syncLocalAdminUser(adminPayload.sub);
      next();
    } catch (error) {
      console.error('Admin session user sync error:', error);
      res.status(401).json({ error: 'Unable to verify administrator session.' });
    }
    return;
  }

  let decoded: DecodedIdToken;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error('Auth verification error:', error);
    res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
    return;
  }

  try {
    req.firebaseUser = decoded;
    req.dbUser = await syncFirebaseUser(decoded);
    next();
  } catch (error) {
    console.error('User profile sync error:', error);
    res.status(500).json({ error: 'Signed in, but could not load your account record from the database. Please try again.' });
  }
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  if (!req.dbUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.dbUser.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  next();
};
