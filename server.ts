import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { and, count, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  adminCredentials,
  admissionSessions,
  announcements,
  applications,
  auditLogs,
  courses,
  documents,
  onboardingTasks,
  studentCredentials,
  users,
} from './src/db/schema.ts';
import { ensureSeedData } from './src/db/seed.ts';
import {
  requireAdmin,
  requireAuth,
  syncLocalAdminUser,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  hashPassword,
  issueAdminSessionToken,
  issueStudentSessionToken,
  safeEqualText,
  verifyPassword,
} from './src/lib/admin-session.ts';
import {
  buildOnboardingChecklist,
  csvEscape,
  DOCUMENT_SLOT_TEMPLATES,
  evaluateCourseEligibility,
  getStatusLabel,
} from './src/lib/domain.ts';
import { generateAdmissionsGuidance, generateEduChatReply } from './src/lib/ai.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env['PORT'] || 3000);

app.disable('x-powered-by');
app.use(express.json({ limit: '6mb' }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

async function logAudit(
  req: AuthRequest,
  action: string,
  entityType: string,
  entityId: string,
  details: string,
) {
  try {
    await db.insert(auditLogs).values({
      actorUid: req.dbUser?.uid || 'unknown',
      actorEmail: req.dbUser?.email || 'unknown',
      actorRole: req.dbUser?.role || 'student',
      action,
      entityType,
      entityId,
      details,
    });
  } catch (err) {
    console.error('Audit log insert failed:', err);
  }
}

async function generateUniqueApplicationNumber(): Promise<string> {
  const year = new Date().getFullYear() + 1;
  const [{ value }] = await db.select({ value: count() }).from(applications);
  const rand = Math.floor(10 + Math.random() * 89);
  return `OED-${year}-${1100 + value}${rand}`;
}

function validateUploadedFile(mimeType: string, base64Data: string): { valid: boolean; error?: string; size?: number } {
  const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
  if (!allowedMimes.includes(mimeType)) {
    return { valid: false, error: 'Only PDF, JPG, PNG, and WebP files are allowed.' };
  }
  const clean = base64Data.replace(/^data:[^;]+;base64,/, '').trim();
  const buffer = Buffer.from(clean, 'base64');
  if (buffer.length === 0) {
    return { valid: false, error: 'Uploaded file appears empty.' };
  }
  if (buffer.length > 2 * 1024 * 1024) {
    return { valid: false, error: 'File exceeds the 2 MB maximum upload limit.' };
  }
  // Basic magic byte verification
  const hex = buffer.subarray(0, 12).toString('hex');
  if (mimeType === 'application/pdf' && buffer.subarray(0, 4).toString('ascii') !== '%PDF') {
    return { valid: false, error: 'Invalid PDF file signature.' };
  }
  if (mimeType === 'image/png' && !hex.startsWith('89504e47')) {
    return { valid: false, error: 'Invalid PNG image signature.' };
  }
  if (mimeType === 'image/jpeg' && !hex.startsWith('ffd8ff')) {
    return { valid: false, error: 'Invalid JPEG image signature.' };
  }
  if (mimeType === 'image/webp' && buffer.subarray(8, 12).toString('ascii') !== 'WEBP') {
    return { valid: false, error: 'Invalid WebP image signature.' };
  }
  return { valid: true, size: buffer.length };
}

// ============================================================
// PUBLIC ROUTES
// ============================================================

app.get('/api/public/overview', async (_req, res) => {
  try {
    await ensureSeedData();
    const [activeSessions, activeCourses, publicAnnouncements, totalApps] = await Promise.all([
      db.select().from(admissionSessions).orderBy(desc(admissionSessions.createdAt)),
      db.select().from(courses).where(eq(courses.isActive, true)).orderBy(courses.department, courses.name),
      db
        .select()
        .from(announcements)
        .orderBy(desc(announcements.isPinned), desc(announcements.createdAt))
        .limit(12),
      db.select({ value: count() }).from(applications),
    ]);

    const totalSeats = activeCourses.reduce((sum, c) => sum + c.intakeCapacity, 0);

    res.json({
      sessions: activeSessions,
      courses: activeCourses,
      announcements: publicAnnouncements,
      stats: {
        activePrograms: activeCourses.length,
        totalSeats,
        applicationsProcessed: totalApps[0]?.value ?? 0,
      },
    });
  } catch (error) {
    console.error('Public overview error:', error);
    res.status(500).json({ error: 'Unable to load admission platform data.' });
  }
});

const eligibilityCheckSchema = z.object({
  percentage: z.union([z.number(), z.string(), z.null()]).optional(),
  rank: z.union([z.number(), z.string(), z.null()]).optional(),
  entranceExam: z.string().max(100).optional().default(''),
  category: z.string().max(30).optional().default('General'),
  domicileState: z.string().max(80).optional().default(''),
  courseId: z.number().int().positive().optional(),
});

app.post('/api/public/check-eligibility', async (req, res) => {
  try {
    await ensureSeedData();
    const parsed = eligibilityCheckSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid eligibility input values.' });
      return;
    }

    const { entranceExam, category, domicileState, courseId } = parsed.data;
    const rawPct = parsed.data.percentage;
    const rawRank = parsed.data.rank;

    const percentage =
      rawPct === '' || rawPct === null || rawPct === undefined ? null : Number(rawPct);
    const rank =
      rawRank === '' || rawRank === null || rawRank === undefined ? null : Number(rawRank);

    if (percentage !== null && (Number.isNaN(percentage) || percentage < 0 || percentage > 100)) {
      res.status(400).json({ error: 'Percentage must be between 0 and 100.' });
      return;
    }
    if (rank !== null && (Number.isNaN(rank) || rank < 1)) {
      res.status(400).json({ error: 'Entrance rank must be a positive number.' });
      return;
    }

    const allCourses = await db.select().from(courses).where(eq(courses.isActive, true)).orderBy(courses.name);
    const targetCourses = courseId ? allCourses.filter((c) => c.id === courseId) : allCourses;

    const results = targetCourses.map((course) =>
      evaluateCourseEligibility(course, {
        percentage,
        rank,
        entranceExam,
        category,
        domicileState,
      }),
    );

    res.json({
      results,
      disclaimer:
        'Eligibility does not guarantee admission. Final admission offers depend on verified documents, seat capacity, and institutional review.',
    });
  } catch (error) {
    console.error('Eligibility check error:', error);
    res.status(500).json({ error: 'Unable to evaluate eligibility right now.' });
  }
});

const EDU_CHAT_MAX_REQUESTS = 25;
const EDU_CHAT_WINDOW_MS = 5 * 60 * 1000;
const eduChatRateLimits = new Map<string, { count: number; resetAt: number }>();

function checkEduChatRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = eduChatRateLimits.get(ip);
  if (!entry || now > entry.resetAt) {
    eduChatRateLimits.set(ip, { count: 1, resetAt: now + EDU_CHAT_WINDOW_MS });
    return true;
  }
  if (entry.count >= EDU_CHAT_MAX_REQUESTS) return false;
  entry.count += 1;
  return true;
}

const eduChatSchema = z.object({
  message: z.string().trim().min(1, 'Please type a question.').max(600),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().trim().min(1).max(800),
      }),
    )
    .max(8)
    .optional()
    .default([]),
});

