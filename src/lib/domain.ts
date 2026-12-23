export type UserRole = 'student' | 'admin';

export type EligibilityStatus =
  | 'eligible'
  | 'not_eligible'
  | 'more_info_required'
  | 'manual_review_required';

export type ApplicationStatus =
  | 'submitted'
  | 'under_review'
  | 'documents_pending'
  | 'documents_verified'
  | 'admitted'
  | 'waitlisted'
  | 'rejected'
  | 'confirmed'
  | 'onboarding_in_progress'
  | 'onboarding_completed';

export type DocumentStatus =
  | 'not_uploaded'
  | 'pending_verification'
  | 'under_review'
  | 'verified'
  | 'rejected'
  | 'correction_required';

export type DocumentType =
  | 'class_10_marksheet'
  | 'class_12_marksheet'
  | 'entrance_scorecard'
  | 'transfer_certificate'
  | 'migration_certificate'
  | 'character_certificate'
  | 'category_certificate'
  | 'domicile_certificate'
  | 'photograph'
  | 'signature';

export interface CourseRecord {
  id: number;
  code: string;
  name: string;
  department: string;
  degreeLevel: string;
  durationYears: number;
  intakeCapacity: number;
  tuitionPerYear: number;
  minPercentage: string | number;
  maxRank: number;
  acceptedExams: string;
  reservedCategoryRelaxation: string | number;
  requiresDomicileForQuota: boolean;
  description: string;
  branches: string;
  isActive: boolean;
}

export interface SessionRecord {
  id: number;
  name: string;
  code: string;
  startDate: string;
  endDate: string;
  status: string;
  description: string;
}

export interface AnnouncementRecord {
  id: number;
  title: string;
  category: string;
  content: string;
  eventDate: string;
  eventTime: string;
  venue: string;
  targetAudience: string;
  isPinned: boolean;
  createdBy: string;
  createdAt: string;
}

export interface DocumentSlotTemplate {
  docType: DocumentType;
  label: string;
  requiredByDefault: boolean;
  hint: string;
}

export const DOCUMENT_SLOT_TEMPLATES: DocumentSlotTemplate[] = [
  {
    docType: 'class_10_marksheet',
    label: 'Class 10 Marksheet',
    requiredByDefault: true,
    hint: 'Official board certificate showing date of birth and marks',
  },
  {
    docType: 'class_12_marksheet',
    label: 'Class 12 Marksheet',
    requiredByDefault: true,
    hint: 'Final higher secondary transcript or provisional marksheet',
  },
  {
    docType: 'entrance_scorecard',
    label: 'Entrance Exam Scorecard',
    requiredByDefault: true,
    hint: 'Official scorecard showing roll number, score, and rank',
  },
  {
    docType: 'transfer_certificate',
    label: 'Transfer Certificate (TC)',
    requiredByDefault: true,
    hint: 'Issued by the previous school or college',
  },
  {
    docType: 'migration_certificate',
    label: 'Migration Certificate',
    requiredByDefault: true,
    hint: 'Required for applicants from external boards or universities',
  },
  {
    docType: 'character_certificate',
    label: 'Character Certificate',
    requiredByDefault: true,
    hint: 'Issued by the last attended institution',
  },
  {
    docType: 'category_certificate',
    label: 'Category Certificate',
    requiredByDefault: false,
    hint: 'Required if applying under OBC, SC, ST, or EWS category',
  },
  {
    docType: 'domicile_certificate',
    label: 'Domicile Certificate',
    requiredByDefault: false,
    hint: 'Required if claiming home-state quota eligibility',
  },
  {
    docType: 'photograph',
    label: 'Passport Photograph',
    requiredByDefault: true,
    hint: 'Recent color portrait photo (JPG/PNG, clear background)',
  },
  {
    docType: 'signature',
    label: 'Applicant Signature',
    requiredByDefault: true,
    hint: 'Clear dark-ink signature on white paper (JPG/PNG)',
  },
];

export const CATEGORIES = ['General', 'OBC', 'SC', 'ST', 'EWS'] as const;

export const ENTRANCE_EXAMS = [
  'JEE',
  'CUET',
  'Boards Percentage',
  'College Entrance',
] as const;

export const ACCEPTED_EXAMS_DEFAULT = ENTRANCE_EXAMS.join(',');

