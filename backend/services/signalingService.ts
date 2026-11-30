import http from 'node:http';
import { Server, Socket } from 'socket.io';
import bcrypt from 'bcryptjs';
import { store, isValidRoomCode, StoredUser } from '../config/db.ts';
import {
  verifyAuthToken,
  parseCookies,
  SESSION_COOKIE_NAME
} from '../middleware/authMiddleware.ts';

export interface RoomParticipant {
  socketId: string;
  userId: string;
  name: string;
  avatarColor: string;
  isHost: boolean;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  publicKeyJwk?: JsonWebKey;
  joinedAt: string;
}

export interface EncryptedEnvelope {
  id: string;
  senderId: string;
  senderName: string;
  ciphertext: string;
  iv: string;
  isE2ee: boolean;
  timestamp: string;
}

interface AuthedSocket extends Socket {
  data: {
    user: StoredUser;
    roomCode?: string;
  };
}

let ioInstance: Server | null = null;
const roomParticipants = new Map<string, Map<string, RoomParticipant>>();
const roomWhiteboardOps = new Map<string, EncryptedEnvelope[]>();
const roomChatHistory = new Map<string, EncryptedEnvelope[]>();

export function getActiveRoomCount(roomCode: string): number {
  return roomParticipants.get(roomCode)?.size ?? 0;
}

export function broadcastFileShared(roomCode: string, fileRecord: unknown): void {
  ioInstance?.to(roomCode).emit('file:shared', fileRecord);
}

export function broadcastFileDeleted(roomCode: string, fileId: string): void {
  ioInstance?.to(roomCode).emit('file:deleted', { fileId });
}

