import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  LockKeyhole,
  LogIn,
  Mail,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  type EligibilityResult,
} from '../lib/domain.ts';
import { StatusText } from './StatusText.tsx';
import type { PublicOverview } from '../types/app.ts';

export type AdmissionMode = 'jee' | 'cuet' | 'boards' | 'college-entrance';

export interface AdmissionModeConfig {
  id: AdmissionMode;
  examValue: 'JEE' | 'CUET' | 'Boards Percentage' | 'College Entrance';
  title: string;
  shortTitle: string;
  subtitle: string;
  description: string;
}

export const ADMISSION_MODES: AdmissionModeConfig[] = [
  {
    id: 'jee',
    examValue: 'JEE',
    title: 'JEE Admission',
    shortTitle: 'JEE',
    subtitle: 'Joint Entrance Examination',
    description: 'Check engineering branch eligibility using your JEE percentile, All India Rank, and Class 12 marks.',
  },
  {
    id: 'cuet',
    examValue: 'CUET',
    title: 'CUET Admission',
    shortTitle: 'CUET',
    subtitle: 'Common University Entrance Test',
    description: 'Evaluate eligibility with your CUET normalized score, rank (if issued), and qualifying Class 12 percentage.',
  },
  {
    id: 'boards',
    examValue: 'Boards Percentage',
    title: '12th Board Percentage',
    shortTitle: '12th Boards',
    subtitle: 'Direct Merit Qualification',
    description: 'Apply using your Class 12 board aggregate and PCM percentage—no entrance rank required.',
  },
  {
    id: 'college-entrance',
    examValue: 'College Entrance',
    title: 'College Entrance',
    shortTitle: 'College Entrance',
    subtitle: 'Institute Admission Test',
    description: 'Enter your institute-conducted entrance test score, rank, and Class 12 qualifying marks.',
  },
];

const BOARDS = ['CBSE', 'ISC / ICSE', 'State Board', 'IB', 'NIOS', 'Other'];

interface EligibilityPageProps {
  mode: AdmissionMode;
  overview: PublicOverview | null;
  isAuthenticated: boolean;
  signingIn: boolean;
  authError?: string;
  onClearAuthError?: () => void;
  onStudentLogin: (email: string, password: string) => Promise<boolean>;
  onStudentRegister: (fullName: string, email: string, password: string) => Promise<boolean>;
  onSelectMode: (mode: AdmissionMode) => void;
  onBack: () => void;
  onGoHome: () => void;
  onOpenStudentPortal: () => void;
}

