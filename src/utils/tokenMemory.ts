let inMemoryToken: string | null = null;

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export function setAuthToken(token: string | null): void {
  inMemoryToken = token && token.trim() ? token.trim() : null;
}

export function clearAuthToken(): void {
  inMemoryToken = null;
}
