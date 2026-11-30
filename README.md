# Cadence — Encrypted Real-Time Communication Studio

Cadence is a production-ready video conferencing and collaboration platform powered by WebRTC, Socket.io, Express, React, and client-side Web Crypto (`AES-256-GCM`).

## Core Features
- **Multi-User Video Calling**: Mesh WebRTC (`RTCPeerConnection`) over authenticated Socket.io signaling with Polite Peer negotiation, ICE candidate buffering, device selection, and Web Audio speaking detection.
- **Screen Sharing**: Live display capture (`getDisplayMedia`) with Spotlight Stage layout and seamless track switching.
- **Collaborative Whiteboard**: Synchronized canvas with smooth pen, highlighter, geometric shapes, inline text annotations, eraser, dot grid, undo, PNG export, and live collaborator cursors.
- **Encrypted File Vault & P2P Transfer**: Client-side `AES-256-GCM` encryption for files up to 10 MB, delivered via encrypted room vault storage and direct `RTCDataChannel` streams.
- **Zero-Knowledge Room Keys**: Room encryption keys stay inside the URL `#k=` hash fragment and are never transmitted to the server.

## Environment Configuration
Copy `.env.example` to `.env` and configure secrets for production:
- `PORT`: HTTP/WebSocket port (defaults to `3000`)
- `NODE_ENV`: Set to `production` in deployment
- `JWT_SECRET`: High-entropy signing secret for authentication tokens
- `APP_URL`: Canonical deployed origin URL
- `TURN_SERVER_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL`: Optional TURN relay credentials for strict symmetric NATs

## Build & Deploy
```bash
npm install
npm run lint
npm run build
npm run start
```
