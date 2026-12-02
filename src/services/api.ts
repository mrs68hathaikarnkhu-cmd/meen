import {
  AssessmentLogRecord,
  GenderCode,
  PublicMember,
  SheetConnectionInfo,
} from '../types/health';

// In-memory session token cache (never stored in localStorage/sessionStorage)
let sessionToken: string | null = null;

export function setSessionToken(token: string | null): void {
  sessionToken = token;
}

export function getSessionToken(): string | null {
  return sessionToken;
}

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string>) ?? {}),
  };

  if (sessionToken) {
    headers.Authorization = `Bearer ${sessionToken}`;
  }

  const res = await fetch(url, { ...init, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(
      (data as { error?: string }).error || `เกิดข้อผิดพลาดจากเซิร์ฟเวอร์ (${res.status})`
    );
  }

  return data as T;
}

export async function registerMemberApi(input: {
  username: string;
  password: string;
  full_name: string;
  gender: GenderCode;
  age: number;
}): Promise<{ token: string; member: PublicMember; syncedToSheet: boolean }> {
  const res = await apiFetch<{
    token: string;
    member: PublicMember;
    syncedToSheet: boolean;
  }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  setSessionToken(res.token);
  return res;
}

export async function loginMemberApi(
  username: string,
  password: string
): Promise<{ token: string; member: PublicMember }> {
  const res = await apiFetch<{ token: string; member: PublicMember }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  setSessionToken(res.token);
  return res;
}

export async function submitAssessmentApi(answers: number[]): Promise<{
  log: AssessmentLogRecord;
  syncedToSheet: boolean;
}> {
  return apiFetch<{ log: AssessmentLogRecord; syncedToSheet: boolean }>('/api/assessments', {
    method: 'POST',
    body: JSON.stringify({ answers }),
  });
}

export async function fetchDashboardDataApi(): Promise<{
  members: PublicMember[];
  logs: AssessmentLogRecord[];
  sheetInfo: SheetConnectionInfo & {
    syncMode: 'service_account' | 'apps_script' | 'local_store';
    lastSyncError: string | null;
  };
}> {
  return apiFetch('/api/dashboard');
}

export async function fetchHealthStatusApi(): Promise<{
  ok: boolean;
  spreadsheetId: string;
  syncMode: 'service_account' | 'apps_script' | 'local_store';
}> {
  return apiFetch('/api/health');
}
