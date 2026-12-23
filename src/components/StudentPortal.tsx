import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  BookOpenCheck,
  Bot,
  Building2,
  Calendar,
  Check,
  CheckSquare,
  ClipboardCheck,
  Eye,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  Plus,
  Send,
  Upload,
  User,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  CATEGORIES,
  ENTRANCE_EXAMS,
  formatBytes,
  formatDateShort,
  getJourneyIndex,
  getNextActionText,
  JOURNEY_STAGES,
  type EligibilityResult,
} from '../lib/domain.ts';
import { StatusText } from './StatusText.tsx';
import { DocumentPreviewModal } from './DocumentPreviewModal.tsx';
import { ADMISSION_MODES, type AdmissionMode } from './EligibilityPage.tsx';
import type {
  ApplicationItem,
  DocumentItem,
  PublicOverview,
  UserProfile,
} from '../types/app.ts';

type StudentTab =
  | 'overview'
  | 'eligibility'
  | 'apply'
  | 'documents'
  | 'onboarding'
  | 'updates'
  | 'profile'
  | 'advisor';

interface StudentPortalProps {
  user: UserProfile;
  overview: PublicOverview | null;
  initialTab?: StudentTab;
  onUserUpdated: (user: UserProfile) => void;
  onSignOut: () => void;
  onGoHome: () => void;
  onSelectEligibilityMode: (mode: AdmissionMode) => void;
}

