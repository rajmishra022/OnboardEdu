import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import {
  verifyAdminSessionToken,
  verifyStudentSessionToken,
} from '../lib/admin-session.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export type DbUser = typeof users.$inferSelect;

export interface AuthRequest extends Request {
  dbUser?: DbUser;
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
      res.status(500).json({ error: 'Unable to verify administrator session.' });
    }
    return;
  }

  if (token.startsWith('stu.')) {
    const studentPayload = verifyStudentSessionToken(token);
    if (!studentPayload) {
      res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
      return;
    }
    try {
      const rows = await db.select().from(users).where(eq(users.uid, studentPayload.sub)).limit(1);
      const user = rows[0];
      if (!user) {
        res.status(401).json({ error: 'Account not found. Please register or sign in again.' });
        return;
      }
      req.dbUser = user;
      next();
    } catch (error) {
      console.error('Student session lookup error:', error);
      res.status(500).json({ error: 'Could not load your account record from the database. Please try again.' });
    }
    return;
  }

  res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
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
