export interface User {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  createdAt: string;
}

export interface RoomSummary {
  id: string;
  code: string;
  title: string;
  hostId: string;
  hostName: string;
  hasPasscode: boolean;
  isLocked: boolean;
  e2eeRequired: boolean;
  activeParticipants: number;
  createdAt: string;
  lastActiveAt: string;
}

export interface Participant {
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

export type WhiteboardTool =
  | 'select'
  | 'pen'
  | 'highlighter'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'ellipse'
  | 'text'
  | 'eraser';

export interface Point {
  x: number;
  y: number;
}

export interface WhiteboardOp {
  id: string;
  authorId: string;
  authorName: string;
  tool: Exclude<WhiteboardTool, 'select'>;
  color: string;
  strokeWidth: number;
  points?: Point[];
  start?: Point;
  end?: Point;
  text?: string;
  createdAt: string;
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

export interface DecryptedChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  ciphertext: string;
  iv: string;
  decryptFailed?: boolean;
  timestamp: string;
}

export interface SharedFileMetadata {
  name: string;
  mimeType: string;
  originalSize: number;
}

export interface SharedFileItem {
  _id: string;
  roomCode: string;
  uploaderId: string;
  uploaderName: string;
  encryptedMetaCiphertext: string;
  encryptedMetaIv: string;
  fallbackLabel: string;
  encryptedSize: number;
  iv: string;
  isE2ee: boolean;
  createdAt: string;
  decryptedMeta?: SharedFileMetadata;
  decryptFailed?: boolean;
  source?: 'vault' | 'p2p';
  p2pBlob?: ArrayBuffer;
}

export interface RemoteCursor {
  socketId: string;
  userId: string;
  name: string;
  x: number;
  y: number;
  tool: string;
  color: string;
  updatedAt: number;
}

export interface SecurityAuditPacket {
  id: string;
  kind: 'chat' | 'whiteboard' | 'file';
  direction: 'outbound' | 'inbound';
  ivPreview: string;
  ciphertextPreview: string;
  cipherSuite: string;
  timestamp: string;
}