export function EligibilityPage({
  mode,
  overview,
  isAuthenticated,
  signingIn,
  authError,
  onClearAuthError,
  onStudentLogin,
  onStudentRegister,
  onSelectMode,
  onBack,
  onGoHome,
  onOpenStudentPortal,
}: EligibilityPageProps) {
  const config = ADMISSION_MODES.find((m) => m.id === mode) || ADMISSION_MODES[0];

  const [fullName, setFullName] = useState('');
  const [boardName, setBoardName] = useState('CBSE');
  const [percentage, setPercentage] = useState('');
  const [pcmPercentage, setPcmPercentage] = useState('');
  const [examScore, setExamScore] = useState('');
  const [rank, setRank] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [category, setCategory] = useState('General');
  const [domicileState, setDomicileState] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'eligible' | 'manual_review_required' | 'not_eligible'>('all');

  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<EligibilityResult[] | null>(null);
  const [disclaimer, setDisclaimer] = useState('');
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [pendingCheck, setPendingCheck] = useState(false);
  const [promptMode, setPromptMode] = useState<'login' | 'register'>('register');
  const [promptName, setPromptName] = useState('');
  const [promptEmail, setPromptEmail] = useState('');
  const [promptPassword, setPromptPassword] = useState('');
  const [promptError, setPromptError] = useState('');

  useEffect(() => {
    setResults(null);
    setError('');
    setStatusFilter('all');
    setShowLoginPrompt(false);
    setPendingCheck(false);
  }, [mode]);

  const runEvaluation = async () => {
    setChecking(true);
    setError('');

    const effectivePct =
      percentage.trim() !== ''
        ? Number(percentage)
        : mode === 'boards' && pcmPercentage.trim() !== ''
          ? Number(pcmPercentage)
          : null;

    try {
      const res = await fetch('/api/public/check-eligibility', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          percentage: effectivePct,
          rank: mode === 'boards' || rank.trim() === '' ? null : Number(rank),
          entranceExam: config.examValue,
          category,
          domicileState: domicileState.trim() || undefined,
          courseId: selectedCourseId ? Number(selectedCourseId) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not evaluate eligibility.');
      setResults(data.results || []);
      setDisclaimer(data.disclaimer || '');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to check eligibility right now.');
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && pendingCheck) {
      setPendingCheck(false);
      setShowLoginPrompt(false);
      runEvaluation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, pendingCheck]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setPendingCheck(true);
      setShowLoginPrompt(true);
      return;
    }
    await runEvaluation();
  };

  const filteredResults = (results || []).filter((r) =>
    statusFilter === 'all' ? true : r.status === statusFilter,
  );
  const eligibleCount = (results || []).filter((r) => r.status === 'eligible').length;
  const reviewCount = (results || []).filter((r) => r.status === 'manual_review_required').length;

  const ModeIcon =
    mode === 'jee'
      ? Award
      : mode === 'cuet'
        ? BookOpenCheck
        : mode === 'boards'
          ? FileSpreadsheet
          : Building2;

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F4FAFF] via-[#E8F5FE] to-[#DCF0FE] text-[#0F172A] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-gradient-to-r from-[#E4F4FE]/95 via-[#D6EEFE]/95 to-[#E4F4FE]/95 backdrop-blur-md border-b border-[#9AD2FA]/70">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              title="Back"
              className="p-1.5 text-[#0C4A6E] hover:text-[#0284C7] hover:bg-white/65 rounded-sm transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="font-display text-2xl font-semibold tracking-tight text-[#0C4A6E] whitespace-nowrap shrink-0 cursor-pointer"
            >
              OnboardEdu
            </button>
            <span className="text-[#5C93BA] hidden sm:inline">/</span>
            <span className="text-xs font-medium text-[#1E4D6E] hidden sm:inline truncate">
              Eligibility Checker · {config.shortTitle}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenStudentPortal}
            className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Student Portal
          </button>
        </div>
      </header>

      {/* Mode Header Banner */}
      <section className="bg-gradient-to-br from-[#075985] via-[#0369A1] to-[#075985] text-[#F8FCFF] border-b border-[#E0F2FE]/12">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-10 lg:py-12">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-medium tracking-wider text-[#7DD3FC] mb-3">
                <ModeIcon className="w-4 h-4" />
                <span>{config.subtitle}</span>
              </div>
              <h1
                className="font-display font-medium text-[#F8FCFF] leading-[1.06]"
                style={{ fontSize: 'clamp(2.2rem, 3.6vw, 3.2rem)' }}
              >
                {config.title} Eligibility
              </h1>
              <p className="mt-2.5 text-sm text-[#E0F2FE] leading-relaxed">
                {config.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0C4A6E]/70 border border-[#E0F2FE]/15 rounded-sm">
              {ADMISSION_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMode(m.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                    m.id === mode
                      ? 'bg-[#E0F2FE] text-[#0C4A6E]'
                      : 'text-[#CFE8FA] hover:text-white'
                  }`}
                >
                  {m.shortTitle}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 lg:px-10 py-12">
        <div className="grid lg:grid-cols-12 gap-10 items-start">
          {/* Information Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 bg-white border border-[#CFE0EE] rounded-sm p-7 space-y-5"
          >
            <div>
              <h2 className="font-display text-2xl font-medium text-[#0F172A]">
                Enter Your Details
              </h2>
              <p className="text-xs text-[#52647A] mt-1">
                Provide your {config.shortTitle} information below to evaluate your eligible engineering branches.
              </p>
            </div>

            <div>
              <label htmlFor="el-name" className="block text-xs font-medium text-[#334155] mb-1.5">
                Full Name (Optional)
              </label>
              <input
                id="el-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A]"
              />
            </div>

            {/* Mode-specific fields */}
            {mode === 'jee' && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="el-jee-score" className="block text-xs font-medium text-[#334155] mb-1.5">
                      JEE Percentile / Score
                    </label>
                    <input
                      id="el-jee-score"
                      type="text"
                      value={examScore}
                      onChange={(e) => setExamScore(e.target.value)}
                      placeholder="e.g. 96.4 %ile"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A] tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="el-jee-rank" className="block text-xs font-medium text-[#334155] mb-1.5">
                      JEE All India Rank *
                    </label>
                    <input
                      id="el-jee-rank"
                      type="number"
                      min="1"
                      required
                      value={rank}
                      onChange={(e) => setRank(e.target.value)}
                      placeholder="e.g. 12500"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A] tabular-nums"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="el-jee-pct" className="block text-xs font-medium text-[#334155] mb-1.5">
                      Class 12 Aggregate % *
                    </label>
                    <input
                      id="el-jee-pct"
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      required
                      value={percentage}
                      onChange={(e) => setPercentage(e.target.value)}
                      placeholder="e.g. 88.5"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A] tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="el-jee-roll" className="block text-xs font-medium text-[#334155] mb-1.5">
                      Application / Roll No.
                    </label>
                    <input
                      id="el-jee-roll"
                      type="text"
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A] font-mono"
                    />
                  </div>
                </div>
              </>
            )}

            {mode === 'cuet' && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="el-cuet-score" className="block text-xs font-medium text-[#334155] mb-1.5">
                      CUET Score / Percentile *
                    </label>
                    <input
                      id="el-cuet-score"
                      type="text"
                      required
                      value={examScore}
                      onChange={(e) => setExamScore(e.target.value)}
                      placeholder="e.g. 540 / 600"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A] tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="el-cuet-rank" className="block text-xs font-medium text-[#334155] mb-1.5">
                      CUET Rank (Optional)
                    </label>
                    <input
                      id="el-cuet-rank"
                      type="number"
                      min="1"
                      value={rank}
                      onChange={(e) => setRank(e.target.value)}
                      placeholder="e.g. 9500"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A] tabular-nums"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="el-cuet-pct" className="block text-xs font-medium text-[#334155] mb-1.5">
                      Class 12 Aggregate % *
                    </label>
                    <input
                      id="el-cuet-pct"
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      required
                      value={percentage}
                      onChange={(e) => setPercentage(e.target.value)}
                      placeholder="e.g. 86.0"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A] tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="el-cuet-roll" className="block text-xs font-medium text-[#334155] mb-1.5">
                      CUET Application No.
                    </label>
                    <input
                      id="el-cuet-roll"
                      type="text"
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A] font-mono"
                    />
                  </div>
                </div>
              </>
            )}

            {mode === 'boards' && (
              <>
                <div>
                  <label htmlFor="el-board" className="block text-xs font-medium text-[#334155] mb-1.5">
                    Class 12 Board *
                  </label>
                  <select
                    id="el-board"
                    value={boardName}
                    onChange={(e) => setBoardName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A]"
                  >
                    {BOARDS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="el-board-pct" className="block text-xs font-medium text-[#334155] mb-1.5">
                      Overall 12th % *
                    </label>
                    <input
                      id="el-board-pct"
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      required
                      value={percentage}
                      onChange={(e) => setPercentage(e.target.value)}
                      placeholder="e.g. 91.2"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A] tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="el-pcm-pct" className="block text-xs font-medium text-[#334155] mb-1.5">
                      PCM Aggregate %
                    </label>
                    <input
                      id="el-pcm-pct"
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={pcmPercentage}
                      onChange={(e) => setPcmPercentage(e.target.value)}
                      placeholder="e.g. 93.0"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A] tabular-nums"
                    />
                  </div>
                </div>
              </>
            )}

            {mode === 'college-entrance' && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="el-col-score" className="block text-xs font-medium text-[#334155] mb-1.5">
                      Entrance Test Score *
                    </label>
                    <input
                      id="el-col-score"
                      type="text"
                      required
                      value={examScore}
                      onChange={(e) => setExamScore(e.target.value)}
                      placeholder="e.g. 142 / 200"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A] tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="el-col-rank" className="block text-xs font-medium text-[#334155] mb-1.5">
                      Entrance Rank *
                    </label>
                    <input
                      id="el-col-rank"
                      type="number"
                      min="1"
                      required
                      value={rank}
                      onChange={(e) => setRank(e.target.value)}
                      placeholder="e.g. 4200"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A] tabular-nums"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="el-col-pct" className="block text-xs font-medium text-[#334155] mb-1.5">
                      Class 12 Aggregate % *
                    </label>
                    <input
                      id="el-col-pct"
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      required
                      value={percentage}
                      onChange={(e) => setPercentage(e.target.value)}
                      placeholder="e.g. 84.5"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A] tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="el-col-roll" className="block text-xs font-medium text-[#334155] mb-1.5">
                      Hall Ticket / Roll No.
                    </label>
                    <input
                      id="el-col-roll"
                      type="text"
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A] font-mono"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Common Category, Domicile, Branch */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="el-cat" className="block text-xs font-medium text-[#334155] mb-1.5">
                  Category
                </label>
                <select
                  id="el-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A]"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="el-dom" className="block text-xs font-medium text-[#334155] mb-1.5">
                  Domicile State
                </label>
                <input
                  id="el-dom"
                  type="text"
                  value={domicileState}
                  onChange={(e) => setDomicileState(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="el-course" className="block text-xs font-medium text-[#334155] mb-1.5">
                Preferred Engineering Branch (Optional)
              </label>
              <select
                id="el-course"
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#BDD4E7] rounded-sm bg-[#F8FCFF] text-[#0F172A]"
              >
                <option value="">Compare all 28 engineering branches</option>
                {overview?.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {error && <p className="text-xs text-[#8B1A16] font-medium">{error}</p>}

            <button
              type="submit"
              disabled={checking}
              className="w-full py-3 px-4 text-sm font-medium text-[#F8FCFF] bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm transition-colors cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {checking && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{checking ? 'Submitting details...' : 'Submit Details'}</span>
            </button>

            <p className="text-xs text-[#64748B] leading-relaxed">
              Eligibility does not guarantee admission. Final offers depend on seat availability and verified original documents.
            </p>
          </form>

          {/* Results Column */}
          <div className="lg:col-span-7">
            {!results ? (
              <div className="bg-white border border-[#CFE0EE] rounded-sm p-10">
                <div className="w-11 h-11 rounded-sm bg-[#E0F2FE] border border-[#BAE6FD] flex items-center justify-center mb-5">
                  <ModeIcon className="w-5 h-5 text-[#0369A1]" />
                </div>
                <h3 className="font-display text-2xl font-medium text-[#0F172A]">
                  Ready to evaluate via {config.title}
                </h3>
                <p className="text-sm text-[#475569] mt-2 leading-relaxed max-w-xl">
                  Fill in your details on the left and submit to instantly compare your profile across all 28 B.Tech engineering branches. You will see which branches are Eligible, require Manual review, or do not meet current criteria.
                </p>

                <div className="mt-7 pt-6 border-t border-[#E2EDF7] grid sm:grid-cols-2 gap-5 text-xs text-[#475569]">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#14532D] shrink-0 mt-0.5" />
                    <span>Tailored assessment specifically for the {config.title} admission pathway.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[#0369A1] shrink-0 mt-0.5" />
                    <span>Category relaxation rules are applied automatically where applicable.</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-[#CFE0EE] rounded-sm overflow-hidden">
                <div className="px-7 py-5 border-b border-[#DCE9F5] flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display text-2xl font-medium text-[#0F172A]">
                      {fullName ? `Results for ${fullName}` : 'Eligibility Assessment Results'}
                    </h3>
                    <p className="text-xs text-[#52647A] mt-0.5 tabular-nums">
                      Mode: {config.title} · {category} · {eligibleCount} eligible · {reviewCount} manual review
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenStudentPortal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#F8FCFF] bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Proceed to Apply</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {results.length > 1 && (
                  <div className="px-7 py-3 bg-[#F8FCFF] border-b border-[#E2EDF7] flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'all', label: `All (${results.length})` },
                      { id: 'eligible', label: `Eligible (${eligibleCount})` },
                      { id: 'manual_review_required', label: `Manual Review (${reviewCount})` },
                      { id: 'not_eligible', label: 'Not Eligible' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setStatusFilter(f.id as typeof statusFilter)}
                        className={`px-3 py-1 text-xs font-medium rounded-sm cursor-pointer transition-colors ${
                          statusFilter === f.id
                            ? 'bg-[#0284C7] text-[#F8FCFF]'
                            : 'text-[#475569] hover:bg-[#E0F2FE]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="divide-y divide-[#E2EDF7] max-h-[580px] overflow-y-auto">
                  {filteredResults.length === 0 ? (
                    <p className="px-7 py-10 text-sm text-[#52647A] text-center">
                      No branches match the selected filter.
                    </p>
                  ) : (
                    filteredResults.map((r) => (
                      <div key={r.courseId} className="px-7 py-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-[#0F172A]">{r.courseName}</p>
                            <p className="text-xs text-[#52647A] mt-0.5 tabular-nums">
                              {r.department}
                              {mode === 'boards'
                                ? ` · Board Cutoff ${r.effectiveMinPercentage.toFixed(1)}%`
                                : ` · Cutoff ${r.effectiveMinPercentage.toFixed(1)}% · Max Rank ${r.effectiveMaxRank.toLocaleString()}`}
                            </p>
                          </div>
                          <StatusText status={r.status} />
                        </div>
                        <ul className="mt-2 space-y-1 text-xs text-[#475569]">
                          {r.reasons.map((reason, idx) => (
                            <li key={idx}>— {reason}</li>
                          ))}
                        </ul>
                      </div>
                    ))
                  )}
                </div>

                {disclaimer && (
                  <div className="px-7 py-3.5 bg-[#F8FCFF] border-t border-[#DCE9F5] text-xs text-[#52647A]">
                    {disclaimer}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {showLoginPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#062438]/70 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="eligibility-login-title"
        >
          <div className="w-full max-w-md bg-white border border-[#CFE0EE] rounded-sm p-8 shadow-2xl relative">
            <button
              type="button"
              onClick={() => {
                setShowLoginPrompt(false);
                setPendingCheck(false);
              }}
              aria-label="Close login prompt"
              className="absolute right-4 top-4 p-1.5 text-[#64748B] hover:text-[#0F172A] hover:bg-[#E0F2FE] rounded-sm transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-10 h-10 rounded-sm bg-[#E0F2FE] border border-[#BAE6FD] flex items-center justify-center mb-5">
              <LockKeyhole className="w-5 h-5 text-[#0369A1]" />
            </div>

            <p className="text-xs font-medium tracking-wider text-[#0369A1]">
              Login Required
            </p>
            <h2
              id="eligibility-login-title"
              className="font-display text-3xl font-medium text-[#0F172A] mt-1.5 leading-tight"
            >
              Sign in to View Your Results
            </h2>
            <p className="text-sm text-[#475569] mt-2.5 leading-relaxed">
              Your {config.shortTitle} details are ready. Sign in or create an account with your email to view eligibility across all 28 engineering branches.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-1.5 p-1 bg-[#E0F2FE] border border-[#CFE0EE] rounded-sm">
              <button
                type="button"
                onClick={() => {
                  setPromptMode('register');
                  setPromptError('');
                  onClearAuthError?.();
                }}
                className={`py-1.5 text-xs font-medium rounded-sm transition-colors cursor-pointer ${
                  promptMode === 'register'
                    ? 'bg-[#0284C7] text-white'
                    : 'text-[#0C4A6E] hover:bg-white/60'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setPromptMode('login');
                  setPromptError('');
                  onClearAuthError?.();
                }}
                className={`py-1.5 text-xs font-medium rounded-sm transition-colors cursor-pointer ${
                  promptMode === 'login'
                    ? 'bg-[#0284C7] text-white'
                    : 'text-[#0C4A6E] hover:bg-white/60'
                }`}
              >
                Already Registered
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setPromptError('');
                onClearAuthError?.();
                const emailTrim = promptEmail.trim();
                if (promptMode === 'register' && promptName.trim().length < 2) {
                  setPromptError('Please enter your full name.');
                  return;
                }
                if (!emailTrim || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
                  setPromptError('Please enter a valid email address.');
                  return;
                }
                if (promptMode === 'register' && promptPassword.length < 6) {
                  setPromptError('Password must be at least 6 characters.');
                  return;
                }
                if (!promptPassword) {
                  setPromptError('Please enter your password.');
                  return;
                }
                const ok =
                  promptMode === 'register'
                    ? await onStudentRegister(promptName.trim(), emailTrim, promptPassword)
                    : await onStudentLogin(emailTrim, promptPassword);
                if (ok) {
                  setShowLoginPrompt(false);
                }
              }}
              className="mt-4 space-y-3"
              noValidate
            >
              {promptMode === 'register' && (
                <div className="relative">
                  <User className="w-4 h-4 text-[#4C7391] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={promptName}
                    onChange={(e) => setPromptName(e.target.value)}
                    placeholder="Full name"
                    autoComplete="name"
                    disabled={signingIn}
                    className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-[#F4FAFF] text-[#0C4A6E] placeholder:text-[#7B99B0] border border-[#B5DCFA] focus:border-[#0284C7] focus:outline-none rounded-sm"
                  />
                </div>
              )}
              <div className="relative">
                <Mail className="w-4 h-4 text-[#4C7391] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={promptEmail}
                  onChange={(e) => setPromptEmail(e.target.value)}
                  placeholder="Email address"
                  autoComplete="email"
                  disabled={signingIn}
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-[#F4FAFF] text-[#0C4A6E] placeholder:text-[#7B99B0] border border-[#B5DCFA] focus:border-[#0284C7] focus:outline-none rounded-sm"
                />
              </div>
              <div className="relative">
                <LockKeyhole className="w-4 h-4 text-[#4C7391] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  value={promptPassword}
                  onChange={(e) => setPromptPassword(e.target.value)}
                  placeholder={promptMode === 'register' ? 'Password (min 6 characters)' : 'Password'}
                  autoComplete={promptMode === 'register' ? 'new-password' : 'current-password'}
                  disabled={signingIn}
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-[#F4FAFF] text-[#0C4A6E] placeholder:text-[#7B99B0] border border-[#B5DCFA] focus:border-[#0284C7] focus:outline-none rounded-sm"
                />
              </div>

              {(promptError || authError) && (
                <p
                  role="alert"
                  className="text-xs text-[#8B1A16] bg-[#FDF2F2] border border-[#E8C5C3] px-3 py-2 rounded-sm"
                >
                  {promptError || authError}
                </p>
              )}

              <button
                type="submit"
                disabled={signingIn}
                className="w-full py-3 px-4 text-sm font-medium text-[#F8FCFF] bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {signingIn ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
                <span>
                  {signingIn
                    ? 'Please wait...'
                    : promptMode === 'register'
                      ? 'Create Account & View Results'
                      : 'Sign in & View Results'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLoginPrompt(false);
                  setPendingCheck(false);
                }}
                className="w-full py-2.5 px-4 text-xs font-medium text-[#475569] border border-[#BDD4E7] hover:bg-[#F8FCFF] rounded-sm transition-colors cursor-pointer"
              >
                Back to details
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
