import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Bot,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileCheck2,
  History,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  formatBytes,
  formatCurrencyINR,
  formatDateShort,
  getStatusLabel,
  type AnnouncementRecord,
  type CourseRecord,
  type SessionRecord,
} from '../lib/domain.ts';
import { StatusText } from './StatusText.tsx';
import { DocumentPreviewModal } from './DocumentPreviewModal.tsx';
import type {
  ApplicationItem,
  AuditLogItem,
  DocumentItem,
  UserProfile,
} from '../types/app.ts';

type AdminTab = 'dashboard' | 'applications' | 'documents' | 'courses' | 'announcements' | 'audit';

interface AdminPortalProps {
  user: UserProfile;
  onSignOut: () => void;
  onGoHome: () => void;
  onCatalogUpdated: () => void;
}

const DEAN_AVATAR = '/src/assets/images/avatar_dean_1797936305500.jpg';

export function AdminPortal({
  user,
  onSignOut,
  onGoHome,
  onCatalogUpdated,
}: AdminPortalProps) {
  const [activeTab, setActiveTabState] = useState<AdminTab>('dashboard');
  const [tabHistory, setTabHistory] = useState<AdminTab[]>([]);
  const setActiveTab = (next: AdminTab) => {
    setActiveTabState((prev) => {
      if (prev === next) return prev;
      setTabHistory((h) => [...h, prev]);
      return next;
    });
  };
  const handleGoBack = () => {
    if (selectedApp) {
      setSelectedApp(null);
      return;
    }
    if (tabHistory.length > 0) {
      const previous = tabHistory[tabHistory.length - 1];
      setTabHistory((h) => h.slice(0, -1));
      setActiveTabState(previous);
    } else {
      onGoHome();
    }
  };
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);

  // Dashboard
  const [dashStats, setDashStats] = useState<{
    stats: Record<string, number>;
    statusBreakdown: Record<string, number>;
    courseDemand: {
      courseId: number;
      code: string;
      name: string;
      department: string;
      intakeCapacity: number;
      applications: number;
      confirmed: number;
    }[];
    recentLogs: AuditLogItem[];
  } | null>(null);

  // Applications list & filters
  const [apps, setApps] = useState<ApplicationItem[]>([]);
  const [appsTotal, setAppsTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [eligibilityFilter, setEligibilityFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState('');
  const [loadingApps, setLoadingApps] = useState(false);

  // Selected application drawer
  const [selectedApp, setSelectedApp] = useState<ApplicationItem | null>(null);
  const [decisionReason, setDecisionReason] = useState('');
  const [allocatedCourseId, setAllocatedCourseId] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [aiSummary, setAiSummary] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  // Document Queue
  const [docQueue, setDocQueue] = useState<DocumentItem[]>([]);
  const [docStatusFilter, setDocStatusFilter] = useState('pending_verification');
  const [reviewReasons, setReviewReasons] = useState<Record<number, string>>({});
  const [reviewingDocId, setReviewingDocId] = useState<number | null>(null);

  // Courses & Sessions
  const [coursesList, setCoursesList] = useState<CourseRecord[]>([]);
  const [sessionsList, setSessionsList] = useState<SessionRecord[]>([]);
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [courseForm, setCourseForm] = useState({
    code: '',
    name: '',
    department: 'Department of Computer Science & IT',
    degreeLevel: 'B.Tech',
    durationYears: 4,
    intakeCapacity: 120,
    tuitionPerYear: 240000,
    minPercentage: 70,
    maxRank: 30000,
    acceptedExams: 'JEE,CUET,Boards Percentage,College Entrance',
    reservedCategoryRelaxation: 5,
    branches: 'Core Track',
    description: '',
  });
  const [sessionForm, setSessionForm] = useState({
    name: '',
    code: '',
    startDate: '2028-01-15',
    endDate: '2028-06-30',
    status: 'upcoming',
  });

  // Announcements
  const [announcementsList, setAnnouncementsList] = useState<AnnouncementRecord[]>([]);
  const [annForm, setAnnForm] = useState({
    title: '',
    category: 'Announcement',
    content: '',
    eventDate: '',
    eventTime: '',
    venue: '',
    targetAudience: 'All Applicants',
    isPinned: false,
  });

  // Audit
  const [auditLogsList, setAuditLogsList] = useState<AuditLogItem[]>([]);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner((prev) => (prev?.text === text ? null : prev)), 5000);
  };

  const loadDashboard = useCallback(async () => {
    try {
      const res = await authFetch('/api/admin/dashboard');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load dashboard.');
      setDashStats(data);
    } catch (err: unknown) {
      showNotice('error', err instanceof Error ? err.message : 'Dashboard failed to load.');
    }
  }, []);

  const loadApplications = useCallback(async () => {
    setLoadingApps(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: '8',
      });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (eligibilityFilter !== 'all') params.set('eligibility', eligibilityFilter);
      if (courseFilter) params.set('courseId', courseFilter);

      const res = await authFetch(`/api/admin/applications?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load applications.');
      setApps(data.applications || []);
      setAppsTotal(data.pagination?.total || 0);
      setTotalPages(data.pagination?.totalPages || 1);
    } catch (err: unknown) {
      showNotice('error', err instanceof Error ? err.message : 'Applications load error.');
    } finally {
      setLoadingApps(false);
    }
  }, [page, search, statusFilter, eligibilityFilter, courseFilter]);

  const loadDocuments = useCallback(async () => {
    try {
      const params = docStatusFilter !== 'all' ? `?status=${docStatusFilter}` : '';
      const res = await authFetch(`/api/admin/documents${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load documents.');
      setDocQueue(data.documents || []);
    } catch (err: unknown) {
      showNotice('error', err instanceof Error ? err.message : 'Document queue error.');
    }
  }, [docStatusFilter]);

  const loadCatalog = useCallback(async () => {
    try {
      const [cRes, sRes] = await Promise.all([
        authFetch('/api/admin/courses'),
        authFetch('/api/admin/sessions'),
      ]);
      const cData = await cRes.json();
      const sData = await sRes.json();
      setCoursesList(cData.courses || []);
      setSessionsList(sData.sessions || []);
    } catch {
      showNotice('error', 'Unable to load programs and sessions.');
    }
  }, []);

  const loadAnnouncements = useCallback(async () => {
    try {
      const res = await authFetch('/api/admin/announcements');
      const data = await res.json();
      setAnnouncementsList(data.announcements || []);
    } catch {
      showNotice('error', 'Unable to load announcements.');
    }
  }, []);

  const loadAudit = useCallback(async () => {
    try {
      const res = await authFetch('/api/admin/audit-logs');
      const data = await res.json();
      setAuditLogsList(data.logs || []);
    } catch {
      showNotice('error', 'Unable to load audit logs.');
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    loadCatalog();
  }, [loadDashboard, loadCatalog]);

  useEffect(() => {
    if (activeTab === 'applications') loadApplications();
    if (activeTab === 'documents') loadDocuments();
    if (activeTab === 'courses') loadCatalog();
    if (activeTab === 'announcements') loadAnnouncements();
    if (activeTab === 'audit') loadAudit();
  }, [activeTab, loadApplications, loadDocuments, loadCatalog, loadAnnouncements, loadAudit]);

  const openApplicationDetail = (app: ApplicationItem) => {
    setSelectedApp(app);
    setDecisionReason(app.decisionReason || '');
    setAllocatedCourseId(String(app.allocatedCourseId || app.firstCourseId));
    setAiSummary('');
  };

  const handleUpdateAppStatus = async (status: string) => {
    if (!selectedApp) return;
    setUpdatingStatus(true);
    try {
      const res = await authFetch(`/api/admin/applications/${selectedApp.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          decisionReason,
          allocatedCourseId: allocatedCourseId ? Number(allocatedCourseId) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Status update failed.');
      setSelectedApp(data.application);
      await Promise.all([loadApplications(), loadDashboard()]);
      showNotice(
        'success',
        `${selectedApp.applicationNumber} updated to ${getStatusLabel(status)}.`,
      );
    } catch (err: unknown) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to update application.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleReviewDocument = async (
    docId: number,
    status: 'verified' | 'under_review' | 'correction_required' | 'rejected',
    reasonOverride?: string,
  ) => {
    const reason = (reasonOverride ?? reviewReasons[docId] ?? '').trim();
    if (['rejected', 'correction_required'].includes(status) && !reason) {
      showNotice('error', 'Please enter a short reason before requesting corrections or rejecting.');
      return;
    }

    setReviewingDocId(docId);
    try {
      const res = await authFetch(`/api/admin/documents/${docId}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reviewReason: reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save review.');

      if (selectedApp) {
        const refreshed = await authFetch(`/api/admin/applications/${selectedApp.id}`);
        const refData = await refreshed.json();
        if (refreshed.ok) setSelectedApp(refData.application);
      }
      await Promise.all([loadDocuments(), loadDashboard()]);
      if (activeTab === 'applications') await loadApplications();
      showNotice('success', `Document marked as ${getStatusLabel(status)}.`);
    } catch (err: unknown) {
      showNotice('error', err instanceof Error ? err.message : 'Document review failed.');
    } finally {
      setReviewingDocId(null);
    }
  };

  const handleGenerateAiSummary = async () => {
    if (!selectedApp) return;
    setAiLoading(true);
    try {
      const res = await authFetch('/api/ai/assistant', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'admin_review',
          applicationId: selectedApp.id,
          question:
            'Provide an objective admissions committee summary covering academic strength, eligibility status, document readiness, and a recommended next action.',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI summary unavailable.');
      setAiSummary(data.reply);
    } catch (err: unknown) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to generate AI review.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleDownloadCsv = async () => {
    try {
      const res = await authFetch('/api/admin/reports/csv');
      if (!res.ok) throw new Error('Report export failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'onboardedu_admissions_report.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showNotice('success', 'Admissions CSV report downloaded.');
    } catch {
      showNotice('error', 'Unable to download report.');
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/admin/courses', {
        method: 'POST',
        body: JSON.stringify({
          ...courseForm,
          durationYears: Number(courseForm.durationYears),
          intakeCapacity: Number(courseForm.intakeCapacity),
          tuitionPerYear: Number(courseForm.tuitionPerYear),
          minPercentage: Number(courseForm.minPercentage),
          maxRank: Number(courseForm.maxRank),
          reservedCategoryRelaxation: Number(courseForm.reservedCategoryRelaxation),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create course.');
      setShowCourseForm(false);
      setCourseForm({ ...courseForm, code: '', name: '', description: '' });
      await loadCatalog();
      onCatalogUpdated();
      showNotice('success', `Course ${data.course.name} added.`);
    } catch (err: unknown) {
      showNotice('error', err instanceof Error ? err.message : 'Course creation failed.');
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/admin/sessions', {
        method: 'POST',
        body: JSON.stringify(sessionForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create session.');
      setSessionForm({ ...sessionForm, name: '', code: '' });
      await loadCatalog();
      onCatalogUpdated();
      showNotice('success', `Session ${data.session.name} created.`);
    } catch (err: unknown) {
      showNotice('error', err instanceof Error ? err.message : 'Session creation failed.');
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/admin/announcements', {
        method: 'POST',
        body: JSON.stringify(annForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to publish notice.');
      setAnnForm({
        title: '',
        category: 'Announcement',
        content: '',
        eventDate: '',
        eventTime: '',
        venue: '',
        targetAudience: 'All Applicants',
        isPinned: false,
      });
      await loadAnnouncements();
      onCatalogUpdated();
      showNotice('success', `Published: ${data.announcement.title}`);
    } catch (err: unknown) {
      showNotice('error', err instanceof Error ? err.message : 'Announcement publish failed.');
    }
  };

  const handleDeleteAnnouncement = async (id: number) => {
    try {
      const res = await authFetch(`/api/admin/announcements/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed.');
      await loadAnnouncements();
      onCatalogUpdated();
      showNotice('success', 'Announcement removed.');
    } catch {
      showNotice('error', 'Unable to remove announcement.');
    }
  };

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'applications', label: 'Applications', icon: Users },
    { id: 'documents', label: 'Verification Queue', icon: FileCheck2 },
    { id: 'courses', label: 'Programs & Sessions', icon: BookOpen },
    { id: 'announcements', label: 'Events & Notices', icon: Bell },
    { id: 'audit', label: 'Audit Log', icon: History },
  ];

  const tabTitles: Record<AdminTab, string> = {
    dashboard: 'Admissions Overview',
    applications: 'Student Applications',
    documents: 'Document Verification Queue',
    courses: 'Programs, Cutoffs & Sessions',
    announcements: 'Events & Announcements',
    audit: 'Administrative Audit Log',
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F2FAFF] via-[#E5F4FE] to-[#D7EEFD] flex">
      {/* Sidebar — Layered Light Sky Blue Admissions Console */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-gradient-to-b from-[#DCF0FE] via-[#CBE8FD] to-[#B7DFFC] text-[#0C4A6E] border-r border-[#93D2FA]">
        <div className="h-16 px-5 flex items-center border-b border-[#9AD2FA]/75">
          <button
            type="button"
            onClick={onGoHome}
            className="font-display text-2xl font-semibold tracking-tight text-[#0C4A6E] cursor-pointer"
          >
            OnboardEdu
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-sm transition-colors cursor-pointer ${
                  active
                    ? 'bg-white/92 text-[#0284C7] border border-[#7CC7F7] shadow-sm'
                    : 'text-[#1E4D6E] hover:bg-white/55 hover:text-[#0C4A6E] border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#9AD2FA]/75 space-y-2">
          <div className="px-3 py-2 flex items-center gap-2.5">
            <img
              src={DEAN_AVATAR}
              alt="Admissions Director"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-[#7CC7F7] shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0C4A6E] truncate">{user.fullName || 'Admissions Admin'}</p>
              <p className="text-[11px] text-[#2E5E7E] truncate">Administrator</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#1E4D6E] hover:bg-white/55 hover:text-[#0C4A6E] rounded-sm transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#0EA5E9]/35 backdrop-blur-[1px]" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-64 bg-gradient-to-b from-[#DCF0FE] via-[#CBE8FD] to-[#B7DFFC] text-[#0C4A6E] border-r border-[#93D2FA] flex flex-col h-full z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#9AD2FA]/75">
              <span className="font-display text-2xl font-semibold text-[#0C4A6E]">OnboardEdu</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} aria-label="Close menu" className="text-[#0C4A6E]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-sm ${
                      activeTab === item.id ? 'bg-white text-[#0284C7] shadow-sm' : 'text-[#1E4D6E]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-[#9AD2FA]/75">
              <button
                type="button"
                onClick={onSignOut}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#1E4D6E]"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#CFE0EE] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-[#475569] hover:text-[#0F172A]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleGoBack}
              className="p-1.5 -ml-1 text-[#475569] hover:text-[#0F172A] hover:bg-[#E0F2FE] rounded-sm transition-colors cursor-pointer shrink-0"
              aria-label={tabHistory.length > 0 ? 'Go back to previous view' : 'Go back to home'}
              title={tabHistory.length > 0 ? 'Back' : 'Back to Home'}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#64748B] hidden sm:inline">Admin Portal</span>
              <span className="text-[#CFE8FA] hidden sm:inline">/</span>
              <h1 className="font-display text-xl font-semibold text-[#0F172A] truncate">
                {tabTitles[activeTab]}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#0F172A] border border-[#BDD4E7] rounded-sm hover:bg-[#F8FCFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {banner && (
            <div
              role="status"
              className={`mb-6 px-4 py-3 rounded-sm border text-sm flex items-center justify-between gap-4 ${
                banner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-[#14532D]'
                  : 'bg-red-50 border-red-200 text-[#8B1A16]'
              }`}
            >
              <span>{banner.text}</span>
              <button
                type="button"
                onClick={() => setBanner(null)}
                className="cursor-pointer opacity-75 hover:opacity-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#CFE0EE] border border-[#CFE0EE] rounded-sm overflow-hidden">
                {[
                  { label: 'Total Applications', value: dashStats?.stats.totalApplications ?? 0 },
                  { label: 'Approved / Offered', value: dashStats?.stats.approvedApplications ?? 0 },
                  { label: 'Pending Review', value: dashStats?.stats.pendingApplications ?? 0 },
                  { label: 'Rejected', value: dashStats?.stats.rejectedApplications ?? 0 },
                  {
                    label: 'Docs Awaiting Review',
                    value: dashStats?.stats.documentsAwaitingVerification ?? 0,
                  },
                  { label: 'Verified Documents', value: dashStats?.stats.verifiedDocuments ?? 0 },
                  {
                    label: 'Corrections Requested',
                    value: dashStats?.stats.correctionRequestedDocs ?? 0,
                  },
                  { label: 'Confirmed Admissions', value: dashStats?.stats.confirmedAdmissions ?? 0 },
                ].map((metric) => (
                  <div key={metric.label} className="bg-white p-5">
                    <p className="text-xs text-[#64748B]">{metric.label}</p>
                    <p className="font-display text-2xl font-bold text-[#0F172A] tabular-nums mt-1.5">
                      {dashStats ? metric.value.toLocaleString() : '—'}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-[#CFE0EE] rounded-sm overflow-hidden">
                  <div className="px-6 py-4 border-b border-[#CFE0EE] flex items-center justify-between">
                    <h2 className="font-display text-base font-semibold text-[#0F172A]">
                      Program Demand & Seat Capacity
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('applications')}
                      className="text-xs font-medium text-[#0369A1] hover:underline cursor-pointer"
                    >
                      Review applications
                    </button>
                  </div>
                  <div className="divide-y divide-[#DCE9F5]">
                    {dashStats?.courseDemand.map((c) => {
                      const fillPct = c.intakeCapacity
                        ? Math.min(100, Math.round((c.applications / c.intakeCapacity) * 100))
                        : 0;
                      return (
                        <div key={c.courseId} className="px-6 py-3.5">
                          <div className="flex items-center justify-between gap-4 text-sm">
                            <span className="font-medium text-[#0F172A] truncate">{c.name}</span>
                            <span className="text-xs text-[#475569] tabular-nums shrink-0">
                              {c.applications} applied · {c.confirmed} confirmed / {c.intakeCapacity} seats
                            </span>
                          </div>
                          <div className="mt-2 h-1.5 bg-[#E0F2FE] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#0284C7]"
                              style={{ width: `${Math.max(fillPct, c.applications > 0 ? 4 : 0)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-[#CFE0EE] rounded-sm overflow-hidden">
                  <div className="px-6 py-4 border-b border-[#CFE0EE] flex items-center justify-between">
                    <h2 className="font-display text-base font-semibold text-[#0F172A]">
                      Recent Administrative Activity
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('audit')}
                      className="text-xs font-medium text-[#0369A1] hover:underline cursor-pointer"
                    >
                      Full log
                    </button>
                  </div>
                  <div className="divide-y divide-[#DCE9F5]">
                    {dashStats?.recentLogs.slice(0, 6).map((log) => (
                      <div key={log.id} className="px-6 py-3">
                        <p className="text-xs font-medium text-[#0F172A]">{log.details}</p>
                        <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                          {log.actorEmail} · {formatDateShort(log.createdAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* APPLICATIONS TABLE */}
          {activeTab === 'applications' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#CFE0EE] rounded-sm p-4 flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-[#7B8FA3] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search name, email, application ID, or exam..."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white"
                >
                  <option value="all">All statuses</option>
                  <option value="submitted">Submitted</option>
                  <option value="under_review">Under review</option>
                  <option value="documents_pending">Documents pending</option>
                  <option value="documents_verified">Documents verified</option>
                  <option value="admitted">Admitted</option>
                  <option value="waitlisted">Waitlisted</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="onboarding_in_progress">Onboarding active</option>
                  <option value="onboarding_completed">Onboarding completed</option>
                  <option value="rejected">Rejected</option>
                </select>
                <select
                  value={eligibilityFilter}
                  onChange={(e) => {
                    setEligibilityFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white"
                >
                  <option value="all">All eligibility</option>
                  <option value="eligible">Eligible</option>
                  <option value="manual_review_required">Manual review required</option>
                  <option value="more_info_required">More info required</option>
                  <option value="not_eligible">Not eligible</option>
                </select>
                <select
                  value={courseFilter}
                  onChange={(e) => {
                    setCourseFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white max-w-[210px]"
                >
                  <option value="">All programs</option>
                  {coursesList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-white border border-[#CFE0EE] rounded-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-[#F8FCFF] border-b border-[#CFE0EE]">
                      <tr className="text-xs font-medium text-[#475569]">
                        <th className="py-3 px-4">Applicant</th>
                        <th className="py-3 px-4">ID</th>
                        <th className="py-3 px-4">Program</th>
                        <th className="py-3 px-4 text-right">12th % / Rank</th>
                        <th className="py-3 px-4">Eligibility</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE9F5] text-sm">
                      {loadingApps ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-sm text-[#64748B]">
                            Loading applications...
                          </td>
                        </tr>
                      ) : apps.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-sm text-[#64748B]">
                            No applications match your current filters.
                          </td>
                        </tr>
                      ) : (
                        apps.map((app) => (
                          <tr key={app.id} className="hover:bg-[#F8FCFF] transition-colors">
                            <td className="py-3 px-4">
                              <p className="font-medium text-[#0F172A]">{app.fullName}</p>
                              <p className="text-xs text-[#64748B]">{app.email} · {app.category}</p>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-[#334155] whitespace-nowrap">
                              {app.applicationNumber}
                            </td>
                            <td className="py-3 px-4 text-xs text-[#334155] max-w-[200px] truncate">
                              {app.allocatedCourse?.name || app.firstCourse?.name}
                            </td>
                            <td className="py-3 px-4 text-right text-xs tabular-nums text-[#1E293B] whitespace-nowrap">
                              {app.class12Percentage ? `${app.class12Percentage}%` : '—'} /{' '}
                              {app.examRank ? app.examRank.toLocaleString() : '—'}
                            </td>
                            <td className="py-3 px-4">
                              <StatusText status={app.eligibilityStatus} />
                            </td>
                            <td className="py-3 px-4">
                              <StatusText status={app.status} />
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => openApplicationDetail(app)}
                                className="text-xs font-medium text-[#0369A1] hover:text-[#075985] cursor-pointer whitespace-nowrap"
                              >
                                Review dossier
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="px-4 py-3 border-t border-[#CFE0EE] flex items-center justify-between text-xs text-[#475569]">
                  <span className="tabular-nums">
                    Showing {apps.length} of {appsTotal} record{appsTotal === 1 ? '' : 's'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                      className="p-1.5 border border-[#BDD4E7] rounded disabled:opacity-40 cursor-pointer"
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="tabular-nums">
                      Page {page} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="p-1.5 border border-[#BDD4E7] rounded disabled:opacity-40 cursor-pointer"
                      aria-label="Next page"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* DOCUMENT QUEUE */}
          {activeTab === 'documents' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#DCE9F5] rounded-sm w-fit">
                {[
                  { id: 'pending_verification', label: 'Pending' },
                  { id: 'under_review', label: 'Under Review' },
                  { id: 'correction_required', label: 'Correction Req.' },
                  { id: 'rejected', label: 'Rejected' },
                  { id: 'verified', label: 'Verified' },
                  { id: 'all', label: 'All' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDocStatusFilter(f.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                      docStatusFilter === f.id
                        ? 'bg-white text-[#0F172A] shadow-sm'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="bg-white border border-[#CFE0EE] rounded-sm divide-y divide-[#DCE9F5]">
                {docQueue.length === 0 ? (
                  <p className="py-10 text-center text-sm text-[#64748B]">
                    No documents found in this queue.
                  </p>
                ) : (
                  docQueue.map((doc) => (
                    <div key={doc.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#0F172A]">{doc.label}</span>
                          <span className="text-[#CFE8FA]">·</span>
                          <StatusText status={doc.status} />
                        </div>
                        <p className="text-xs text-[#475569] mt-1">
                          {doc.applicantName} · <span className="font-mono">{doc.applicationNumber}</span>
                          {doc.fileName ? ` · ${doc.fileName} (${formatBytes(doc.fileSize)})` : ' · Not uploaded'}
                        </p>
                        {doc.reviewReason && (
                          <p className="text-xs text-[#8B1A16] mt-1">Last note: {doc.reviewReason}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {doc.fileName && (
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#334155] border border-[#BDD4E7] rounded-sm hover:bg-[#F8FCFF] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Inspect</span>
                          </button>
                        )}
                        {doc.status !== 'not_uploaded' && (
                          <>
                            <input
                              value={reviewReasons[doc.id] || ''}
                              onChange={(e) =>
                                setReviewReasons((prev) => ({ ...prev, [doc.id]: e.target.value }))
                              }
                              placeholder="Reason if rejecting/correcting"
                              className="px-2.5 py-1.5 text-xs border border-[#BDD4E7] rounded-sm w-48"
                            />
                            <button
                              type="button"
                              disabled={reviewingDocId === doc.id}
                              onClick={() => handleReviewDocument(doc.id, 'verified')}
                              className="px-2.5 py-1.5 text-xs font-medium text-white bg-[#14532D] hover:bg-emerald-800 rounded-sm cursor-pointer"
                            >
                              Verify
                            </button>
                            <button
                              type="button"
                              disabled={reviewingDocId === doc.id}
                              onClick={() => handleReviewDocument(doc.id, 'correction_required')}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#92400E] border border-amber-300 hover:bg-amber-50 rounded-sm cursor-pointer"
                            >
                              Correction
                            </button>
                            <button
                              type="button"
                              disabled={reviewingDocId === doc.id}
                              onClick={() => handleReviewDocument(doc.id, 'rejected')}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#8B1A16] border border-red-300 hover:bg-red-50 rounded-sm cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* COURSES & SESSIONS */}
          {activeTab === 'courses' && (
            <div className="space-y-8">
              <div className="bg-white border border-[#CFE0EE] rounded-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-[#CFE0EE] flex items-center justify-between">
                  <h2 className="font-display text-base font-semibold text-[#0F172A]">
                    Degree Programs & Eligibility Rules
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowCourseForm((s) => !s)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0284C7] rounded-sm cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{showCourseForm ? 'Cancel' : 'Add Program'}</span>
                  </button>
                </div>

                {showCourseForm && (
                  <form
                    onSubmit={handleCreateCourse}
                    className="p-6 bg-[#F8FCFF] border-b border-[#CFE0EE] grid sm:grid-cols-2 lg:grid-cols-4 gap-4"
                  >
                    <input
                      required
                      placeholder="Code (e.g. AI-BTECH)"
                      value={courseForm.code}
                      onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white"
                    />
                    <input
                      required
                      placeholder="Program Name"
                      value={courseForm.name}
                      onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white sm:col-span-2"
                    />
                    <input
                      required
                      placeholder="Department"
                      value={courseForm.department}
                      onChange={(e) => setCourseForm({ ...courseForm, department: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white"
                    />
                    <input
                      type="number"
                      placeholder="Min %"
                      value={courseForm.minPercentage}
                      onChange={(e) =>
                        setCourseForm({ ...courseForm, minPercentage: Number(e.target.value) })
                      }
                      className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white tabular-nums"
                    />
                    <input
                      type="number"
                      placeholder="Max Rank"
                      value={courseForm.maxRank}
                      onChange={(e) =>
                        setCourseForm({ ...courseForm, maxRank: Number(e.target.value) })
                      }
                      className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white tabular-nums"
                    />
                    <input
                      type="number"
                      placeholder="Intake Seats"
                      value={courseForm.intakeCapacity}
                      onChange={(e) =>
                        setCourseForm({ ...courseForm, intakeCapacity: Number(e.target.value) })
                      }
                      className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white tabular-nums"
                    />
                    <input
                      type="number"
                      placeholder="Tuition / Year"
                      value={courseForm.tuitionPerYear}
                      onChange={(e) =>
                        setCourseForm({ ...courseForm, tuitionPerYear: Number(e.target.value) })
                      }
                      className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white tabular-nums"
                    />
                    <input
                      placeholder="Accepted Exams (comma-sep)"
                      value={courseForm.acceptedExams}
                      onChange={(e) => setCourseForm({ ...courseForm, acceptedExams: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white sm:col-span-2"
                    />
                    <input
                      placeholder="Branches (comma-sep)"
                      value={courseForm.branches}
                      onChange={(e) => setCourseForm({ ...courseForm, branches: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 text-sm font-medium text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-sm cursor-pointer"
                    >
                      Save Program
                    </button>
                  </form>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead className="bg-[#F8FCFF] border-b border-[#CFE0EE] text-xs text-[#475569]">
                      <tr>
                        <th className="py-3 px-4">Program</th>
                        <th className="py-3 px-4">Accepted Exams</th>
                        <th className="py-3 px-4 text-right">Min %</th>
                        <th className="py-3 px-4 text-right">Max Rank</th>
                        <th className="py-3 px-4 text-right">Intake</th>
                        <th className="py-3 px-4 text-right">Tuition</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE9F5]">
                      {coursesList.map((c) => (
                        <tr key={c.id}>
                          <td className="py-3 px-4">
                            <p className="font-medium text-[#0F172A]">{c.name}</p>
                            <p className="text-xs text-[#64748B]">
                              <span className="font-mono">{c.code}</span> · {c.department}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-xs text-[#475569]">{c.acceptedExams.split(',').join(' / ')}</td>
                          <td className="py-3 px-4 text-right tabular-nums">
                            {Number(c.minPercentage).toFixed(1)}%
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums">
                            {c.maxRank.toLocaleString()}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums">{c.intakeCapacity}</td>
                          <td className="py-3 px-4 text-right tabular-nums">
                            {formatCurrencyINR(c.tuitionPerYear)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-[#CFE0EE] rounded-sm divide-y divide-[#DCE9F5]">
                  <div className="px-6 py-4">
                    <h3 className="font-display text-base font-semibold text-[#0F172A]">
                      Admission Sessions
                    </h3>
                  </div>
                  {sessionsList.map((s) => (
                    <div key={s.id} className="px-6 py-4 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-[#0F172A]">{s.name}</p>
                        <p className="text-xs text-[#64748B] tabular-nums mt-0.5">
                          <span className="font-mono">{s.code}</span> · {formatDateShort(s.startDate)} –{' '}
                          {formatDateShort(s.endDate)}
                        </p>
                      </div>
                      <span className="text-xs font-medium capitalize text-[#0369A1]">{s.status}</span>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleCreateSession}
                  className="lg:col-span-5 bg-white border border-[#CFE0EE] rounded-sm p-6 space-y-3"
                >
                  <h3 className="font-display text-base font-semibold text-[#0F172A]">
                    Create Admission Session
                  </h3>
                  <input
                    required
                    placeholder="Session name (e.g. Fall 2028 Intake)"
                    value={sessionForm.name}
                    onChange={(e) => setSessionForm({ ...sessionForm, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                  />
                  <input
                    required
                    placeholder="Code (e.g. FALL-2028)"
                    value={sessionForm.code}
                    onChange={(e) => setSessionForm({ ...sessionForm, code: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm font-mono"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="date"
                      value={sessionForm.startDate}
                      onChange={(e) => setSessionForm({ ...sessionForm, startDate: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                    />
                    <input
                      type="date"
                      value={sessionForm.endDate}
                      onChange={(e) => setSessionForm({ ...sessionForm, endDate: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                    />
                  </div>
                  <select
                    value={sessionForm.status}
                    onChange={(e) => setSessionForm({ ...sessionForm, status: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white"
                  >
                    <option value="upcoming">Upcoming</option>
                    <option value="active">Active</option>
                    <option value="closed">Closed</option>
                  </select>
                  <button
                    type="submit"
                    className="w-full py-2 text-sm font-medium text-white bg-[#0284C7] rounded-sm cursor-pointer"
                  >
                    Create Session
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* ANNOUNCEMENTS */}
          {activeTab === 'announcements' && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handlePublishAnnouncement}
                className="lg:col-span-5 bg-white border border-[#CFE0EE] rounded-sm p-6 space-y-4"
              >
                <h2 className="font-display text-base font-semibold text-[#0F172A]">
                  Publish Notice or Event
                </h2>
                <input
                  required
                  placeholder="Headline / Title"
                  value={annForm.title}
                  onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={annForm.category}
                    onChange={(e) => setAnnForm({ ...annForm, category: e.target.value })}
                    className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white"
                  >
                    <option value="Announcement">Announcement</option>
                    <option value="Orientation">Orientation</option>
                    <option value="Event">Event</option>
                    <option value="Deadline">Deadline</option>
                    <option value="Academic">Academic</option>
                  </select>
                  <input
                    type="date"
                    value={annForm.eventDate}
                    onChange={(e) => setAnnForm({ ...annForm, eventDate: e.target.value })}
                    className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    placeholder="Time (e.g. 10:00 AM)"
                    value={annForm.eventTime}
                    onChange={(e) => setAnnForm({ ...annForm, eventTime: e.target.value })}
                    className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                  />
                  <input
                    placeholder="Venue"
                    value={annForm.venue}
                    onChange={(e) => setAnnForm({ ...annForm, venue: e.target.value })}
                    className="px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                  />
                </div>
                <textarea
                  required
                  rows={3}
                  placeholder="Description and student instructions..."
                  value={annForm.content}
                  onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                />
                <label className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={annForm.isPinned}
                    onChange={(e) => setAnnForm({ ...annForm, isPinned: e.target.checked })}
                    className="accent-[#0284C7]"
                  />
                  <span>Pin to top of Student Portal</span>
                </label>
                <button
                  type="submit"
                  className="w-full py-2.5 text-sm font-medium text-white bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm cursor-pointer"
                >
                  Publish Update
                </button>
              </form>

              <div className="lg:col-span-7 bg-white border border-[#CFE0EE] rounded-sm divide-y divide-[#DCE9F5]">
                {announcementsList.map((a) => (
                  <div key={a.id} className="p-5 flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#64748B]">
                        <span className="font-medium text-[#0369A1]">{a.category}</span>
                        {a.isPinned && ' · Pinned'}
                        {a.eventDate && ` · ${formatDateShort(a.eventDate)}`}
                      </p>
                      <h3 className="text-sm font-semibold text-[#0F172A] mt-1">{a.title}</h3>
                      <p className="text-xs text-[#475569] mt-1">{a.content}</p>
                      {a.venue && <p className="text-xs text-[#64748B] mt-1">Venue: {a.venue}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAnnouncement(a.id)}
                      className="p-1.5 text-[#7B8FA3] hover:text-[#8B1A16] cursor-pointer"
                      aria-label="Delete announcement"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AUDIT LOG */}
          {activeTab === 'audit' && (
            <div className="bg-white border border-[#CFE0EE] rounded-sm overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-[#F8FCFF] border-b border-[#CFE0EE] text-xs text-[#475569]">
                  <tr>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Actor</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Entity</th>
                    <th className="py-3 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE9F5] text-xs">
                  {auditLogsList.map((log) => (
                    <tr key={log.id}>
                      <td className="py-3 px-4 tabular-nums text-[#64748B] whitespace-nowrap">
                        {formatDateShort(log.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-[#334155]">{log.actorEmail}</td>
                      <td className="py-3 px-4 font-mono text-[#0F172A]">{log.action}</td>
                      <td className="py-3 px-4 font-mono text-[#475569]">{log.entityId}</td>
                      <td className="py-3 px-4 text-[#334155]">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </main>
      </div>

      {/* APPLICANT DOSSIER DRAWER */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#062438]/65">
          <div className="w-full max-w-2xl bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
            <div className="sticky top-0 bg-white border-b border-[#CFE0EE] px-6 py-4 flex items-center justify-between gap-4 z-10">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  className="p-1.5 -ml-1.5 text-[#475569] hover:text-[#0F172A] hover:bg-[#E0F2FE] rounded-sm transition-colors cursor-pointer shrink-0"
                  aria-label="Back to applications list"
                  title="Back"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <p className="font-mono text-xs text-[#64748B]">{selectedApp.applicationNumber}</p>
                  <h2 className="font-display text-2xl font-semibold text-[#0F172A] truncate">
                    {selectedApp.fullName}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="p-1.5 text-[#64748B] hover:text-[#0F172A] cursor-pointer shrink-0"
                aria-label="Close dossier"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <StatusText status={selectedApp.status} />
                <span className="text-[#CFE8FA]">|</span>
                <span className="text-[#475569]">
                  Eligibility: <StatusText status={selectedApp.eligibilityStatus} showIcon={false} />
                </span>
              </div>

              {/* Academic snapshot */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 border-y border-[#CFE0EE] py-4 text-xs">
                <div>
                  <p className="text-[#64748B]">Email</p>
                  <p className="text-[#0F172A] font-medium mt-0.5 truncate">{selectedApp.email}</p>
                </div>
                <div>
                  <p className="text-[#64748B]">Phone</p>
                  <p className="text-[#0F172A] font-medium mt-0.5">{selectedApp.phone}</p>
                </div>
                <div>
                  <p className="text-[#64748B]">Category / Domicile</p>
                  <p className="text-[#0F172A] font-medium mt-0.5">
                    {selectedApp.category} · {selectedApp.domicileState || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[#64748B]">Class 10 / 12 %</p>
                  <p className="text-[#0F172A] font-medium mt-0.5 tabular-nums">
                    {selectedApp.class10Percentage || '—'}% / {selectedApp.class12Percentage || '—'}%
                  </p>
                </div>
                <div>
                  <p className="text-[#64748B]">Entrance Exam</p>
                  <p className="text-[#0F172A] font-medium mt-0.5">
                    {selectedApp.entranceExam || '—'} ({selectedApp.examScore || 'N/A'})
                  </p>
                </div>
                <div>
                  <p className="text-[#64748B]">Exam Rank</p>
                  <p className="text-[#0F172A] font-medium mt-0.5 tabular-nums">
                    {selectedApp.examRank ? `#${selectedApp.examRank.toLocaleString()}` : '—'}
                  </p>
                </div>
              </div>

              {/* AI Committee Summary */}
              <div className="bg-[#F8FCFF] border border-[#CFE0EE] rounded-sm p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
                    <Bot className="w-4 h-4 text-[#0369A1]" />
                    <span>AI Review Summary</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateAiSummary}
                    disabled={aiLoading}
                    className="text-xs font-medium text-[#0369A1] hover:underline cursor-pointer disabled:opacity-50"
                  >
                    {aiLoading ? 'Generating...' : aiSummary ? 'Refresh' : 'Generate summary'}
                  </button>
                </div>
                {aiLoading ? (
                  <div className="mt-2 flex items-center gap-2 text-xs text-[#64748B]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Evaluating record against institutional criteria...</span>
                  </div>
                ) : aiSummary ? (
                  <p className="mt-2 text-xs text-[#334155] leading-relaxed whitespace-pre-line">
                    {aiSummary}
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs text-[#64748B]">
                    Generate an objective review memo summarizing marks, rank, and document readiness.
                  </p>
                )}
              </div>

              {/* Admission Decision Controls */}
              <div className="space-y-3">
                <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                  Admission Decision & Program Allocation
                </h3>
                <div>
                  <label className="block text-xs text-[#475569] mb-1">Allocated Program</label>
                  <select
                    value={allocatedCourseId}
                    onChange={(e) => setAllocatedCourseId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white"
                  >
                    {coursesList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={decisionReason}
                  onChange={(e) => setDecisionReason(e.target.value)}
                  placeholder="Decision rationale or message to applicant..."
                  className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => handleUpdateAppStatus('under_review')}
                    className="px-3 py-1.5 text-xs font-medium border border-[#BDD4E7] rounded-sm hover:bg-[#F8FCFF] cursor-pointer"
                  >
                    Mark Under Review
                  </button>
                  <button
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => handleUpdateAppStatus('admitted')}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#14532D] hover:bg-emerald-800 rounded-sm cursor-pointer"
                  >
                    Approve / Issue Offer
                  </button>
                  <button
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => handleUpdateAppStatus('confirmed')}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm cursor-pointer"
                  >
                    Confirm Admission
                  </button>
                  <button
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => handleUpdateAppStatus('waitlisted')}
                    className="px-3 py-1.5 text-xs font-medium text-[#92400E] border border-amber-300 hover:bg-amber-50 rounded-sm cursor-pointer"
                  >
                    Waitlist
                  </button>
                  <button
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => handleUpdateAppStatus('rejected')}
                    className="px-3 py-1.5 text-xs font-medium text-[#8B1A16] border border-red-300 hover:bg-red-50 rounded-sm cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              </div>

              {/* Documents inside dossier */}
              <div className="space-y-2">
                <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                  Uploaded Documents ({selectedApp.documents.length})
                </h3>
                <div className="border border-[#CFE0EE] rounded-sm divide-y divide-[#DCE9F5]">
                  {selectedApp.documents.map((doc) => (
                    <div key={doc.id} className="px-4 py-3 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#0F172A]">{doc.label}</span>
                        <StatusText status={doc.status} />
                      </div>
                      {doc.reviewReason && (
                        <p className="text-[11px] text-[#8B1A16]">{doc.reviewReason}</p>
                      )}
                      {doc.fileName && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="text-xs text-[#0369A1] hover:underline cursor-pointer"
                          >
                            View file
                          </button>
                          <input
                            value={reviewReasons[doc.id] || ''}
                            onChange={(e) =>
                              setReviewReasons((prev) => ({ ...prev, [doc.id]: e.target.value }))
                            }
                            placeholder="Reason for correction/rejection"
                            className="flex-1 min-w-[140px] px-2 py-1 text-xs border border-[#BDD4E7] rounded"
                          />
                          <button
                            type="button"
                            onClick={() => handleReviewDocument(doc.id, 'verified')}
                            className="text-xs font-medium text-[#14532D] cursor-pointer"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewDocument(doc.id, 'correction_required')}
                            className="text-xs font-medium text-[#92400E] cursor-pointer"
                          >
                            Correct
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewDocument(doc.id, 'rejected')}
                            className="text-xs font-medium text-[#8B1A16] cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <DocumentPreviewModal document={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  );
}