app.post('/api/public/edu-chat', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkEduChatRateLimit(ip)) {
    res.status(429).json({ error: 'Too many messages sent. Please wait a couple of minutes and try again.' });
    return;
  }

  try {
    await ensureSeedData();
    const parsed = eduChatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please enter a valid message.' });
      return;
    }

    const [activeCourses, latestAnnouncements] = await Promise.all([
      db.select().from(courses).where(eq(courses.isActive, true)).orderBy(courses.department, courses.name),
      db
        .select()
        .from(announcements)
        .orderBy(desc(announcements.isPinned), desc(announcements.createdAt))
        .limit(6),
    ]);

    const totalSeats = activeCourses.reduce((sum, c) => sum + c.intakeCapacity, 0);
    const branchList = activeCourses
      .map(
        (c) =>
          `- ${c.name} (${c.code}, ${c.department}): ${c.degreeLevel}, ${c.durationYears} yrs, intake ${c.intakeCapacity}, annual tuition INR ${c.tuitionPerYear.toLocaleString('en-IN')}, accepted exams: ${c.acceptedExams}`,
      )
      .join('\n');

    const noticeList = latestAnnouncements
      .map((a) => `- [${a.category}] ${a.title}: ${a.content}${a.eventDate ? ` (Date: ${a.eventDate})` : ''}`)
      .join('\n');

    const contextSummary = `Platform: OnboardEdu — From Admission to Onboarding, All in One Place. Developed by Raj Mishra.
Summary: ${activeCourses.length} active B.Tech engineering branches, total intake ${totalSeats} seats.
Accepted admission modes (4): JEE, CUET, 12th Board Percentage (Boards Percentage), and College Entrance.
How to check eligibility: Select one of the 4 modes on the Eligibility Checker, enter details, click Submit Details, and sign in with Google to view eligible branches.
Portals: Student Portal (/student) has two main options — New Application / User and Already Applied? Login (via Google). Admin Portal (/admin) uses User ID and Password login for staff.
8-stage lifecycle: Eligibility Check -> Registration -> Application Form -> Document Upload -> Staff Verification -> Admission Decision -> Offer Acceptance -> Onboarding Checklist.

Active Engineering Branches:
${branchList}

Latest Campus Updates & Orientation:
${noticeList || 'No recent announcements posted.'}`;

    const reply = await generateEduChatReply({
      message: parsed.data.message,
      history: parsed.data.history,
      contextSummary,
    });

    res.json({ reply });
  } catch (error) {
    console.error('Edu chat error:', error);
    const message =
      error instanceof Error ? error.message : 'Edu Bot is temporarily unavailable. Please try again.';
    res.status(502).json({ error: message });
  }
});

// ============================================================
// ADMIN USER ID & PASSWORD AUTH ROUTES
// ============================================================

