import { getAccessToken } from '../utils/tokenMemory';
import { RoomSummary, SharedFileItem, User } from '../types';

export interface AuthResponse {
  success: boolean;
  token: string;
  user: User;
  message?: string;
}

export interface RoomJoinResponse {
  success: boolean;
  room: RoomSummary;
  iceServers: RTCIceServer[];
  requiresPasscode?: boolean;
  message?: string;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include'
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.message || `Request failed (${res.status})`) as Error & {
      status?: number;
      requiresPasscode?: boolean;
    };
    err.status = res.status;
    err.requiresPasscode = Boolean(data?.requiresPasscode);
    throw err;
  }

  return data as T;
}

export const api = {
  auth: {
    register: (name: string, email: string, password: string) =>
      request<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password })
      }),
    login: (email: string, password: string) =>
      request<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      }),
    me: () => request<AuthResponse>('/api/auth/me'),
    logout: () => request<{ success: boolean }>('/api/auth/logout', { method: 'POST' })
  },
  rooms: {
    list: () => request<{ success: boolean; rooms: RoomSummary[] }>('/api/rooms'),
    create: (title: string, passcode?: string, e2eeRequired = true) =>
      request<RoomJoinResponse>('/api/rooms', {
        method: 'POST',
        body: JSON.stringify({ title, passcode: passcode || undefined, e2eeRequired })
      }),
    get: (code: string) => request<RoomJoinResponse>(`/api/rooms/${encodeURIComponent(code)}`),
    join: (code: string, passcode?: string) =>
      request<RoomJoinResponse>(`/api/rooms/${encodeURIComponent(code)}/join`, {
        method: 'POST',
        body: JSON.stringify({ passcode: passcode || undefined })
      }),
    updateSettings: (code: string, settings: { isLocked?: boolean; title?: string }) =>
      request<{ success: boolean; room: RoomSummary }>(
        `/api/rooms/${encodeURIComponent(code)}/settings`,
        {
          method: 'PATCH',
          body: JSON.stringify(settings)
        }
      ),
    delete: (code: string) =>
      request<{ success: boolean }>(`/api/rooms/${encodeURIComponent(code)}`, {
        method: 'DELETE'
      }),
    listFiles: (code: string) =>
      request<{ success: boolean; files: SharedFileItem[] }>(
        `/api/rooms/${encodeURIComponent(code)}/files`
      ),
    uploadEncryptedFile: (
      code: string,
      payload: {
        encryptedBlobBase64: string;
        iv: string;
        encryptedMetaCiphertext: string;
        encryptedMetaIv: string;
        fallbackLabel: string;
        isE2ee: boolean;
      }
    ) =>
      request<{ success: boolean; file: SharedFileItem }>(
        `/api/rooms/${encodeURIComponent(code)}/files`,
        {
          method: 'POST',
          body: JSON.stringify(payload)
        }
      ),
    downloadEncryptedBlob: async (code: string, fileId: string): Promise<ArrayBuffer> => {
      const token = getAccessToken();
      const headers = new Headers();
      headers.set('X-Requested-With', 'XMLHttpRequest');
      if (token) headers.set('Authorization', `Bearer ${token}`);
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(code)}/files/${encodeURIComponent(fileId)}`,
        { headers, credentials: 'include' }
      );
      if (!res.ok) {
        throw new Error('Failed to fetch encrypted file payload.');
      }
      return res.arrayBuffer();
    },
    deleteFile: (code: string, fileId: string) =>
      request<{ success: boolean }>(
        `/api/rooms/${encodeURIComponent(code)}/files/${encodeURIComponent(fileId)}`,
        { method: 'DELETE' }
      )
  }
};
