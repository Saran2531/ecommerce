import { Router, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import {
  store,
  VAULT_DIR,
  generateRoomCode,
  isValidRoomCode,
  StoredRoom,
  StoredEncryptedFile
} from '../config/db.ts';
import { AuthenticatedRequest, requireAuth } from '../middleware/authMiddleware.ts';
import { getActiveRoomCount, broadcastFileShared, broadcastFileDeleted } from '../services/signalingService.ts';

const router = Router();
const MAX_ENCRYPTED_FILE_BYTES = 12 * 1024 * 1024; // ~10MB plaintext + AES-GCM overhead

function getIceServers() {
  const iceServers: Array<{ urls: string | string[]; username?: string; credential?: string }> = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }
  ];
  const turnUrl = process.env.TURN_SERVER_URL?.trim();
  if (turnUrl) {
    iceServers.push({
      urls: turnUrl,
      username: process.env.TURN_USERNAME?.trim() || undefined,
      credential: process.env.TURN_CREDENTIAL?.trim() || undefined
    });
  }
  return iceServers;
}

function serializeRoom(room: StoredRoom) {
  return {
    id: room._id,
    code: room.code,
    title: room.title,
    hostId: room.hostId,
    hostName: room.hostName,
    hasPasscode: Boolean(room.passcodeHash),
    isLocked: room.isLocked,
    e2eeRequired: room.e2eeRequired,
    activeParticipants: getActiveRoomCount(room.code),
    createdAt: room.createdAt,
    lastActiveAt: room.lastActiveAt
  };
}

function resolveRoomVaultPath(roomCode: string, storageName?: string): string | null {
  if (!isValidRoomCode(roomCode)) return null;
  const roomDir = path.resolve(VAULT_DIR, roomCode);
  if (!roomDir.startsWith(VAULT_DIR + path.sep)) return null;

  if (!storageName) return roomDir;
  if (!/^[a-f0-9-]{36}\.enc$/.test(storageName)) return null;
  const filePath = path.resolve(roomDir, storageName);
  if (!filePath.startsWith(roomDir + path.sep)) return null;
  return filePath;
}

router.get('/', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!._id;
  const rooms = store.db.rooms
    .filter((r) => r.hostId === userId || store.hasRoomAccess(r.code, userId) || !r.passcodeHash)
    .sort((a, b) => new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime())
    .slice(0, 20)
    .map(serializeRoom);

  res.status(200).json({ success: true, rooms });
});

