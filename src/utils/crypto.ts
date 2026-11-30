const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function toBase64Url(bytes: Uint8Array): string {
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return fromBase64(padded);
}

export function generateRoomKeyString(): string {
  const raw = crypto.getRandomValues(new Uint8Array(32));
  return toBase64Url(raw);
}

export async function importRoomKeyFromString(keyString: string): Promise<CryptoKey> {
  try {
    const raw = fromBase64Url(keyString.trim());
    if (raw.length === 32) {
      return await crypto.subtle.importKey(
        'raw',
        raw.buffer as ArrayBuffer,
        { name: 'AES-GCM', length: 256 },
        true,
        ['encrypt', 'decrypt']
      );
    }
  } catch {
    // Fall back to PBKDF2 passphrase derivation if user typed a custom passkey
  }
  return deriveKeyFromPassphrase(keyString, 'cadence-room-e2ee-salt-v1');
}

export async function deriveKeyFromPassphrase(
  passphrase: string,
  salt: string
): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: textEncoder.encode(salt),
      iterations: 100_000,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function computeKeyFingerprint(key: CryptoKey): Promise<string> {
  const exported = await crypto.subtle.exportKey('raw', key);
  const digest = await crypto.subtle.digest('SHA-256', exported);
  const bytes = new Uint8Array(digest);
  const hex = Array.from(bytes.slice(0, 8))
    .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
    .join('');
  return `${hex.slice(0, 4)} · ${hex.slice(4, 8)} · ${hex.slice(8, 12)} · ${hex.slice(12, 16)}`;
}

export async function encryptJson<T>(
  key: CryptoKey,
  payload: T
): Promise<{ ciphertext: string; iv: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = textEncoder.encode(JSON.stringify(payload));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded
  );
  return {
    ciphertext: toBase64(new Uint8Array(encrypted)),
    iv: toBase64(iv)
  };
}

export async function decryptJson<T>(
  key: CryptoKey,
  ciphertextB64: string,
  ivB64: string
): Promise<T> {
  const iv = fromBase64(ivB64);
  const cipherBytes = fromBase64(ciphertextB64);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    cipherBytes.buffer as ArrayBuffer
  );
  return JSON.parse(textDecoder.decode(decrypted)) as T;
}

export async function encryptBytes(
  key: CryptoKey,
  data: ArrayBuffer
): Promise<{ encryptedBase64: string; encryptedBuffer: ArrayBuffer; iv: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    data
  );
  return {
    encryptedBase64: toBase64(new Uint8Array(encryptedBuffer)),
    encryptedBuffer,
    iv: toBase64(iv)
  };
}

export async function decryptBytes(
  key: CryptoKey,
  encryptedBuffer: ArrayBuffer,
  ivB64: string
): Promise<ArrayBuffer> {
  const iv = fromBase64(ivB64);
  return crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    encryptedBuffer
  );
}

export async function generateEcdhPublicKeyJwk(): Promise<JsonWebKey | undefined> {
  try {
    const pair = await crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveKey']
    );
    return await crypto.subtle.exportKey('jwk', pair.publicKey);
  } catch {
    return undefined;
  }
}

export function extractKeyFromHash(): string | null {
  const hash = window.location.hash;
  if (!hash) return null;
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const key = params.get('k');
  return key && key.trim().length >= 4 ? key.trim() : null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
