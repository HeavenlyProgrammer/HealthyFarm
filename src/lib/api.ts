export const TOKEN_KEY = 'sl_token';

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = 'ApiError';
  }
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export interface RequestOptions {
  method?: string;
  json?: unknown;
  formData?: FormData;
  signal?: AbortSignal;
}

export async function request<T = unknown>(path: string, opts: RequestOptions = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {};

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let body: BodyInit | undefined;
  if (opts.formData) {
    body = opts.formData;
  } else if (opts.json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.json);
  }

  const res = await fetch(path, {
    method: opts.method ?? (opts.json || opts.formData ? 'POST' : 'GET'),
    headers,
    body,
    signal: opts.signal,
  });

  if (res.status === 401) {
    setStoredToken(null);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sl:logout'));
    }
  }

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const errObj = data?.error;
    throw new ApiError(
      res.status,
      errObj?.code || 'INTERNAL',
      errObj?.message || 'Terjadi kesalahan saat menghubungi server.',
    );
  }

  return data as T;
}

export async function fetchPhotoBlobUrl(photoId: string): Promise<string> {
  const token = getStoredToken();
  const res = await fetch(`/api/photos/${photoId}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new ApiError(res.status, 'NOT_FOUND', 'Foto gagal dimuat.');
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
