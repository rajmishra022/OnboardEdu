// Session Bearer tokens kept strictly in JS memory (never localStorage/sessionStorage).
let inMemoryAdminToken: string | null = null;
let inMemoryStudentToken: string | null = null;

export function setAdminSessionToken(token: string | null): void {
  inMemoryAdminToken = token;
}

export function getAdminSessionToken(): string | null {
  return inMemoryAdminToken;
}

export function setStudentSessionToken(token: string | null): void {
  inMemoryStudentToken = token;
}

export function getStudentSessionToken(): string | null {
  return inMemoryStudentToken;
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (input.startsWith('/api/admin')) {
    if (!inMemoryAdminToken) {
      throw new Error('Administrator sign-in required.');
    }
    headers.set('Authorization', `Bearer ${inMemoryAdminToken}`);
    return fetch(input, { ...init, headers });
  }

  const token = inMemoryStudentToken || inMemoryAdminToken;
  if (!token) {
    throw new Error('Please sign in to continue.');
  }
  headers.set('Authorization', `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}
