import type { Tokens } from './types';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  auth?: boolean;
  signal?: AbortSignal;
}

interface ClientHooks {
  onLogout?: () => void;
  onTokenRefresh?: (accessToken: string) => void;
}

const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';

class ApiClient {
  private tokens: Tokens | null = null;
  private hooks: ClientHooks = {};
  private isRefreshing = false;

  setTokens(tokens: Tokens | null) {
    this.tokens = tokens;
  }

  setHooks(hooks: ClientHooks) {
    this.hooks = hooks;
  }

  async get<T>(path: string, options: RequestOptions = {}) {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  async post<T>(path: string, body?: unknown, options: RequestOptions = {}) {
    return this.request<T>(path, { ...options, method: 'POST', body });
  }

  async patch<T>(path: string, body?: unknown, options: RequestOptions = {}) {
    return this.request<T>(path, { ...options, method: 'PATCH', body });
  }

  async delete<T>(path: string, options: RequestOptions = {}) {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }

  private async request<T>(path: string, options: RequestOptions = {}, skipRefresh = false): Promise<T> {
    const url = `${API_BASE_URL}${path}`;
    const headers = new Headers(options.headers);
    let body: BodyInit | undefined;

    if (options.body instanceof FormData) {
      body = options.body;
    } else if (options.body !== undefined) {
      headers.set('Content-Type', 'application/json');
      body = JSON.stringify(options.body);
    }

    if (options.auth !== false && this.tokens?.accessToken) {
      headers.set('Authorization', `Bearer ${this.tokens.accessToken}`);
    }

    const response = await fetch(url, {
      method: options.method ?? 'GET',
      body,
      headers,
      signal: options.signal,
    });

    if (response.status === 401 && !skipRefresh && options.auth !== false && this.tokens?.refreshToken) {
      const refreshed = await this.refreshAccessToken();
      if (refreshed) {
        return this.request<T>(path, options, true);
      }
      this.hooks.onLogout?.();
      throw new Error('Session expirée, veuillez vous reconnecter');
    }

    if (!response.ok) {
      let message = 'Une erreur est survenue';
      try {
        const data = await response.json();
        if (typeof data.message === 'string') {
          message = data.message;
        }
      } catch (error) {
        // ignore parsing error
      }
      throw new Error(message);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const contentType = response.headers.get('content-type');
    if (contentType?.includes('application/json')) {
      return response.json() as Promise<T>;
    }
    const text = await response.text();
    return text as unknown as T;
  }

  private async refreshAccessToken() {
    if (!this.tokens?.refreshToken || this.isRefreshing) {
      return false;
    }

    this.isRefreshing = true;
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: this.tokens.refreshToken }),
      });

      if (!response.ok) {
        return false;
      }

      const data = (await response.json()) as { accessToken: string };
      this.tokens = this.tokens ? { ...this.tokens, accessToken: data.accessToken } : this.tokens;
      this.hooks.onTokenRefresh?.(data.accessToken);
      return true;
    } catch (error) {
      return false;
    } finally {
      this.isRefreshing = false;
    }
  }
}

export const apiClient = new ApiClient();
