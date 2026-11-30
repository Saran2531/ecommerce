import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  DecryptedChatMessage,
  EncryptedEnvelope,
  Participant,
  RemoteCursor,
  SecurityAuditPacket,
  SharedFileItem,
  SharedFileMetadata,
  WhiteboardOp
} from '../types';
import { getAccessToken } from '../utils/tokenMemory';
import {
  computeKeyFingerprint,
  decryptBytes,
  decryptJson,
  encryptBytes,
  encryptJson,
  fromBase64,
  generateEcdhPublicKeyJwk,
  importRoomKeyFromString,
  toBase64
} from '../utils/crypto';
import { api } from '../services/api';

interface UseRoomSessionArgs {
  roomCode: string;
  userId: string;
  iceServers: RTCIceServer[];
  initialKeyString: string;
  passcode?: string;
  joined: boolean;
  onKicked?: (reason: string) => void;
}

interface PeerConnectionEntry {
  pc: RTCPeerConnection;
  dataChannel: RTCDataChannel | null;
  makingOffer: boolean;
  ignoreOffer: boolean;
  pendingCandidates: RTCIceCandidateInit[];
  remoteStream: MediaStream;
}

interface IncomingP2PTransfer {
  fileId: string;
  uploaderId: string;
  uploaderName: string;
  encryptedMetaCiphertext: string;
  encryptedMetaIv: string;
  iv: string;
  totalChunks: number;
  receivedChunks: Map<number, Uint8Array>;
  isE2ee: boolean;
  createdAt: string;
}

