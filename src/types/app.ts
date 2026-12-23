import type {
  AnnouncementRecord,
  CourseRecord,
  SessionRecord,
  UserRole,
} from '../lib/domain.ts';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  phone: string;
  avatarUrl: string;
  dateOfBirth: string;
  gender: string;
  address: string;
  city: string;
  state: string;
  domicileState: string;
  category: string;
  guardianName: string;
  guardianPhone: string;
  class10Board: string;
  class10Year: number | null;
  class10Percentage: string | null;
  class12Board: string;
  class12Year: number | null;
  class12Percentage: string | null;
  academicStream: string;
  entranceExam: string;
  examRollNumber: string;
  examScore: string;
  examRank: number | null;
  examYear: number | null;
}

export interface DocumentItem {
  id: number;
  applicationId: number;
  userId: number;
  docType: string;
  label: string;
  isRequired: boolean;
  fileName: string;
  mimeType: string;
  fileSize: number;
  status: string;
  reviewReason: string;
  reviewedBy: string;
  reviewedAt: string | null;
  uploadedAt: string | null;
  updatedAt?: string;
  applicationNumber?: string;
  applicantName?: string;
  applicantEmail?: string;
}

export interface OnboardingTaskItem {
  id: number;
  applicationId: number;
  department: string;
  category: string;
  title: string;
  description: string;
  dueLabel: string;
  isCompleted: boolean;
  completedAt: string | null;
  sortOrder: number;
}

export interface ApplicationItem {
  id: number;
  applicationNumber: string;
  userId: number;
  sessionId: number;
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  address: string;
  city: string;
  state: string;
  domicileState: string;
  category: string;
  guardianName: string;
  guardianPhone: string;
  class10Board: string;
  class10Year: number | null;
  class10Percentage: string | null;
  class12Board: string;
  class12Year: number | null;
  class12Percentage: string | null;
  academicStream: string;
  entranceExam: string;
  examRollNumber: string;
  examScore: string;
  examRank: number | null;
  examYear: number | null;
  firstCourseId: number;
  secondCourseId: number | null;
  thirdCourseId: number | null;
  allocatedCourseId: number | null;
  preferredBranch: string;
  statementOfPurpose: string;
  eligibilityStatus: string;
  eligibilityNotes: string;
  status: string;
  decisionReason: string;
  adminNotes: string;
  submittedAt: string;
  updatedAt: string;
  session: SessionRecord | null;
  firstCourse: CourseRecord | null;
  secondCourse: CourseRecord | null;
  thirdCourse: CourseRecord | null;
  allocatedCourse: CourseRecord | null;
  documents: DocumentItem[];
  onboardingTasks: OnboardingTaskItem[];
}

export interface AuditLogItem {
  id: number;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface PublicOverview {
  sessions: SessionRecord[];
  courses: CourseRecord[];
  announcements: AnnouncementRecord[];
  stats: {
    activePrograms: number;
    totalSeats: number;
    applicationsProcessed: number;
  };
}
