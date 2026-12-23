import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import {
  auth,
  logOut,
  setAdminSessionToken,
  signInWithGoogle,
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

function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const message =
    err instanceof Error ? err.message : 'Sign-in could not be completed. Please try again.';

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    message.includes('popup-closed-by-user') ||
    message.includes('cancelled-popup-request')
  ) {
    return '';
  }
  if (code === 'auth/popup-blocked' || message.includes('popup-blocked')) {
    return 'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
  }
  if (code === 'auth/unauthorized-domain' || message.includes('unauthorized-domain')) {
    return 'Google sign-in is not authorized for this domain. Use the hosted AI Studio app URL, or add this domain in Firebase Authentication → Authorized domains.';
  }
  if (code === 'auth/network-request-failed' || message.includes('network-request-failed')) {
    return 'Network error while connecting to Google sign-in. Please check your connection and try again.';
  }
  return message;
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(readInitialRoute);
  const [overview, setOverview] = useState<PublicOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [dbUser, setDbUser] = useState<UserProfile | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [adminUser, setAdminUser] = useState<UserProfile | null>(null);
  const [adminAuthLoading, setAdminAuthLoading] = useState(false);
  const [adminAuthError, setAdminAuthError] = useState('');
  const [eligibilityOrigin, setEligibilityOrigin] = useState<'/' | '/student'>('/');
  const [studentEntryTab, setStudentEntryTab] = useState<'overview' | 'apply'>('overview');
  const inFlightSyncRef = useRef<{ uid: string; promise: Promise<UserProfile | null> } | null>(null);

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

  const syncProfile = useCallback(async (currentFbUser: FirebaseUser | null): Promise<UserProfile | null> => {
    if (!currentFbUser) {
      setDbUser(null);
      return null;
    }

    if (inFlightSyncRef.current && inFlightSyncRef.current.uid === currentFbUser.uid) {
      return inFlightSyncRef.current.promise;
    }

    const promise = (async (): Promise<UserProfile | null> => {
      try {
        const token = await currentFbUser.getIdToken();
        const res = await fetch('/api/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const contentType = res.headers.get('content-type') || '';

        if (!contentType.includes('application/json')) {
          setAuthError(
            'The Student Portal backend server is not reachable on this URL. To sign in and save applications, run the app on a Node server (such as AI Studio Publish, Render, Railway, or Cloud Run).',
          );
          return null;
        }

        if (res.ok) {
          const data = await res.json();
          setDbUser(data.user);
          setAuthError('');
          return data.user as UserProfile;
        }
        const errData = await res.json().catch(() => ({}));
        setAuthError(errData.error || 'Could not load your account profile.');
        return null;
      } catch (err: unknown) {
        setAuthError(err instanceof Error ? err.message : 'Unable to connect to authentication server.');
        return null;
      } finally {
        if (inFlightSyncRef.current?.uid === currentFbUser.uid) {
          inFlightSyncRef.current = null;
        }
      }
    })();

    inFlightSyncRef.current = { uid: currentFbUser.uid, promise };
    return promise;
  }, []);

  useEffect(() => {
    fetchOverview();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      if (user) {
        await syncProfile(user);
      } else {
        setDbUser(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [fetchOverview, syncProfile]);

  const handleSignInFor = async (
    target: '/student' | '/admin',
    intent: 'apply' | 'login' = 'login',
  ) => {
    setSigningIn(true);
    setAuthError('');
    try {
      const cred = await signInWithGoogle();
      if (cred.user) {
        const profile = await syncProfile(cred.user);
        if (!profile) {
          return;
        }
        if (target === '/admin') {
          navigate('/admin');
        } else {
          setStudentEntryTab(intent === 'apply' ? 'apply' : 'overview');
          navigate('/student');
        }
      }
    } catch (err: unknown) {
      const formatted = formatFirebaseAuthError(err);
      if (formatted) {
        setAuthError(formatted);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignInStayOnPage = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      const cred = await signInWithGoogle();
      if (cred.user) {
        await syncProfile(cred.user);
      }
    } catch (err: unknown) {
      const formatted = formatFirebaseAuthError(err);
      if (formatted) {
        setAuthError(formatted);
      }
    } finally {
      setSigningIn(false);
    }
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

  const handleSignOut = async () => {
    setAdminSessionToken(null);
    setAdminUser(null);
    setAdminAuthError('');
    if (fbUser) {
      await logOut();
    }
    setDbUser(null);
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
            onSignIn={() => {}}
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
      if (!authReady) {
        return (
          <div className="min-h-screen flex items-center justify-center bg-[#F0F9FF] text-[#475569]">
            <div className="flex items-center gap-2.5 text-sm">
              <Loader2 className="w-5 h-5 animate-spin text-[#0369A1]" />
              <span>Loading Student Portal...</span>
            </div>
          </div>
        );
      }
      if (!fbUser || !dbUser) {
        return (
          <PortalGate
            portal="student"
            mode="signin"
            signingIn={signingIn}
            studentAuthError={authError}
            onClearStudentError={() => setAuthError('')}
            onSignIn={(intent) => handleSignInFor('/student', intent || 'login')}
            onSignOut={handleSignOut}
            onGoHome={() => navigate('/')}
            onGoToStudentPortal={() => navigate('/student')}
            onCheckEligibility={() => openEligibilityMode('jee', '/student')}
          />
        );
      }
      return (
        <StudentPortal
          user={dbUser}
          overview={overview}
          initialTab={studentEntryTab}
          onUserUpdated={(updated) => setDbUser(updated)}
          onSignOut={handleSignOut}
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
          isAuthenticated={Boolean(fbUser && dbUser)}
          signingIn={signingIn}
          onSignIn={handleSignInStayOnPage}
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
        isAuthenticated={Boolean(fbUser && dbUser)}
        userRole={dbUser?.role ?? null}
        onOpenStudentPortal={() => navigate('/student')}
        onOpenAdminPortal={() => navigate('/admin')}
        onSelectEligibilityMode={(mode) => openEligibilityMode(mode, '/')}
      />
    );
  };

  const showingInlineStudentError = route === '/student' && (!fbUser || !dbUser);

  return (
    <>
      {authError && !showingInlineStudentError && (
        <div className="fixed bottom-20 right-5 z-50 max-w-sm bg-white border border-[#D8B4B2] text-[#8B1A16] px-4 py-3 rounded-sm shadow-lg text-xs flex items-start justify-between gap-3">
          <span>{authError}</span>
          <button
            type="button"
            onClick={() => setAuthError('')}
            className="text-[#7B8FA3] hover:text-[#0F172A] font-bold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}
      {renderContent()}
      {route !== '/admin' && <EduChatWidget />}
    </>
  );
}