export function useRoomSession({
  roomCode,
  userId,
  iceServers,
  initialKeyString,
  passcode,
  joined,
  onKicked
}: UseRoomSessionArgs) {
  const [connected, setConnected] = useState(false);
  const [selfSocketId, setSelfSocketId] = useState<string>('');
  const [roomTitle, setRoomTitle] = useState<string>('');
  const [hostId, setHostId] = useState<string>('');
  const [isLocked, setIsLocked] = useState(false);

  const [participants, setParticipants] = useState<Participant[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [speakingMap, setSpeakingMap] = useState<Record<string, boolean>>({});

  // Local media state
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [devices, setDevices] = useState<{
    cameras: MediaDeviceInfo[];
    mics: MediaDeviceInfo[];
  }>({ cameras: [], mics: [] });
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [selectedMicId, setSelectedMicId] = useState<string>('');

  // Collaboration state
  const [whiteboardOps, setWhiteboardOps] = useState<WhiteboardOp[]>([]);
  const [remoteCursors, setRemoteCursors] = useState<Record<string, RemoteCursor>>({});
  const [chatMessages, setChatMessages] = useState<DecryptedChatMessage[]>([]);
  const [sharedFiles, setSharedFiles] = useState<SharedFileItem[]>([]);
  const [reactions, setReactions] = useState<
    Array<{ id: string; senderName: string; emoji: string }>
  >([]);

  // E2EE state
  const [keyString, setKeyString] = useState<string>(initialKeyString);
  const [cryptoKey, setCryptoKey] = useState<CryptoKey | null>(null);
  const [keyFingerprint, setKeyFingerprint] = useState<string>('Deriving...');
  const [auditPackets, setAuditPackets] = useState<SecurityAuditPacket[]>([]);

  const socketRef = useRef<Socket | null>(null);
  const peersRef = useRef<Map<string, PeerConnectionEntry>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const cryptoKeyRef = useRef<CryptoKey | null>(null);
  const selfSocketIdRef = useRef<string>('');
  const rawWbEnvelopesRef = useRef<EncryptedEnvelope[]>([]);
  const rawChatEnvelopesRef = useRef<EncryptedEnvelope[]>([]);
  const p2pTransfersRef = useRef<Map<string, IncomingP2PTransfer>>(new Map());
  const audioAnalysersRef = useRef<Map<string, { ctx: AudioContext; raf: number }>>(new Map());

  const pushAuditPacket = useCallback(
    (
      kind: SecurityAuditPacket['kind'],
      direction: SecurityAuditPacket['direction'],
      iv: string,
      ciphertext: string
    ) => {
      setAuditPackets((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          kind,
          direction,
          ivPreview: iv.slice(0, 16) + '…',
          ciphertextPreview: ciphertext.slice(0, 28) + '…',
          cipherSuite: 'AES-256-GCM',
          timestamp: new Date().toISOString()
        },
        ...prev.slice(0, 39)
      ]);
    },
    []
  );

  // Import & derive Web Crypto AES-256-GCM key whenever keyString updates
  useEffect(() => {
    let active = true;
    importRoomKeyFromString(keyString).then(async (key) => {
      if (!active) return;
      cryptoKeyRef.current = key;
      setCryptoKey(key);
      const fp = await computeKeyFingerprint(key);
      if (active) setKeyFingerprint(fp);
    });
    return () => {
      active = false;
    };
  }, [keyString]);

  const decryptFileMetadata = useCallback(
    async (file: SharedFileItem, key: CryptoKey | null): Promise<SharedFileItem> => {
      if (!key) return { ...file, decryptFailed: true };
      try {
        const meta = await decryptJson<SharedFileMetadata>(
          key,
          file.encryptedMetaCiphertext,
          file.encryptedMetaIv
        );
        return { ...file, decryptedMeta: meta, decryptFailed: false };
      } catch {
        return { ...file, decryptFailed: true };
      }
    },
    []
  );

  // Re-decrypt existing whiteboard, chat, and files whenever cryptoKey changes
  useEffect(() => {
    if (!cryptoKey) return;
    let active = true;

    const redecryptAll = async () => {
      const wbDecoded: WhiteboardOp[] = [];
      for (const env of rawWbEnvelopesRef.current) {
        try {
          const op = await decryptJson<WhiteboardOp>(cryptoKey, env.ciphertext, env.iv);
          wbDecoded.push(op);
        } catch {
          // Skip ops encrypted under a different key
        }
      }
      if (active) setWhiteboardOps(wbDecoded);

      const chatDecoded: DecryptedChatMessage[] = [];
      for (const env of rawChatEnvelopesRef.current) {
        try {
          const body = await decryptJson<{ text: string }>(cryptoKey, env.ciphertext, env.iv);
          chatDecoded.push({
            id: env.id,
            senderId: env.senderId,
            senderName: env.senderName,
            text: body.text,
            ciphertext: env.ciphertext,
            iv: env.iv,
            timestamp: env.timestamp
          });
        } catch {
          chatDecoded.push({
            id: env.id,
            senderId: env.senderId,
            senderName: env.senderName,
            text: '[Unable to decrypt — key mismatch]',
            ciphertext: env.ciphertext,
            iv: env.iv,
            decryptFailed: true,
            timestamp: env.timestamp
          });
        }
      }
      if (active) setChatMessages(chatDecoded);

      setSharedFiles((prev) => {
        Promise.all(prev.map((f) => decryptFileMetadata(f, cryptoKey))).then((updated) => {
          if (active) setSharedFiles(updated);
        });
        return prev;
      });
    };

    redecryptAll();
    return () => {
      active = false;
    };
  }, [cryptoKey, decryptFileMetadata]);

  // Monitor audio speaking level using Web Audio API AnalyserNode
  const attachSpeakingDetector = useCallback((id: string, stream: MediaStream) => {
    const existing = audioAnalysersRef.current.get(id);
    if (existing) {
      cancelAnimationFrame(existing.raf);
      existing.ctx.close().catch(() => {});
      audioAnalysersRef.current.delete(id);
    }

    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) return;

    try {
      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(new MediaStream([audioTracks[0]]));
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      let lastState = false;
      const tick = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i];
        const avg = sum / data.length;
        const speaking = avg > 14 && audioTracks[0].enabled;
        if (speaking !== lastState) {
          lastState = speaking;
          setSpeakingMap((prev) => ({ ...prev, [id]: speaking }));
        }
        const raf = requestAnimationFrame(tick);
        const entry = audioAnalysersRef.current.get(id);
        if (entry) entry.raf = raf;
      };
      const raf = requestAnimationFrame(tick);
      audioAnalysersRef.current.set(id, { ctx, raf });
    } catch {
      // Ignore Web Audio restriction if suspended
    }
  }, []);

  // Enumerate & initialize local camera/microphone
  const refreshDevices = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const list = await navigator.mediaDevices.enumerateDevices();
      setDevices({
        cameras: list.filter((d) => d.kind === 'videoinput'),
        mics: list.filter((d) => d.kind === 'audioinput')
      });
    } catch {
      // Ignore enumeration errors
    }
  }, []);

  const initLocalMedia = useCallback(
    async (camId?: string, micId?: string) => {
      setMediaError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setMediaError('Camera/microphone API is unavailable in this browser context.');
        setAudioEnabled(false);
        setVideoEnabled(false);
        return null;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: camId ? { deviceId: { exact: camId }, width: { ideal: 1280 }, height: { ideal: 720 } } : { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: micId ? { deviceId: { exact: micId }, echoCancellation: true, noiseSuppression: true } : { echoCancellation: true, noiseSuppression: true }
        });

        if (localStreamRef.current) {
          localStreamRef.current.getTracks().forEach((t) => t.stop());
        }

        localStreamRef.current = stream;
        setLocalStream(stream);
        setAudioEnabled(true);
        setVideoEnabled(true);
        attachSpeakingDetector('local', stream);
        await refreshDevices();

        // Replace tracks on active peer connections
        const videoTrack = stream.getVideoTracks()[0];
        const audioTrack = stream.getAudioTracks()[0];
        peersRef.current.forEach(({ pc }) => {
          pc.getSenders().forEach((sender) => {
            if (sender.track?.kind === 'video' && videoTrack && !screenStreamRef.current) {
              sender.replaceTrack(videoTrack).catch(() => {});
            } else if (sender.track?.kind === 'audio' && audioTrack) {
              sender.replaceTrack(audioTrack).catch(() => {});
            }
          });
        });

        return stream;
      } catch {
        // Fallback: try audio-only if camera failed
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true });
          if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach((t) => t.stop());
          }
          localStreamRef.current = audioOnly;
          setLocalStream(audioOnly);
          setAudioEnabled(true);
          setVideoEnabled(false);
          attachSpeakingDetector('local', audioOnly);
          setMediaError('Camera unavailable; joined with microphone audio.');
          await refreshDevices();
          return audioOnly;
        } catch {
          setAudioEnabled(false);
          setVideoEnabled(false);
          setMediaError('No camera/microphone permission granted. You are in observer mode.');
          await refreshDevices();
          return null;
        }
      }
    },
    [attachSpeakingDetector, refreshDevices]
  );

  useEffect(() => {
    initLocalMedia();
    return () => {
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      audioAnalysersRef.current.forEach(({ ctx, raf }) => {
        cancelAnimationFrame(raf);
        ctx.close().catch(() => {});
      });
      audioAnalysersRef.current.clear();
    };
  }, [initLocalMedia]);

  // Setup DataChannel handlers for P2P encrypted file transfer
  const wireDataChannel = useCallback(
    (channel: RTCDataChannel) => {
      channel.binaryType = 'arraybuffer';
      channel.onmessage = async (event) => {
        if (typeof event.data !== 'string') return;
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'file-meta') {
            p2pTransfersRef.current.set(msg.fileId, {
              fileId: msg.fileId,
              uploaderId: msg.uploaderId,
              uploaderName: msg.uploaderName,
              encryptedMetaCiphertext: msg.encryptedMetaCiphertext,
              encryptedMetaIv: msg.encryptedMetaIv,
              iv: msg.iv,
              totalChunks: msg.totalChunks,
              receivedChunks: new Map(),
              isE2ee: true,
              createdAt: msg.createdAt
            });
          } else if (msg.type === 'file-chunk') {
            const transfer = p2pTransfersRef.current.get(msg.fileId);
            if (!transfer) return;
            transfer.receivedChunks.set(msg.index, fromBase64(msg.data));

            if (transfer.receivedChunks.size === transfer.totalChunks) {
              const ordered = Array.from({ length: transfer.totalChunks }, (_, idx) =>
                transfer.receivedChunks.get(idx)!
              );
              const totalLen = ordered.reduce((acc, c) => acc + c.byteLength, 0);
              const combined = new Uint8Array(totalLen);
              let offset = 0;
              for (const part of ordered) {
                combined.set(part, offset);
                offset += part.byteLength;
              }
              p2pTransfersRef.current.delete(msg.fileId);

              const item: SharedFileItem = {
                _id: transfer.fileId,
                roomCode,
                uploaderId: transfer.uploaderId,
                uploaderName: transfer.uploaderName,
                encryptedMetaCiphertext: transfer.encryptedMetaCiphertext,
                encryptedMetaIv: transfer.encryptedMetaIv,
                fallbackLabel: 'P2P Encrypted File',
                encryptedSize: combined.byteLength,
                iv: transfer.iv,
                isE2ee: true,
                createdAt: transfer.createdAt,
                source: 'p2p',
                p2pBlob: combined.buffer
              };
              const decrypted = await decryptFileMetadata(item, cryptoKeyRef.current);
              setSharedFiles((prev) =>
                prev.some((f) => f._id === decrypted._id) ? prev : [decrypted, ...prev]
              );
              pushAuditPacket('file', 'inbound', transfer.iv, 'P2P_RTCDataChannel_Blob');
            }
          }
        } catch {
          // Ignore malformed data channel packet
        }
      };
    },
    [decryptFileMetadata, pushAuditPacket, roomCode]
  );

  // Create or get RTCPeerConnection for a remote socketId
  const getOrCreatePeer = useCallback(
    (remoteSocketId: string, initiateDataChannel = false): PeerConnectionEntry => {
      const existing = peersRef.current.get(remoteSocketId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers });
      const remoteStream = new MediaStream();

      const entry: PeerConnectionEntry = {
        pc,
        dataChannel: null,
        makingOffer: false,
        ignoreOffer: false,
        pendingCandidates: [],
        remoteStream
      };

      // Attach local tracks (or active screen share video track)
      const activeAudio = localStreamRef.current?.getAudioTracks()[0];
      const activeVideo =
        screenStreamRef.current?.getVideoTracks()[0] ||
        localStreamRef.current?.getVideoTracks()[0];

      if (activeAudio) {
        pc.addTrack(activeAudio, localStreamRef.current!);
      } else {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }
      if (activeVideo) {
        pc.addTrack(
          activeVideo,
          screenStreamRef.current || localStreamRef.current!
        );
      } else {
        pc.addTransceiver('video', { direction: 'recvonly' });
      }

      if (initiateDataChannel) {
        const dc = pc.createDataChannel('cadence-p2p', { ordered: true });
        entry.dataChannel = dc;
        wireDataChannel(dc);
      }

      pc.ondatachannel = (event) => {
        entry.dataChannel = event.channel;
        wireDataChannel(event.channel);
      };

      pc.ontrack = (event) => {
        const track = event.track;
        remoteStream.addTrack(track);
        setRemoteStreams((prev) => ({
          ...prev,
          [remoteSocketId]: new MediaStream(remoteStream.getTracks())
        }));
        if (track.kind === 'audio') {
          attachSpeakingDetector(remoteSocketId, remoteStream);
        }
        track.onended = () => {
          remoteStream.removeTrack(track);
          setRemoteStreams((prev) => ({
            ...prev,
            [remoteSocketId]: new MediaStream(remoteStream.getTracks())
          }));
        };
      };

      pc.onicecandidate = (event) => {
        if (event.candidate && socketRef.current) {
          socketRef.current.emit('rtc:ice-candidate', {
            targetSocketId: remoteSocketId,
            candidate: event.candidate.toJSON()
          });
        }
      };

      pc.onnegotiationneeded = async () => {
        try {
          entry.makingOffer = true;
          await pc.setLocalDescription();
          if (pc.localDescription && socketRef.current) {
            socketRef.current.emit('rtc:offer', {
              targetSocketId: remoteSocketId,
              sdp: pc.localDescription
            });
          }
        } catch {
          // Ignore transient negotiation race
        } finally {
          entry.makingOffer = false;
        }
      };

      peersRef.current.set(remoteSocketId, entry);
      return entry;
    },
    [attachSpeakingDetector, iceServers, wireDataChannel]
  );

  const closePeer = useCallback((remoteSocketId: string) => {
    const entry = peersRef.current.get(remoteSocketId);
    if (entry) {
      entry.dataChannel?.close();
      entry.pc.close();
      peersRef.current.delete(remoteSocketId);
    }
    const analyser = audioAnalysersRef.current.get(remoteSocketId);
    if (analyser) {
      cancelAnimationFrame(analyser.raf);
      analyser.ctx.close().catch(() => {});
      audioAnalysersRef.current.delete(remoteSocketId);
    }
    setRemoteStreams((prev) => {
      const next = { ...prev };
      delete next[remoteSocketId];
      return next;
    });
  }, []);

  // Connect Socket.io signaling when user enters the room
  useEffect(() => {
    if (!joined || !roomCode) return;

    const socket = io({
      path: '/socket.io',
      auth: { token: getAccessToken() },
      withCredentials: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000
    });
    socketRef.current = socket;

    const joinChannel = async () => {
      const pubJwk = await generateEcdhPublicKeyJwk();
      socket.emit(
        'room:join',
        {
          code: roomCode,
          passcode,
          audioEnabled,
          videoEnabled,
          publicKeyJwk: pubJwk
        },
        (ack: { ok: boolean; message?: string }) => {
          if (!ack?.ok) {
            onKicked?.(ack?.message || 'Unable to join room.');
          }
        }
      );
    };

    socket.on('connect', () => {
      setConnected(true);
      joinChannel();
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on(
      'room:state',
      async (state: {
        code: string;
        title: string;
        hostId: string;
        isLocked: boolean;
        selfSocketId: string;
        peers: Participant[];
        whiteboardOps: EncryptedEnvelope[];
        chatHistory: EncryptedEnvelope[];
      }) => {
        selfSocketIdRef.current = state.selfSocketId;
        setSelfSocketId(state.selfSocketId);
        setRoomTitle(state.title);
        setHostId(state.hostId);
        setIsLocked(state.isLocked);
        setParticipants(state.peers);

        rawWbEnvelopesRef.current = state.whiteboardOps || [];
        rawChatEnvelopesRef.current = state.chatHistory || [];

        const key = cryptoKeyRef.current;
        if (key) {
          const ops: WhiteboardOp[] = [];
          for (const env of rawWbEnvelopesRef.current) {
            try {
              ops.push(await decryptJson<WhiteboardOp>(key, env.ciphertext, env.iv));
            } catch {
              // Skip mismatched ops
            }
          }
          setWhiteboardOps(ops);

          const msgs: DecryptedChatMessage[] = [];
          for (const env of rawChatEnvelopesRef.current) {
            try {
              const body = await decryptJson<{ text: string }>(key, env.ciphertext, env.iv);
              msgs.push({
                id: env.id,
                senderId: env.senderId,
                senderName: env.senderName,
                text: body.text,
                ciphertext: env.ciphertext,
                iv: env.iv,
                timestamp: env.timestamp
              });
            } catch {
              msgs.push({
                id: env.id,
                senderId: env.senderId,
                senderName: env.senderName,
                text: '[Unable to decrypt — key mismatch]',
                ciphertext: env.ciphertext,
                iv: env.iv,
                decryptFailed: true,
                timestamp: env.timestamp
              });
            }
          }
          setChatMessages(msgs);
        }

        // Fetch encrypted file vault list
        api.rooms
          .listFiles(roomCode)
          .then(async (res) => {
            const decrypted = await Promise.all(
              res.files.map((f) => decryptFileMetadata({ ...f, source: 'vault' }, cryptoKeyRef.current))
            );
            setSharedFiles((prev) => {
              const p2pOnly = prev.filter((f) => f.source === 'p2p');
              return [...decrypted, ...p2pOnly];
            });
          })
          .catch(() => {});

        // Initiate WebRTC offers to existing peers
        for (const p of state.peers) {
          if (p.socketId !== state.selfSocketId) {
            getOrCreatePeer(p.socketId, true);
          }
        }
      }
    );

    socket.on('room:peer-joined', (peer: Participant) => {
      setParticipants((prev) =>
        prev.some((p) => p.socketId === peer.socketId) ? prev : [...prev, peer]
      );
      if (peer.socketId !== selfSocketIdRef.current) {
        getOrCreatePeer(peer.socketId, false);
      }
    });

    socket.on('room:peer-updated', (updated: Participant) => {
      setParticipants((prev) =>
        prev.map((p) => (p.socketId === updated.socketId ? updated : p))
      );
    });

    socket.on('room:peer-left', ({ socketId }: { socketId: string }) => {
      setParticipants((prev) => prev.filter((p) => p.socketId !== socketId));
      setRemoteCursors((prev) => {
        const next = { ...prev };
        delete next[socketId];
        return next;
      });
      closePeer(socketId);
    });

    socket.on('room:lock-changed', ({ isLocked: locked }: { isLocked: boolean }) => {
      setIsLocked(locked);
    });

    socket.on('room:force-mute', () => {
      if (localStreamRef.current) {
        localStreamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = false;
        });
      }
      setAudioEnabled(false);
    });

    socket.on('room:kicked', ({ by }: { by: string }) => {
      onKicked?.(`Removed from studio by host ${by}.`);
    });

    socket.on('room:ended', ({ by }: { by: string }) => {
      onKicked?.(`Studio session ended by host ${by}.`);
    });

    // WebRTC Signaling Handlers (Polite Peer Pattern)
    socket.on(
      'rtc:offer',
      async ({
        fromSocketId,
        sdp
      }: {
        fromSocketId: string;
        sdp: RTCSessionDescriptionInit;
      }) => {
        const entry = getOrCreatePeer(fromSocketId, false);
        const { pc } = entry;
        const polite = selfSocketIdRef.current < fromSocketId;
        const offerCollision =
          sdp.type === 'offer' && (entry.makingOffer || pc.signalingState !== 'stable');

        entry.ignoreOffer = !polite && offerCollision;
        if (entry.ignoreOffer) return;

        try {
          await pc.setRemoteDescription(new RTCSessionDescription(sdp));
          for (const cand of entry.pendingCandidates) {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
          entry.pendingCandidates = [];

          await pc.setLocalDescription();
          if (pc.localDescription) {
            socket.emit('rtc:answer', {
              targetSocketId: fromSocketId,
              sdp: pc.localDescription
            });
          }
        } catch {
          // Ignore transient WebRTC negotiation error
        }
      }
    );

    socket.on(
      'rtc:answer',
      async ({
        fromSocketId,
        sdp
      }: {
        fromSocketId: string;
        sdp: RTCSessionDescriptionInit;
      }) => {
        const entry = peersRef.current.get(fromSocketId);
        if (!entry) return;
        try {
          await entry.pc.setRemoteDescription(new RTCSessionDescription(sdp));
          for (const cand of entry.pendingCandidates) {
            await entry.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
          entry.pendingCandidates = [];
        } catch {
          // Ignore stale answer
        }
      }
    );

    socket.on(
      'rtc:ice-candidate',
      async ({
        fromSocketId,
        candidate
      }: {
        fromSocketId: string;
        candidate: RTCIceCandidateInit;
      }) => {
        const entry = peersRef.current.get(fromSocketId);
        if (!entry) return;
        if (!entry.pc.remoteDescription) {
          entry.pendingCandidates.push(candidate);
          return;
        }
        try {
          await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          if (!entry.ignoreOffer) {
            // Ignore stale ICE candidate
          }
        }
      }
    );

    // Collaborative Whiteboard Events
    socket.on('wb:op', async (env: EncryptedEnvelope) => {
      if (!rawWbEnvelopesRef.current.some((e) => e.id === env.id)) {
        rawWbEnvelopesRef.current.push(env);
      }
      pushAuditPacket('whiteboard', 'inbound', env.iv, env.ciphertext);
      const key = cryptoKeyRef.current;
      if (!key) return;
      try {
        const op = await decryptJson<WhiteboardOp>(key, env.ciphertext, env.iv);
        setWhiteboardOps((prev) => (prev.some((o) => o.id === op.id) ? prev : [...prev, op]));
      } catch {
        // Key mismatch
      }
    });

    socket.on('wb:removed', ({ opId }: { opId: string }) => {
      rawWbEnvelopesRef.current = rawWbEnvelopesRef.current.filter((e) => e.id !== opId);
      setWhiteboardOps((prev) => prev.filter((o) => o.id !== opId));
    });

    socket.on('wb:cleared', () => {
      rawWbEnvelopesRef.current = [];
      setWhiteboardOps([]);
    });

    socket.on('wb:cursor', (cursor: Omit<RemoteCursor, 'updatedAt'>) => {
      setRemoteCursors((prev) => ({
        ...prev,
        [cursor.socketId]: { ...cursor, updatedAt: Date.now() }
      }));
    });

    // Encrypted Chat Events
    socket.on('chat:message', async (env: EncryptedEnvelope) => {
      if (!rawChatEnvelopesRef.current.some((e) => e.id === env.id)) {
        rawChatEnvelopesRef.current.push(env);
      }
      if (env.senderId !== userId) {
        pushAuditPacket('chat', 'inbound', env.iv, env.ciphertext);
      }

      const key = cryptoKeyRef.current;
      let text = '[Encrypted payload]';
      let decryptFailed = false;
      if (key) {
        try {
          const decoded = await decryptJson<{ text: string }>(key, env.ciphertext, env.iv);
          text = decoded.text;
        } catch {
          text = '[Unable to decrypt — key mismatch]';
          decryptFailed = true;
        }
      }
      setChatMessages((prev) =>
        prev.some((m) => m.id === env.id)
          ? prev
          : [
              ...prev,
              {
                id: env.id,
                senderId: env.senderId,
                senderName: env.senderName,
                text,
                ciphertext: env.ciphertext,
                iv: env.iv,
                decryptFailed,
                timestamp: env.timestamp
              }
            ]
      );
    });

    // File Vault Events
    socket.on('file:shared', async (file: SharedFileItem) => {
      const decrypted = await decryptFileMetadata({ ...file, source: 'vault' }, cryptoKeyRef.current);
      setSharedFiles((prev) =>
        prev.some((f) => f._id === decrypted._id) ? prev : [decrypted, ...prev]
      );
      if (file.uploaderId !== userId) {
        pushAuditPacket('file', 'inbound', file.iv, file.encryptedMetaCiphertext);
      }
    });

    socket.on('file:deleted', ({ fileId }: { fileId: string }) => {
      setSharedFiles((prev) => prev.filter((f) => f._id !== fileId));
    });

    socket.on('room:reaction', (r: { id: string; senderName: string; emoji: string }) => {
      setReactions((prev) => [...prev, r]);
      setTimeout(() => {
        setReactions((prev) => prev.filter((item) => item.id !== r.id));
      }, 3200);
    });

    return () => {
      socket.emit('room:leave');
      socket.disconnect();
      socketRef.current = null;
      peersRef.current.forEach((_entry, sid) => closePeer(sid));
    };
  }, [joined, roomCode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Prune stale remote cursors every 3s
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setRemoteCursors((prev) => {
        const next: Record<string, RemoteCursor> = {};
        let changed = false;
        for (const [sid, cur] of Object.entries(prev)) {
          if (now - cur.updatedAt < 4000) {
            next[sid] = cur;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  // Media controls
  const toggleAudio = useCallback(() => {
    const next = !audioEnabled;
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = next;
      });
    }
    setAudioEnabled(next);
    socketRef.current?.emit('room:media-state', { audioEnabled: next });
  }, [audioEnabled]);

  const toggleVideo = useCallback(() => {
    const next = !videoEnabled;
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((t) => {
        t.enabled = next;
      });
    }
    setVideoEnabled(next);
    socketRef.current?.emit('room:media-state', { videoEnabled: next });
  }, [videoEnabled]);

  const stopScreenShare = useCallback(() => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    setScreenStream(null);
    setScreenSharing(false);

    const camTrack = localStreamRef.current?.getVideoTracks()[0];
    peersRef.current.forEach(({ pc }) => {
      const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (videoSender) {
        videoSender.replaceTrack(camTrack || null).catch(() => {});
      }
    });

    socketRef.current?.emit('room:media-state', { screenSharing: false });
  }, []);

  const toggleScreenShare = useCallback(async () => {
    if (screenSharing) {
      stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaError('Screen sharing is not supported in this browser.');
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: false
      });
      const screenTrack = displayStream.getVideoTracks()[0];
      screenStreamRef.current = displayStream;
      setScreenStream(displayStream);
      setScreenSharing(true);

      peersRef.current.forEach(({ pc }) => {
        const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (videoSender) {
          videoSender.replaceTrack(screenTrack).catch(() => {});
        } else {
          pc.addTrack(screenTrack, displayStream);
        }
      });

      screenTrack.onended = () => {
        stopScreenShare();
      };

      socketRef.current?.emit('room:media-state', { screenSharing: true });
    } catch {
      // User cancelled screen picker
    }
  }, [screenSharing, stopScreenShare]);

  const toggleHandRaise = useCallback(() => {
    const next = !handRaised;
    setHandRaised(next);
    socketRef.current?.emit('room:media-state', { handRaised: next });
  }, [handRaised]);

  const switchCamera = useCallback(
    async (deviceId: string) => {
      setSelectedCameraId(deviceId);
      await initLocalMedia(deviceId, selectedMicId || undefined);
    },
    [initLocalMedia, selectedMicId]
  );

  const switchMic = useCallback(
    async (deviceId: string) => {
      setSelectedMicId(deviceId);
      await initLocalMedia(selectedCameraId || undefined, deviceId);
    },
    [initLocalMedia, selectedCameraId]
  );

  // Encrypted Whiteboard Actions
  const emitWhiteboardOp = useCallback(
    async (op: WhiteboardOp) => {
      setWhiteboardOps((prev) => (prev.some((o) => o.id === op.id) ? prev : [...prev, op]));
      const key = cryptoKeyRef.current;
      if (!key) return;
      const { ciphertext, iv } = await encryptJson(key, op);
      const env: EncryptedEnvelope = {
        id: op.id,
        senderId: userId,
        senderName: op.authorName,
        ciphertext,
        iv,
        isE2ee: true,
        timestamp: op.createdAt
      };
      rawWbEnvelopesRef.current.push(env);
      pushAuditPacket('whiteboard', 'outbound', iv, ciphertext);
      socketRef.current?.emit('wb:op', { id: op.id, ciphertext, iv, isE2ee: true });
    },
    [pushAuditPacket, userId]
  );

  const removeWhiteboardOp = useCallback((opId: string) => {
    rawWbEnvelopesRef.current = rawWbEnvelopesRef.current.filter((e) => e.id !== opId);
    setWhiteboardOps((prev) => prev.filter((o) => o.id !== opId));
    socketRef.current?.emit('wb:remove', { opId });
  }, []);

  const clearWhiteboard = useCallback(() => {
    rawWbEnvelopesRef.current = [];
    setWhiteboardOps([]);
    socketRef.current?.emit('wb:clear');
  }, []);

  const emitCursor = useCallback((x: number, y: number, tool: string, color: string) => {
    socketRef.current?.emit('wb:cursor', { x, y, tool, color });
  }, []);

  // Encrypted Chat Action
  const sendChatMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || !cryptoKeyRef.current) return;
      const id = `msg_${crypto.randomUUID()}`;
      const { ciphertext, iv } = await encryptJson(cryptoKeyRef.current, { text: trimmed });
      pushAuditPacket('chat', 'outbound', iv, ciphertext);
      socketRef.current?.emit('chat:send', { id, ciphertext, iv, isE2ee: true });
    },
    [pushAuditPacket]
  );

  // Encrypted File Sharing (Vault + Direct P2P DataChannel)
  const shareEncryptedFile = useCallback(
    async (file: File, senderName: string) => {
      if (!cryptoKeyRef.current) {
        throw new Error('Encryption key not ready.');
      }
      if (file.size > 10 * 1024 * 1024) {
        throw new Error('File exceeds 10 MB studio limit.');
      }

      const rawBuffer = await file.arrayBuffer();
      const { encryptedBase64, encryptedBuffer, iv } = await encryptBytes(
        cryptoKeyRef.current,
        rawBuffer
      );
      const meta: SharedFileMetadata = {
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        originalSize: file.size
      };
      const encMeta = await encryptJson(cryptoKeyRef.current, meta);
      pushAuditPacket('file', 'outbound', iv, encMeta.ciphertext);

      // Upload encrypted blob to server vault
      const res = await api.rooms.uploadEncryptedFile(roomCode, {
        encryptedBlobBase64: encryptedBase64,
        iv,
        encryptedMetaCiphertext: encMeta.ciphertext,
        encryptedMetaIv: encMeta.iv,
        fallbackLabel: `Encrypted Asset (${Math.ceil(file.size / 1024)} KB)`,
        isE2ee: true
      });

      // Also stream over open P2P RTCDataChannels for instant peer delivery
      const encBytes = new Uint8Array(encryptedBuffer);
      const chunkSize = 16 * 1024;
      const totalChunks = Math.max(1, Math.ceil(encBytes.length / chunkSize));
      const p2pFileId = res.file._id;

      peersRef.current.forEach(({ dataChannel }) => {
        if (dataChannel && dataChannel.readyState === 'open') {
          dataChannel.send(
            JSON.stringify({
              type: 'file-meta',
              fileId: p2pFileId,
              uploaderId: userId,
              uploaderName: senderName,
              encryptedMetaCiphertext: encMeta.ciphertext,
              encryptedMetaIv: encMeta.iv,
              iv,
              totalChunks,
              createdAt: res.file.createdAt
            })
          );
          for (let i = 0; i < totalChunks; i += 1) {
            const slice = encBytes.subarray(i * chunkSize, (i + 1) * chunkSize);
            dataChannel.send(
              JSON.stringify({
                type: 'file-chunk',
                fileId: p2pFileId,
                index: i,
                data: toBase64(slice)
              })
            );
          }
        }
      });
    },
    [pushAuditPacket, roomCode, userId]
  );

  const decryptAndGetFileUrl = useCallback(
    async (item: SharedFileItem): Promise<{ url: string; fileName: string; mimeType: string }> => {
      if (!cryptoKeyRef.current) {
        throw new Error('Missing room encryption key.');
      }
      const encryptedBuf = item.p2pBlob
        ? item.p2pBlob
        : await api.rooms.downloadEncryptedBlob(roomCode, item._id);

      const decryptedBuf = await decryptBytes(cryptoKeyRef.current, encryptedBuf, item.iv);
      const mimeType = item.decryptedMeta?.mimeType || 'application/octet-stream';
      const fileName = item.decryptedMeta?.name || `decrypted-${item._id}`;
      const blob = new Blob([decryptedBuf], { type: mimeType });
      return { url: URL.createObjectURL(blob), fileName, mimeType };
    },
    [roomCode]
  );

  const deleteSharedFile = useCallback(
    async (fileId: string) => {
      await api.rooms.deleteFile(roomCode, fileId);
      setSharedFiles((prev) => prev.filter((f) => f._id !== fileId));
    },
    [roomCode]
  );

  const hostAction = useCallback(
    (targetSocketId: string | undefined, action: 'mute' | 'kick' | 'toggle-lock' | 'end-meeting') => {
      socketRef.current?.emit('room:host-action', { targetSocketId, action });
    },
    []
  );

  const sendReaction = useCallback((emoji: string) => {
    socketRef.current?.emit('room:reaction', { emoji });
  }, []);

  return {
    connected,
    selfSocketId,
    roomTitle,
    hostId,
    isLocked,
    participants,
    remoteStreams,
    speakingMap,
    localStream,
    screenStream,
    audioEnabled,
    videoEnabled,
    screenSharing,
    handRaised,
    mediaError,
    devices,
    selectedCameraId,
    selectedMicId,
    whiteboardOps,
    remoteCursors,
    chatMessages,
    sharedFiles,
    reactions,
    keyString,
    setKeyString,
    keyFingerprint,
    auditPackets,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    toggleHandRaise,
    switchCamera,
    switchMic,
    initLocalMedia,
    emitWhiteboardOp,
    removeWhiteboardOp,
    clearWhiteboard,
    emitCursor,
    sendChatMessage,
    shareEncryptedFile,
    decryptAndGetFileUrl,
    deleteSharedFile,
    hostAction,
    sendReaction
  };
}
