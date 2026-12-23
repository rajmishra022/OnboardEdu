import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ClipboardCheck,
  Eye,
  EyeOff,
  FilePlus2,
  GraduationCap,
  KeyRound,
  Loader2,
  LockKeyhole,
  LogIn,
  Mail,
  Shield,
  User,
} from 'lucide-react';

interface PortalGateProps {
  portal: 'student' | 'admin';
  mode: 'signin' | 'forbidden';
  currentEmail?: string;
  signingIn: boolean;
  initialStudentMode?: 'apply' | 'login';
  studentAuthError?: string;
  onClearStudentError?: () => void;
  onStudentLogin?: (email: string, password: string) => Promise<void>;
  onStudentRegister?: (fullName: string, email: string, password: string) => Promise<void>;
  adminAuthError?: string;
  onAdminLogin?: (userId: string, password: string) => Promise<void>;
  onAdminSetup?: (userId: string, password: string) => Promise<void>;
  onClearAdminError?: () => void;
  onSignOut: () => void;
  onGoHome: () => void;
  onGoToStudentPortal: () => void;
  onCheckEligibility?: () => void;
}

const LIBRARY_IMG = '/src/assets/images/oxblood_library_room_1797938532317.jpg';

export function PortalGate({
  portal,
  mode,
  currentEmail,
  signingIn,
  initialStudentMode = 'login',
  studentAuthError,
  onClearStudentError,
  onStudentLogin,
  onStudentRegister,
  adminAuthError,
  onAdminLogin,
  onAdminSetup,
  onClearAdminError,
  onSignOut,
  onGoHome,
  onGoToStudentPortal,
  onCheckEligibility,
}: PortalGateProps) {
  const isAdmin = portal === 'admin';
  const [adminMode, setAdminMode] = useState<'loading' | 'login' | 'setup'>('loading');
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');

  const [studentMode, setStudentMode] = useState<'apply' | 'login'>(initialStudentMode);
  const [studentName, setStudentName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [studentConfirmPassword, setStudentConfirmPassword] = useState('');
  const [showStudentPassword, setShowStudentPassword] = useState(false);
  const [studentLocalError, setStudentLocalError] = useState('');

  useEffect(() => {
    setStudentMode(initialStudentMode);
  }, [initialStudentMode]);

  useEffect(() => {
    if (!isAdmin || mode !== 'signin') return;
    let cancelled = false;
    setAdminMode('loading');
    fetch('/api/admin-auth/status')
      .then((res) => (res.ok ? res.json() : { mode: 'login' }))
      .then((data: { mode?: string }) => {
        if (cancelled) return;
        setAdminMode(data.mode === 'setup' ? 'setup' : 'login');
      })
      .catch(() => {
        if (!cancelled) setAdminMode('login');
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, mode]);

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError('');
    onClearAdminError?.();

    const trimmedUserId = userId.trim();
    if (!trimmedUserId) {
      setLocalError('Please enter your User ID.');
      return;
    }
    if (!password) {
      setLocalError('Please enter your password.');
      return;
    }

    if (adminMode === 'setup') {
      if (trimmedUserId.length < 3) {
        setLocalError('User ID must be at least 3 characters.');
        return;
      }
      if (!/^[a-zA-Z0-9._@-]+$/.test(trimmedUserId)) {
        setLocalError('User ID can only use letters, numbers, dots, underscores, @, or hyphens.');
        return;
      }
      if (password.length < 8) {
        setLocalError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Passwords do not match.');
        return;
      }
      await onAdminSetup?.(trimmedUserId, password);
      return;
    }

    await onAdminLogin?.(trimmedUserId, password);
  };

  const handleStudentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStudentLocalError('');
    onClearStudentError?.();

    const trimmedEmail = studentEmail.trim();
    if (studentMode === 'apply' && studentName.trim().length < 2) {
      setStudentLocalError('Please enter your full name.');
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setStudentLocalError('Please enter a valid email address.');
      return;
    }
    if (!studentPassword) {
      setStudentLocalError('Please enter your password.');
      return;
    }

    if (studentMode === 'apply') {
      if (studentPassword.length < 6) {
        setStudentLocalError('Password must be at least 6 characters.');
        return;
      }
      if (studentPassword !== studentConfirmPassword) {
        setStudentLocalError('Passwords do not match.');
        return;
      }
      await onStudentRegister?.(studentName.trim(), trimmedEmail, studentPassword);
      return;
    }

    await onStudentLogin?.(trimmedEmail, studentPassword);
  };

  const switchStudentMode = (next: 'apply' | 'login') => {
    setStudentMode(next);
    setStudentLocalError('');
    onClearStudentError?.();
  };

  if (mode === 'forbidden' && isAdmin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#ECF7FF] via-[#D5EEFE] to-[#BCE2FC] text-[#0C4A6E] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white/95 border border-[#93D2FA] rounded-sm p-8 shadow-lg">
          <div className="w-10 h-10 rounded-sm bg-[#E0F2FE] border border-[#93D2FA] flex items-center justify-center mb-5">
            <LockKeyhole className="w-5 h-5 text-[#0284C7]" />
          </div>
          <p className="text-xs font-semibold tracking-wider text-[#0284C7]">
            OnboardEdu · Restricted Access
          </p>
          <h1 className="font-display text-3xl font-medium mt-2 leading-tight text-[#0C4A6E]">
            Administrator Access Required
          </h1>
          <p className="text-sm text-[#355C7A] mt-3 leading-relaxed">
            You are signed in as <span className="font-mono text-[#0C4A6E]">{currentEmail}</span>, which is registered as a student account. The Admissions Console is restricted to authorized administrators.
          </p>
          <div className="mt-7 space-y-2.5">
            <button
              type="button"
              onClick={onGoToStudentPortal}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm transition-colors cursor-pointer"
            >
              Open Student Portal
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="w-full py-2.5 px-4 text-sm font-medium text-[#0C4A6E] bg-[#F0F9FF] border border-[#93D2FA] hover:bg-[#E0F2FE] rounded-sm transition-colors cursor-pointer"
            >
              Sign out and switch account
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="w-full py-2 text-xs text-[#2E5E7E] hover:text-[#0C4A6E] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to public site</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (isAdmin) {
    const displayedError = localError || adminAuthError || '';
    const isSetup = adminMode === 'setup';

    return (
      <div className="min-h-screen bg-gradient-to-br from-[#F2FAFF] via-[#D8EFFD] to-[#BAE4FC] text-[#0C4A6E] flex flex-col">
        <header className="h-16 px-6 lg:px-10 flex items-center justify-between bg-white/65 backdrop-blur-md border-b border-[#9AD2FA]/70">
          <button
            type="button"
            onClick={onGoHome}
            className="font-display text-2xl font-semibold tracking-tight text-[#0C4A6E] cursor-pointer"
          >
            OnboardEdu
          </button>
          <button
            type="button"
            onClick={onGoHome}
            className="text-xs font-medium text-[#1E4D6E] hover:text-[#0284C7] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white/95 border border-[#93D2FA] rounded-sm p-9 shadow-xl">
            <div className="w-10 h-10 rounded-sm bg-gradient-to-br from-[#E0F2FE] to-[#BAE6FD] border border-[#7CC7F7] flex items-center justify-center mb-6">
              <Shield className="w-5 h-5 text-[#0284C7]" />
            </div>
            <p className="text-xs font-semibold tracking-wider text-[#0284C7]">
              Admissions Staff Console
            </p>
            <h1 className="font-display text-3xl font-medium text-[#0C4A6E] mt-2 leading-tight">
              {isSetup ? 'Set Up Admin Credentials' : 'Sign in to Admin Portal'}
            </h1>
            <p className="text-sm text-[#355C7A] mt-2.5 leading-relaxed">
              {isSetup
                ? 'First-time setup: create the administrator User ID and password to lock and access the Admissions Console.'
                : 'Enter your administrator User ID and password to manage applications, documents, cutoffs, and notices.'}
            </p>

            {adminMode === 'loading' ? (
              <div className="mt-8 py-8 flex items-center justify-center gap-2.5 text-sm text-[#355C7A]">
                <Loader2 className="w-4 h-4 animate-spin text-[#0284C7]" />
                <span>Preparing sign-in...</span>
              </div>
            ) : (
              <form onSubmit={handleAdminSubmit} className="mt-6 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="admin-user-id"
                    className="block text-xs font-medium text-[#0C4A6E] mb-1.5"
                  >
                    User ID
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#4C7391] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-user-id"
                      type="text"
                      value={userId}
                      onChange={(e) => {
                        setUserId(e.target.value);
                        if (localError) setLocalError('');
                        onClearAdminError?.();
                      }}
                      autoComplete="username"
                      placeholder={isSetup ? 'Choose an admin User ID' : 'Enter User ID'}
                      disabled={signingIn}
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-[#F4FAFF] text-[#0C4A6E] placeholder:text-[#7B99B0] border border-[#B5DCFA] focus:border-[#0284C7] focus:outline-none rounded-sm transition-colors disabled:opacity-60"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-medium text-[#0C4A6E] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#4C7391] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (localError) setLocalError('');
                        onClearAdminError?.();
                      }}
                      autoComplete={isSetup ? 'new-password' : 'current-password'}
                      placeholder={isSetup ? 'Minimum 8 characters' : 'Enter password'}
                      disabled={signingIn}
                      className="w-full pl-9 pr-10 py-2.5 text-sm bg-[#F4FAFF] text-[#0C4A6E] placeholder:text-[#7B99B0] border border-[#B5DCFA] focus:border-[#0284C7] focus:outline-none rounded-sm transition-colors disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="p-1 text-[#4C7391] hover:text-[#0C4A6E] absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {isSetup && (
                  <div>
                    <label
                      htmlFor="admin-confirm-password"
                      className="block text-xs font-medium text-[#0C4A6E] mb-1.5"
                    >
                      Confirm Password
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#4C7391] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="admin-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (localError) setLocalError('');
                        }}
                        autoComplete="new-password"
                        placeholder="Re-enter password"
                        disabled={signingIn}
                        className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-[#F4FAFF] text-[#0C4A6E] placeholder:text-[#7B99B0] border border-[#B5DCFA] focus:border-[#0284C7] focus:outline-none rounded-sm transition-colors disabled:opacity-60"
                      />
                    </div>
                  </div>
                )}

                {displayedError && (
                  <p
                    role="alert"
                    className="text-xs text-[#8B1A16] bg-[#FDF2F2] border border-[#E8C5C3] px-3 py-2 rounded-sm"
                  >
                    {displayedError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={signingIn}
                  className="mt-2 w-full py-3 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm shadow-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {signingIn && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {signingIn
                      ? isSetup
                        ? 'Saving credentials...'
                        : 'Signing in...'
                      : isSetup
                        ? 'Create Admin Credentials'
                        : 'Sign in'}
                  </span>
                </button>
              </form>
            )}

            <div className="mt-7 pt-5 border-t border-[#DCEEFB] text-xs text-[#4C7391] flex items-center justify-between gap-4">
              <span>Authorized staff only</span>
              <button
                type="button"
                onClick={onGoToStudentPortal}
                className="text-[#0284C7] hover:text-[#0C4A6E] font-medium underline underline-offset-4 cursor-pointer"
              >
                Looking for Student Portal?
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const displayedStudentError = studentLocalError || studentAuthError || '';

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F2FAFF] via-[#E4F4FE] to-[#D4ECFD] text-[#0C4A6E] flex flex-col">
      <header className="h-16 px-6 lg:px-10 flex items-center justify-between bg-white border-b border-[#DCE9F5]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onGoHome}
            aria-label="Go back to home"
            title="Back to Home"
            className="p-1.5 -ml-1 text-[#475569] hover:text-[#0F172A] hover:bg-[#E0F2FE] rounded-sm transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onGoHome}
            className="font-display text-2xl font-semibold tracking-tight text-[#0369A1] cursor-pointer"
          >
            OnboardEdu
          </button>
        </div>
        <button
          type="button"
          onClick={onGoHome}
          className="text-xs text-[#475569] hover:text-[#0F172A] cursor-pointer"
        >
          Back to Home
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-5xl bg-white border border-[#CFE0EE] rounded-sm overflow-hidden grid md:grid-cols-12 shadow-sm">
          <div className="md:col-span-7 p-8 sm:p-11 flex flex-col justify-center">
            <div className="w-10 h-10 rounded-sm bg-[#E0F2FE] border border-[#BAE6FD] flex items-center justify-center mb-5">
              <GraduationCap className="w-5 h-5 text-[#0369A1]" />
            </div>
            <p className="text-xs font-medium tracking-wider text-[#0369A1]">
              Student Portal
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#0F172A] mt-2 leading-tight">
              {studentMode === 'apply'
                ? 'Create Your Applicant Account'
                : 'Sign in with Your Email'}
            </h1>
            <p className="text-sm text-[#475569] mt-2 leading-relaxed">
              {studentMode === 'apply'
                ? 'Register with your email and password to save your profile and start your B.Tech admission form.'
                : 'Enter your registered email and password to track your application, upload documents, and onboard.'}
            </p>

            {/* Two Primary Necessary Options */}
            <div className="mt-6 grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => switchStudentMode('apply')}
                className={`text-left px-4 py-3.5 rounded-sm border transition-colors cursor-pointer flex items-center gap-3 ${
                  studentMode === 'apply'
                    ? 'bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] border-[#0284C7] text-white'
                    : 'bg-[#F8FCFF] border-[#CFE0EE] text-[#0F172A] hover:border-[#0284C7]'
                }`}
              >
                <FilePlus2
                  className={`w-4 h-4 shrink-0 ${
                    studentMode === 'apply' ? 'text-[#E0F2FE]' : 'text-[#0369A1]'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-tight">New Application / User</p>
                  <p
                    className={`text-[11px] mt-0.5 truncate ${
                      studentMode === 'apply' ? 'text-[#E0F2FE]' : 'text-[#64748B]'
                    }`}
                  >
                    Create account with email
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => switchStudentMode('login')}
                className={`text-left px-4 py-3.5 rounded-sm border transition-colors cursor-pointer flex items-center gap-3 ${
                  studentMode === 'login'
                    ? 'bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] border-[#0284C7] text-white'
                    : 'bg-[#F8FCFF] border-[#CFE0EE] text-[#0F172A] hover:border-[#0284C7]'
                }`}
              >
                <LogIn
                  className={`w-4 h-4 shrink-0 ${
                    studentMode === 'login' ? 'text-[#E0F2FE]' : 'text-[#0369A1]'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-tight">Already Applied? Login</p>
                  <p
                    className={`text-[11px] mt-0.5 truncate ${
                      studentMode === 'login' ? 'text-[#E0F2FE]' : 'text-[#64748B]'
                    }`}
                  >
                    Sign in with saved email
                  </p>
                </div>
              </button>
            </div>

            <form onSubmit={handleStudentSubmit} className="mt-6 space-y-3.5" noValidate>
              {studentMode === 'apply' && (
                <div>
                  <label
                    htmlFor="student-full-name"
                    className="block text-xs font-medium text-[#0C4A6E] mb-1.5"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#4C7391] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="student-full-name"
                      type="text"
                      value={studentName}
                      onChange={(e) => {
                        setStudentName(e.target.value);
                        if (studentLocalError) setStudentLocalError('');
                        onClearStudentError?.();
                      }}
                      autoComplete="name"
                      placeholder="Enter your full name"
                      disabled={signingIn}
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-[#F4FAFF] text-[#0C4A6E] placeholder:text-[#7B99B0] border border-[#B5DCFA] focus:border-[#0284C7] focus:outline-none rounded-sm transition-colors disabled:opacity-60"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="student-email"
                  className="block text-xs font-medium text-[#0C4A6E] mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#4C7391] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="student-email"
                    type="email"
                    value={studentEmail}
                    onChange={(e) => {
                      setStudentEmail(e.target.value);
                      if (studentLocalError) setStudentLocalError('');
                      onClearStudentError?.();
                    }}
                    autoComplete="email"
                    placeholder="you@example.com"
                    disabled={signingIn}
                    className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-[#F4FAFF] text-[#0C4A6E] placeholder:text-[#7B99B0] border border-[#B5DCFA] focus:border-[#0284C7] focus:outline-none rounded-sm transition-colors disabled:opacity-60"
                  />
                </div>
              </div>

              <div className={studentMode === 'apply' ? 'grid sm:grid-cols-2 gap-3.5' : ''}>
                <div>
                  <label
                    htmlFor="student-password"
                    className="block text-xs font-medium text-[#0C4A6E] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#4C7391] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="student-password"
                      type={showStudentPassword ? 'text' : 'password'}
                      value={studentPassword}
                      onChange={(e) => {
                        setStudentPassword(e.target.value);
                        if (studentLocalError) setStudentLocalError('');
                        onClearStudentError?.();
                      }}
                      autoComplete={studentMode === 'apply' ? 'new-password' : 'current-password'}
                      placeholder={studentMode === 'apply' ? 'Min 6 characters' : 'Enter password'}
                      disabled={signingIn}
                      className="w-full pl-9 pr-10 py-2.5 text-sm bg-[#F4FAFF] text-[#0C4A6E] placeholder:text-[#7B99B0] border border-[#B5DCFA] focus:border-[#0284C7] focus:outline-none rounded-sm transition-colors disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowStudentPassword((prev) => !prev)}
                      aria-label={showStudentPassword ? 'Hide password' : 'Show password'}
                      className="p-1 text-[#4C7391] hover:text-[#0C4A6E] absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      {showStudentPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {studentMode === 'apply' && (
                  <div>
                    <label
                      htmlFor="student-confirm-password"
                      className="block text-xs font-medium text-[#0C4A6E] mb-1.5"
                    >
                      Confirm Password
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#4C7391] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="student-confirm-password"
                        type={showStudentPassword ? 'text' : 'password'}
                        value={studentConfirmPassword}
                        onChange={(e) => {
                          setStudentConfirmPassword(e.target.value);
                          if (studentLocalError) setStudentLocalError('');
                        }}
                        autoComplete="new-password"
                        placeholder="Re-enter password"
                        disabled={signingIn}
                        className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-[#F4FAFF] text-[#0C4A6E] placeholder:text-[#7B99B0] border border-[#B5DCFA] focus:border-[#0284C7] focus:outline-none rounded-sm transition-colors disabled:opacity-60"
                      />
                    </div>
                  </div>
                )}
              </div>

              {displayedStudentError && (
                <div
                  role="alert"
                  className="flex items-start justify-between gap-3 text-xs text-[#8B1A16] bg-[#FDF2F2] border border-[#E8C5C3] px-3.5 py-2.5 rounded-sm leading-relaxed"
                >
                  <span>{displayedStudentError}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setStudentLocalError('');
                      onClearStudentError?.();
                    }}
                    aria-label="Dismiss error"
                    className="text-[#8B1A16]/70 hover:text-[#8B1A16] font-bold shrink-0 cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={signingIn}
                className="w-full py-3 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#0369A1] rounded-sm shadow-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {signingIn && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {signingIn
                    ? studentMode === 'apply'
                      ? 'Creating account...'
                      : 'Signing in...'
                    : studentMode === 'apply'
                      ? 'Create Account & Continue'
                      : 'Sign in'}
                </span>
              </button>
            </form>

            {/* Additional Helpful Options */}
            <div className="mt-6 pt-5 border-t border-[#E2EDF7] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#475569]">
              {onCheckEligibility && (
                <button
                  type="button"
                  onClick={onCheckEligibility}
                  className="inline-flex items-center gap-1.5 font-medium text-[#0369A1] hover:underline cursor-pointer"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  <span>Check Eligibility First</span>
                </button>
              )}
              <button
                type="button"
                onClick={onGoHome}
                className="hover:text-[#0F172A] cursor-pointer"
              >
                View Engineering Branches
              </button>
              <span className="text-[#64748B]">Email account · Saved securely</span>
            </div>
          </div>

          <div className="hidden md:block md:col-span-5 relative bg-[#0EA5E9]">
            <img
              src={LIBRARY_IMG}
              alt="Grand engineering university library reading room"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#062438]/92 via-[#0C4A6E]/45 to-transparent p-7 text-[#F8FCFF]">
              <p className="text-xs text-[#7DD3FC] font-medium">2027–28 Engineering Intake</p>
              <p className="font-display text-xl font-medium mt-1">
                28 B.Tech branches · Transparent 8-stage tracking
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