export function initSignalingServer(
  httpServer: http.Server,
  originChecker: (origin: string, hostHeader?: string) => boolean
): Server {
  const io = new Server(httpServer, {
    path: '/socket.io',
    maxHttpBufferSize: 2 * 1024 * 1024,
    cors: {
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (originChecker(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Origin not permitted'), false);
        }
      },
      credentials: true
    }
  });

  ioInstance = io;

  io.use((socket, next) => {
    const authToken =
      typeof socket.handshake.auth?.token === 'string'
        ? socket.handshake.auth.token
        : undefined;
    const cookies = parseCookies(socket.handshake.headers.cookie);
    const cookieToken = cookies[SESSION_COOKIE_NAME];
    const token = authToken || cookieToken;

    if (!token) {
      next(new Error('Authentication required'));
      return;
    }

    const decoded = verifyAuthToken(token);
    if (!decoded) {
      next(new Error('Invalid session token'));
      return;
    }

    const user = store.db.users.find((u) => u._id === decoded.sub);
    if (!user) {
      next(new Error('User not found'));
      return;
    }

    (socket as AuthedSocket).data = { user };
    next();
  });

  io.on('connection', (rawSocket) => {
    const socket = rawSocket as AuthedSocket;
    const user = socket.data.user;

    socket.on(
      'room:join',
      async (
        payload: {
          code?: string;
          passcode?: string;
          audioEnabled?: boolean;
          videoEnabled?: boolean;
          publicKeyJwk?: JsonWebKey;
        },
        ack?: (res: { ok: boolean; message?: string }) => void
      ) => {
        try {
          const code = typeof payload?.code === 'string' ? payload.code.trim().toLowerCase() : '';
          if (!isValidRoomCode(code)) {
            ack?.({ ok: false, message: 'Invalid room code.' });
            return;
          }

          const room = store.db.rooms.find((r) => r.code === code);
          if (!room) {
            ack?.({ ok: false, message: 'Room not found.' });
            return;
          }

          const isHost = room.hostId === user._id;
          if (room.isLocked && !isHost) {
            ack?.({ ok: false, message: 'Room is locked by the host.' });
            return;
          }

          if (room.passcodeHash && !isHost && !store.hasRoomAccess(code, user._id)) {
            const passcode = typeof payload?.passcode === 'string' ? payload.passcode.trim() : '';
            if (!passcode || !(await bcrypt.compare(passcode, room.passcodeHash))) {
              ack?.({ ok: false, message: 'Invalid room passcode.' });
              return;
            }
          }

          // Leave any prior room attached to this socket
          if (socket.data.roomCode && socket.data.roomCode !== code) {
            leaveCurrentRoom(io, socket);
          }

          store.grantRoomAccess(code, user._id);
          socket.data.roomCode = code;
          socket.join(code);

          if (!roomParticipants.has(code)) {
            roomParticipants.set(code, new Map());
          }
          const peersMap = roomParticipants.get(code)!;

          const participant: RoomParticipant = {
            socketId: socket.id,
            userId: user._id,
            name: user.name,
            avatarColor: user.avatarColor,
            isHost,
            audioEnabled: Boolean(payload?.audioEnabled),
            videoEnabled: Boolean(payload?.videoEnabled),
            screenSharing: false,
            handRaised: false,
            publicKeyJwk: payload?.publicKeyJwk,
            joinedAt: new Date().toISOString()
          };

          peersMap.set(socket.id, participant);

          const peers = Array.from(peersMap.values());
          const whiteboardOps = roomWhiteboardOps.get(code) ?? [];
          const chatHistory = roomChatHistory.get(code) ?? [];

          socket.emit('room:state', {
            code,
            title: room.title,
            hostId: room.hostId,
            isLocked: room.isLocked,
            e2eeRequired: room.e2eeRequired,
            selfSocketId: socket.id,
            peers,
            whiteboardOps,
            chatHistory
          });

          socket.to(code).emit('room:peer-joined', participant);
          ack?.({ ok: true });
        } catch {
          ack?.({ ok: false, message: 'Unable to join room.' });
        }
      }
    );

    socket.on('rtc:offer', (payload: { targetSocketId?: string; sdp?: RTCSessionDescriptionInit }) => {
      const code = socket.data.roomCode;
      if (!code || !payload?.targetSocketId || !payload?.sdp) return;
      const peersMap = roomParticipants.get(code);
      if (!peersMap?.has(payload.targetSocketId)) return;

      io.to(payload.targetSocketId).emit('rtc:offer', {
        fromSocketId: socket.id,
        fromUserId: user._id,
        fromName: user.name,
        sdp: payload.sdp
      });
    });

    socket.on('rtc:answer', (payload: { targetSocketId?: string; sdp?: RTCSessionDescriptionInit }) => {
      const code = socket.data.roomCode;
      if (!code || !payload?.targetSocketId || !payload?.sdp) return;
      const peersMap = roomParticipants.get(code);
      if (!peersMap?.has(payload.targetSocketId)) return;

      io.to(payload.targetSocketId).emit('rtc:answer', {
        fromSocketId: socket.id,
        sdp: payload.sdp
      });
    });

    socket.on('rtc:ice-candidate', (payload: { targetSocketId?: string; candidate?: RTCIceCandidateInit }) => {
      const code = socket.data.roomCode;
      if (!code || !payload?.targetSocketId || !payload?.candidate) return;
      const peersMap = roomParticipants.get(code);
      if (!peersMap?.has(payload.targetSocketId)) return;

      io.to(payload.targetSocketId).emit('rtc:ice-candidate', {
        fromSocketId: socket.id,
        candidate: payload.candidate
      });
    });

    socket.on(
      'room:media-state',
      (payload: {
        audioEnabled?: boolean;
        videoEnabled?: boolean;
        screenSharing?: boolean;
        handRaised?: boolean;
      }) => {
        const code = socket.data.roomCode;
        if (!code) return;
        const participant = roomParticipants.get(code)?.get(socket.id);
        if (!participant) return;

        if (typeof payload.audioEnabled === 'boolean') participant.audioEnabled = payload.audioEnabled;
        if (typeof payload.videoEnabled === 'boolean') participant.videoEnabled = payload.videoEnabled;
        if (typeof payload.screenSharing === 'boolean') participant.screenSharing = payload.screenSharing;
        if (typeof payload.handRaised === 'boolean') participant.handRaised = payload.handRaised;

        io.to(code).emit('room:peer-updated', participant);
      }
    );

    socket.on(
      'room:host-action',
      (payload: { targetSocketId?: string; action?: 'mute' | 'kick' | 'toggle-lock' | 'end-meeting' }) => {
        const code = socket.data.roomCode;
        if (!code) return;
        const room = store.db.rooms.find((r) => r.code === code);
        if (!room || room.hostId !== user._id) return;

        if (payload.action === 'toggle-lock') {
          room.isLocked = !room.isLocked;
          store.save();
          io.to(code).emit('room:lock-changed', { isLocked: room.isLocked });
          return;
        }

        if (payload.action === 'end-meeting') {
          io.to(code).emit('room:ended', { by: user.name });
          const peersMap = roomParticipants.get(code);
          if (peersMap) {
            for (const sid of peersMap.keys()) {
              const targetSock = io.sockets.sockets.get(sid) as AuthedSocket | undefined;
              if (targetSock) {
                targetSock.leave(code);
                targetSock.data.roomCode = undefined;
              }
            }
            roomParticipants.delete(code);
          }
          return;
        }

        if (!payload.targetSocketId) return;
        const target = roomParticipants.get(code)?.get(payload.targetSocketId);
        if (!target) return;

        if (payload.action === 'mute') {
          target.audioEnabled = false;
          io.to(payload.targetSocketId).emit('room:force-mute', { by: user.name });
          io.to(code).emit('room:peer-updated', target);
        } else if (payload.action === 'kick') {
          io.to(payload.targetSocketId).emit('room:kicked', { by: user.name });
          const targetSocket = io.sockets.sockets.get(payload.targetSocketId) as AuthedSocket | undefined;
          if (targetSocket) {
            leaveCurrentRoom(io, targetSocket);
          }
          store.revokeRoomAccess(code, target.userId);
        }
      }
    );

    // Collaborative Whiteboard Operations (E2EE Envelopes)
    socket.on('wb:op', (payload: { id?: string; ciphertext?: string; iv?: string; isE2ee?: boolean }) => {
      const code = socket.data.roomCode;
      if (!code || !payload?.id || !payload?.ciphertext || !payload?.iv) return;
      if (payload.ciphertext.length > 256_000) return;

      if (!roomWhiteboardOps.has(code)) {
        roomWhiteboardOps.set(code, []);
      }
      const list = roomWhiteboardOps.get(code)!;
      if (list.some((item) => item.id === payload.id)) return; // Idempotency guard

      const envelope: EncryptedEnvelope = {
        id: payload.id,
        senderId: user._id,
        senderName: user.name,
        ciphertext: payload.ciphertext,
        iv: payload.iv,
        isE2ee: payload.isE2ee !== false,
        timestamp: new Date().toISOString()
      };

      list.push(envelope);
      if (list.length > 2500) {
        list.shift();
      }

      socket.to(code).emit('wb:op', envelope);
    });

    socket.on('wb:remove', (payload: { opId?: string }) => {
      const code = socket.data.roomCode;
      if (!code || !payload?.opId) return;
      const list = roomWhiteboardOps.get(code);
      if (!list) return;
      const idx = list.findIndex((item) => item.id === payload.opId);
      if (idx !== -1) {
        list.splice(idx, 1);
        io.to(code).emit('wb:removed', { opId: payload.opId });
      }
    });

    socket.on('wb:clear', () => {
      const code = socket.data.roomCode;
      if (!code) return;
      roomWhiteboardOps.set(code, []);
      io.to(code).emit('wb:cleared', { by: user.name });
    });

    socket.on('wb:cursor', (payload: { x?: number; y?: number; tool?: string; color?: string }) => {
      const code = socket.data.roomCode;
      if (!code || typeof payload?.x !== 'number' || typeof payload?.y !== 'number') return;
      socket.to(code).emit('wb:cursor', {
        socketId: socket.id,
        userId: user._id,
        name: user.name,
        x: payload.x,
        y: payload.y,
        tool: payload.tool || 'pen',
        color: payload.color || '#6366F1'
      });
    });

    // Encrypted Chat Relay
    socket.on('chat:send', (payload: { id?: string; ciphertext?: string; iv?: string; isE2ee?: boolean }) => {
      const code = socket.data.roomCode;
      if (!code || !payload?.id || !payload?.ciphertext || !payload?.iv) return;
      if (payload.ciphertext.length > 32_000) return;

      if (!roomChatHistory.has(code)) {
        roomChatHistory.set(code, []);
      }
      const history = roomChatHistory.get(code)!;
      if (history.some((m) => m.id === payload.id)) return;

      const envelope: EncryptedEnvelope = {
        id: payload.id,
        senderId: user._id,
        senderName: user.name,
        ciphertext: payload.ciphertext,
        iv: payload.iv,
        isE2ee: payload.isE2ee !== false,
        timestamp: new Date().toISOString()
      };

      history.push(envelope);
      if (history.length > 200) {
        history.shift();
      }

      io.to(code).emit('chat:message', envelope);
    });

    socket.on('room:reaction', (payload: { emoji?: string }) => {
      const code = socket.data.roomCode;
      if (!code || typeof payload?.emoji !== 'string') return;
      const emoji = payload.emoji.slice(0, 8);
      io.to(code).emit('room:reaction', {
        id: `${socket.id}-${Date.now()}`,
        senderId: user._id,
        senderName: user.name,
        emoji
      });
    });

    socket.on('room:leave', () => {
      leaveCurrentRoom(io, socket);
    });

    socket.on('disconnect', () => {
      leaveCurrentRoom(io, socket);
    });
  });

  return io;
}

function leaveCurrentRoom(io: Server, socket: AuthedSocket): void {
  const code = socket.data.roomCode;
  if (!code) return;

  socket.leave(code);
  socket.data.roomCode = undefined;

  const peersMap = roomParticipants.get(code);
  if (peersMap) {
    peersMap.delete(socket.id);
    if (peersMap.size === 0) {
      roomParticipants.delete(code);
    }
  }

  io.to(code).emit('room:peer-left', {
    socketId: socket.id,
    userId: socket.data.user._id
  });
}
