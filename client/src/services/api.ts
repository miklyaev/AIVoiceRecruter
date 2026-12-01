import type { SettingsStatus, CreateInterviewResponse, AnswerResponse, Interview, Role, AdminReportItem, CandidateFormData, AdminCandidateItem, AdminCandidateDetail } from '../types';

const API_BASE = '/api';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers: {
      ...options?.headers,
    },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Ошибка запроса' }));
    throw new Error(error.error || `HTTP ${res.status}`);
  }

  return res.json();
}

export async function getSettingsStatus(): Promise<SettingsStatus> {
  return request('/settings/status');
}

export async function saveSettings(apiKey: string, baseUrl: string): Promise<{ configured: boolean; maskedKey: string }> {
  return request('/settings/routerai', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey, baseUrl }),
  });
}

export async function deleteSettings(): Promise<void> {
  await request('/settings/routerai', { method: 'DELETE' });
}

export async function testSettings(): Promise<{ connected: boolean; message: string }> {
  return request('/settings/test', { method: 'POST' });
}

export async function clearAudio(): Promise<{ deleted: number; message: string }> {
  return request('/settings/audio/clear', { method: 'POST' });
}

export async function getRoles(): Promise<Role[]> {
  return request('/roles');
}

export async function createInterview(role: string, candidate: CandidateFormData): Promise<CreateInterviewResponse> {
  return request('/interviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role, ...candidate }),
  });
}

export async function getInterview(id: string): Promise<Interview> {
  return request(`/interviews/${id}`);
}

export async function sendAnswer(interviewId: string, audioBlob: Blob): Promise<AnswerResponse> {
  const formData = new FormData();
  formData.append('audio', audioBlob, 'recording.webm');

  const res = await fetch(`${API_BASE}/interviews/${interviewId}/answers`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Ошибка отправки ответа' }));
    const apiError = new Error(error.error || `HTTP ${res.status}`) as Error & { retryable?: boolean };
    apiError.retryable = error.retryable === true;
    throw apiError;
  }

  return res.json();
}

export async function sendTextAnswer(interviewId: string, text: string): Promise<AnswerResponse> {
  return request(`/interviews/${interviewId}/answers/text`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
}

export async function finishInterview(interviewId: string): Promise<{ report: any; recruiterMessage: string }> {
  return request(`/interviews/${interviewId}/finish`, { method: 'POST' });
}

export async function generateSpeech(interviewId: string, messageId: string): Promise<{ audioUrl: string }> {
  return request(`/interviews/${interviewId}/messages/${messageId}/speech`, { method: 'POST' });
}

export async function getAdminReports(login: string, password: string): Promise<{ reports: AdminReportItem[] }> {
  const authHeader = 'Basic ' + btoa(`${login}:${password}`);
  const res = await fetch(`${API_BASE}/admin/reports`, {
    headers: { Authorization: authHeader },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Ошибка запроса' }));
    throw new Error(error.error || `HTTP ${res.status}`);
  }

  return res.json();
}

function adminAuthHeader(login: string, password: string): string {
  return 'Basic ' + btoa(`${login}:${password}`);
}

export async function getAdminCandidates(
  login: string,
  password: string,
  filters?: { role?: string; hiringRecommendation?: string }
): Promise<{ candidates: AdminCandidateItem[] }> {
  const params = new URLSearchParams();
  if (filters?.role) params.set('role', filters.role);
  if (filters?.hiringRecommendation) params.set('hiringRecommendation', filters.hiringRecommendation);
  const query = params.toString() ? `?${params.toString()}` : '';

  const res = await fetch(`${API_BASE}/admin/candidates${query}`, {
    headers: { Authorization: adminAuthHeader(login, password) },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Ошибка запроса' }));
    throw new Error(error.error || `HTTP ${res.status}`);
  }

  return res.json();
}

export async function getAdminCandidateDetail(
  login: string,
  password: string,
  candidateId: string
): Promise<AdminCandidateDetail> {
  const res = await fetch(`${API_BASE}/admin/candidates/${candidateId}`, {
    headers: { Authorization: adminAuthHeader(login, password) },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Ошибка запроса' }));
    throw new Error(error.error || `HTTP ${res.status}`);
  }

  return res.json();
}