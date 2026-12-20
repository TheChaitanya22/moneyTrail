import { handleMockRequest } from './mockData';

const BASE_URL = '/api/v1';

// Set to false when connecting to the real Spring Boot backend by default.
export const DEFAULT_DEMO_MODE = true;

export function isDemoModeEnabled(): boolean {
  const stored = localStorage.getItem('mt_demo_mode');
  if (stored === null) return DEFAULT_DEMO_MODE;
  return stored === 'true';
}

export function setDemoModeEnabled(enabled: boolean): void {
  localStorage.setItem('mt_demo_mode', String(enabled));
}

export async function apiFetch<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const normalized = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  if (isDemoModeEnabled()) {
    return handleMockRequest<T>(normalized, options);
  }

  const url = `${BASE_URL}${normalized}`;

  const headers = new Headers(options?.headers || {});
  if (!(options?.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
    try {
      const errorJson = await response.json();
      if (errorJson && errorJson.message) {
        errorMessage = errorJson.message;
      }
    } catch {
      // Use fallback error message
    }
    throw new Error(errorMessage);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return response.json();
}
