import { useCallback, useEffect, useState } from 'react';
import {
  setAdminSessionToken,
  setStudentSessionToken,
} from './lib/firebase.ts';
import { LandingView } from './components/LandingView.tsx';
import { StudentPortal } from './components/StudentPortal.tsx';
import { AdminPortal } from './components/AdminPortal.tsx';
import { PortalGate } from './components/PortalGate.tsx';
import { EligibilityPage, type AdmissionMode } from './components/EligibilityPage.tsx';
import { EduChatWidget } from './components/EduChatWidget.tsx';
import { FALLBACK_PUBLIC_OVERVIEW } from './lib/catalog.ts';
import type { PublicOverview, UserProfile } from './types/app.ts';

type AppRoute =
  | '/'
  | '/student'
  | '/admin'
  | '/eligibility/jee'
  | '/eligibility/cuet'
  | '/eligibility/boards'
  | '/eligibility/college-entrance';

function readInitialRoute(): AppRoute {
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith('/admin')) return '/admin';
  if (path.startsWith('/student')) return '/student';
  if (path.startsWith('/eligibility/cuet')) return '/eligibility/cuet';
  if (path.startsWith('/eligibility/boards')) return '/eligibility/boards';
  if (path.startsWith('/eligibility/college-entrance')) return '/eligibility/college-entrance';
  if (path.startsWith('/eligibility')) return '/eligibility/jee';
  return '/';
}

