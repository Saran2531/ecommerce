import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export interface StoredUser {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  avatarColor: string;
  createdAt: string;
}

export interface StoredRoom {
  _id: string;
  code: string;
  title: string;
  hostId: string;
  hostName: string;
  passcodeHash?: string;
  isLocked: boolean;
  e2eeRequired: boolean;
  createdAt: string;
  lastActiveAt: string;
}

export interface StoredEncryptedFile {
  _id: string;
  roomCode: string;
  uploaderId: string;
  uploaderName: string;
  encryptedMetaCiphertext: string;
  encryptedMetaIv: string;
  fallbackLabel: string;
  encryptedSize: number;
  iv: string;
  storageName: string;
  isE2ee: boolean;
  createdAt: string;
}

export interface CadenceDatabase {
  users: StoredUser[];
  rooms: StoredRoom[];
  files: StoredEncryptedFile[];
}

export const DATA_DIR = path.resolve(process.cwd(), '.data');
export const VAULT_DIR = path.resolve(DATA_DIR, 'vault');
const DB_FILE = path.join(DATA_DIR, 'cadence_db.json');

const AVATAR_COLORS = [
  '#4F46E5',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#8B5CF6',
  '#14B8A6'
];

export function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export function generateRoomCode(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const pick = (len: number) => {
    const bytes = crypto.randomBytes(len);
    let out = '';
    for (let i = 0; i < len; i += 1) {
      out += chars[bytes[i] % chars.length];
    }
    return out;
  };
  return `cad-${pick(4)}-${pick(4)}`;
}

export function isValidRoomCode(code: string): boolean {
  return /^cad-[a-z0-9]{4}-[a-z0-9]{4}$/.test(code);
}

class CadenceStore {
  private data!: CadenceDatabase;
  private authorizedRoomMembers = new Map<string, Set<string>>();

  constructor() {
    this.init();
  }

  private init() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (!fs.existsSync(VAULT_DIR)) {
        fs.mkdirSync(VAULT_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
        if (
          parsed &&
          Array.isArray(parsed.users) &&
          Array.isArray(parsed.rooms) &&
          Array.isArray(parsed.files)
        ) {
          this.data = parsed;
          return;
        }
      }
    } catch {
      // Fallback to fresh store
    }

    this.data = {
      users: [],
      rooms: [],
      files: []
    };
    this.save();
  }

  public get db(): CadenceDatabase {
    return this.data;
  }

  public save(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.error('[DB Save Error]:', err);
    }
  }

  public grantRoomAccess(roomCode: string, userId: string): void {
    if (!this.authorizedRoomMembers.has(roomCode)) {
      this.authorizedRoomMembers.set(roomCode, new Set());
    }
    this.authorizedRoomMembers.get(roomCode)!.add(userId);
  }

  public revokeRoomAccess(roomCode: string, userId: string): void {
    this.authorizedRoomMembers.get(roomCode)?.delete(userId);
  }

  public hasRoomAccess(roomCode: string, userId: string): boolean {
    const room = this.data.rooms.find((r) => r.code === roomCode);
    if (!room) return false;
    if (room.hostId === userId) return true;
    return this.authorizedRoomMembers.get(roomCode)?.has(userId) ?? false;
  }

  public clearRoomAccess(roomCode: string): void {
    this.authorizedRoomMembers.delete(roomCode);
  }
}

export const store = new CadenceStore();
