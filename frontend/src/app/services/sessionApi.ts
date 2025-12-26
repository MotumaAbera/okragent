// API service for session management

const API_BASE_URL = '/api';

// Types
export interface SessionSummary {
  id: string;
  title: string;
  status: string;
  created_at: string;
  updated_at: string;
  submission_count: number;
  latest_version: number | null;
  latest_verdict: string | null;
}

export interface SubmissionSummary {
  id: string;
  version: number;
  verdict: string | null;
  created_at: string;
}

export interface SessionDetail {
  id: string;
  title: string;
  status: string;
  created_at: string;
  updated_at: string;
  submissions: SubmissionSummary[];
}

export interface SubmissionDetail {
  id: string;
  session_id: string;
  version: number;
  raw_input: string;
  parsed_okr: Record<string, unknown> | null;
  verdict: string | null;
  report_markdown: string | null;
  created_at: string;
}

export interface CompareResult {
  version1: {
    version: number;
    raw_input: string;
    parsed_okr: Record<string, unknown> | null;
    verdict: string | null;
    created_at: string;
  };
  version2: {
    version: number;
    raw_input: string;
    parsed_okr: Record<string, unknown> | null;
    verdict: string | null;
    created_at: string;
  };
}

// Session API functions
export async function createSession(okrText: string): Promise<SessionDetail> {
  const response = await fetch(`${API_BASE_URL}/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ okr_text: okrText })
  });
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Failed to create session' }));
    throw new Error(error.detail || 'Failed to create session');
  }
  
  return response.json();
}

export async function listSessions(
  limit = 50, 
  offset = 0, 
  status?: string
): Promise<SessionSummary[]> {
  const params = new URLSearchParams({ 
    limit: String(limit), 
    offset: String(offset) 
  });
  if (status) params.append('status', status);
  
  const response = await fetch(`${API_BASE_URL}/sessions?${params}`);
  
  if (!response.ok) {
    throw new Error('Failed to fetch sessions');
  }
  
  return response.json();
}

export async function getSession(sessionId: string): Promise<SessionDetail> {
  const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}`);
  
  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Session not found');
    }
    throw new Error('Failed to fetch session');
  }
  
  return response.json();
}

export async function deleteSession(sessionId: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}`, {
    method: 'DELETE'
  });
  
  if (!response.ok) {
    throw new Error('Failed to delete session');
  }
}

export async function updateSession(
  sessionId: string, 
  data: { title?: string; status?: string }
): Promise<SessionSummary> {
  const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  
  if (!response.ok) {
    throw new Error('Failed to update session');
  }
  
  return response.json();
}

// Submission API functions
export async function submitOKR(
  sessionId: string, 
  okrText: string
): Promise<SubmissionDetail> {
  const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ okr_text: okrText })
  });
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Failed to submit OKR' }));
    throw new Error(error.detail || 'Failed to submit OKR');
  }
  
  return response.json();
}

export async function getSubmission(
  sessionId: string, 
  version: number
): Promise<SubmissionDetail> {
  const response = await fetch(
    `${API_BASE_URL}/sessions/${sessionId}/submissions/${version}`
  );
  
  if (!response.ok) {
    throw new Error('Failed to fetch submission');
  }
  
  return response.json();
}

export async function listSubmissions(sessionId: string): Promise<SubmissionSummary[]> {
  const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}/submissions`);
  
  if (!response.ok) {
    throw new Error('Failed to fetch submissions');
  }
  
  return response.json();
}

export async function compareVersions(
  sessionId: string, 
  v1: number, 
  v2: number
): Promise<CompareResult> {
  const response = await fetch(
    `${API_BASE_URL}/sessions/${sessionId}/compare?v1=${v1}&v2=${v2}`
  );
  
  if (!response.ok) {
    throw new Error('Failed to compare versions');
  }
  
  return response.json();
}

