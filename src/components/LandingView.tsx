import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  BookOpenCheck,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FileSpreadsheet,
  GitBranch,
  GraduationCap,
  Home,
  MapPin,
  Menu,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import {
  formatCurrencyINR,
  formatDateShort,
  JOURNEY_STAGES,
} from '../lib/domain.ts';
import { ADMISSION_MODES, type AdmissionMode } from './EligibilityPage.tsx';
import type { PublicOverview } from '../types/app.ts';

interface LandingViewProps {
  overview: PublicOverview | null;
  loadingOverview: boolean;
  isAuthenticated: boolean;
  userRole: string | null;
  onOpenStudentPortal: () => void;
  onOpenAdminPortal: () => void;
  onSelectEligibilityMode: (mode: AdmissionMode) => void;
}

const CAMPUS_HERO = '/src/assets/images/oxblood_campus_hero_1797938531544.jpg';
const LIBRARY_IMG = '/src/assets/images/central_college_library_1797943884762.jpg';
const ORIENTATION_IMG = '/src/assets/images/oxblood_auditorium_1797938530972.jpg';

export function LandingView({
  overview,
  loadingOverview,
  isAuthenticated,
  userRole,
  onOpenStudentPortal,
  onOpenAdminPortal,
  onSelectEligibilityMode,
}: LandingViewProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [libImgFailed, setLibImgFailed] = useState(false);
  const [eventImgFailed, setEventImgFailed] = useState(false);
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const navigateSection = (id: string) => {
    setMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const departments = Array.from(
    new Set((overview?.courses || []).map((c) => c.department)),
  );
  const filteredCourses = (overview?.courses || []).filter((c) =>
    deptFilter === 'all' ? true : c.department === deptFilter,
  );

  const handlePrimaryAction =
    isAuthenticated && userRole === 'admin' ? onOpenAdminPortal : onOpenStudentPortal;

  return (
    <div className="min-h-screen bg-[#F2FAFF] text-[#0F172A]">
      {/* Strict 3-zone Top Bar — Soft Multi-Shade Sky Blue */}
      <header className="sticky top-0 z-40 bg-gradient-to-r from-[#E4F4FE]/95 via-[#D6EEFE]/95 to-[#E4F4FE]/95 backdrop-blur-md border-b border-[#9AD2FA]/70">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 shrink-0" ref={menuRef}>
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Open site navigation menu"
                title="All options"
                className="p-1.5 text-[#0C4A6E] hover:text-[#0284C7] hover:bg-white/65 rounded-sm transition-colors cursor-pointer flex items-center justify-center"
              >
                <Menu className="w-5 h-5" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="OnboardEdu options"
                  className="absolute left-0 top-full mt-2.5 w-64 bg-[#F5FBFF] border border-[#9AD2FA] rounded-sm shadow-xl py-2 z-50"
                >
                  <p className="px-4 py-1.5 text-[11px] font-medium tracking-wider text-[#0284C7]">
                    Explore
                  </p>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateSection('top')}
                    className="w-full px-4 py-2 text-left text-sm text-[#0C4A6E] hover:bg-[#DCF0FE] transition-colors flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
                  >
                    <Home className="w-4 h-4 text-[#0284C7] shrink-0" />
                    <span>Home</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateSection('eligibility')}
                    className="w-full px-4 py-2 text-left text-sm text-[#0C4A6E] hover:bg-[#DCF0FE] transition-colors flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
                  >
                    <ClipboardCheck className="w-4 h-4 text-[#0284C7] shrink-0" />
                    <span>Eligibility Checker</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateSection('programs')}
                    className="w-full px-4 py-2 text-left text-sm text-[#0C4A6E] hover:bg-[#DCF0FE] transition-colors flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="w-4 h-4 text-[#0284C7] shrink-0" />
                    <span>Engineering Branches</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateSection('workflow')}
                    className="w-full px-4 py-2 text-left text-sm text-[#0C4A6E] hover:bg-[#DCF0FE] transition-colors flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
                  >
                    <GitBranch className="w-4 h-4 text-[#0284C7] shrink-0" />
                    <span>Admission Workflow</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateSection('updates')}
                    className="w-full px-4 py-2 text-left text-sm text-[#0C4A6E] hover:bg-[#DCF0FE] transition-colors flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
                  >
                    <Bell className="w-4 h-4 text-[#0284C7] shrink-0" />
                    <span>Orientation & Updates</span>
                  </button>

                  <div className="my-2 border-t border-[#CBE6FA]" />

                  <p className="px-4 py-1.5 text-[11px] font-medium tracking-wider text-[#0284C7]">
                    Portals
                  </p>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenStudentPortal();
                    }}
                    className="w-full px-4 py-2 text-left text-sm text-[#0C4A6E] hover:bg-[#DCF0FE] transition-colors flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
                  >
                    <GraduationCap className="w-4 h-4 text-[#0284C7] shrink-0" />
                    <span>Student Portal</span>
                  </button>
                </div>
              )}
            </div>

            <a
              href="#top"
              className="font-display text-2xl font-semibold tracking-tight text-[#0C4A6E] whitespace-nowrap shrink-0"
            >
              OnboardEdu
            </a>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#1E4D6E]">
            <a
              href="#programs"
              className="hover:text-[#0284C7] transition-colors underline-offset-4 hover:underline whitespace-nowrap shrink-0"
            >
              Programs
            </a>
            <a
              href="#eligibility"
              className="hover:text-[#0284C7] transition-colors underline-offset-4 hover:underline whitespace-nowrap shrink-0"
            >
              Eligibility
            </a>
            <a
              href="#workflow"
              className="hover:text-[#0284C7] transition-colors underline-offset-4 hover:underline whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="#updates"
              className="hover:text-[#0284C7] transition-colors underline-offset-4 hover:underline whitespace-nowrap shrink-0"
            >
              Updates
            </a>
          </nav>
        </div>
      </header>

      <main id="top">
        {/* Airy Multi-Shade Light Sky Blue Hero Band */}
        <section className="bg-gradient-to-br from-[#F2FAFF] via-[#D7EFFD] to-[#BAE4FC] text-[#0C4A6E]">
          <div className="max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-24">
            <div className="grid lg:grid-cols-12 gap-12 lg:gap-14 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-semibold tracking-wider text-[#0284C7] mb-5">
                  2027–28 Academic Cycle · Engineering Admissions
                </p>
                <h1
                  className="font-display font-medium text-[#0C4A6E] leading-[1.03] max-w-xl"
                  style={{ fontSize: 'clamp(2.8rem, 4.9vw, 4.5rem)', textWrap: 'balance' }}
                >
                  From Admission to{' '}
                  <em className="italic font-normal text-[#0284C7]">Onboarding,</em>{' '}
                  All in One Place.
                </h1>
                <p className="mt-6 text-base text-[#1E4D6E] leading-relaxed max-w-lg">
                  A centralized admissions platform where engineering applicants evaluate eligibility, submit verified documents, and follow their offer—while admissions staff review records and onboard incoming cohorts.
                </p>
                <div className="mt-10 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={onOpenStudentPortal}
                    className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Student Portal</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateSection('eligibility')}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-[#0369A1] bg-white/85 border border-[#7CC7F7] hover:bg-white hover:border-[#0284C7] rounded-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Check Eligibility</span>
                  </button>
                </div>
                <p className="mt-7 text-xs text-[#2E5E7E]">
                  28 B.Tech Engineering branches · 120 seats each · ₹2,40,000 annual tuition
                </p>
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-80 sm:h-[420px] lg:h-full min-h-[380px] rounded-sm overflow-hidden border border-[#93D2FA] bg-[#D6EEFE] shadow-md">
                  {!heroImgFailed ? (
                    <img
                      src={CAMPUS_HERO}
                      alt="Engineering university campus courtyard and colonnades at dusk"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-8 text-[#0369A1]">
                      <div className="text-center">
                        <Building2 className="w-10 h-10 mx-auto mb-3 opacity-80" />
                        <p className="font-display text-2xl font-medium">OnboardEdu Campus</p>
                      </div>
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0C4A6E]/88 via-[#0369A1]/45 to-transparent p-7 text-white">
                    <p className="text-xs font-medium text-[#BAE6FD]">Unified Campus Intake</p>
                    <p className="font-display text-xl font-medium mt-1 leading-snug">
                      Structured admissions review across 28 B.Tech Engineering branches
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width 4-column layered powder-blue quantitative strip */}
          <div className="border-t border-[#93D2FA]/80 bg-gradient-to-r from-[#CBE8FD] via-[#BCE1FC] to-[#CBE8FD]">
            <div className="max-w-7xl mx-auto px-6 lg:px-10 py-7 grid grid-cols-2 lg:grid-cols-4 gap-8">
              <div>
                <p className="text-xs font-medium text-[#1E587D]">Engineering Branches</p>
                <p className="font-display text-4xl font-semibold text-[#0C4A6E] tabular-nums mt-1">
                  {loadingOverview ? '—' : overview?.stats.activePrograms ?? 28}
                </p>
              </div>
              <div className="lg:border-l lg:border-[#7CC7F7]/80 lg:pl-8">
                <p className="text-xs font-medium text-[#1E587D]">Total Seat Capacity</p>
                <p className="font-display text-4xl font-semibold text-[#0C4A6E] tabular-nums mt-1">
                  {loadingOverview ? '—' : (overview?.stats.totalSeats ?? 3360).toLocaleString()}
                </p>
              </div>
              <div className="lg:border-l lg:border-[#7CC7F7]/80 lg:pl-8">
                <p className="text-xs font-medium text-[#1E587D]">Applications Tracked</p>
                <p className="font-display text-4xl font-semibold text-[#0C4A6E] tabular-nums mt-1">
                  {loadingOverview ? '—' : (overview?.stats.applicationsProcessed ?? 0).toLocaleString()}
                </p>
              </div>
              <div className="lg:border-l lg:border-[#7CC7F7]/80 lg:pl-8">
                <p className="text-xs font-medium text-[#1E587D]">Admission to Onboarding</p>
                <p className="font-display text-4xl font-semibold text-[#0284C7] tabular-nums mt-1">
                  8 stages
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Mode-of-Admission Eligibility Selector — Warm Parchment Canvas */}
        <section id="eligibility" className="max-w-7xl mx-auto px-6 lg:px-10 py-20 lg:py-24">
          <div className="grid lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-6">
              <p className="text-xs font-medium tracking-wider text-[#0369A1] mb-3">
                01. Eligibility Checker
              </p>
              <h2
                className="font-display font-medium text-[#0F172A] leading-[1.08]"
                style={{ fontSize: 'clamp(2rem, 3.2vw, 2.9rem)', textWrap: 'balance' }}
              >
                Select Your Mode of Admission
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#475569] max-w-xl">
                Choose the admission pathway you are applying through. Selecting an option will take you to a dedicated page to enter your details and evaluate your eligible engineering branches.
              </p>

              <div className="mt-8 grid sm:grid-cols-2 gap-4">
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
                      className="group text-left bg-white border border-[#CFE0EE] hover:border-[#0369A1] rounded-sm p-6 transition-colors cursor-pointer flex flex-col justify-between min-h-[168px]"
                    >
                      <div>
                        <div className="w-9 h-9 rounded-sm bg-[#E0F2FE] border border-[#BAE6FD] flex items-center justify-center mb-4">
                          <ModeIcon className="w-4 h-4 text-[#0369A1]" />
                        </div>
                        <h3 className="font-display text-xl font-semibold text-[#0F172A] group-hover:text-[#0369A1] transition-colors">
                          {m.shortTitle === '12th Boards' ? '12th Board Percentage' : m.shortTitle}
                        </h3>
                        <p className="text-xs text-[#52647A] mt-1 leading-relaxed">
                          {m.subtitle}
                        </p>
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#0369A1]">
                        <span>Continue</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="mt-5 text-xs text-[#64748B] leading-relaxed">
                Eligibility does not guarantee admission. Final offers depend on seat availability and verified original documents.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="bg-white border border-[#CFE0EE] rounded-sm overflow-hidden">
                <div className="h-72 sm:h-80 w-full overflow-hidden bg-[#0EA5E9]">
                  {!libImgFailed ? (
                    <img
                      src={LIBRARY_IMG}
                      alt="Central library of the college featuring multi-level walnut bookshelves, long oak study tables with brass lamps, and students studying in natural daylight"
                      referrerPolicy="no-referrer"
                      onError={() => setLibImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#BAE6FD]">
                      <Building2 className="w-8 h-8" />
                    </div>
                  )}
                </div>
                <div className="p-8">
                  <h3 className="font-display text-2xl font-medium text-[#0F172A]">
                    Four Accepted Admission Pathways
                  </h3>
                  <p className="text-sm text-[#475569] mt-2.5 leading-relaxed">
                    Whether you qualified via JEE, CUET, your Class 12 board percentage, or our College Entrance test, each mode opens a tailored form built for that exact evaluation route.
                  </p>
                  <div className="mt-6 grid sm:grid-cols-2 gap-6 pt-6 border-t border-[#E2EDF7] text-xs text-[#475569]">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#14532D] shrink-0 mt-0.5" />
                      <span>Instant comparison across all 28 B.Tech engineering branches.</span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-[#0369A1] shrink-0 mt-0.5" />
                      <span>Dedicated questions matching your selected admission mode.</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 28 Engineering Branches Directory — Crisp White Band */}
        <section id="programs" className="bg-white border-y border-[#DCE9F5] py-20 lg:py-24">
          <div className="max-w-7xl mx-auto px-6 lg:px-10">
            <div className="flex flex-wrap items-end justify-between gap-6 mb-7">
              <div>
                <p className="text-xs font-medium tracking-wider text-[#0369A1] mb-3">
                  02. Engineering Offerings
                </p>
                <h2
                  className="font-display font-medium text-[#0F172A] leading-[1.08]"
                  style={{ fontSize: 'clamp(2rem, 3.2vw, 2.9rem)' }}
                >
                  Engineering Branches & Intake
                </h2>
              </div>
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="text-sm font-medium text-[#0369A1] hover:text-[#075985] underline underline-offset-4 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Apply to a branch</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {departments.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#E0F2FE] border border-[#DCE9F5] rounded-sm w-fit mb-7">
                <button
                  type="button"
                  onClick={() => setDeptFilter('all')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                    deptFilter === 'all'
                      ? 'bg-[#0284C7] text-[#F8FCFF]'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  All ({overview?.courses.length ?? 0})
                </button>
                {departments.map((dept) => (
                  <button
                    key={dept}
                    type="button"
                    onClick={() => setDeptFilter(dept)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                      deptFilter === dept
                        ? 'bg-[#0284C7] text-[#F8FCFF]'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {dept.replace(/^Department of\s+/i, '')}
                  </button>
                ))}
              </div>
            )}

            <div className="overflow-x-auto border-t border-b border-[#BDD4E7]">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#F8FCFF] border-b border-[#DCE9F5]">
                  <tr className="text-xs font-medium text-[#475569]">
                    <th className="py-3.5 px-4">Branch</th>
                    <th className="py-3.5 px-4">Level & Duration</th>
                    <th className="py-3.5 px-4">Accepted Exams</th>
                    <th className="py-3.5 px-4 text-right">Intake</th>
                    <th className="py-3.5 px-4 text-right">Annual Tuition</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2EDF7] text-sm">
                  {filteredCourses.length > 0 ? filteredCourses.map((course) => (
                    <tr key={course.id} className="hover:bg-[#F8FCFF] transition-colors">
                      <td className="py-4 px-4">
                        <p className="font-medium text-[#0F172A]">{course.name}</p>
                        <p className="text-xs text-[#52647A] mt-0.5">
                          <span className="font-mono text-[#0369A1]">{course.code}</span> · {course.department}
                        </p>
                      </td>
                      <td className="py-4 px-4 text-[#475569] whitespace-nowrap">
                        {course.degreeLevel} · {course.durationYears} yrs
                      </td>
                      <td className="py-4 px-4 text-xs text-[#475569]">
                        {course.acceptedExams.split(',').join(' / ')}
                      </td>
                      <td className="py-4 px-4 text-right tabular-nums text-[#0F172A]">
                        {course.intakeCapacity}
                      </td>
                      <td className="py-4 px-4 text-right tabular-nums text-[#0F172A] whitespace-nowrap">
                        {formatCurrencyINR(course.tuitionPerYear)}
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={5} className="py-10 px-4 text-center text-sm text-[#52647A]">
                        {loadingOverview ? 'Loading engineering branches...' : 'No engineering branches found for this department.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 8-Stage Journey Workflow — Layered Light Sky Blue Band */}
        <section id="workflow" className="bg-gradient-to-br from-[#E6F4FE] via-[#CEEAFE] to-[#B7E1FC] border-y border-[#9AD2FA] text-[#0C4A6E] py-20 lg:py-24">
          <div className="max-w-7xl mx-auto px-6 lg:px-10">
            <div className="max-w-2xl mb-14">
              <p className="text-xs font-semibold tracking-wider text-[#0284C7] mb-3">
                03. End-to-End Lifecycle
              </p>
              <h2
                className="font-display font-medium text-[#0C4A6E] leading-[1.08]"
                style={{ fontSize: 'clamp(2.1rem, 3.4vw, 3.1rem)', textWrap: 'balance' }}
              >
                One Transparent Journey From First Form to First Lecture
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-12 border-t border-[#7CC7F7] pt-10">
              {JOURNEY_STAGES.map((stage, idx) => (
                <div key={stage.key} className="flex flex-col">
                  <span className="font-display italic text-3xl text-[#0284C7] tabular-nums leading-none">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <h3 className="font-display text-xl font-semibold text-[#0C4A6E] mt-4">
                    {stage.label}
                  </h3>
                  <p className="text-sm text-[#1E4D6E] mt-1.5 leading-relaxed">
                    {stage.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Announcements & Orientation Events — Glacial Mist Split */}
        <section id="updates" className="bg-gradient-to-b from-[#F5FBFF] to-[#E8F5FE] py-20 lg:py-24">
          <div className="max-w-7xl mx-auto px-6 lg:px-10">
            <div className="grid lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-5">
                <p className="text-xs font-medium tracking-wider text-[#0369A1] mb-3">
                  04. Campus Updates
                </p>
                <h2
                  className="font-display font-medium text-[#0F172A] leading-[1.08]"
                  style={{ fontSize: 'clamp(2rem, 3.2vw, 2.9rem)' }}
                >
                  Orientation & Important Dates
                </h2>
                <p className="mt-3.5 text-sm text-[#475569] leading-relaxed">
                  Stay aligned with document submission deadlines, round decision notices, orientation programmes, and department induction events.
                </p>
                <div className="mt-7 rounded-sm overflow-hidden border border-[#CFE0EE] bg-[#0EA5E9] h-64">
                  {!eventImgFailed ? (
                    <img
                      src={ORIENTATION_IMG}
                      alt="University lecture auditorium with burgundy velvet seating and warm walnut acoustic walls"
                      referrerPolicy="no-referrer"
                      onError={() => setEventImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#BAE6FD]">
                      <FileCheck2 className="w-8 h-8" />
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-7 divide-y divide-[#CFE0EE] border-t border-b border-[#CFE0EE]">
                {overview?.announcements.slice(0, 5).map((item) => (
                  <article key={item.id} className="py-6">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#52647A]">
                      <span className="font-medium text-[#0369A1]">{item.category}</span>
                      {item.isPinned && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#0F172A] font-medium">Pinned</span>
                        </>
                      )}
                      {item.eventDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Calendar className="w-3.5 h-3.5 text-[#0369A1]" aria-hidden="true" />
                            {formatDateShort(item.eventDate)}
                            {item.eventTime ? `, ${item.eventTime}` : ''}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-2xl font-medium text-[#0F172A] mt-1.5">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#475569] mt-1.5 leading-relaxed">{item.content}</p>
                    {item.venue && (
                      <p className="text-xs text-[#52647A] mt-2.5 inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#0369A1]" aria-hidden="true" />
                        <span>{item.venue}</span>
                        <span aria-hidden="true" className="mx-1">·</span>
                        <span>{item.targetAudience}</span>
                      </p>
                    )}
                  </article>
                )) || (
                  <p className="py-10 text-sm text-[#52647A]">Loading latest campus updates...</p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Developer's Note — Crisp Editorial Band */}
        <section id="developer" className="bg-white border-t border-[#DCE9F5] py-16 lg:py-20">
          <div className="max-w-5xl mx-auto px-6 lg:px-10">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-8 sm:gap-10">
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden border-2 border-[#7DD3FC] bg-[#E0F2FE] shrink-0 shadow-sm">
                <img
                  src="/assets/aistudio/Professional_Portrait_with_Window_Shadows_71820133.png"
                  alt="Raj Mishra, Developer of OnboardEdu"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="text-center sm:text-left">
                <p className="text-xs font-medium tracking-wider text-[#0369A1] mb-2">
                  Developer&apos;s Note
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#0F172A] leading-tight">
                  Developed by Raj Mishra
                </h2>
                <p className="mt-3 text-sm sm:text-[15px] text-[#475569] leading-relaxed max-w-2xl">
                  OnboardEdu was built to simplify the entire journey from college admission to student onboarding in one unified, transparent platform. Whether applicants are checking eligibility across JEE, CUET, Class 12 board percentage, or college entrance pathways, submitting verified documents, or tracking their offer—and whether admissions staff are reviewing records or coordinating campus orientation—every step stays clear, organized, and accessible in one place.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-gradient-to-r from-[#D7EFFD] via-[#C3E4FC] to-[#D7EFFD] text-[#1E4D6E] border-t border-[#93D2FA]">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="font-display text-2xl font-semibold text-[#0C4A6E]">OnboardEdu</p>
            <p className="text-xs text-[#2E5E7E] mt-1">
              From Admission to Onboarding, All in One Place.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-[#1E4D6E] font-medium">
            <button type="button" onClick={onOpenStudentPortal} className="hover:text-[#0284C7] transition-colors cursor-pointer">
              Student Portal
            </button>
            <a href="#programs" className="hover:text-[#0284C7] transition-colors">Branches</a>
            <a href="#eligibility" className="hover:text-[#0284C7] transition-colors">Eligibility</a>
            <a href="#updates" className="hover:text-[#0284C7] transition-colors">Updates</a>
            <button
              type="button"
              onClick={onOpenAdminPortal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/80 hover:bg-white text-[#0C4A6E] border border-[#7CC7F7] hover:border-[#0284C7] rounded-sm transition-colors cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-[#0284C7]" />
              <span>Admin Portal</span>
            </button>
            <span className="text-[#3C6E8F]">© 2027 OnboardEdu</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