router.post('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const title = rawTitle.length >= 2 ? rawTitle.slice(0, 80) : `${user.name}'s Studio`;
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    const e2eeRequired = req.body?.e2eeRequired !== false;

    if (passcode && (passcode.length < 4 || passcode.length > 64)) {
      res.status(400).json({ success: false, message: 'Room passcode must be 4 to 64 characters.' });
      return;
    }

    let code = generateRoomCode();
    while (store.db.rooms.some((r) => r.code === code)) {
      code = generateRoomCode();
    }

    const passcodeHash = passcode ? await bcrypt.hash(passcode, 10) : undefined;
    const now = new Date().toISOString();

    const room: StoredRoom = {
      _id: `rm_${crypto.randomUUID()}`,
      code,
      title,
      hostId: user._id,
      hostName: user.name,
      passcodeHash,
      isLocked: false,
      e2eeRequired,
      createdAt: now,
      lastActiveAt: now
    };

    store.db.rooms.push(room);
    store.grantRoomAccess(room.code, user._id);
    store.save();

    res.status(201).json({
      success: true,
      room: serializeRoom(room),
      iceServers: getIceServers()
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to create room.' });
  }
});

router.get('/:code', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const code = String(req.params.code || '').trim().toLowerCase();
  if (!isValidRoomCode(code)) {
    res.status(400).json({ success: false, message: 'Invalid room code format.' });
    return;
  }

  const room = store.db.rooms.find((r) => r.code === code);
  if (!room) {
    res.status(404).json({ success: false, message: 'Meeting room not found.' });
    return;
  }

  res.status(200).json({
    success: true,
    room: serializeRoom(room),
    iceServers: getIceServers()
  });
});

router.post('/:code/join', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const code = String(req.params.code || '').trim().toLowerCase();
    if (!isValidRoomCode(code)) {
      res.status(400).json({ success: false, message: 'Invalid room code format.' });
      return;
    }

    const room = store.db.rooms.find((r) => r.code === code);
    if (!room) {
      res.status(404).json({ success: false, message: 'Meeting room not found.' });
      return;
    }

    const isHost = room.hostId === user._id;
    if (room.isLocked && !isHost) {
      res.status(403).json({ success: false, message: 'This room is currently locked by the host.' });
      return;
    }

    if (room.passcodeHash && !isHost) {
      const provided = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
      if (!provided) {
        res.status(403).json({
          success: false,
          requiresPasscode: true,
          message: 'Room passcode required.'
        });
        return;
      }
      const ok = await bcrypt.compare(provided, room.passcodeHash);
      if (!ok) {
        res.status(403).json({
          success: false,
          requiresPasscode: true,
          message: 'Incorrect room passcode.'
        });
        return;
      }
    }

    room.lastActiveAt = new Date().toISOString();
    store.grantRoomAccess(room.code, user._id);
    store.save();

    res.status(200).json({
      success: true,
      room: serializeRoom(room),
      iceServers: getIceServers()
    });
  } catch {
    res.status(500).json({ success: false, message: 'Unable to join room.' });
  }
});

router.patch('/:code/settings', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const code = String(req.params.code || '').trim().toLowerCase();
  const room = store.db.rooms.find((r) => r.code === code);
  if (!room) {
    res.status(404).json({ success: false, message: 'Room not found.' });
    return;
  }
  if (room.hostId !== user._id) {
    res.status(403).json({ success: false, message: 'Only the room host can update settings.' });
    return;
  }

  if (typeof req.body?.isLocked === 'boolean') {
    room.isLocked = req.body.isLocked;
  }
  if (typeof req.body?.title === 'string' && req.body.title.trim().length >= 2) {
    room.title = req.body.title.trim().slice(0, 80);
  }

  room.lastActiveAt = new Date().toISOString();
  store.save();

  res.status(200).json({ success: true, room: serializeRoom(room) });
});

router.delete('/:code', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const code = String(req.params.code || '').trim().toLowerCase();
  const idx = store.db.rooms.findIndex((r) => r.code === code);
  if (idx === -1) {
    res.status(404).json({ success: false, message: 'Room not found.' });
    return;
  }
  if (store.db.rooms[idx].hostId !== user._id) {
    res.status(403).json({ success: false, message: 'Only the host can delete this room.' });
    return;
  }

  const roomDir = resolveRoomVaultPath(code);
  if (roomDir && fs.existsSync(roomDir)) {
    fs.rmSync(roomDir, { recursive: true, force: true });
  }

  store.db.files = store.db.files.filter((f) => f.roomCode !== code);
  store.db.rooms.splice(idx, 1);
  store.clearRoomAccess(code);
  store.save();

  res.status(200).json({ success: true });
});

// Encrypted File Vault Routes
router.get('/:code/files', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const code = String(req.params.code || '').trim().toLowerCase();
  if (!isValidRoomCode(code) || !store.hasRoomAccess(code, user._id)) {
    res.status(403).json({ success: false, message: 'Join the room before accessing shared files.' });
    return;
  }

  const files = store.db.files
    .filter((f) => f.roomCode === code)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map(({ storageName: _hidden, ...rest }) => rest);

  res.status(200).json({ success: true, files });
});

router.post('/:code/files', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const code = String(req.params.code || '').trim().toLowerCase();
    if (!isValidRoomCode(code) || !store.hasRoomAccess(code, user._id)) {
      res.status(403).json({ success: false, message: 'Room access required to share files.' });
      return;
    }

    const encryptedBlobBase64 =
      typeof req.body?.encryptedBlobBase64 === 'string' ? req.body.encryptedBlobBase64 : '';
    const iv = typeof req.body?.iv === 'string' ? req.body.iv : '';
    const encryptedMetaCiphertext =
      typeof req.body?.encryptedMetaCiphertext === 'string' ? req.body.encryptedMetaCiphertext : '';
    const encryptedMetaIv =
      typeof req.body?.encryptedMetaIv === 'string' ? req.body.encryptedMetaIv : '';
    const fallbackLabel =
      typeof req.body?.fallbackLabel === 'string'
        ? req.body.fallbackLabel.slice(0, 80)
        : 'Encrypted File';
    const isE2ee = req.body?.isE2ee !== false;

    if (!encryptedBlobBase64 || !iv || !encryptedMetaCiphertext || !encryptedMetaIv) {
      res.status(400).json({ success: false, message: 'Missing encrypted file payload.' });
      return;
    }

    const buffer = Buffer.from(encryptedBlobBase64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_ENCRYPTED_FILE_BYTES) {
      res.status(400).json({
        success: false,
        message: 'Encrypted file must be between 1 byte and 10 MB.'
      });
      return;
    }

    const roomDir = resolveRoomVaultPath(code);
    if (!roomDir) {
      res.status(400).json({ success: false, message: 'Invalid room path.' });
      return;
    }
    if (!fs.existsSync(roomDir)) {
      fs.mkdirSync(roomDir, { recursive: true });
    }

    const storageName = `${crypto.randomUUID()}.enc`;
    const filePath = resolveRoomVaultPath(code, storageName);
    if (!filePath) {
      res.status(400).json({ success: false, message: 'Invalid file destination.' });
      return;
    }

    fs.writeFileSync(filePath, buffer);

    const record: StoredEncryptedFile = {
      _id: `fil_${crypto.randomUUID()}`,
      roomCode: code,
      uploaderId: user._id,
      uploaderName: user.name,
      encryptedMetaCiphertext,
      encryptedMetaIv,
      fallbackLabel,
      encryptedSize: buffer.length,
      iv,
      storageName,
      isE2ee,
      createdAt: new Date().toISOString()
    };

    store.db.files.push(record);
    store.save();

    const { storageName: _hidden, ...publicRecord } = record;
    broadcastFileShared(code, publicRecord);

    res.status(201).json({ success: true, file: publicRecord });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to store encrypted file.' });
  }
});

router.get('/:code/files/:fileId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const code = String(req.params.code || '').trim().toLowerCase();
  const fileId = String(req.params.fileId || '').trim();

  if (!isValidRoomCode(code) || !store.hasRoomAccess(code, user._id)) {
    res.status(403).json({ success: false, message: 'Room access required.' });
    return;
  }

  const record = store.db.files.find((f) => f._id === fileId && f.roomCode === code);
  if (!record) {
    res.status(404).json({ success: false, message: 'File not found.' });
    return;
  }

  const filePath = resolveRoomVaultPath(code, record.storageName);
  if (!filePath || !fs.existsSync(filePath)) {
    res.status(404).json({ success: false, message: 'Encrypted payload unavailable.' });
    return;
  }

  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `attachment; filename="${record._id}.enc"`);
  res.sendFile(filePath);
});

router.delete('/:code/files/:fileId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const code = String(req.params.code || '').trim().toLowerCase();
  const fileId = String(req.params.fileId || '').trim();

  const room = store.db.rooms.find((r) => r.code === code);
  const idx = store.db.files.findIndex((f) => f._id === fileId && f.roomCode === code);
  if (!room || idx === -1) {
    res.status(404).json({ success: false, message: 'File not found.' });
    return;
  }

  const record = store.db.files[idx];
  if (record.uploaderId !== user._id && room.hostId !== user._id) {
    res.status(403).json({ success: false, message: 'Only the uploader or host can delete this file.' });
    return;
  }

  const filePath = resolveRoomVaultPath(code, record.storageName);
  if (filePath && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }

  store.db.files.splice(idx, 1);
  store.save();
  broadcastFileDeleted(code, fileId);

  res.status(200).json({ success: true });
});

export default router;
