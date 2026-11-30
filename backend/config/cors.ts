const DEFAULT_APP_ORIGINS = [
  'https://ais-dev-pxbavvtvcxbbkhaff2x6ix-628711928285.asia-east1.run.app',
  'https://ais-pre-pxbavvtvcxbbkhaff2x6ix-628711928285.asia-east1.run.app'
];

export function parseCorsOrigins(raw = process.env.CORS_ORIGINS): string[] {
  if (!raw) return [];
  const origins: string[] = [];
  for (const entry of raw.split(',')) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        origins.push(parsed.origin);
      }
    } catch {
      // Ignore malformed origin entry
    }
  }
  return Array.from(new Set(origins));
}

export const CORS_ORIGINS: string[] = Array.from(
  new Set([...DEFAULT_APP_ORIGINS, ...parseCorsOrigins()])
);

export function getCorsOrigins(): string[] {
  return Array.from(new Set([...CORS_ORIGINS, ...parseCorsOrigins()]));
}

export function isAllowedOrigin(
  origin: string,
  requestHost?: string,
  port: number = 3000
): boolean {
  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.protocol !== 'http:' && parsedOrigin.protocol !== 'https:') {
      return false;
    }

    if (getCorsOrigins().includes(parsedOrigin.origin)) {
      return true;
    }

    const appUrl = process.env.APP_URL?.trim();
    if (appUrl) {
      try {
        if (parsedOrigin.origin === new URL(appUrl).origin) {
          return true;
        }
      } catch {
        // Ignore malformed APP_URL
      }
    }

    if (requestHost && parsedOrigin.host === requestHost) {
      return true;
    }

    if (
      parsedOrigin.hostname.endsWith('.run.app') ||
      parsedOrigin.hostname.endsWith('.aistudio.google.com')
    ) {
      return true;
    }

    if (
      (parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '127.0.0.1') &&
      (!parsedOrigin.port || parsedOrigin.port === String(port))
    ) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}