function routeToMode(route: AppRoute): AdmissionMode | null {
  if (route === '/eligibility/jee') return 'jee';
  if (route === '/eligibility/cuet') return 'cuet';
  if (route === '/eligibility/boards') return 'boards';
  if (route === '/eligibility/college-entrance') return 'college-entrance';
  return null;
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(readInitialRoute);
  const [overview, setOverview] = useState<PublicOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [studentUser, setStudentUser] = useState<UserProfile | null>(null);
  const [studentAuthLoading, setStudentAuthLoading] = useState(false);
  const [studentAuthError, setStudentAuthError] = useState('');
  const [adminUser, setAdminUser] = useState<UserProfile | null>(null);
  const [adminAuthLoading, setAdminAuthLoading] = useState(false);
  const [adminAuthError, setAdminAuthError] = useState('');
  const [eligibilityOrigin, setEligibilityOrigin] = useState<'/' | '/student'>('/');
  const [studentEntryTab, setStudentEntryTab] = useState<'overview' | 'apply'>('overview');

  const navigate = useCallback((next: AppRoute) => {
    if (window.location.pathname !== next) {
      window.history.pushState({}, '', next);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openEligibilityMode = useCallback(
    (mode: AdmissionMode, origin: '/' | '/student' = '/') => {
      setEligibilityOrigin(origin);
      navigate(`/eligibility/${mode}` as AppRoute);
    },
    [navigate],
  );

  useEffect(() => {
    const onPopState = () => setRoute(readInitialRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const fetchOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/public/overview');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data: PublicOverview = await res.json();
        setOverview(data);
        return;
      }
      setOverview((prev) => prev ?? FALLBACK_PUBLIC_OVERVIEW);
    } catch (err) {
      console.error('Overview load failed:', err);
      setOverview((prev) => prev ?? FALLBACK_PUBLIC_OVERVIEW);
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const submitStudentAuth = async (
    endpoint: '/api/student-auth/login' | '/api/student-auth/register',
    payload: Record<string, string>,
    nextTab: 'overview' | 'apply' | null,
  ): Promise<boolean> => {
    setStudentAuthLoading(true);
    setStudentAuthError('');
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setStudentAuthError(
          'The backend server is not reachable on this URL. Run the app with server.ts (AI Studio Publish, Render, Railway, or Cloud Run) to create accounts and save data.',
        );
        return false;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStudentAuthError(data.error || 'Unable to sign in. Please check your details.');
        return false;
      }
      if (!data.token || !data.user) {
        setStudentAuthError('Unexpected server response. Please try again.');
        return false;
      }
      setStudentSessionToken(data.token as string);
      setStudentUser(data.user as UserProfile);
      if (nextTab) {
        setStudentEntryTab(nextTab);
        navigate('/student');
      }
      return true;
    } catch {
      setStudentAuthError('Unable to reach the server. Please try again.');
      return false;
    } finally {
      setStudentAuthLoading(false);
    }
  };

  const handleStudentLogin = async (email: string, password: string, stayOnPage = false) => {
    await submitStudentAuth(
      '/api/student-auth/login',
      { email, password },
      stayOnPage ? null : 'overview',
    );
  };

  const handleStudentRegister = async (
    fullName: string,
    email: string,
    password: string,
    stayOnPage = false,
  ) => {
    await submitStudentAuth(
      '/api/student-auth/register',
      { fullName, email, password },
      stayOnPage ? null : 'apply',
    );
  };

  const submitAdminAuth = async (
    endpoint: '/api/admin-auth/login' | '/api/admin-auth/setup',
    userId: string,
    password: string,
  ) => {
    setAdminAuthLoading(true);
    setAdminAuthError('');
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, password }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setAdminAuthError(
          'The backend server is not reachable on this URL. Run the app with server.ts to access the Admin Portal.',
        );
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAdminAuthError(data.error || 'Unable to sign in. Please check your credentials.');
        return;
      }
      if (!data.token || !data.user) {
        setAdminAuthError('Unexpected server response. Please try again.');
        return;
      }
      setAdminSessionToken(data.token as string);
      setAdminUser(data.user as UserProfile);
      navigate('/admin');
    } catch {
      setAdminAuthError('Unable to reach the server. Please try again.');
    } finally {
      setAdminAuthLoading(false);
    }
  };

  const handleAdminLogin = (userId: string, password: string) =>
    submitAdminAuth('/api/admin-auth/login', userId, password);

  const handleAdminSetup = (userId: string, password: string) =>
    submitAdminAuth('/api/admin-auth/setup', userId, password);

  const handleAdminSignOut = () => {
    setAdminSessionToken(null);
    setAdminUser(null);
    setAdminAuthError('');
    navigate('/');
  };

  const handleStudentSignOut = () => {
    setStudentSessionToken(null);
    setStudentUser(null);
    setStudentAuthError('');
    navigate('/');
  };

  const renderContent = () => {
    if (route === '/admin') {
      if (!adminUser) {
        return (
          <PortalGate
            portal="admin"
            mode="signin"
            signingIn={adminAuthLoading}
            adminAuthError={adminAuthError}
            onAdminLogin={handleAdminLogin}
            onAdminSetup={handleAdminSetup}
            onClearAdminError={() => setAdminAuthError('')}
            onSignOut={handleAdminSignOut}
            onGoHome={() => navigate('/')}
            onGoToStudentPortal={() => navigate('/student')}
          />
        );
      }
      return (
        <AdminPortal
          user={adminUser}
          onSignOut={handleAdminSignOut}
          onGoHome={() => navigate('/')}
          onCatalogUpdated={fetchOverview}
        />
      );
    }

    if (route === '/student') {
      if (!studentUser) {
        return (
          <PortalGate
            portal="student"
            mode="signin"
            signingIn={studentAuthLoading}
            initialStudentMode="login"
            studentAuthError={studentAuthError}
            onClearStudentError={() => setStudentAuthError('')}
            onStudentLogin={(email, password) => handleStudentLogin(email, password, false)}
            onStudentRegister={(fullName, email, password) =>
              handleStudentRegister(fullName, email, password, false)
            }
            onSignOut={handleStudentSignOut}
            onGoHome={() => navigate('/')}
            onGoToStudentPortal={() => navigate('/student')}
            onCheckEligibility={() => openEligibilityMode('jee', '/student')}
          />
        );
      }
      return (
        <StudentPortal
          user={studentUser}
          overview={overview}
          initialTab={studentEntryTab}
          onUserUpdated={(updated) => setStudentUser(updated)}
          onSignOut={handleStudentSignOut}
          onGoHome={() => navigate('/')}
          onSelectEligibilityMode={(mode) => openEligibilityMode(mode, '/student')}
        />
      );
    }

    const activeEligibilityMode = routeToMode(route);
    if (activeEligibilityMode) {
      return (
        <EligibilityPage
          mode={activeEligibilityMode}
          overview={overview}
          isAuthenticated={Boolean(studentUser)}
          signingIn={studentAuthLoading}
          authError={studentAuthError}
          onClearAuthError={() => setStudentAuthError('')}
          onStudentLogin={(email, password) =>
            submitStudentAuth('/api/student-auth/login', { email, password }, null)
          }
          onStudentRegister={(fullName, email, password) =>
            submitStudentAuth('/api/student-auth/register', { fullName, email, password }, null)
          }
          onSelectMode={(nextMode) => navigate(`/eligibility/${nextMode}` as AppRoute)}
          onBack={() => navigate(eligibilityOrigin)}
          onGoHome={() => navigate('/')}
          onOpenStudentPortal={() => navigate('/student')}
        />
      );
    }

    return (
      <LandingView
        overview={overview}
        loadingOverview={loadingOverview}
        isAuthenticated={Boolean(studentUser)}
        userRole={studentUser?.role ?? null}
        onOpenStudentPortal={() => navigate('/student')}
        onOpenAdminPortal={() => navigate('/admin')}
        onSelectEligibilityMode={(mode) => openEligibilityMode(mode, '/')}
      />
    );
  };

  return (
    <>
      {renderContent()}
      {route !== '/admin' && <EduChatWidget />}
    </>
  );
}