export const JOURNEY_STAGES: { key: ApplicationStatus; label: string; description: string }[] = [
  { key: 'submitted', label: 'Application submitted', description: 'Unique ID issued and logged' },
  { key: 'under_review', label: 'Under review', description: 'Admissions team reviewing record' },
  { key: 'documents_pending', label: 'Documents pending', description: 'Awaiting upload or corrections' },
  { key: 'documents_verified', label: 'Documents verified', description: 'Required files approved' },
  { key: 'admitted', label: 'Admission decision', description: 'Offer or decision recorded' },
  { key: 'confirmed', label: 'Admission confirmed', description: 'Seat accepted by applicant' },
  { key: 'onboarding_in_progress', label: 'Onboarding active', description: 'Checklist tasks underway' },
  { key: 'onboarding_completed', label: 'Onboarding complete', description: 'Ready for classes' },
];

export function getStatusLabel(status: string): string {
  const map: Record<string, string> = {
    submitted: 'Submitted',
    under_review: 'Under review',
    documents_pending: 'Documents pending',
    documents_verified: 'Documents verified',
    admitted: 'Admission offered',
    waitlisted: 'Waitlisted',
    rejected: 'Rejected',
    confirmed: 'Admission confirmed',
    onboarding_in_progress: 'Onboarding in progress',
    onboarding_completed: 'Onboarding completed',
    eligible: 'Eligible',
    not_eligible: 'Not eligible',
    more_info_required: 'More information required',
    manual_review_required: 'Manual review required',
    not_uploaded: 'Not uploaded',
    pending_verification: 'Pending verification',
    verified: 'Verified',
    correction_required: 'Correction required',
  };
  return map[status] || status.replace(/_/g, ' ');
}

export function getStatusTone(status: string): 'positive' | 'warning' | 'danger' | 'info' | 'neutral' {
  switch (status) {
    case 'verified':
    case 'eligible':
    case 'admitted':
    case 'confirmed':
    case 'onboarding_completed':
      return 'positive';
    case 'under_review':
    case 'pending_verification':
    case 'documents_pending':
    case 'correction_required':
    case 'more_info_required':
    case 'manual_review_required':
    case 'waitlisted':
      return 'warning';
    case 'rejected':
    case 'not_eligible':
      return 'danger';
    case 'submitted':
    case 'documents_verified':
    case 'onboarding_in_progress':
      return 'info';
    default:
      return 'neutral';
  }
}

export function getJourneyIndex(status: string): number {
  switch (status) {
    case 'submitted':
      return 0;
    case 'under_review':
      return 1;
    case 'documents_pending':
      return 2;
    case 'documents_verified':
      return 3;
    case 'admitted':
    case 'waitlisted':
    case 'rejected':
      return 4;
    case 'confirmed':
      return 5;
    case 'onboarding_in_progress':
      return 6;
    case 'onboarding_completed':
      return 7;
    default:
      return 0;
  }
}

export function getNextActionText(status: string, missingDocCount = 0): string {
  switch (status) {
    case 'submitted':
      return missingDocCount > 0
        ? `Upload ${missingDocCount} remaining required document${missingDocCount === 1 ? '' : 's'} to accelerate review.`
        : 'All initial details received. Admissions officers will begin reviewing your application.';
    case 'under_review':
      return 'Your application is actively being reviewed by the admissions committee.';
    case 'documents_pending':
      return 'Please upload missing documents or resubmit items marked for correction.';
    case 'documents_verified':
      return 'Your academic documents are verified. Final admission decision is pending.';
    case 'admitted':
      return 'Congratulations! Review your admission offer and confirm your seat to unlock onboarding.';
    case 'waitlisted':
      return 'You are currently on the waitlist. Watch Announcements for next round seat allocations.';
    case 'rejected':
      return 'Application was not selected for this intake. Check eligibility for alternate programs.';
    case 'confirmed':
      return 'Your seat is confirmed! Start completing your personalized onboarding checklist.';
    case 'onboarding_in_progress':
      return 'Complete the remaining orientation and IT setup tasks before classes begin.';
    case 'onboarding_completed':
      return 'You are fully onboarded and ready for the upcoming academic session.';
    default:
      return 'Review your dashboard for the latest updates.';
  }
}

export interface EligibilityInput {
  percentage: number | null;
  rank: number | null;
  entranceExam: string;
  category: string;
  domicileState?: string;
}

