/**
 * API client with automatic user ID header injection.
 * 
 * This module provides a fetch wrapper that automatically includes
 * the X-User-Id header for anonymous user identification.
 */

const USER_ID_KEY = 'okr_anonymous_user_id';

// Generate a UUID v4
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

/**
 * Get the current user ID, creating one if it doesn't exist.
 */
export function getUserId(): string {
  let userId = localStorage.getItem(USER_ID_KEY);
  
  if (!userId) {
    userId = generateUUID();
    localStorage.setItem(USER_ID_KEY, userId);
  }
  
  return userId;
}

/**
 * Check if this is a new user (first visit).
 */
export function isNewUser(): boolean {
  return localStorage.getItem(USER_ID_KEY) === null;
}

/**
 * API fetch wrapper that automatically includes the X-User-Id header.
 */
export async function apiFetch(
  url: string, 
  options: RequestInit = {}
): Promise<Response> {
  const userId = getUserId();
  
  const headers = new Headers(options.headers);
  headers.set('X-User-Id', userId);
  
  // Ensure Content-Type is set for JSON requests
  if (options.body && typeof options.body === 'string') {
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
  }
  
  return fetch(url, {
    ...options,
    headers
  });
}

/**
 * Convenience method for GET requests.
 */
export async function apiGet(url: string): Promise<Response> {
  return apiFetch(url, { method: 'GET' });
}

/**
 * Convenience method for POST requests with JSON body.
 */
export async function apiPost(url: string, data: unknown): Promise<Response> {
  return apiFetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
}

/**
 * Convenience method for PATCH requests with JSON body.
 */
export async function apiPatch(url: string, data: unknown): Promise<Response> {
  return apiFetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
}

/**
 * Convenience method for DELETE requests.
 */
export async function apiDelete(url: string): Promise<Response> {
  return apiFetch(url, { method: 'DELETE' });
}

