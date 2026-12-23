import {
  boolean,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull().default(''),
  role: text('role').notNull().default('student'), // 'student' | 'admin'
  phone: text('phone').notNull().default(''),
  avatarUrl: text('avatar_url').notNull().default(''),
  dateOfBirth: text('date_of_birth').notNull().default(''),
  gender: text('gender').notNull().default(''),
  address: text('address').notNull().default(''),
  city: text('city').notNull().default(''),
  state: text('state').notNull().default(''),
  domicileState: text('domicile_state').notNull().default(''),
  category: text('category').notNull().default('General'),
  guardianName: text('guardian_name').notNull().default(''),
  guardianPhone: text('guardian_phone').notNull().default(''),
  class10Board: text('class10_board').notNull().default(''),
  class10Year: integer('class10_year'),
  class10Percentage: numeric('class10_percentage', { precision: 5, scale: 2 }),
  class12Board: text('class12_board').notNull().default(''),
  class12Year: integer('class12_year'),
  class12Percentage: numeric('class12_percentage', { precision: 5, scale: 2 }),
  academicStream: text('academic_stream').notNull().default(''),
  entranceExam: text('entrance_exam').notNull().default(''),
  examRollNumber: text('exam_roll_number').notNull().default(''),
  examScore: text('exam_score').notNull().default(''),
  examRank: integer('exam_rank'),
  examYear: integer('exam_year'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const admissionSessions = pgTable('admission_sessions', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  code: text('code').notNull().unique(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  status: text('status').notNull().default('active'), // 'active' | 'upcoming' | 'closed'
  description: text('description').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const courses = pgTable('courses', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  department: text('department').notNull(),
  degreeLevel: text('degree_level').notNull().default('Undergraduate'),
  durationYears: integer('duration_years').notNull().default(4),
  intakeCapacity: integer('intake_capacity').notNull().default(120),
  tuitionPerYear: integer('tuition_per_year').notNull().default(240000),
  minPercentage: numeric('min_percentage', { precision: 5, scale: 2 }).notNull().default('60.00'),
  maxRank: integer('max_rank').notNull().default(50000),
  acceptedExams: text('accepted_exams').notNull().default('JEE,CUET,Boards Percentage,College Entrance'),
  reservedCategoryRelaxation: numeric('reserved_category_relaxation', { precision: 4, scale: 2 })
    .notNull()
    .default('5.00'),
  requiresDomicileForQuota: boolean('requires_domicile_for_quota').notNull().default(false),
  description: text('description').notNull().default(''),
  branches: text('branches').notNull().default('Core Track'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const applications = pgTable('applications', {
  id: serial('id').primaryKey(),
  applicationNumber: text('application_number').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  sessionId: integer('session_id')
    .references(() => admissionSessions.id)
    .notNull(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  dateOfBirth: text('date_of_birth').notNull().default(''),
  gender: text('gender').notNull().default(''),
  address: text('address').notNull().default(''),
  city: text('city').notNull().default(''),
  state: text('state').notNull().default(''),
  domicileState: text('domicile_state').notNull().default(''),
  category: text('category').notNull().default('General'),
  guardianName: text('guardian_name').notNull().default(''),
  guardianPhone: text('guardian_phone').notNull().default(''),
  class10Board: text('class10_board').notNull().default(''),
  class10Year: integer('class10_year'),
  class10Percentage: numeric('class10_percentage', { precision: 5, scale: 2 }),
  class12Board: text('class12_board').notNull().default(''),
  class12Year: integer('class12_year'),
  class12Percentage: numeric('class12_percentage', { precision: 5, scale: 2 }),
  academicStream: text('academic_stream').notNull().default(''),
  entranceExam: text('entrance_exam').notNull().default(''),
  examRollNumber: text('exam_roll_number').notNull().default(''),
  examScore: text('exam_score').notNull().default(''),
  examRank: integer('exam_rank'),
  examYear: integer('exam_year'),
  firstCourseId: integer('first_course_id')
    .references(() => courses.id)
    .notNull(),
  secondCourseId: integer('second_course_id').references(() => courses.id),
  thirdCourseId: integer('third_course_id').references(() => courses.id),
  allocatedCourseId: integer('allocated_course_id').references(() => courses.id),
  preferredBranch: text('preferred_branch').notNull().default(''),
  statementOfPurpose: text('statement_of_purpose').notNull().default(''),
  eligibilityStatus: text('eligibility_status').notNull().default('more_info_required'), // 'eligible' | 'not_eligible' | 'more_info_required' | 'manual_review_required'
  eligibilityNotes: text('eligibility_notes').notNull().default(''),
  status: text('status').notNull().default('submitted'),
  // 'submitted' | 'under_review' | 'documents_pending' | 'documents_verified' | 'admitted' | 'rejected' | 'waitlisted' | 'confirmed' | 'onboarding_in_progress' | 'onboarding_completed'
  decisionReason: text('decision_reason').notNull().default(''),
  adminNotes: text('admin_notes').notNull().default(''),
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const documents = pgTable('documents', {
  id: serial('id').primaryKey(),
  applicationId: integer('application_id')
    .references(() => applications.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  docType: text('doc_type').notNull(),
  label: text('label').notNull(),
  isRequired: boolean('is_required').notNull().default(true),
  fileName: text('file_name').notNull().default(''),
  mimeType: text('mime_type').notNull().default(''),
  fileSize: integer('file_size').notNull().default(0),
  fileData: text('file_data').notNull().default(''), // base64 stored securely in DB (max 2MB)
  status: text('status').notNull().default('not_uploaded'),
  // 'not_uploaded' | 'pending_verification' | 'under_review' | 'verified' | 'rejected' | 'correction_required'
  reviewReason: text('review_reason').notNull().default(''),
  reviewedBy: text('reviewed_by').notNull().default(''),
  reviewedAt: timestamp('reviewed_at'),
  uploadedAt: timestamp('uploaded_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const onboardingTasks = pgTable('onboarding_tasks', {
  id: serial('id').primaryKey(),
  applicationId: integer('application_id')
    .references(() => applications.id, { onDelete: 'cascade' })
    .notNull(),
  department: text('department').notNull().default('General'),
  category: text('category').notNull().default('Orientation'),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  dueLabel: text('due_label').notNull().default('Before Orientation'),
  isCompleted: boolean('is_completed').notNull().default(false),
  completedAt: timestamp('completed_at'),
  sortOrder: integer('sort_order').notNull().default(1),
});

export const announcements = pgTable('announcements', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull().default('Announcement'), // 'Orientation' | 'Event' | 'Announcement' | 'Deadline' | 'Academic'
  content: text('content').notNull(),
  eventDate: text('event_date').notNull().default(''),
  eventTime: text('event_time').notNull().default(''),
  venue: text('venue').notNull().default(''),
  targetAudience: text('target_audience').notNull().default('All Applicants'),
  isPinned: boolean('is_pinned').notNull().default(false),
  createdBy: text('created_by').notNull().default('Admissions Office'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorUid: text('actor_uid').notNull(),
  actorEmail: text('actor_email').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  details: text('details').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const adminCredentials = pgTable('admin_credentials', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  passwordSalt: text('password_salt').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const studentCredentials = pgTable('student_credentials', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  passwordSalt: text('password_salt').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