export function StudentPortal({
  user,
  overview,
  initialTab = 'overview',
  onUserUpdated,
  onSignOut,
  onGoHome,
  onSelectEligibilityMode,
}: StudentPortalProps) {
  const [activeTab, setActiveTabState] = useState<StudentTab>(initialTab);
  const [tabHistory, setTabHistory] = useState<StudentTab[]>([]);
  useEffect(() => {
    setActiveTabState(initialTab);
    setTabHistory([]);
  }, [initialTab]);
  const setActiveTab = (next: StudentTab) => {
    setActiveTabState((prev) => {
      if (prev === next) return prev;
      setTabHistory((h) => [...h, prev]);
      return next;
    });
  };
  const handleGoBack = () => {
    if (tabHistory.length > 0) {
      const previous = tabHistory[tabHistory.length - 1];
      setTabHistory((h) => h.slice(0, -1));
      setActiveTabState(previous);
    } else {
      onGoHome();
    }
  };
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [applications, setApplications] = useState<ApplicationItem[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [uploadingDocId, setUploadingDocId] = useState<number | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);

  // Eligibility state
  const [eligPct, setEligPct] = useState(user.class12Percentage ? String(user.class12Percentage) : '');
  const [eligRank, setEligRank] = useState(user.examRank ? String(user.examRank) : '');
  const [eligExam, setEligExam] = useState(user.entranceExam || 'JEE');
  const [eligCat, setEligCat] = useState(user.category || 'General');
  const [eligDomicile, setEligDomicile] = useState(user.domicileState || '');
  const [eligResults, setEligResults] = useState<EligibilityResult[] | null>(null);
  const [eligLoading, setEligLoading] = useState(false);

  // Application form state
  const activeSession = overview?.sessions.find((s) => s.status === 'active') || overview?.sessions[0];
  const [appForm, setAppForm] = useState({
    sessionId: activeSession?.id || 1,
    fullName: user.fullName || '',
    email: user.email || '',
    phone: user.phone || '',
    dateOfBirth: user.dateOfBirth || '',
    gender: user.gender || '',
    address: user.address || '',
    city: user.city || '',
    state: user.state || '',
    domicileState: user.domicileState || '',
    category: user.category || 'General',
    guardianName: user.guardianName || '',
    guardianPhone: user.guardianPhone || '',
    class10Board: user.class10Board || 'CBSE',
    class10Year: user.class10Year ? String(user.class10Year) : '2024',
    class10Percentage: user.class10Percentage ? String(user.class10Percentage) : '',
    class12Board: user.class12Board || 'CBSE',
    class12Year: user.class12Year ? String(user.class12Year) : '2026',
    class12Percentage: user.class12Percentage ? String(user.class12Percentage) : '',
    academicStream: user.academicStream || 'Science (PCM)',
    entranceExam: user.entranceExam || 'JEE',
    examRollNumber: user.examRollNumber || '',
    examScore: user.examScore || '',
    examRank: user.examRank ? String(user.examRank) : '',
    examYear: user.examYear ? String(user.examYear) : '2027',
    firstCourseId: overview?.courses[0]?.id ? String(overview.courses[0].id) : '',
    secondCourseId: '',
    thirdCourseId: '',
    preferredBranch: '',
    statementOfPurpose: '',
  });
  const [submittingApp, setSubmittingApp] = useState(false);

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    fullName: user.fullName || '',
    phone: user.phone || '',
    dateOfBirth: user.dateOfBirth || '',
    gender: user.gender || '',
    address: user.address || '',
    city: user.city || '',
    state: user.state || '',
    domicileState: user.domicileState || '',
    category: user.category || 'General',
    guardianName: user.guardianName || '',
    guardianPhone: user.guardianPhone || '',
    class10Board: user.class10Board || '',
    class10Year: user.class10Year ? String(user.class10Year) : '',
    class10Percentage: user.class10Percentage ? String(user.class10Percentage) : '',
    class12Board: user.class12Board || '',
    class12Year: user.class12Year ? String(user.class12Year) : '',
    class12Percentage: user.class12Percentage ? String(user.class12Percentage) : '',
    academicStream: user.academicStream || '',
    entranceExam: user.entranceExam || '',
    examRollNumber: user.examRollNumber || '',
    examScore: user.examScore || '',
    examRank: user.examRank ? String(user.examRank) : '',
    examYear: user.examYear ? String(user.examYear) : '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // AI Advisor state
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessages, setAiMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([]);

  useEffect(() => {
    if (activeSession?.id) {
      setAppForm((prev) => ({
        ...prev,
        sessionId: prev.sessionId || activeSession.id,
        firstCourseId: prev.firstCourseId || (overview?.courses[0]?.id ? String(overview.courses[0].id) : ''),
      }));
    }
  }, [activeSession, overview]);

  const loadApplications = async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/student/applications');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load applications.');
      const list: ApplicationItem[] = data.applications || [];
      setApplications(list);
      if (list.length > 0 && !selectedAppId) {
        setSelectedAppId(list[0].id);
      }
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load your applications.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApplications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentApp = applications.find((a) => a.id === selectedAppId) || applications[0] || null;
  const requiredDocs = currentApp?.documents.filter((d) => d.isRequired) || [];
  const uploadedDocsCount = requiredDocs.filter((d) => d.status !== 'not_uploaded').length;
  const verifiedDocsCount = requiredDocs.filter((d) => d.status === 'verified').length;
  const missingDocsCount = requiredDocs.filter((d) =>
    ['not_uploaded', 'rejected', 'correction_required'].includes(d.status),
  ).length;

  const onboardingTotal = currentApp?.onboardingTasks.length || 0;
  const onboardingDone = currentApp?.onboardingTasks.filter((t) => t.isCompleted).length || 0;
  const onboardingPct = onboardingTotal > 0 ? Math.round((onboardingDone / onboardingTotal) * 100) : 0;

  const showNotice = (type: 'success' | 'error', text: string) => {
    setBanner({ type, text });
    setTimeout(() => {
      setBanner((prev) => (prev?.text === text ? null : prev));
    }, 5500);
  };

  const handleCheckEligibility = async (e: React.FormEvent) => {
    e.preventDefault();
    setEligLoading(true);
    try {
      const res = await fetch('/api/public/check-eligibility', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          percentage: eligPct.trim() ? Number(eligPct) : null,
          rank: eligRank.trim() ? Number(eligRank) : null,
          entranceExam: eligExam,
          category: eligCat,
          domicileState: eligDomicile,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not evaluate eligibility.');
      setEligResults(data.results || []);
    } catch (err: unknown) {
      showNotice('error', err instanceof Error ? err.message : 'Eligibility check failed.');
    } finally {
      setEligLoading(false);
    }
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingApp(true);
    try {
      const payload = {
        ...appForm,
        sessionId: Number(appForm.sessionId),
        class10Year: appForm.class10Year ? Number(appForm.class10Year) : null,
        class10Percentage: appForm.class10Percentage ? Number(appForm.class10Percentage) : null,
        class12Year: appForm.class12Year ? Number(appForm.class12Year) : null,
        class12Percentage: appForm.class12Percentage ? Number(appForm.class12Percentage) : null,
        examRank: appForm.examRank ? Number(appForm.examRank) : null,
        examYear: appForm.examYear ? Number(appForm.examYear) : null,
        firstCourseId: Number(appForm.firstCourseId),
        secondCourseId: appForm.secondCourseId ? Number(appForm.secondCourseId) : null,
        thirdCourseId: appForm.thirdCourseId ? Number(appForm.thirdCourseId) : null,
      };
      const res = await authFetch('/api/student/applications', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit application.');
      await loadApplications();
      setSelectedAppId(data.application.id);
      setActiveTab('documents');
      showNotice(
        'success',
        `Application ${data.application.applicationNumber} submitted. Next, upload your required documents.`,
      );
    } catch (err: unknown) {
      showNotice('error', err instanceof Error ? err.message : 'Application submission failed.');
    } finally {
      setSubmittingApp(false);
    }
  };

  const handleFileUpload = async (doc: DocumentItem, file: File | null) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showNotice('error', 'Please choose a file smaller than 2 MB.');
      return;
    }
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      showNotice('error', 'Only PDF, JPG, PNG, and WebP files are accepted.');
      return;
    }

    setUploadingDocId(doc.id);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(file);
      });
      const base64 = dataUrl.split(',')[1] || '';

      const res = await authFetch(`/api/student/documents/${doc.id}/upload`, {
        method: 'POST',
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type,
          fileData: base64,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      await loadApplications();
      showNotice('success', `${doc.label} uploaded and queued for verification.`);
    } catch (err: unknown) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to upload document.');
    } finally {
      setUploadingDocId(null);
    }
  };

  const handleConfirmAdmission = async (appId: number) => {
    setConfirmingId(appId);
    try {
      const res = await authFetch(`/api/student/applications/${appId}/confirm-admission`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to confirm admission.');
      await loadApplications();
      setActiveTab('onboarding');
      showNotice('success', 'Admission confirmed! Your personalized onboarding checklist is ready.');
    } catch (err: unknown) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to confirm admission.');
    } finally {
      setConfirmingId(null);
    }
  };

  const handleToggleTask = async (taskId: number, nextState: boolean) => {
    try {
      const res = await authFetch(`/api/student/onboarding/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ isCompleted: nextState }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update task.');
      setApplications((prev) =>
        prev.map((appItem) =>
          appItem.id === currentApp?.id
            ? {
                ...appItem,
                status: data.applicationStatus || appItem.status,
                onboardingTasks: appItem.onboardingTasks.map((t) =>
                  t.id === taskId ? { ...t, isCompleted: nextState } : t,
                ),
              }
            : appItem,
        ),
      );
    } catch (err: unknown) {
      showNotice('error', err instanceof Error ? err.message : 'Could not update checklist item.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authFetch('/api/me/profile', {
        method: 'PUT',
        body: JSON.stringify({
          ...profileForm,
          class10Year: profileForm.class10Year ? Number(profileForm.class10Year) : null,
          class10Percentage: profileForm.class10Percentage ? Number(profileForm.class10Percentage) : null,
          class12Year: profileForm.class12Year ? Number(profileForm.class12Year) : null,
          class12Percentage: profileForm.class12Percentage ? Number(profileForm.class12Percentage) : null,
          examRank: profileForm.examRank ? Number(profileForm.examRank) : null,
          examYear: profileForm.examYear ? Number(profileForm.examYear) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update profile.');
      onUserUpdated(data.user);
      showNotice('success', 'Student profile saved successfully.');
    } catch (err: unknown) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAskAdvisor = async (promptOverride?: string) => {
    const q = (promptOverride ?? aiQuestion).trim();
    if (!q) return;
    setAiQuestion('');
    setAiMessages((prev) => [...prev, { role: 'user', text: q }]);
    setAiLoading(true);
    try {
      const res = await authFetch('/api/ai/assistant', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'student',
          question: q,
          applicationId: currentApp?.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Advisor unavailable right now.');
      setAiMessages((prev) => [...prev, { role: 'assistant', text: data.reply }]);
    } catch (err: unknown) {
      setAiMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Unable to reach admissions advisor.',
        },
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  const navItems: { id: StudentTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'eligibility', label: 'Eligibility Check', icon: ClipboardCheck },
    { id: 'apply', label: 'Application Form', icon: Plus },
    { id: 'documents', label: 'Documents', icon: FileText },
    { id: 'onboarding', label: 'Onboarding', icon: CheckSquare },
    { id: 'updates', label: 'Events & Notices', icon: Bell },
    { id: 'advisor', label: 'AI Advisor', icon: Bot },
    { id: 'profile', label: 'My Profile', icon: User },
  ];

  const tabTitles: Record<StudentTab, string> = {
    overview: 'Application Overview',
    eligibility: 'Course Eligibility Checker',
    apply: 'Admission Application',
    documents: 'Document Vault & Verification',
    onboarding: 'Student Onboarding Checklist',
    updates: 'Announcements & Orientation',
    advisor: 'AI Admissions Advisor',
    profile: 'Student Profile',
  };

  const selectedFirstCourse = overview?.courses.find((c) => String(c.id) === appForm.firstCourseId);
  const branchOptions = selectedFirstCourse
    ? selectedFirstCourse.branches.split(',').map((b) => b.trim()).filter(Boolean)
    : [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F4FAFF] via-[#E8F5FE] to-[#DCEFFE] flex">
      {/* Desktop Sidebar — Airy Multi-Shade Sky Applicant Workspace */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 bg-gradient-to-b from-[#FFFFFF] via-[#F0F9FF] to-[#E0F2FE] text-[#1E4D6E] border-r border-[#BBE0FA]">
        <div className="h-16 px-5 flex items-center border-b border-[#CBE6FA]">
          <button
            type="button"
            onClick={onGoHome}
            className="font-display text-2xl font-semibold tracking-tight text-[#0284C7] cursor-pointer"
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
                    ? 'bg-gradient-to-r from-[#CEEAFE] to-[#E4F4FE] text-[#0284C7] border border-[#93D2FA]/70'
                    : 'text-[#355C7A] hover:bg-white/75 hover:text-[#0C4A6E] border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#CBE6FA] space-y-2">
          <div className="px-3 py-2">
            <p className="text-xs font-semibold text-[#0C4A6E] truncate">{user.fullName || user.email}</p>
            <p className="text-[11px] text-[#4C7391] truncate mt-0.5">Applicant Account</p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#355C7A] hover:bg-white/75 hover:text-[#0C4A6E] rounded-sm transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#0EA5E9]/30 backdrop-blur-[1px]" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-64 bg-gradient-to-b from-[#FFFFFF] via-[#F0F9FF] to-[#E0F2FE] text-[#0C4A6E] border-r border-[#BBE0FA] flex flex-col h-full z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#DCE9F5]">
              <span className="font-display text-2xl font-semibold text-[#0369A1]">OnboardEdu</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} aria-label="Close menu" className="text-[#475569]">
                <X className="w-5 h-5" />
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
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-sm ${
                      active ? 'bg-[#E0F2FE] text-[#0369A1]' : 'text-[#475569]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-[#DCE9F5]">
              <button
                type="button"
                onClick={onSignOut}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#475569]"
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
        <header className="h-16 bg-white border-b border-[#DCE9F5] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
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
              <span className="text-[#64748B] hidden sm:inline">Student Portal</span>
              <span className="text-[#A8D4F5] hidden sm:inline">/</span>
              <h1 className="font-display text-xl font-semibold text-[#0F172A] truncate">
                {tabTitles[activeTab]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {applications.length > 1 && (
              <select
                value={currentApp?.id ?? ''}
                onChange={(e) => setSelectedAppId(Number(e.target.value))}
                aria-label="Select application"
                className="hidden sm:block text-xs font-mono border border-[#BDD4E7] rounded-sm px-2.5 py-1.5 bg-white text-[#1E293B]"
              >
                {applications.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.applicationNumber}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('apply')}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              New Application
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto">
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
                className="text-current opacity-70 hover:opacity-100 cursor-pointer"
                aria-label="Dismiss message"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              {loading ? (
                <div className="space-y-4">
                  <div className="h-28 bg-white border border-[#DCE9F5] rounded-sm animate-pulse" />
                  <div className="h-64 bg-white border border-[#DCE9F5] rounded-sm animate-pulse" />
                </div>
              ) : !currentApp ? (
                <div className="bg-white border border-[#DCE9F5] rounded-sm p-10 text-center">
                  <GraduationCap className="w-10 h-10 text-[#0369A1] mx-auto mb-3" />
                  <h2 className="font-display text-xl font-bold text-[#0F172A]">
                    Welcome to OnboardEdu, {user.fullName || 'Applicant'}
                  </h2>
                  <p className="text-sm text-[#475569] max-w-md mx-auto mt-2">
                    You have not submitted an admission application yet. Check your eligibility first or start your structured application for the 2027–28 cycle.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('apply')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm cursor-pointer"
                    >
                      <span>Start Admission Application</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('eligibility')}
                      className="px-4 py-2.5 text-sm font-medium text-[#0F172A] border border-[#BDD4E7] rounded-sm hover:bg-[#F8FCFF] cursor-pointer"
                    >
                      Check Eligibility
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Application Header & Primary Action */}
                  <div className="bg-white border border-[#DCE9F5] rounded-sm p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-xs text-[#64748B] font-mono tabular-nums">
                          {currentApp.applicationNumber} · {currentApp.session?.name || '2027–28 Cycle'}
                        </p>
                        <h2 className="font-display text-2xl font-bold text-[#0F172A] mt-1">
                          {currentApp.allocatedCourse?.name || currentApp.firstCourse?.name}
                        </h2>
                        <div className="mt-2 flex flex-wrap items-center gap-4">
                          <StatusText status={currentApp.status} />
                          <span className="text-[#A8D4F5]">|</span>
                          <span className="text-xs text-[#475569]">
                            Eligibility:{' '}
                            <strong className="font-medium text-[#0F172A]">
                              <StatusText status={currentApp.eligibilityStatus} showIcon={false} />
                            </strong>
                          </span>
                          <span className="text-[#A8D4F5]">|</span>
                          <span className="text-xs text-[#64748B] tabular-nums">
                            Submitted {formatDateShort(currentApp.submittedAt)}
                          </span>
                        </div>
                      </div>

                      {currentApp.status === 'admitted' && (
                        <button
                          type="button"
                          onClick={() => handleConfirmAdmission(currentApp.id)}
                          disabled={confirmingId === currentApp.id}
                          className="px-4 py-2 text-sm font-medium text-white bg-[#14532D] hover:bg-emerald-800 rounded-sm transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                        >
                          {confirmingId === currentApp.id ? 'Confirming...' : 'Confirm Admission Seat'}
                        </button>
                      )}
                      {['submitted', 'documents_pending'].includes(currentApp.status) && missingDocsCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('documents')}
                          className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Upload Documents
                        </button>
                      )}
                      {['confirmed', 'onboarding_in_progress'].includes(currentApp.status) && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('onboarding')}
                          className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Continue Onboarding
                        </button>
                      )}
                    </div>

                    <div className="mt-5 pt-4 border-t border-[#E0F2FE] text-sm text-[#334155]">
                      <span className="font-medium text-[#0F172A]">Next required action: </span>
                      {getNextActionText(currentApp.status, missingDocsCount)}
                    </div>
                    {currentApp.decisionReason && (
                      <div className="mt-3 text-xs text-[#475569]">
                        <span className="font-medium text-[#1E293B]">Admissions note: </span>
                        {currentApp.decisionReason}
                      </div>
                    )}
                  </div>

                  {/* Summary Metrics */}
                  <div className="grid sm:grid-cols-3 gap-px bg-[#DCE9F5] border border-[#DCE9F5] rounded-sm overflow-hidden">
                    <div className="bg-white p-5">
                      <p className="text-xs text-[#64748B]">Required Documents Uploaded</p>
                      <p className="font-display text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
                        {uploadedDocsCount} / {requiredDocs.length}
                      </p>
                      <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                        {verifiedDocsCount} verified by admissions
                      </p>
                    </div>
                    <div className="bg-white p-5">
                      <p className="text-xs text-[#64748B]">Entrance Standing</p>
                      <p className="font-display text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
                        {currentApp.examRank ? `#${currentApp.examRank.toLocaleString()}` : 'Pending'}
                      </p>
                      <p className="text-xs text-[#64748B] mt-1">
                        {currentApp.entranceExam || 'Exam N/A'} · Class 12:{' '}
                        {currentApp.class12Percentage ? `${currentApp.class12Percentage}%` : '—'}
                      </p>
                    </div>
                    <div className="bg-white p-5">
                      <p className="text-xs text-[#64748B]">Onboarding Progress</p>
                      <p className="font-display text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
                        {onboardingTotal > 0 ? `${onboardingPct}%` : 'Locked'}
                      </p>
                      <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                        {onboardingTotal > 0
                          ? `${onboardingDone} of ${onboardingTotal} tasks complete`
                          : 'Unlocks after seat confirmation'}
                      </p>
                    </div>
                  </div>

                  {/* 8-Stage Journey Timeline */}
                  <div className="bg-white border border-[#DCE9F5] rounded-sm p-6">
                    <h3 className="font-display text-base font-semibold text-[#0F172A] mb-5">
                      Application Journey
                    </h3>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {JOURNEY_STAGES.map((stage, idx) => {
                        const activeIdx = getJourneyIndex(currentApp.status);
                        const isRejected = currentApp.status === 'rejected' && idx === 4;
                        const completed = idx < activeIdx || (currentApp.status === 'onboarding_completed' && idx === 7);
                        const current = idx === activeIdx && currentApp.status !== 'onboarding_completed';
                        return (
                          <div
                            key={stage.key}
                            className={`p-3.5 rounded-sm border ${
                              isRejected
                                ? 'border-red-200 bg-red-50/50'
                                : current
                                  ? 'border-[#0369A1] bg-[#E0F2FE]/80'
                                  : completed
                                    ? 'border-emerald-200 bg-emerald-50/40'
                                    : 'border-[#DCE9F5] bg-white'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-xs text-[#64748B] tabular-nums">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              {completed && <Check className="w-4 h-4 text-[#14532D]" />}
                              {current && !isRejected && (
                                <span className="text-[11px] font-medium text-[#0369A1]">Current</span>
                              )}
                              {isRejected && (
                                <span className="text-[11px] font-medium text-[#8B1A16]">Closed</span>
                              )}
                            </div>
                            <p className="text-sm font-medium text-[#0F172A] mt-2">{stage.label}</p>
                            <p className="text-xs text-[#64748B] mt-0.5">{stage.description}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {/* Recent Campus Updates */}
              <div className="bg-white border border-[#DCE9F5] rounded-sm">
                <div className="px-6 py-4 border-b border-[#DCE9F5] flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-[#0F172A]">
                    Latest Announcements & Deadlines
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('updates')}
                    className="text-xs font-medium text-[#0369A1] hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>
                <div className="divide-y divide-[#DCE9F5]">
                  {overview?.announcements.slice(0, 3).map((item) => (
                    <div key={item.id} className="px-6 py-4">
                      <div className="text-xs text-[#64748B]">
                        <span className="font-medium text-[#0369A1]">{item.category}</span>
                        {item.eventDate && (
                          <>
                            <span className="mx-1.5">·</span>
                            <span className="tabular-nums">{formatDateShort(item.eventDate)}</span>
                          </>
                        )}
                      </div>
                      <p className="text-sm font-medium text-[#0F172A] mt-1">{item.title}</p>
                      <p className="text-xs text-[#475569] mt-1 line-clamp-2">{item.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ELIGIBILITY CHECKER — MODE OF ADMISSION SELECTOR */}
          {activeTab === 'eligibility' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#DCE9F5] rounded-sm p-6 sm:p-8">
                <p className="text-xs font-medium tracking-wider text-[#0369A1] mb-2">
                  Step 1 of 2
                </p>
                <h2 className="font-display text-2xl font-medium text-[#0F172A]">
                  Select Your Mode of Admission
                </h2>
                <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
                  Choose whether you are applying through JEE, CUET, 12th Board Percentage, or College Entrance. Selecting a mode opens a dedicated page tailored for your details.
                </p>

                <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {ADMISSION_MODES.map((m) => {
                    const ModeIcon =
                      m.id === 'jee'
                        ? Award
                        : m.id === 'cuet'
                          ? BookOpenCheck
                          : m.id === 'boards'
                            ? FileSpreadsheet
                            : Building2;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectEligibilityMode(m.id)}
                        className="group text-left bg-[#F8FCFF] hover:bg-white border border-[#CFE0EE] hover:border-[#0369A1] rounded-sm p-5 transition-colors cursor-pointer flex flex-col justify-between min-h-[175px]"
                      >
                        <div>
                          <div className="w-9 h-9 rounded-sm bg-[#E0F2FE] border border-[#BAE6FD] flex items-center justify-center mb-4">
                            <ModeIcon className="w-4 h-4 text-[#0369A1]" />
                          </div>
                          <h3 className="font-display text-xl font-semibold text-[#0F172A] group-hover:text-[#0369A1] transition-colors">
                            {m.shortTitle === '12th Boards' ? '12th Board Percentage' : m.shortTitle}
                          </h3>
                          <p className="text-xs text-[#52647A] mt-1.5 leading-relaxed">
                            {m.subtitle}
                          </p>
                        </div>
                        <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#0369A1]">
                          <span>Enter details</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="mt-6 text-xs text-[#64748B]">
                  Eligibility does not guarantee admission. Final selection requires verified documents and available seats.
                </p>
              </div>
            </div>
          )}

          {/* APPLICATION FORM */}
          {activeTab === 'apply' && (
            <form
              onSubmit={handleSubmitApplication}
              className="bg-white border border-[#DCE9F5] rounded-sm divide-y divide-[#DCE9F5]"
            >
              <div className="p-6">
                <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                  01. Personal & Guardian Details
                </h2>
                <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Full Name *</label>
                    <input
                      required
                      value={appForm.fullName}
                      onChange={(e) => setAppForm({ ...appForm, fullName: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Email *</label>
                    <input
                      required
                      type="email"
                      value={appForm.email}
                      onChange={(e) => setAppForm({ ...appForm, email: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Phone *</label>
                    <input
                      required
                      value={appForm.phone}
                      onChange={(e) => setAppForm({ ...appForm, phone: e.target.value })}
                      placeholder="+91 98000 00000"
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Date of Birth</label>
                    <input
                      type="date"
                      value={appForm.dateOfBirth}
                      onChange={(e) => setAppForm({ ...appForm, dateOfBirth: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Gender</label>
                    <select
                      value={appForm.gender}
                      onChange={(e) => setAppForm({ ...appForm, gender: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white"
                    >
                      <option value="">Select</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Non-binary">Non-binary</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Category *</label>
                    <select
                      value={appForm.category}
                      onChange={(e) => setAppForm({ ...appForm, category: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#334155] mb-1">Address</label>
                    <input
                      value={appForm.address}
                      onChange={(e) => setAppForm({ ...appForm, address: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Domicile State</label>
                    <input
                      value={appForm.domicileState}
                      onChange={(e) => setAppForm({ ...appForm, domicileState: e.target.value })}
                      placeholder="e.g. Karnataka"
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">City</label>
                    <input
                      value={appForm.city}
                      onChange={(e) => setAppForm({ ...appForm, city: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Guardian Name</label>
                    <input
                      value={appForm.guardianName}
                      onChange={(e) => setAppForm({ ...appForm, guardianName: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Guardian Phone</label>
                    <input
                      value={appForm.guardianPhone}
                      onChange={(e) => setAppForm({ ...appForm, guardianPhone: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="p-6">
                <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                  02. Academic & Entrance Examination Details
                </h2>
                <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Class 10 Board</label>
                    <input
                      value={appForm.class10Board}
                      onChange={(e) => setAppForm({ ...appForm, class10Board: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Class 10 Year</label>
                    <input
                      type="number"
                      value={appForm.class10Year}
                      onChange={(e) => setAppForm({ ...appForm, class10Year: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Class 10 %</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={appForm.class10Percentage}
                      onChange={(e) => setAppForm({ ...appForm, class10Percentage: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Class 12 Board</label>
                    <input
                      value={appForm.class12Board}
                      onChange={(e) => setAppForm({ ...appForm, class12Board: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Class 12 Year</label>
                    <input
                      type="number"
                      value={appForm.class12Year}
                      onChange={(e) => setAppForm({ ...appForm, class12Year: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Class 12 % *</label>
                    <input
                      required
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={appForm.class12Percentage}
                      onChange={(e) => setAppForm({ ...appForm, class12Percentage: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Entrance Exam *</label>
                    <select
                      required
                      value={appForm.entranceExam}
                      onChange={(e) => setAppForm({ ...appForm, entranceExam: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white"
                    >
                      {ENTRANCE_EXAMS.map((ex) => (
                        <option key={ex} value={ex}>
                          {ex}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Score / Percentile</label>
                    <input
                      value={appForm.examScore}
                      onChange={(e) => setAppForm({ ...appForm, examScore: e.target.value })}
                      placeholder="e.g. 96.4 percentile"
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">All-India / Exam Rank</label>
                    <input
                      type="number"
                      min="1"
                      value={appForm.examRank}
                      onChange={(e) => setAppForm({ ...appForm, examRank: e.target.value })}
                      placeholder="e.g. 12450"
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Roll Number</label>
                    <input
                      value={appForm.examRollNumber}
                      onChange={(e) => setAppForm({ ...appForm, examRollNumber: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Academic Stream</label>
                    <input
                      value={appForm.academicStream}
                      onChange={(e) => setAppForm({ ...appForm, academicStream: e.target.value })}
                      placeholder="e.g. Science (PCM)"
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="p-6">
                <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                  03. Course & Branch Preferences
                </h2>
                <div className="mt-4 grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Admission Session *
                    </label>
                    <select
                      required
                      value={appForm.sessionId}
                      onChange={(e) => setAppForm({ ...appForm, sessionId: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white"
                    >
                      {overview?.sessions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      First Preference Program *
                    </label>
                    <select
                      required
                      value={appForm.firstCourseId}
                      onChange={(e) =>
                        setAppForm({ ...appForm, firstCourseId: e.target.value, preferredBranch: '' })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white"
                    >
                      {overview?.courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Preferred Branch / Track
                    </label>
                    <select
                      value={appForm.preferredBranch}
                      onChange={(e) => setAppForm({ ...appForm, preferredBranch: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white"
                    >
                      <option value="">Any track</option>
                      {branchOptions.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Second Preference (Optional)
                    </label>
                    <select
                      value={appForm.secondCourseId}
                      onChange={(e) => setAppForm({ ...appForm, secondCourseId: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white"
                    >
                      <option value="">None</option>
                      {overview?.courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Statement of Purpose (Optional)
                    </label>
                    <textarea
                      rows={3}
                      value={appForm.statementOfPurpose}
                      onChange={(e) => setAppForm({ ...appForm, statementOfPurpose: e.target.value })}
                      placeholder="Briefly describe your academic goals and interest in the chosen program..."
                      className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                    />
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-[#64748B]">
                    Submitting creates a unique Application ID and evaluates your eligibility against current course rules.
                  </p>
                  <button
                    type="submit"
                    disabled={submittingApp}
                    className="px-6 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm cursor-pointer disabled:opacity-60"
                  >
                    {submittingApp ? 'Submitting application...' : 'Submit Application'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* DOCUMENTS */}
          {activeTab === 'documents' && (
            <div className="space-y-6">
              {!currentApp ? (
                <div className="bg-white border border-[#DCE9F5] rounded-sm p-10 text-center">
                  <p className="text-sm text-[#475569]">Submit an application first to unlock document upload slots.</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('apply')}
                    className="mt-4 px-4 py-2 text-sm font-medium text-white bg-[#0284C7] rounded-sm cursor-pointer"
                  >
                    Start Application
                  </button>
                </div>
              ) : (
                <div className="bg-white border border-[#DCE9F5] rounded-sm overflow-hidden">
                  <div className="px-6 py-4 border-b border-[#DCE9F5] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-semibold text-[#0F172A]">
                        Documents for {currentApp.applicationNumber}
                      </h2>
                      <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                        Accepted: PDF, JPG, PNG, WebP (max 2 MB) · {verifiedDocsCount}/{requiredDocs.length} required verified
                      </p>
                    </div>
                  </div>
                  <div className="divide-y divide-[#DCE9F5]">
                    {currentApp.documents.map((doc) => {
                      const canUpload = doc.status !== 'verified';
                      return (
                        <div
                          key={doc.id}
                          className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-medium text-[#0F172A]">{doc.label}</p>
                              <span className="text-xs text-[#7B8FA3]">·</span>
                              <span className="text-xs text-[#64748B]">
                                {doc.isRequired ? 'Required' : 'Conditional / Optional'}
                              </span>
                            </div>
                            {doc.fileName ? (
                              <p className="text-xs text-[#64748B] mt-1 truncate">
                                {doc.fileName} · {formatBytes(doc.fileSize)}
                              </p>
                            ) : (
                              <p className="text-xs text-[#7B8FA3] mt-1">No file uploaded yet</p>
                            )}
                            {doc.reviewReason && (
                              <p className="text-xs text-[#8B1A16] mt-1">
                                Reviewer note: {doc.reviewReason}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-3 shrink-0">
                            <StatusText status={doc.status} />
                            {doc.fileName && (
                              <button
                                type="button"
                                onClick={() => setPreviewDoc(doc)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#334155] border border-[#BDD4E7] rounded-sm hover:bg-[#F8FCFF] cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View</span>
                              </button>
                            )}
                            {canUpload && (
                              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm cursor-pointer transition-colors">
                                {uploadingDocId === doc.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Upload className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {doc.status === 'not_uploaded' ? 'Upload' : 'Re-upload'}
                                </span>
                                <input
                                  type="file"
                                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                                  className="hidden"
                                  disabled={uploadingDocId === doc.id}
                                  onChange={(e) => {
                                    handleFileUpload(doc, e.target.files?.[0] || null);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ONBOARDING */}
          {activeTab === 'onboarding' && (
            <div className="space-y-6">
              {!currentApp || onboardingTotal === 0 ? (
                <div className="bg-white border border-[#DCE9F5] rounded-sm p-10 text-center">
                  <CheckSquare className="w-10 h-10 text-[#7B8FA3] mx-auto mb-3" />
                  <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                    Onboarding Checklist Unlocks After Confirmation
                  </h2>
                  <p className="text-sm text-[#475569] max-w-md mx-auto mt-2">
                    Once your admission offer is issued and you confirm your seat, your personalized department onboarding checklist will appear here.
                  </p>
                  {currentApp?.status === 'admitted' && (
                    <button
                      type="button"
                      onClick={() => handleConfirmAdmission(currentApp.id)}
                      className="mt-5 px-5 py-2.5 text-sm font-medium text-white bg-[#14532D] rounded-sm cursor-pointer"
                    >
                      Confirm Admission Seat Now
                    </button>
                  )}
                </div>
              ) : (
                <div className="bg-white border border-[#DCE9F5] rounded-sm overflow-hidden">
                  <div className="px-6 py-5 border-b border-[#DCE9F5]">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                          {currentApp.allocatedCourse?.department || currentApp.firstCourse?.department} Onboarding
                        </h2>
                        <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                          {onboardingDone} of {onboardingTotal} tasks completed · {onboardingPct}%
                        </p>
                      </div>
                      <StatusText status={currentApp.status} />
                    </div>
                    <div className="mt-4 h-2 w-full bg-[#E0F2FE] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0284C7] transition-all duration-300"
                        style={{ width: `${onboardingPct}%` }}
                      />
                    </div>
                  </div>
                  <div className="divide-y divide-[#DCE9F5]">
                    {currentApp.onboardingTasks.map((task) => (
                      <label
                        key={task.id}
                        className="px-6 py-4 flex items-start gap-4 hover:bg-[#F8FCFF] cursor-pointer transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={task.isCompleted}
                          onChange={(e) => handleToggleTask(task.id, e.target.checked)}
                          className="mt-1 w-4 h-4 accent-[#0284C7] rounded-sm"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p
                              className={`text-sm font-medium ${
                                task.isCompleted ? 'line-through text-[#7B8FA3]' : 'text-[#0F172A]'
                              }`}
                            >
                              {task.title}
                            </p>
                            <span className="text-xs text-[#64748B] whitespace-nowrap">
                              {task.category} · {task.dueLabel}
                            </span>
                          </div>
                          <p className="text-xs text-[#475569] mt-1">{task.description}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* UPDATES */}
          {activeTab === 'updates' && (
            <div className="bg-white border border-[#DCE9F5] rounded-sm divide-y divide-[#DCE9F5]">
              {overview?.announcements.map((item) => (
                <article key={item.id} className="p-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                    <span className="font-medium text-[#0369A1]">{item.category}</span>
                    {item.isPinned && (
                      <>
                        <span>·</span>
                        <span className="text-[#0F172A] font-medium">Pinned</span>
                      </>
                    )}
                    {item.eventDate && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatDateShort(item.eventDate)}
                          {item.eventTime ? `, ${item.eventTime}` : ''}
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#0F172A] mt-1.5">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#475569] mt-1.5 leading-relaxed">{item.content}</p>
                  {item.venue && (
                    <p className="text-xs text-[#64748B] mt-2 inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>
                        {item.venue} · {item.targetAudience}
                      </span>
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}

          {/* AI ADVISOR */}
          {activeTab === 'advisor' && (
            <div className="bg-white border border-[#DCE9F5] rounded-sm flex flex-col min-h-[520px]">
              <div className="px-6 py-4 border-b border-[#DCE9F5]">
                <h2 className="font-display text-base font-semibold text-[#0F172A]">
                  OnboardEdu AI Admissions Advisor
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Ask questions about your eligibility, pending documents, admission deadlines, or onboarding steps.
                </p>
              </div>
              <div className="flex-1 p-6 space-y-4 overflow-y-auto">
                {aiMessages.length === 0 ? (
                  <div className="space-y-4 py-6">
                    <p className="text-sm text-[#475569]">Suggested questions based on your portal:</p>
                    <div className="flex flex-wrap gap-2">
                      {[
                        'What is my next required step to complete admission?',
                        'Which documents are missing or need correction?',
                        'Which programs match my entrance rank and marks?',
                        'Summarize what happens during orientation week.',
                      ].map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => handleAskAdvisor(q)}
                          className="text-xs text-left px-3 py-2 border border-[#BDD4E7] rounded-sm hover:bg-[#F8FCFF] text-[#334155] cursor-pointer"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  aiMessages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`max-w-2xl p-4 rounded-sm text-sm leading-relaxed whitespace-pre-line ${
                        m.role === 'user'
                          ? 'ml-auto bg-[#0284C7] text-white'
                          : 'bg-[#F0F9FF] border border-[#DCE9F5] text-[#1E293B]'
                      }`}
                    >
                      {m.text}
                    </div>
                  ))
                )}
                {aiLoading && (
                  <div className="flex items-center gap-2 text-xs text-[#64748B]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#0369A1]" />
                    <span>Reviewing your record and course rules...</span>
                  </div>
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAskAdvisor();
                }}
                className="p-4 border-t border-[#DCE9F5] flex items-center gap-3"
              >
                <input
                  value={aiQuestion}
                  onChange={(e) => setAiQuestion(e.target.value)}
                  placeholder="Ask about eligibility, documents, or onboarding..."
                  className="flex-1 px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                />
                <button
                  type="submit"
                  disabled={aiLoading || !aiQuestion.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>Ask</span>
                </button>
              </form>
            </div>
          )}

          {/* PROFILE */}
          {activeTab === 'profile' && (
            <form
              onSubmit={handleSaveProfile}
              className="bg-white border border-[#DCE9F5] rounded-sm p-6 space-y-6"
            >
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                  Personal & Academic Profile
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Account email: <span className="font-mono">{user.email}</span>
                </p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Full Name</label>
                  <input
                    required
                    value={profileForm.fullName}
                    onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Phone</label>
                  <input
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Category</label>
                  <select
                    value={profileForm.category}
                    onChange={(e) => setProfileForm({ ...profileForm, category: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Domicile State</label>
                  <input
                    value={profileForm.domicileState}
                    onChange={(e) => setProfileForm({ ...profileForm, domicileState: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Class 12 Percentage</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={profileForm.class12Percentage}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, class12Percentage: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Entrance Exam</label>
                  <select
                    value={profileForm.entranceExam}
                    onChange={(e) => setProfileForm({ ...profileForm, entranceExam: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm bg-white"
                  >
                    <option value="">Select exam</option>
                    {ENTRANCE_EXAMS.map((ex) => (
                      <option key={ex} value={ex}>
                        {ex}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Entrance Rank</label>
                  <input
                    type="number"
                    min="1"
                    value={profileForm.examRank}
                    onChange={(e) => setProfileForm({ ...profileForm, examRank: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Guardian Name</label>
                  <input
                    value={profileForm.guardianName}
                    onChange={(e) => setProfileForm({ ...profileForm, guardianName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Guardian Phone</label>
                  <input
                    value={profileForm.guardianPhone}
                    onChange={(e) => setProfileForm({ ...profileForm, guardianPhone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#BDD4E7] rounded-sm"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2 text-sm font-medium text-white bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm cursor-pointer disabled:opacity-60"
                >
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          )}
        </main>
      </div>

      <DocumentPreviewModal document={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  );
}
