import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const databaseUrl = (process.env['DATABASE_URL'] || '')
      .trim()
      .replace(/^['"]|['"]$/g, '');

    if (databaseUrl) {
      const isLocal =
        databaseUrl.includes('localhost') ||
        databaseUrl.includes('127.0.0.1');
      global._postgresPool = new Pool({
        connectionString: databaseUrl,
        ssl: isLocal ? false : { rejectUnauthorized: false },
        max: 10,
        connectionTimeoutMillis: 15000,
      });
    } else {
      global._postgresPool = new Pool({
        host: process.env['SQL_HOST'],
        user: process.env['SQL_USER'],
        password: process.env['SQL_PASSWORD'],
        database: process.env['SQL_DB_NAME'],
        max: 10,
        connectionTimeoutMillis: 15000,
      });
    }

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });

let schemaInitPromise: Promise<void> | null = null;

export async function ensureDatabaseSchema(): Promise<void> {
  const databaseUrl = (process.env['DATABASE_URL'] || '')
    .trim()
    .replace(/^['"]|['"]$/g, '');
  if (!databaseUrl) return;

  if (!schemaInitPromise) {
    schemaInitPromise = (async () => {
      const client = await pool.connect();
      try {
        await client.query(`
          CREATE TABLE IF NOT EXISTS public.users (
            id SERIAL PRIMARY KEY,
            uid TEXT NOT NULL UNIQUE,
            email TEXT NOT NULL,
            full_name TEXT NOT NULL DEFAULT '',
            role TEXT NOT NULL DEFAULT 'student',
            phone TEXT NOT NULL DEFAULT '',
            avatar_url TEXT NOT NULL DEFAULT '',
            date_of_birth TEXT NOT NULL DEFAULT '',
            gender TEXT NOT NULL DEFAULT '',
            address TEXT NOT NULL DEFAULT '',
            city TEXT NOT NULL DEFAULT '',
            state TEXT NOT NULL DEFAULT '',
            domicile_state TEXT NOT NULL DEFAULT '',
            category TEXT NOT NULL DEFAULT 'General',
            guardian_name TEXT NOT NULL DEFAULT '',
            guardian_phone TEXT NOT NULL DEFAULT '',
            class10_board TEXT NOT NULL DEFAULT '',
            class10_year INTEGER,
            class10_percentage NUMERIC(5, 2),
            class12_board TEXT NOT NULL DEFAULT '',
            class12_year INTEGER,
            class12_percentage NUMERIC(5, 2),
            academic_stream TEXT NOT NULL DEFAULT '',
            entrance_exam TEXT NOT NULL DEFAULT '',
            exam_roll_number TEXT NOT NULL DEFAULT '',
            exam_score TEXT NOT NULL DEFAULT '',
            exam_rank INTEGER,
            exam_year INTEGER,
            created_at TIMESTAMP NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMP NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS public.admission_sessions (
            id SERIAL PRIMARY KEY,
            name TEXT NOT NULL,
            code TEXT NOT NULL UNIQUE,
            start_date TEXT NOT NULL,
            end_date TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'active',
            description TEXT NOT NULL DEFAULT '',
            created_at TIMESTAMP NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS public.courses (
            id SERIAL PRIMARY KEY,
            code TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            department TEXT NOT NULL,
            degree_level TEXT NOT NULL DEFAULT 'Undergraduate',
            duration_years INTEGER NOT NULL DEFAULT 4,
            intake_capacity INTEGER NOT NULL DEFAULT 120,
            tuition_per_year INTEGER NOT NULL DEFAULT 240000,
            min_percentage NUMERIC(5, 2) NOT NULL DEFAULT 60.00,
            max_rank INTEGER NOT NULL DEFAULT 50000,
            accepted_exams TEXT NOT NULL DEFAULT 'JEE,CUET,Boards Percentage,College Entrance',
            reserved_category_relaxation NUMERIC(4, 2) NOT NULL DEFAULT 5.00,
            requires_domicile_for_quota BOOLEAN NOT NULL DEFAULT FALSE,
            description TEXT NOT NULL DEFAULT '',
            branches TEXT NOT NULL DEFAULT 'Core Track',
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            created_at TIMESTAMP NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS public.applications (
            id SERIAL PRIMARY KEY,
            application_number TEXT NOT NULL UNIQUE,
            user_id INTEGER NOT NULL REFERENCES public.users(id),
            session_id INTEGER NOT NULL REFERENCES public.admission_sessions(id),
            full_name TEXT NOT NULL,
            email TEXT NOT NULL,
            phone TEXT NOT NULL,
            date_of_birth TEXT NOT NULL DEFAULT '',
            gender TEXT NOT NULL DEFAULT '',
            address TEXT NOT NULL DEFAULT '',
            city TEXT NOT NULL DEFAULT '',
            state TEXT NOT NULL DEFAULT '',
            domicile_state TEXT NOT NULL DEFAULT '',
            category TEXT NOT NULL DEFAULT 'General',
            guardian_name TEXT NOT NULL DEFAULT '',
            guardian_phone TEXT NOT NULL DEFAULT '',
            class10_board TEXT NOT NULL DEFAULT '',
            class10_year INTEGER,
            class10_percentage NUMERIC(5, 2),
            class12_board TEXT NOT NULL DEFAULT '',
            class12_year INTEGER,
            class12_percentage NUMERIC(5, 2),
            academic_stream TEXT NOT NULL DEFAULT '',
            entrance_exam TEXT NOT NULL DEFAULT '',
            exam_roll_number TEXT NOT NULL DEFAULT '',
            exam_score TEXT NOT NULL DEFAULT '',
            exam_rank INTEGER,
            exam_year INTEGER,
            first_course_id INTEGER NOT NULL REFERENCES public.courses(id),
            second_course_id INTEGER REFERENCES public.courses(id),
            third_course_id INTEGER REFERENCES public.courses(id),
            allocated_course_id INTEGER REFERENCES public.courses(id),
            preferred_branch TEXT NOT NULL DEFAULT '',
            statement_of_purpose TEXT NOT NULL DEFAULT '',
            eligibility_status TEXT NOT NULL DEFAULT 'more_info_required',
            eligibility_notes TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'submitted',
            decision_reason TEXT NOT NULL DEFAULT '',
            admin_notes TEXT NOT NULL DEFAULT '',
            submitted_at TIMESTAMP NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMP NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS public.documents (
            id SERIAL PRIMARY KEY,
            application_id INTEGER NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES public.users(id),
            doc_type TEXT NOT NULL,
            label TEXT NOT NULL,
            is_required BOOLEAN NOT NULL DEFAULT TRUE,
            file_name TEXT NOT NULL DEFAULT '',
            mime_type TEXT NOT NULL DEFAULT '',
            file_size INTEGER NOT NULL DEFAULT 0,
            file_data TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'not_uploaded',
            review_reason TEXT NOT NULL DEFAULT '',
            reviewed_by TEXT NOT NULL DEFAULT '',
            reviewed_at TIMESTAMP,
            uploaded_at TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS public.onboarding_tasks (
            id SERIAL PRIMARY KEY,
            application_id INTEGER NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
            department TEXT NOT NULL DEFAULT 'General',
            category TEXT NOT NULL DEFAULT 'Orientation',
            title TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            due_label TEXT NOT NULL DEFAULT 'Before Orientation',
            is_completed BOOLEAN NOT NULL DEFAULT FALSE,
            completed_at TIMESTAMP,
            sort_order INTEGER NOT NULL DEFAULT 1
          );

          CREATE TABLE IF NOT EXISTS public.announcements (
            id SERIAL PRIMARY KEY,
            title TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'Announcement',
            content TEXT NOT NULL,
            event_date TEXT NOT NULL DEFAULT '',
            event_time TEXT NOT NULL DEFAULT '',
            venue TEXT NOT NULL DEFAULT '',
            target_audience TEXT NOT NULL DEFAULT 'All Applicants',
            is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
            created_by TEXT NOT NULL DEFAULT 'Admissions Office',
            created_at TIMESTAMP NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMP NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS public.audit_logs (
            id SERIAL PRIMARY KEY,
            actor_uid TEXT NOT NULL,
            actor_email TEXT NOT NULL,
            actor_role TEXT NOT NULL,
            action TEXT NOT NULL,
            entity_type TEXT NOT NULL,
            entity_id TEXT NOT NULL,
            details TEXT NOT NULL DEFAULT '',
            created_at TIMESTAMP NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS public.admin_credentials (
            id SERIAL PRIMARY KEY,
            user_id TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            password_salt TEXT NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMP NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS public.student_credentials (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            password_salt TEXT NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMP NOT NULL DEFAULT NOW()
          );
        `);

        try {
          await client.query(`
            ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
            ALTER TABLE public.admission_sessions ENABLE ROW LEVEL SECURITY;
            ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
            ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
            ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
            ALTER TABLE public.onboarding_tasks ENABLE ROW LEVEL SECURITY;
            ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
            ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
            ALTER TABLE public.admin_credentials ENABLE ROW LEVEL SECURITY;
            ALTER TABLE public.student_credentials ENABLE ROW LEVEL SECURITY;
          `);
        } catch (rlsErr) {
          console.warn('RLS enable skipped:', rlsErr);
        }
      } finally {
        client.release();
      }
    })().catch((err) => {
      schemaInitPromise = null;
      throw err;
    });
  }

  await schemaInitPromise;
}