export interface EligibilityResult {
  courseId: number;
  courseCode: string;
  courseName: string;
  department: string;
  status: EligibilityStatus;
  statusLabel: string;
  effectiveMinPercentage: number;
  effectiveMaxRank: number;
  reasons: string[];
  disclaimer: string;
}

export function evaluateCourseEligibility(
  course: CourseRecord,
  input: EligibilityInput,
): EligibilityResult {
  const minPct = Number(course.minPercentage);
  const relaxation = Number(course.reservedCategoryRelaxation || 0);
  const isReserved = ['OBC', 'SC', 'ST', 'EWS'].includes(input.category);
  const effectiveMinPercentage = isReserved ? Math.max(45, minPct - relaxation) : minPct;
  const effectiveMaxRank = isReserved
    ? Math.round(course.maxRank * 1.25)
    : course.maxRank;

  const acceptedExams = course.acceptedExams
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean);

  const reasons: string[] = [];
  const disclaimer = 'Eligibility does not guarantee admission. Final selection depends on seat availability and document verification.';

  const hasPercentage = typeof input.percentage === 'number' && !Number.isNaN(input.percentage) && input.percentage > 0;
  const hasRank = typeof input.rank === 'number' && !Number.isNaN(input.rank) && input.rank > 0;
  const hasExam = Boolean(input.entranceExam && input.entranceExam.trim());

  if (!hasPercentage || !hasExam) {
    if (!hasPercentage) reasons.push('Class 12 / qualifying percentage is required to verify cutoff.');
    if (!hasExam) reasons.push('Entrance examination selection is required.');
    return {
      courseId: course.id,
      courseCode: course.code,
      courseName: course.name,
      department: course.department,
      status: 'more_info_required',
      statusLabel: 'More information required',
      effectiveMinPercentage,
      effectiveMaxRank,
      reasons,
      disclaimer,
    };
  }

  const examMatched = acceptedExams.some(
    (e) => e.toLowerCase() === input.entranceExam.trim().toLowerCase(),
  );

  if (!examMatched) {
    reasons.push(
      `Entered exam (${input.entranceExam}) is not in the standard list (${acceptedExams.join(', ')}). Committee equivalency check needed.`,
    );
    return {
      courseId: course.id,
      courseCode: course.code,
      courseName: course.name,
      department: course.department,
      status: 'manual_review_required',
      statusLabel: 'Manual review required',
      effectiveMinPercentage,
      effectiveMaxRank,
      reasons,
      disclaimer,
    };
  }

  if (input.percentage! < effectiveMinPercentage) {
    reasons.push(
      `Qualifying percentage (${input.percentage!.toFixed(1)}%) is below the ${effectiveMinPercentage.toFixed(1)}% cutoff${isReserved ? ` (includes ${relaxation}% ${input.category} relaxation)` : ''}.`,
    );
    return {
      courseId: course.id,
      courseCode: course.code,
      courseName: course.name,
      department: course.department,
      status: 'not_eligible',
      statusLabel: 'Not eligible',
      effectiveMinPercentage,
      effectiveMaxRank,
      reasons,
      disclaimer,
    };
  }

  if (!hasRank) {
    if (input.entranceExam.trim().toLowerCase() === 'boards percentage') {
      reasons.push(`Meets ${effectiveMinPercentage.toFixed(1)}% qualifying boards percentage cutoff for merit-based consideration.`);
      return {
        courseId: course.id,
        courseCode: course.code,
        courseName: course.name,
        department: course.department,
        status: 'eligible',
        statusLabel: 'Eligible',
        effectiveMinPercentage,
        effectiveMaxRank,
        reasons,
        disclaimer,
      };
    }
    reasons.push(`Meets ${effectiveMinPercentage.toFixed(1)}% qualifying marks criterion.`);
    reasons.push('Entrance rank not provided; admissions team will verify score percentile manually.');
    return {
      courseId: course.id,
      courseCode: course.code,
      courseName: course.name,
      department: course.department,
      status: 'manual_review_required',
      statusLabel: 'Manual review required',
      effectiveMinPercentage,
      effectiveMaxRank,
      reasons,
      disclaimer,
    };
  }

  if (input.rank! > effectiveMaxRank) {
    if (input.rank! <= Math.round(effectiveMaxRank * 1.15)) {
      reasons.push(
        `Qualifying percentage (${input.percentage!.toFixed(1)}%) meets cutoff.`,
      );
      reasons.push(
        `Entrance rank (${input.rank!.toLocaleString()}) is near the ${effectiveMaxRank.toLocaleString()} threshold and qualifies for manual committee review.`,
      );
      return {
        courseId: course.id,
        courseCode: course.code,
        courseName: course.name,
        department: course.department,
        status: 'manual_review_required',
        statusLabel: 'Manual review required',
        effectiveMinPercentage,
        effectiveMaxRank,
        reasons,
        disclaimer,
      };
    }

    reasons.push(
      `Entrance rank (${input.rank!.toLocaleString()}) exceeds the maximum eligible rank (${effectiveMaxRank.toLocaleString()}) for ${course.name}.`,
    );
    return {
      courseId: course.id,
      courseCode: course.code,
      courseName: course.name,
      department: course.department,
      status: 'not_eligible',
      statusLabel: 'Not eligible',
      effectiveMinPercentage,
      effectiveMaxRank,
      reasons,
      disclaimer,
    };
  }

  reasons.push(
    `Qualifying percentage (${input.percentage!.toFixed(1)}%) meets the ${effectiveMinPercentage.toFixed(1)}% threshold.`,
  );
  reasons.push(
    `Entrance rank (${input.rank!.toLocaleString()}) is within the ${effectiveMaxRank.toLocaleString()} limit for ${input.entranceExam}.`,
  );
  if (isReserved) {
    reasons.push(`Applied ${input.category} category guidelines.`);
  }
  if (course.requiresDomicileForQuota && !input.domicileState) {
    reasons.push('Add domicile state in your application if claiming home-state quota.');
  }

  return {
    courseId: course.id,
    courseCode: course.code,
    courseName: course.name,
    department: course.department,
    status: 'eligible',
    statusLabel: 'Eligible',
    effectiveMinPercentage,
    effectiveMaxRank,
    reasons,
    disclaimer,
  };
}