const ADMIN_LOGIN_MAX_ATTEMPTS = 10;
const ADMIN_LOGIN_WINDOW_MS = 15 * 60 * 1000;
const adminLoginAttempts = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: express.Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function isRateLimited(ip: string): boolean {
  const entry = adminLoginAttempts.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    adminLoginAttempts.delete(ip);
    return false;
  }
  return entry.count >= ADMIN_LOGIN_MAX_ATTEMPTS;
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = adminLoginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    adminLoginAttempts.set(ip, { count: 1, resetAt: now + ADMIN_LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

const adminSetupSchema = z.object({
  userId: z
    .string()
    .trim()
    .min(3, 'User ID must be at least 3 characters.')
    .max(64, 'User ID must be at most 64 characters.')
    .regex(/^[a-zA-Z0-9._@-]+$/, 'User ID may only contain letters, numbers, dots, underscores, @, or hyphens.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be at most 128 characters.'),
});

const adminLoginSchema = z.object({
  userId: z.string().trim().min(1, 'User ID is required.').max(64),
  password: z.string().min(1, 'Password is required.').max(128),
});

app.get('/api/admin-auth/status', async (_req, res) => {
  try {
    const envPassword = (process.env['ADMIN_PASSWORD'] || '').trim();
    if (envPassword) {
      res.json({ mode: 'login', source: 'env' });
      return;
    }
    const [{ value }] = await db.select({ value: count() }).from(adminCredentials);
    if (value > 0) {
      res.json({ mode: 'login', source: 'db' });
    } else {
      res.json({ mode: 'setup', source: 'none' });
    }
  } catch (error) {
    console.error('Admin auth status error:', error);
    res.status(500).json({ error: 'Unable to check administrator login status.' });
  }
});

app.post('/api/admin-auth/setup', async (req, res) => {
  try {
    const envPassword = (process.env['ADMIN_PASSWORD'] || '').trim();
    if (envPassword) {
      res.status(403).json({ error: 'Administrator credentials are configured by server secrets.' });
      return;
    }

    const parsed = adminSetupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid user ID or password.' });
      return;
    }

    const normalizedUserId = parsed.data.userId.toLowerCase();
    const { salt, hash } = hashPassword(parsed.data.password);

    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(918273645)`);
      const existing = await tx.select({ id: adminCredentials.id }).from(adminCredentials).limit(1);
      if (existing.length > 0) {
        return false;
      }
      await tx.insert(adminCredentials).values({
        userId: normalizedUserId,
        passwordHash: hash,
        passwordSalt: salt,
      });
      return true;
    });

    if (!created) {
      res.status(409).json({ error: 'Administrator credentials are already set up. Please sign in.' });
      return;
    }

    await ensureSeedData();
    const adminUser = await syncLocalAdminUser(normalizedUserId);
    const token = issueAdminSessionToken(normalizedUserId);

    const pseudoReq = { dbUser: adminUser } as AuthRequest;
    await logAudit(
      pseudoReq,
      'ADMIN_SETUP_COMPLETE',
      'admin_credentials',
      normalizedUserId,
      'Initial administrator User ID and password configured.',
    );

    res.status(201).json({ token, user: adminUser });
  } catch (error) {
    console.error('Admin setup error:', error);
    res.status(500).json({ error: 'Unable to save administrator credentials right now.' });
  }
});

app.post('/api/admin-auth/login', async (req, res) => {
  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    res.status(429).json({ error: 'Too many failed sign-in attempts. Please wait 15 minutes and try again.' });
    return;
  }

  try {
    const parsed = adminLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Enter your User ID and password.' });
      return;
    }

    const normalizedUserId = parsed.data.userId.toLowerCase();
    const password = parsed.data.password;
    const envPassword = (process.env['ADMIN_PASSWORD'] || '').trim();

    let authenticated = false;

    if (envPassword) {
      const envUserId = (process.env['ADMIN_USER_ID'] || 'admin').trim().toLowerCase();
      authenticated =
        safeEqualText(normalizedUserId, envUserId) && safeEqualText(password, envPassword);
    } else {
      const rows = await db
        .select()
        .from(adminCredentials)
        .where(eq(adminCredentials.userId, normalizedUserId))
        .limit(1);
      const record = rows[0];
      if (!record) {
        const [{ value }] = await db.select({ value: count() }).from(adminCredentials);
        if (value === 0) {
          res.status(409).json({ error: 'No administrator credentials exist yet. Please complete first-time setup.' });
          return;
        }
      } else {
        authenticated = verifyPassword(password, record.passwordSalt, record.passwordHash);
      }
    }

    if (!authenticated) {
      recordFailedAttempt(ip);
      res.status(401).json({ error: 'Invalid user ID or password.' });
      return;
    }

    adminLoginAttempts.delete(ip);
    await ensureSeedData();
    const adminUser = await syncLocalAdminUser(normalizedUserId);
    const token = issueAdminSessionToken(normalizedUserId);

    const pseudoReq = { dbUser: adminUser } as AuthRequest;
    await logAudit(
      pseudoReq,
      'ADMIN_PASSWORD_LOGIN',
      'admin_credentials',
      normalizedUserId,
      'Administrator signed in with User ID and password.',
    );

    res.json({ token, user: adminUser });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
  }
});

// ============================================================
// STUDENT EMAIL & PASSWORD AUTH ROUTES
// ============================================================

const STUDENT_AUTH_MAX_ATTEMPTS = 15;
const STUDENT_AUTH_WINDOW_MS = 15 * 60 * 1000;
const studentAuthAttempts = new Map<string, { count: number; resetAt: number }>();

function isStudentRateLimited(ip: string): boolean {
  const entry = studentAuthAttempts.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    studentAuthAttempts.delete(ip);
    return false;
  }
  return entry.count >= STUDENT_AUTH_MAX_ATTEMPTS;
}

function recordStudentAttempt(ip: string): void {
  const now = Date.now();
  const entry = studentAuthAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    studentAuthAttempts.set(ip, { count: 1, resetAt: now + STUDENT_AUTH_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

const studentRegisterSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters.')
    .max(128, 'Password must be at most 128 characters.'),
});

const studentLoginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  password: z.string().min(1, 'Password is required.').max(128),
});

app.post('/api/student-auth/register', async (req, res) => {
  const ip = getClientIp(req);
  if (isStudentRateLimited(ip)) {
    res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
    return;
  }

  try {
    const parsed = studentRegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration details.' });
      return;
    }

    await ensureSeedData();
    const normalizedEmail = parsed.data.email.toLowerCase();
    const uid = `student-email:${normalizedEmail}`;
    const { salt, hash } = hashPassword(parsed.data.password);

    const createdUser = await db.transaction(async (tx) => {
      const existingCred = await tx
        .select({ id: studentCredentials.id })
        .from(studentCredentials)
        .where(eq(studentCredentials.email, normalizedEmail))
        .limit(1);
      if (existingCred.length > 0) {
        return null;
      }

      const existingUser = await tx
        .select()
        .from(users)
        .where(eq(users.uid, uid))
        .limit(1);

      let userRow = existingUser[0];
      if (!userRow) {
        const [inserted] = await tx
          .insert(users)
          .values({
            uid,
            email: normalizedEmail,
            fullName: parsed.data.fullName,
            role: 'student',
          })
          .returning();
        userRow = inserted;
      } else if (!userRow.fullName) {
        const [updated] = await tx
          .update(users)
          .set({ fullName: parsed.data.fullName, updatedAt: new Date() })
          .where(eq(users.id, userRow.id))
          .returning();
        userRow = updated;
      }

      await tx.insert(studentCredentials).values({
        userId: userRow.id,
        email: normalizedEmail,
        passwordHash: hash,
        passwordSalt: salt,
      });

      return userRow;
    });

    if (!createdUser) {
      recordStudentAttempt(ip);
      res.status(409).json({ error: 'An account with this email already exists. Please sign in instead.' });
      return;
    }

    studentAuthAttempts.delete(ip);
    const token = issueStudentSessionToken(createdUser.uid, createdUser.email, 'student');
    res.status(201).json({ token, user: createdUser });
  } catch (error) {
    console.error('Student register error:', error);
    res.status(500).json({ error: 'Unable to create your account right now. Please try again.' });
  }
});

app.post('/api/student-auth/login', async (req, res) => {
  const ip = getClientIp(req);
  if (isStudentRateLimited(ip)) {
    res.status(429).json({ error: 'Too many failed sign-in attempts. Please wait 15 minutes and try again.' });
    return;
  }

  try {
    const parsed = studentLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Enter your email and password.' });
      return;
    }

    await ensureSeedData();
    const normalizedEmail = parsed.data.email.toLowerCase();
    const credRows = await db
      .select()
      .from(studentCredentials)
      .where(eq(studentCredentials.email, normalizedEmail))
      .limit(1);
    const cred = credRows[0];

    if (!cred || !verifyPassword(parsed.data.password, cred.passwordSalt, cred.passwordHash)) {
      recordStudentAttempt(ip);
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const userRows = await db.select().from(users).where(eq(users.id, cred.userId)).limit(1);
    const userRow = userRows[0];
    if (!userRow) {
      recordStudentAttempt(ip);
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    studentAuthAttempts.delete(ip);
    const role = userRow.role === 'admin' ? 'admin' : 'student';
    const token = issueStudentSessionToken(userRow.uid, userRow.email, role);
    res.json({ token, user: userRow });
  } catch (error) {
    console.error('Student login error:', error);
    res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
  }
});

// ============================================================
// AUTH & PROFILE ROUTES
// ============================================================

app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    res.json({ user: req.dbUser });
  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ error: 'Unable to load account details.' });
  }
});

const profileUpdateSchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: z.string().max(30).optional().default(''),
  dateOfBirth: z.string().max(20).optional().default(''),
  gender: z.string().max(30).optional().default(''),
  address: z.string().max(300).optional().default(''),
  city: z.string().max(80).optional().default(''),
  state: z.string().max(80).optional().default(''),
  domicileState: z.string().max(80).optional().default(''),
  category: z.enum(['General', 'OBC', 'SC', 'ST', 'EWS']).optional().default('General'),
  guardianName: z.string().max(120).optional().default(''),
  guardianPhone: z.string().max(30).optional().default(''),
  class10Board: z.string().max(80).optional().default(''),
  class10Year: z.union([z.number().int().min(1990).max(2030), z.null()]).optional(),
  class10Percentage: z.union([z.number().min(0).max(100), z.null()]).optional(),
  class12Board: z.string().max(80).optional().default(''),
  class12Year: z.union([z.number().int().min(1990).max(2030), z.null()]).optional(),
  class12Percentage: z.union([z.number().min(0).max(100), z.null()]).optional(),
  academicStream: z.string().max(80).optional().default(''),
  entranceExam: z.string().max(80).optional().default(''),
  examRollNumber: z.string().max(80).optional().default(''),
  examScore: z.string().max(60).optional().default(''),
  examRank: z.union([z.number().int().min(1).max(2000000), z.null()]).optional(),
  examYear: z.union([z.number().int().min(2000).max(2030), z.null()]).optional(),
});

app.put('/api/me/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please check your profile fields and try again.' });
      return;
    }
    const d = parsed.data;
    const [updated] = await db
      .update(users)
      .set({
        fullName: d.fullName,
        phone: d.phone,
        dateOfBirth: d.dateOfBirth,
        gender: d.gender,
        address: d.address,
        city: d.city,
        state: d.state,
        domicileState: d.domicileState,
        category: d.category,
        guardianName: d.guardianName,
        guardianPhone: d.guardianPhone,
        class10Board: d.class10Board,
        class10Year: d.class10Year ?? null,
        class10Percentage:
          d.class10Percentage !== undefined && d.class10Percentage !== null
            ? d.class10Percentage.toFixed(2)
            : null,
        class12Board: d.class12Board,
        class12Year: d.class12Year ?? null,
        class12Percentage:
          d.class12Percentage !== undefined && d.class12Percentage !== null
            ? d.class12Percentage.toFixed(2)
            : null,
        academicStream: d.academicStream,
        entranceExam: d.entranceExam,
        examRollNumber: d.examRollNumber,
        examScore: d.examScore,
        examRank: d.examRank ?? null,
        examYear: d.examYear ?? null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.dbUser!.id))
      .returning();

    res.json({ user: updated });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Failed to save student profile.' });
  }
});

// ============================================================
// STUDENT PORTAL ROUTES
// ============================================================

async function hydrateApplications(appRows: (typeof applications.$inferSelect)[]) {
  if (appRows.length === 0) return [];
  const appIds = appRows.map((a) => a.id);

  const [allDocs, allTasks, allCourses, allSessions] = await Promise.all([
    db
      .select({
        id: documents.id,
        applicationId: documents.applicationId,
        userId: documents.userId,
        docType: documents.docType,
        label: documents.label,
        isRequired: documents.isRequired,
        fileName: documents.fileName,
        mimeType: documents.mimeType,
        fileSize: documents.fileSize,
        status: documents.status,
        reviewReason: documents.reviewReason,
        reviewedBy: documents.reviewedBy,
        reviewedAt: documents.reviewedAt,
        uploadedAt: documents.uploadedAt,
        updatedAt: documents.updatedAt,
      })
      .from(documents)
      .where(inArray(documents.applicationId, appIds))
      .orderBy(documents.id),
    db
      .select()
      .from(onboardingTasks)
      .where(inArray(onboardingTasks.applicationId, appIds))
      .orderBy(onboardingTasks.sortOrder, onboardingTasks.id),
    db.select().from(courses),
    db.select().from(admissionSessions),
  ]);

  const courseMap = new Map(allCourses.map((c) => [c.id, c]));
  const sessionMap = new Map(allSessions.map((s) => [s.id, s]));

  return appRows.map((a) => ({
    ...a,
    session: sessionMap.get(a.sessionId) || null,
    firstCourse: courseMap.get(a.firstCourseId) || null,
    secondCourse: a.secondCourseId ? courseMap.get(a.secondCourseId) || null : null,
    thirdCourse: a.thirdCourseId ? courseMap.get(a.thirdCourseId) || null : null,
    allocatedCourse: a.allocatedCourseId ? courseMap.get(a.allocatedCourseId) || null : null,
    documents: allDocs.filter((d) => d.applicationId === a.id),
    onboardingTasks: allTasks.filter((t) => t.applicationId === a.id),
  }));
}

app.get('/api/student/applications', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const rows = await db
      .select()
      .from(applications)
      .where(eq(applications.userId, req.dbUser!.id))
      .orderBy(desc(applications.submittedAt));

    const hydrated = await hydrateApplications(rows);
    res.json({ applications: hydrated });
  } catch (error) {
    console.error('Fetch student applications error:', error);
    res.status(500).json({ error: 'Unable to load your applications.' });
  }
});

const createApplicationSchema = z.object({
  sessionId: z.number().int().positive(),
  fullName: z.string().min(2).max(120),
  email: z.string().email().max(160),
  phone: z.string().min(6).max(30),
  dateOfBirth: z.string().max(20).optional().default(''),
  gender: z.string().max(30).optional().default(''),
  address: z.string().max(300).optional().default(''),
  city: z.string().max(80).optional().default(''),
  state: z.string().max(80).optional().default(''),
  domicileState: z.string().max(80).optional().default(''),
  category: z.enum(['General', 'OBC', 'SC', 'ST', 'EWS']).default('General'),
  guardianName: z.string().max(120).optional().default(''),
  guardianPhone: z.string().max(30).optional().default(''),
  class10Board: z.string().max(80).optional().default(''),
  class10Year: z.union([z.number().int().min(1990).max(2030), z.null()]).optional(),
  class10Percentage: z.union([z.number().min(0).max(100), z.null()]).optional(),
  class12Board: z.string().max(80).optional().default(''),
  class12Year: z.union([z.number().int().min(1990).max(2030), z.null()]).optional(),
  class12Percentage: z.union([z.number().min(0).max(100), z.null()]).optional(),
  academicStream: z.string().max(80).optional().default(''),
  entranceExam: z.string().max(80).optional().default(''),
  examRollNumber: z.string().max(80).optional().default(''),
  examScore: z.string().max(60).optional().default(''),
  examRank: z.union([z.number().int().min(1).max(2000000), z.null()]).optional(),
  examYear: z.union([z.number().int().min(2000).max(2030), z.null()]).optional(),
  firstCourseId: z.number().int().positive(),
  secondCourseId: z.union([z.number().int().positive(), z.null()]).optional(),
  thirdCourseId: z.union([z.number().int().positive(), z.null()]).optional(),
  preferredBranch: z.string().max(120).optional().default(''),
  statementOfPurpose: z.string().max(2000).optional().default(''),
});

app.post('/api/student/applications', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const parsed = createApplicationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required application fields accurately.' });
      return;
    }

    const d = parsed.data;
    const [courseRow] = await db.select().from(courses).where(eq(courses.id, d.firstCourseId)).limit(1);
    if (!courseRow) {
      res.status(400).json({ error: 'Selected first-preference course was not found.' });
      return;
    }

    const [sessionRow] = await db
      .select()
      .from(admissionSessions)
      .where(eq(admissionSessions.id, d.sessionId))
      .limit(1);
    if (!sessionRow) {
      res.status(400).json({ error: 'Selected admission session was not found.' });
      return;
    }

    const eligibility = evaluateCourseEligibility(courseRow, {
      percentage: d.class12Percentage ?? null,
      rank: d.examRank ?? null,
      entranceExam: d.entranceExam,
      category: d.category,
      domicileState: d.domicileState,
    });

    const appNo = await generateUniqueApplicationNumber();

    const [createdApp] = await db
      .insert(applications)
      .values({
        applicationNumber: appNo,
        userId: req.dbUser!.id,
        sessionId: d.sessionId,
        fullName: d.fullName,
        email: d.email,
        phone: d.phone,
        dateOfBirth: d.dateOfBirth,
        gender: d.gender,
        address: d.address,
        city: d.city,
        state: d.state,
        domicileState: d.domicileState,
        category: d.category,
        guardianName: d.guardianName,
        guardianPhone: d.guardianPhone,
        class10Board: d.class10Board,
        class10Year: d.class10Year ?? null,
        class10Percentage:
          d.class10Percentage !== undefined && d.class10Percentage !== null
            ? d.class10Percentage.toFixed(2)
            : null,
        class12Board: d.class12Board,
        class12Year: d.class12Year ?? null,
        class12Percentage:
          d.class12Percentage !== undefined && d.class12Percentage !== null
            ? d.class12Percentage.toFixed(2)
            : null,
        academicStream: d.academicStream,
        entranceExam: d.entranceExam,
        examRollNumber: d.examRollNumber,
        examScore: d.examScore,
        examRank: d.examRank ?? null,
        examYear: d.examYear ?? null,
        firstCourseId: d.firstCourseId,
        secondCourseId: d.secondCourseId ?? null,
        thirdCourseId: d.thirdCourseId ?? null,
        preferredBranch: d.preferredBranch,
        statementOfPurpose: d.statementOfPurpose,
        eligibilityStatus: eligibility.status,
        eligibilityNotes: eligibility.reasons.join(' '),
        status: 'submitted',
      })
      .returning();

    // Provision required & conditional document slots
    await db.insert(documents).values(
      DOCUMENT_SLOT_TEMPLATES.map((tpl) => ({
        applicationId: createdApp.id,
        userId: req.dbUser!.id,
        docType: tpl.docType,
        label: tpl.label,
        isRequired:
          tpl.requiredByDefault ||
          (tpl.docType === 'category_certificate' && d.category !== 'General') ||
          (tpl.docType === 'domicile_certificate' && courseRow.requiresDomicileForQuota),
        status: 'not_uploaded',
      })),
    );

    // Keep user profile synchronized with latest entered values
    await db
      .update(users)
      .set({
        fullName: d.fullName,
        phone: d.phone,
        dateOfBirth: d.dateOfBirth,
        gender: d.gender,
        address: d.address,
        city: d.city,
        state: d.state,
        domicileState: d.domicileState,
        category: d.category,
        guardianName: d.guardianName,
        guardianPhone: d.guardianPhone,
        class10Board: d.class10Board,
        class10Year: d.class10Year ?? null,
        class10Percentage:
          d.class10Percentage !== undefined && d.class10Percentage !== null
            ? d.class10Percentage.toFixed(2)
            : null,
        class12Board: d.class12Board,
        class12Year: d.class12Year ?? null,
        class12Percentage:
          d.class12Percentage !== undefined && d.class12Percentage !== null
            ? d.class12Percentage.toFixed(2)
            : null,
        academicStream: d.academicStream,
        entranceExam: d.entranceExam,
        examRollNumber: d.examRollNumber,
        examScore: d.examScore,
        examRank: d.examRank ?? null,
        examYear: d.examYear ?? null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.dbUser!.id));

    await logAudit(
      req,
      'APPLICATION_SUBMITTED',
      'application',
      appNo,
      `Submitted application for ${courseRow.name} (Eligibility: ${getStatusLabel(eligibility.status)}).`,
    );

    const [hydrated] = await hydrateApplications([createdApp]);
    res.status(201).json({ application: hydrated, eligibility });
  } catch (error) {
    console.error('Create application error:', error);
    res.status(500).json({ error: 'Unable to submit application right now.' });
  }
});

app.post('/api/student/applications/:id/confirm-admission', requireAuth, async (req: AuthRequest, res) => {
  try {
    const appId = Number(req.params['id']);
    if (!Number.isInteger(appId) || appId <= 0) {
      res.status(400).json({ error: 'Invalid application ID.' });
      return;
    }

    const [existing] = await db
      .select()
      .from(applications)
      .where(and(eq(applications.id, appId), eq(applications.userId, req.dbUser!.id)))
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    if (existing.status !== 'admitted') {
      res.status(400).json({ error: 'Admission can only be confirmed after an admission offer is issued.' });
      return;
    }

    const targetCourseId = existing.allocatedCourseId || existing.firstCourseId;
    const [courseRow] = await db.select().from(courses).where(eq(courses.id, targetCourseId)).limit(1);
    const dept = courseRow?.department || 'General';

    const [updated] = await db
      .update(applications)
      .set({
        status: 'confirmed',
        allocatedCourseId: targetCourseId,
        updatedAt: new Date(),
      })
      .where(eq(applications.id, appId))
      .returning();

    const existingTasks = await db
      .select({ value: count() })
      .from(onboardingTasks)
      .where(eq(onboardingTasks.applicationId, appId));

    if ((existingTasks[0]?.value ?? 0) === 0) {
      const templates = buildOnboardingChecklist(dept);
      await db.insert(onboardingTasks).values(
        templates.map((t, idx) => ({
          applicationId: appId,
          department: dept,
          category: t.category,
          title: t.title,
          description: t.description,
          dueLabel: t.dueLabel,
          sortOrder: idx + 1,
        })),
      );
    }

    await logAudit(
      req,
      'ADMISSION_CONFIRMED',
      'application',
      existing.applicationNumber,
      `Student confirmed admission offer for ${courseRow?.name || dept}.`,
    );

    const [hydrated] = await hydrateApplications([updated]);
    res.json({ application: hydrated });
  } catch (error) {
    console.error('Confirm admission error:', error);
    res.status(500).json({ error: 'Failed to confirm admission offer.' });
  }
});

const uploadDocumentSchema = z.object({
  fileName: z.string().min(1).max(180),
  mimeType: z.string().min(1).max(100),
  fileData: z.string().min(1),
});

app.post('/api/student/documents/:docId/upload', requireAuth, async (req: AuthRequest, res) => {
  try {
    const docId = Number(req.params['docId']);
    if (!Number.isInteger(docId) || docId <= 0) {
      res.status(400).json({ error: 'Invalid document ID.' });
      return;
    }

    const parsed = uploadDocumentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid file upload payload.' });
      return;
    }

    const [docRow] = await db.select().from(documents).where(eq(documents.id, docId)).limit(1);
    if (!docRow) {
      res.status(404).json({ error: 'Document slot not found.' });
      return;
    }
    if (docRow.userId !== req.dbUser!.id && req.dbUser!.role !== 'admin') {
      res.status(403).json({ error: 'You do not have permission to upload to this record.' });
      return;
    }

    const check = validateUploadedFile(parsed.data.mimeType, parsed.data.fileData);
    if (!check.valid) {
      res.status(400).json({ error: check.error });
      return;
    }

    const cleanBase64 = parsed.data.fileData.replace(/^data:[^;]+;base64,/, '').trim();
    const safeFileName = path.basename(parsed.data.fileName).replace(/[^a-zA-Z0-9._-]/g, '_');

    const [updated] = await db
      .update(documents)
      .set({
        fileName: safeFileName,
        mimeType: parsed.data.mimeType,
        fileSize: check.size ?? 0,
        fileData: cleanBase64,
        status: 'pending_verification',
        reviewReason: '',
        uploadedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(documents.id, docId))
      .returning({
        id: documents.id,
        applicationId: documents.applicationId,
        userId: documents.userId,
        docType: documents.docType,
        label: documents.label,
        isRequired: documents.isRequired,
        fileName: documents.fileName,
        mimeType: documents.mimeType,
        fileSize: documents.fileSize,
        status: documents.status,
        reviewReason: documents.reviewReason,
        reviewedBy: documents.reviewedBy,
        reviewedAt: documents.reviewedAt,
        uploadedAt: documents.uploadedAt,
        updatedAt: documents.updatedAt,
      });

    // If parent application was documents_pending, check if all required docs are now uploaded
    const siblingDocs = await db
      .select({ status: documents.status, isRequired: documents.isRequired })
      .from(documents)
      .where(eq(documents.applicationId, docRow.applicationId));
    const hasMissingOrRejected = siblingDocs.some(
      (s) =>
        s.isRequired &&
        ['not_uploaded', 'rejected', 'correction_required'].includes(s.status),
    );
    if (!hasMissingOrRejected) {
      await db
        .update(applications)
        .set({ status: 'under_review', updatedAt: new Date() })
        .where(
          and(
            eq(applications.id, docRow.applicationId),
            eq(applications.status, 'documents_pending'),
          ),
        );
    }

    await logAudit(
      req,
      'DOCUMENT_UPLOADED',
      'document',
      String(docId),
      `Uploaded ${docRow.label} (${safeFileName}).`,
    );

    res.json({ document: updated });
  } catch (error) {
    console.error('Document upload error:', error);
    res.status(500).json({ error: 'Unable to upload document. Please try again.' });
  }
});

app.patch('/api/student/onboarding/:taskId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const taskId = Number(req.params['taskId']);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      res.status(400).json({ error: 'Invalid onboarding task ID.' });
      return;
    }

    const isCompleted = Boolean(req.body?.isCompleted);
    const [taskRow] = await db
      .select()
      .from(onboardingTasks)
      .where(eq(onboardingTasks.id, taskId))
      .limit(1);

    if (!taskRow) {
      res.status(404).json({ error: 'Onboarding task not found.' });
      return;
    }

    const [parentApp] = await db
      .select()
      .from(applications)
      .where(eq(applications.id, taskRow.applicationId))
      .limit(1);

    if (!parentApp || (parentApp.userId !== req.dbUser!.id && req.dbUser!.role !== 'admin')) {
      res.status(403).json({ error: 'You do not have permission to update this checklist.' });
      return;
    }

    const [updatedTask] = await db
      .update(onboardingTasks)
      .set({
        isCompleted,
        completedAt: isCompleted ? new Date() : null,
      })
      .where(eq(onboardingTasks.id, taskId))
      .returning();

    // Update parent onboarding status automatically
    const allTasks = await db
      .select({ isCompleted: onboardingTasks.isCompleted })
      .from(onboardingTasks)
      .where(eq(onboardingTasks.applicationId, taskRow.applicationId));
    const completedCount = allTasks.filter((t) => t.isCompleted).length;
    let nextStatus = parentApp.status;
    if (['confirmed', 'onboarding_in_progress', 'onboarding_completed'].includes(parentApp.status)) {
      if (completedCount === allTasks.length && allTasks.length > 0) {
        nextStatus = 'onboarding_completed';
      } else if (completedCount > 0) {
        nextStatus = 'onboarding_in_progress';
      } else {
        nextStatus = 'confirmed';
      }
      if (nextStatus !== parentApp.status) {
        await db
          .update(applications)
          .set({ status: nextStatus, updatedAt: new Date() })
          .where(eq(applications.id, parentApp.id));
      }
    }

    res.json({ task: updatedTask, applicationStatus: nextStatus });
  } catch (error) {
    console.error('Update onboarding task error:', error);
    res.status(500).json({ error: 'Failed to update onboarding task.' });
  }
});

// ============================================================
// PROTECTED PRIVATE DOCUMENT DOWNLOAD
// ============================================================

app.get('/api/documents/:docId/file', requireAuth, async (req: AuthRequest, res) => {
  try {
    const docId = Number(req.params['docId']);
    if (!Number.isInteger(docId) || docId <= 0) {
      res.status(400).json({ error: 'Invalid document ID.' });
      return;
    }

    const [docRow] = await db.select().from(documents).where(eq(documents.id, docId)).limit(1);
    if (!docRow || !docRow.fileData) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    if (docRow.userId !== req.dbUser!.id && req.dbUser!.role !== 'admin') {
      res.status(403).json({ error: 'Access denied to this private document.' });
      return;
    }

    const safeMime = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'].includes(
      docRow.mimeType,
    )
      ? docRow.mimeType
      : 'application/octet-stream';

    const buffer = Buffer.from(docRow.fileData, 'base64');
    const safeFileName = path.basename(docRow.fileName || 'document').replace(/[^a-zA-Z0-9._-]/g, '_');

    res.setHeader('Content-Type', safeMime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
    res.setHeader(
      'Content-Disposition',
      req.query['download'] === '1'
        ? `attachment; filename="${safeFileName}"`
        : `inline; filename="${safeFileName}"`,
    );
    res.send(buffer);
  } catch (error) {
    console.error('Document download error:', error);
    res.status(500).json({ error: 'Unable to retrieve document.' });
  }
});

// ============================================================
// ADMIN PORTAL ROUTES
// ============================================================

app.get('/api/admin/dashboard', requireAuth, requireAdmin, async (_req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const [allApps, allDocs, allCourses, recentLogs] = await Promise.all([
      db.select().from(applications),
      db.select({ status: documents.status, isRequired: documents.isRequired }).from(documents),
      db.select().from(courses),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(8),
    ]);

    const stats = {
      totalApplications: allApps.length,
      approvedApplications: allApps.filter((a) =>
        ['admitted', 'confirmed', 'onboarding_in_progress', 'onboarding_completed'].includes(a.status),
      ).length,
      rejectedApplications: allApps.filter((a) => a.status === 'rejected').length,
      pendingApplications: allApps.filter((a) =>
        ['submitted', 'under_review', 'documents_pending', 'documents_verified', 'waitlisted'].includes(
          a.status,
        ),
      ).length,
      documentsAwaitingVerification: allDocs.filter((d) =>
        ['pending_verification', 'under_review'].includes(d.status),
      ).length,
      verifiedDocuments: allDocs.filter((d) => d.status === 'verified').length,
      correctionRequestedDocs: allDocs.filter((d) =>
        ['correction_required', 'rejected'].includes(d.status),
      ).length,
      confirmedAdmissions: allApps.filter((a) =>
        ['confirmed', 'onboarding_in_progress', 'onboarding_completed'].includes(a.status),
      ).length,
    };

    const statusBreakdown = allApps.reduce<Record<string, number>>((acc, appRow) => {
      acc[appRow.status] = (acc[appRow.status] || 0) + 1;
      return acc;
    }, {});

    const courseDemand = allCourses.map((c) => ({
      courseId: c.id,
      code: c.code,
      name: c.name,
      department: c.department,
      intakeCapacity: c.intakeCapacity,
      applications: allApps.filter((a) => a.firstCourseId === c.id).length,
      confirmed: allApps.filter(
        (a) =>
          (a.allocatedCourseId === c.id || (!a.allocatedCourseId && a.firstCourseId === c.id)) &&
          ['confirmed', 'onboarding_in_progress', 'onboarding_completed'].includes(a.status),
      ).length,
    }));

    res.json({ stats, statusBreakdown, courseDemand, recentLogs });
  } catch (error) {
    console.error('Admin dashboard error:', error);
    res.status(500).json({ error: 'Unable to load administrator dashboard statistics.' });
  }
});

app.get('/api/admin/applications', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const search = String(req.query['search'] || '').trim();
    const status = String(req.query['status'] || '').trim();
    const eligibility = String(req.query['eligibility'] || '').trim();
    const courseId = req.query['courseId'] ? Number(req.query['courseId']) : null;
    const page = Math.max(1, Number(req.query['page'] || 1));
    const pageSize = Math.min(50, Math.max(1, Number(req.query['pageSize'] || 10)));

    const conditions = [];
    if (search) {
      const pattern = `%${search}%`;
      conditions.push(
        or(
          ilike(applications.fullName, pattern),
          ilike(applications.email, pattern),
          ilike(applications.applicationNumber, pattern),
          ilike(applications.entranceExam, pattern),
        ),
      );
    }
    if (status && status !== 'all') {
      conditions.push(eq(applications.status, status));
    }
    if (eligibility && eligibility !== 'all') {
      conditions.push(eq(applications.eligibilityStatus, eligibility));
    }
    if (courseId && Number.isInteger(courseId) && courseId > 0) {
      conditions.push(eq(applications.firstCourseId, courseId));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [{ value: total }] = await db
      .select({ value: count() })
      .from(applications)
      .where(whereClause);

    const rows = await db
      .select()
      .from(applications)
      .where(whereClause)
      .orderBy(desc(applications.submittedAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    const hydrated = await hydrateApplications(rows);

    res.json({
      applications: hydrated,
      pagination: {
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    });
  } catch (error) {
    console.error('Admin applications list error:', error);
    res.status(500).json({ error: 'Unable to load applications list.' });
  }
});

app.get('/api/admin/applications/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const appId = Number(req.params['id']);
    if (!Number.isInteger(appId) || appId <= 0) {
      res.status(400).json({ error: 'Invalid application ID.' });
      return;
    }

    const [row] = await db.select().from(applications).where(eq(applications.id, appId)).limit(1);
    if (!row) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }

    const [hydrated] = await hydrateApplications([row]);
    const logs = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.entityId, row.applicationNumber))
      .orderBy(desc(auditLogs.createdAt))
      .limit(15);

    res.json({ application: hydrated, auditLogs: logs });
  } catch (error) {
    console.error('Admin single application error:', error);
    res.status(500).json({ error: 'Unable to load application details.' });
  }
});

const updateApplicationStatusSchema = z.object({
  status: z.enum([
    'submitted',
    'under_review',
    'documents_pending',
    'documents_verified',
    'admitted',
    'waitlisted',
    'rejected',
    'confirmed',
    'onboarding_in_progress',
    'onboarding_completed',
  ]),
  allocatedCourseId: z.union([z.number().int().positive(), z.null()]).optional(),
  decisionReason: z.string().max(1000).optional(),
  adminNotes: z.string().max(2000).optional(),
});

app.patch('/api/admin/applications/:id/status', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const appId = Number(req.params['id']);
    if (!Number.isInteger(appId) || appId <= 0) {
      res.status(400).json({ error: 'Invalid application ID.' });
      return;
    }

    const parsed = updateApplicationStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid status update payload.' });
      return;
    }

    const [existing] = await db.select().from(applications).where(eq(applications.id, appId)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }

    const nextAllocatedCourseId =
      parsed.data.allocatedCourseId !== undefined
        ? parsed.data.allocatedCourseId
        : ['admitted', 'confirmed', 'onboarding_in_progress', 'onboarding_completed'].includes(
              parsed.data.status,
            )
          ? existing.allocatedCourseId || existing.firstCourseId
          : existing.allocatedCourseId;

    const [updated] = await db
      .update(applications)
      .set({
        status: parsed.data.status,
        allocatedCourseId: nextAllocatedCourseId,
        decisionReason: parsed.data.decisionReason ?? existing.decisionReason,
        adminNotes: parsed.data.adminNotes ?? existing.adminNotes,
        updatedAt: new Date(),
      })
      .where(eq(applications.id, appId))
      .returning();

    // Auto-create onboarding checklist when moved to confirmed/onboarding
    if (['confirmed', 'onboarding_in_progress', 'onboarding_completed'].includes(parsed.data.status)) {
      const [{ value: taskCount }] = await db
        .select({ value: count() })
        .from(onboardingTasks)
        .where(eq(onboardingTasks.applicationId, appId));
      if (taskCount === 0) {
        const targetId = nextAllocatedCourseId || existing.firstCourseId;
        const [courseRow] = await db.select().from(courses).where(eq(courses.id, targetId)).limit(1);
        const dept = courseRow?.department || 'General';
        const templates = buildOnboardingChecklist(dept);
        await db.insert(onboardingTasks).values(
          templates.map((t, idx) => ({
            applicationId: appId,
            department: dept,
            category: t.category,
            title: t.title,
            description: t.description,
            dueLabel: t.dueLabel,
            sortOrder: idx + 1,
          })),
        );
      }
    }

    await logAudit(
      req,
      `STATUS_${parsed.data.status.toUpperCase()}`,
      'application',
      existing.applicationNumber,
      `Changed status from ${getStatusLabel(existing.status)} to ${getStatusLabel(parsed.data.status)}.${parsed.data.decisionReason ? ` Note: ${parsed.data.decisionReason}` : ''}`,
    );

    const [hydrated] = await hydrateApplications([updated]);
    res.json({ application: hydrated });
  } catch (error) {
    console.error('Update application status error:', error);
    res.status(500).json({ error: 'Unable to update application status.' });
  }
});

app.get('/api/admin/documents', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const status = String(req.query['status'] || '').trim();
    const allDocs = await db
      .select({
        id: documents.id,
        applicationId: documents.applicationId,
        userId: documents.userId,
        docType: documents.docType,
        label: documents.label,
        isRequired: documents.isRequired,
        fileName: documents.fileName,
        mimeType: documents.mimeType,
        fileSize: documents.fileSize,
        status: documents.status,
        reviewReason: documents.reviewReason,
        reviewedBy: documents.reviewedBy,
        reviewedAt: documents.reviewedAt,
        uploadedAt: documents.uploadedAt,
        applicationNumber: applications.applicationNumber,
        applicantName: applications.fullName,
        applicantEmail: applications.email,
      })
      .from(documents)
      .innerJoin(applications, eq(documents.applicationId, applications.id))
      .where(
        status && status !== 'all'
          ? eq(documents.status, status)
          : undefined,
      )
      .orderBy(desc(documents.updatedAt));

    res.json({ documents: allDocs });
  } catch (error) {
    console.error('Admin documents queue error:', error);
    res.status(500).json({ error: 'Unable to load document verification queue.' });
  }
});

const reviewDocumentSchema = z.object({
  status: z.enum(['under_review', 'verified', 'rejected', 'correction_required']),
  reviewReason: z.string().max(600).optional().default(''),
});

app.patch('/api/admin/documents/:docId/review', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const docId = Number(req.params['docId']);
    if (!Number.isInteger(docId) || docId <= 0) {
      res.status(400).json({ error: 'Invalid document ID.' });
      return;
    }

    const parsed = reviewDocumentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid review payload.' });
      return;
    }

    if (
      ['rejected', 'correction_required'].includes(parsed.data.status) &&
      !parsed.data.reviewReason.trim()
    ) {
      res.status(400).json({
        error: 'Please provide a reason when requesting corrections or rejecting a document.',
      });
      return;
    }

    const [docRow] = await db.select().from(documents).where(eq(documents.id, docId)).limit(1);
    if (!docRow) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const [updated] = await db
      .update(documents)
      .set({
        status: parsed.data.status,
        reviewReason: parsed.data.reviewReason.trim(),
        reviewedBy: req.dbUser!.fullName || req.dbUser!.email,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(documents.id, docId))
      .returning({
        id: documents.id,
        applicationId: documents.applicationId,
        userId: documents.userId,
        docType: documents.docType,
        label: documents.label,
        isRequired: documents.isRequired,
        fileName: documents.fileName,
        mimeType: documents.mimeType,
        fileSize: documents.fileSize,
        status: documents.status,
        reviewReason: documents.reviewReason,
        reviewedBy: documents.reviewedBy,
        reviewedAt: documents.reviewedAt,
        uploadedAt: documents.uploadedAt,
      });

    // Update parent application document state automatically if appropriate
    const [parentApp] = await db
      .select()
      .from(applications)
      .where(eq(applications.id, docRow.applicationId))
      .limit(1);
    if (parentApp) {
      const siblingDocs = await db
        .select({ status: documents.status, isRequired: documents.isRequired })
        .from(documents)
        .where(eq(documents.applicationId, docRow.applicationId));
      const requiredDocs = siblingDocs.filter((d) => d.isRequired);

      if (
        ['rejected', 'correction_required'].includes(parsed.data.status) &&
        ['submitted', 'under_review', 'documents_verified'].includes(parentApp.status)
      ) {
        await db
          .update(applications)
          .set({ status: 'documents_pending', updatedAt: new Date() })
          .where(eq(applications.id, parentApp.id));
      } else if (
        requiredDocs.length > 0 &&
        requiredDocs.every((d) => d.status === 'verified') &&
        ['submitted', 'under_review', 'documents_pending'].includes(parentApp.status)
      ) {
        await db
          .update(applications)
          .set({ status: 'documents_verified', updatedAt: new Date() })
          .where(eq(applications.id, parentApp.id));
      }

      await logAudit(
        req,
        `DOC_${parsed.data.status.toUpperCase()}`,
        'application',
        parentApp.applicationNumber,
        `${docRow.label} marked as ${getStatusLabel(parsed.data.status)}.${parsed.data.reviewReason ? ` Reason: ${parsed.data.reviewReason}` : ''}`,
      );
    }

    res.json({ document: updated });
  } catch (error) {
    console.error('Review document error:', error);
    res.status(500).json({ error: 'Unable to record document review.' });
  }
});

// Courses CRUD
app.get('/api/admin/courses', requireAuth, requireAdmin, async (_req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const rows = await db.select().from(courses).orderBy(courses.department, courses.name);
    res.json({ courses: rows });
  } catch (error) {
    console.error('Admin courses fetch error:', error);
    res.status(500).json({ error: 'Unable to load courses.' });
  }
});

const courseSchema = z.object({
  code: z.string().min(2).max(24),
  name: z.string().min(3).max(160),
  department: z.string().min(2).max(120),
  degreeLevel: z.string().min(2).max(40).default('Undergraduate'),
  durationYears: z.number().int().min(1).max(6).default(4),
  intakeCapacity: z.number().int().min(1).max(2000).default(120),
  tuitionPerYear: z.number().int().min(0).max(10000000).default(240000),
  minPercentage: z.number().min(0).max(100).default(60),
  maxRank: z.number().int().min(1).max(2000000).default(50000),
  acceptedExams: z.string().min(2).max(300).default('JEE,CUET,Boards Percentage,College Entrance'),
  reservedCategoryRelaxation: z.number().min(0).max(20).default(5),
  requiresDomicileForQuota: z.boolean().default(false),
  description: z.string().max(1000).default(''),
  branches: z.string().max(300).default('Core Track'),
  isActive: z.boolean().default(true),
});

app.post('/api/admin/courses', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const parsed = courseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid course fields.' });
      return;
    }
    const d = parsed.data;
    const [created] = await db
      .insert(courses)
      .values({
        code: d.code.trim().toUpperCase(),
        name: d.name.trim(),
        department: d.department.trim(),
        degreeLevel: d.degreeLevel,
        durationYears: d.durationYears,
        intakeCapacity: d.intakeCapacity,
        tuitionPerYear: d.tuitionPerYear,
        minPercentage: d.minPercentage.toFixed(2),
        maxRank: d.maxRank,
        acceptedExams: d.acceptedExams,
        reservedCategoryRelaxation: d.reservedCategoryRelaxation.toFixed(2),
        requiresDomicileForQuota: d.requiresDomicileForQuota,
        description: d.description,
        branches: d.branches,
        isActive: d.isActive,
      })
      .returning();

    await logAudit(req, 'COURSE_CREATED', 'course', created.code, `Added course ${created.name}.`);
    res.status(201).json({ course: created });
  } catch (error) {
    console.error('Create course error:', error);
    res.status(500).json({ error: 'Unable to create course. Ensure the course code is unique.' });
  }
});

app.patch('/api/admin/courses/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid course ID.' });
      return;
    }
    const parsed = courseSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid course update payload.' });
      return;
    }
    const d = parsed.data;
    const [existing] = await db.select().from(courses).where(eq(courses.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }

    const [updated] = await db
      .update(courses)
      .set({
        name: d.name ?? existing.name,
        department: d.department ?? existing.department,
        degreeLevel: d.degreeLevel ?? existing.degreeLevel,
        durationYears: d.durationYears ?? existing.durationYears,
        intakeCapacity: d.intakeCapacity ?? existing.intakeCapacity,
        tuitionPerYear: d.tuitionPerYear ?? existing.tuitionPerYear,
        minPercentage:
          d.minPercentage !== undefined ? d.minPercentage.toFixed(2) : existing.minPercentage,
        maxRank: d.maxRank ?? existing.maxRank,
        acceptedExams: d.acceptedExams ?? existing.acceptedExams,
        reservedCategoryRelaxation:
          d.reservedCategoryRelaxation !== undefined
            ? d.reservedCategoryRelaxation.toFixed(2)
            : existing.reservedCategoryRelaxation,
        requiresDomicileForQuota: d.requiresDomicileForQuota ?? existing.requiresDomicileForQuota,
        description: d.description ?? existing.description,
        branches: d.branches ?? existing.branches,
        isActive: d.isActive ?? existing.isActive,
      })
      .where(eq(courses.id, id))
      .returning();

    await logAudit(req, 'COURSE_UPDATED', 'course', updated.code, `Updated rules for ${updated.name}.`);
    res.json({ course: updated });
  } catch (error) {
    console.error('Update course error:', error);
    res.status(500).json({ error: 'Unable to update course.' });
  }
});

// Sessions CRUD
app.get('/api/admin/sessions', requireAuth, requireAdmin, async (_req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const rows = await db.select().from(admissionSessions).orderBy(desc(admissionSessions.createdAt));
    res.json({ sessions: rows });
  } catch (error) {
    console.error('Admin sessions fetch error:', error);
    res.status(500).json({ error: 'Unable to load admission sessions.' });
  }
});

const sessionSchema = z.object({
  name: z.string().min(3).max(120),
  code: z.string().min(2).max(24),
  startDate: z.string().min(4).max(30),
  endDate: z.string().min(4).max(30),
  status: z.enum(['active', 'upcoming', 'closed']).default('active'),
  description: z.string().max(500).default(''),
});

app.post('/api/admin/sessions', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const parsed = sessionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid session fields.' });
      return;
    }
    const [created] = await db
      .insert(admissionSessions)
      .values({
        name: parsed.data.name,
        code: parsed.data.code.toUpperCase(),
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        status: parsed.data.status,
        description: parsed.data.description,
      })
      .returning();
    await logAudit(req, 'SESSION_CREATED', 'admission_session', created.code, `Created session ${created.name}.`);
    res.status(201).json({ session: created });
  } catch (error) {
    console.error('Create session error:', error);
    res.status(500).json({ error: 'Unable to create admission session.' });
  }
});

// Announcements CRUD
app.get('/api/admin/announcements', requireAuth, requireAdmin, async (_req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const rows = await db
      .select()
      .from(announcements)
      .orderBy(desc(announcements.isPinned), desc(announcements.createdAt));
    res.json({ announcements: rows });
  } catch (error) {
    console.error('Admin announcements fetch error:', error);
    res.status(500).json({ error: 'Unable to load announcements.' });
  }
});

const announcementSchema = z.object({
  title: z.string().min(3).max(160),
  category: z.enum(['Orientation', 'Event', 'Announcement', 'Deadline', 'Academic']).default('Announcement'),
  content: z.string().min(5).max(2000),
  eventDate: z.string().max(40).optional().default(''),
  eventTime: z.string().max(60).optional().default(''),
  venue: z.string().max(160).optional().default(''),
  targetAudience: z.string().max(120).optional().default('All Applicants'),
  isPinned: z.boolean().optional().default(false),
});

app.post('/api/admin/announcements', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const parsed = announcementSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete the announcement title and message.' });
      return;
    }
    const [created] = await db
      .insert(announcements)
      .values({
        ...parsed.data,
        createdBy: req.dbUser!.fullName || req.dbUser!.email,
      })
      .returning();

    await logAudit(
      req,
      'ANNOUNCEMENT_PUBLISHED',
      'announcement',
      String(created.id),
      `Published ${created.category}: ${created.title}.`,
    );
    res.status(201).json({ announcement: created });
  } catch (error) {
    console.error('Create announcement error:', error);
    res.status(500).json({ error: 'Unable to publish announcement.' });
  }
});

app.delete('/api/admin/announcements/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid announcement ID.' });
      return;
    }
    await db.delete(announcements).where(eq(announcements.id, id));
    await logAudit(req, 'ANNOUNCEMENT_DELETED', 'announcement', String(id), 'Removed announcement.');
    res.json({ success: true });
  } catch (error) {
    console.error('Delete announcement error:', error);
    res.status(500).json({ error: 'Unable to delete announcement.' });
  }
});

app.get('/api/admin/audit-logs', requireAuth, requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(100);
    res.json({ logs: rows });
  } catch (error) {
    console.error('Audit logs error:', error);
    res.status(500).json({ error: 'Unable to load audit logs.' });
  }
});

app.get('/api/admin/reports/csv', requireAuth, requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const [allApps, allCourses] = await Promise.all([
      db.select().from(applications).orderBy(desc(applications.submittedAt)),
      db.select().from(courses),
    ]);
    const courseMap = new Map(allCourses.map((c) => [c.id, c.name]));

    const header = [
      'Application ID',
      'Full Name',
      'Email',
      'Phone',
      'Category',
      'Domicile State',
      'Class 12 %',
      'Entrance Exam',
      'Exam Rank',
      'First Preference',
      'Allocated Program',
      'Eligibility Status',
      'Application Status',
      'Decision Reason',
      'Submitted Date',
    ].join(',');

    const lines = allApps.map((a) =>
      [
        a.applicationNumber,
        a.fullName,
        a.email,
        a.phone,
        a.category,
        a.domicileState,
        a.class12Percentage ?? '',
        a.entranceExam,
        a.examRank ?? '',
        courseMap.get(a.firstCourseId) ?? '',
        a.allocatedCourseId ? courseMap.get(a.allocatedCourseId) ?? '' : '',
        getStatusLabel(a.eligibilityStatus),
        getStatusLabel(a.status),
        a.decisionReason,
        a.submittedAt.toISOString().split('T')[0],
      ]
        .map(csvEscape)
        .join(','),
    );

    const csv = [header, ...lines].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="onboardedu_admissions_report.csv"');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(csv);
  } catch (error) {
    console.error('CSV export error:', error);
    res.status(500).json({ error: 'Unable to generate CSV report.' });
  }
});

// ============================================================
// AI ADMISSIONS & REVIEW ASSISTANT
// ============================================================

const aiAssistantSchema = z.object({
  mode: z.enum(['student', 'admin_review']).default('student'),
  question: z.string().min(2).max(1000),
  applicationId: z.number().int().positive().optional(),
});

app.post('/api/ai/assistant', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const parsed = aiAssistantSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a clear question.' });
      return;
    }

    const { mode, question, applicationId } = parsed.data;
    if (mode === 'admin_review' && req.dbUser!.role !== 'admin') {
      res.status(403).json({ error: 'Administrator access required for review summaries.' });
      return;
    }

    const allCourses = await db.select().from(courses).where(eq(courses.isActive, true));
    let contextSummary = `Active Degree Programs:\n${allCourses
      .map(
        (c) =>
          `- ${c.name} (${c.code}): min ${c.minPercentage}%, max rank ${c.maxRank}, exams: ${c.acceptedExams}, reserved relaxation: ${c.reservedCategoryRelaxation}%`,
      )
      .join('\n')}`;

    if (applicationId) {
      const [appRow] = await db
        .select()
        .from(applications)
        .where(eq(applications.id, applicationId))
        .limit(1);

      if (appRow && (appRow.userId === req.dbUser!.id || req.dbUser!.role === 'admin')) {
        const docs = await db
          .select({ label: documents.label, status: documents.status, isRequired: documents.isRequired, reviewReason: documents.reviewReason })
          .from(documents)
          .where(eq(documents.applicationId, appRow.id));
        const courseMap = new Map(allCourses.map((c) => [c.id, c.name]));

        contextSummary += `\n\nApplication Record (${appRow.applicationNumber}):
- Applicant: ${appRow.fullName}
- Category: ${appRow.category} | Domicile: ${appRow.domicileState || 'Not provided'}
- Class 10: ${appRow.class10Percentage || 'N/A'}% | Class 12: ${appRow.class12Percentage || 'N/A'}%
- Exam: ${appRow.entranceExam || 'N/A'} | Score: ${appRow.examScore || 'N/A'} | Rank: ${appRow.examRank ?? 'N/A'}
- First Choice: ${courseMap.get(appRow.firstCourseId) || 'N/A'} (${appRow.preferredBranch || 'General'})
- Eligibility Status: ${getStatusLabel(appRow.eligibilityStatus)} (${appRow.eligibilityNotes})
- Current Workflow Status: ${getStatusLabel(appRow.status)}
- Documents:\n${docs
          .map(
            (d) =>
              `  * ${d.label}${d.isRequired ? ' (Required)' : ' (Optional)'}: ${getStatusLabel(d.status)}${d.reviewReason ? ` — ${d.reviewReason}` : ''}`,
          )
          .join('\n')}`;
      }
    }

    const reply = await generateAdmissionsGuidance({ mode, question, contextSummary });
    res.json({ reply });
  } catch (error) {
    console.error('AI assistant error:', error);
    const msg =
      error instanceof Error ? error.message : 'AI assistant is currently unavailable.';
    res.status(502).json({ error: msg });
  }
});

// ============================================================
// STATIC ASSETS & VITE MIDDLEWARE
// ============================================================

async function startServer() {
  if (process.env['NODE_ENV'] === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API endpoint not found.' });
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OnboardEdu server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
