// API service for export functionality
import { apiFetch } from './apiClient';

const API_BASE_URL = '/api';

// Export functions
export async function exportSession(
  sessionId: string, 
  format: 'md' | 'pdf',
  includeChat = true
): Promise<Blob> {
  const params = new URLSearchParams({
    format,
    include_chat: String(includeChat)
  });
  
  const response = await apiFetch(
    `${API_BASE_URL}/sessions/${sessionId}/export?${params}`
  );
  
  if (!response.ok) {
    throw new Error('Failed to export session');
  }
  
  return response.blob();
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function downloadExport(
  sessionId: string,
  format: 'md' | 'pdf',
  title: string,
  includeChat = true
): Promise<void> {
  const blob = await exportSession(sessionId, format, includeChat);
  const safeTitle = title.replace(/[^a-zA-Z0-9-_ ]/g, '').slice(0, 30).trim();
  const filename = `okr_report_${safeTitle}.${format}`;
  downloadBlob(blob, filename);
}