export interface OnboardingTemplate {
  category: string;
  title: string;
  description: string;
  dueLabel: string;
}

export function buildOnboardingChecklist(department: string): OnboardingTemplate[] {
  const base: OnboardingTemplate[] = [
    {
      category: 'Identity & Docs',
      title: 'Confirm original document submission slot',
      description: 'Bring original Class 10/12 marksheets, TC, and migration certificate to the Registrar desk for physical inspection.',
      dueLabel: 'Week 1',
    },
    {
      category: 'Identity & Docs',
      title: 'Complete student ID card photo & blood group form',
      description: 'Submit emergency contact details and approve your digital ID card portrait.',
      dueLabel: 'Before Orientation',
    },
    {
      category: 'IT & Access',
      title: 'Activate institutional email & LMS account',
      description: 'Set up your university email, two-factor authentication, and learning portal access.',
      dueLabel: 'Before Orientation',
    },
    {
      category: 'Campus & Housing',
      title: 'Confirm hostel, transport, or commuter pass',
      description: 'Select on-campus residence hall preferences or register for the campus shuttle.',
      dueLabel: '10 Days Prior',
    },
    {
      category: 'Academics',
      title: 'Acknowledge academic integrity & fee receipt',
      description: 'Review the student handbook, attendance guidelines, and confirm first-semester fee clearance.',
      dueLabel: 'Before Classes Start',
    },
    {
      category: 'Orientation',
      title: 'Attend campus-wide welcome orientation',
      description: 'Main auditorium keynote covering campus resources, library access, and student clubs.',
      dueLabel: 'Orientation Day',
    },
  ];

  const lowerDept = department.toLowerCase();
  base.push(
    {
      category: 'IT & Access',
      title: 'Join department Git & lab compute workspace',
      description: 'Request access to engineering labs, licensed CAD/simulation suites, and student compute resources.',
      dueLabel: 'Week 1 of Classes',
    },
    {
      category: 'Academics',
      title: lowerDept.includes('robotics') || lowerDept.includes('core')
        ? 'Complete workshop & laboratory safety briefing'
        : 'Complete engineering lab & computing induction',
      description: 'Mandatory briefing before entering electronics, robotics, mechanical, chemical, or computing labs.',
      dueLabel: 'First Lab Session',
    },
  );

  return base;
}

export function formatCurrencyINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateShort(dateStr: string | Date | null | undefined): string {
  if (!dateStr) return '—';
  const d = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function csvEscape(value: unknown): string {
  const str = String(value ?? '');
  const trimmed = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(trimmed)) {
    return `"${trimmed.replace(/"/g, '""')}"`;
  }
  return trimmed;
}
