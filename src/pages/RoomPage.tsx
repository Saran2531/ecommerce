import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Monitor,
  MonitorOff,
  PenTool,
  MessageSquare,
  FolderLock,
  Users,
  ShieldCheck,
  Hand,
  PhoneOff,
  Copy,
  Check,
  Lock,
  Unlock,
  LayoutGrid,
  Columns2,
  ArrowLeft,
  Smile
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { RoomSummary } from '../types';
import { extractKeyFromHash, generateRoomKeyString } from '../utils/crypto';
import { useRoomSession } from '../hooks/useRoomSession';
import { VideoTile } from '../components/VideoTile';
import { WhiteboardCanvas } from '../components/WhiteboardCanvas';
import { ChatPanel } from '../components/ChatPanel';
import { FileVaultPanel } from '../components/FileVaultPanel';
import { SecurityDrawer } from '../components/SecurityDrawer';

type StageLayout = 'grid' | 'split' | 'whiteboard';
type SideTab = 'chat' | 'files' | 'people';

export const RoomPage: React.FC = () => {
  const { code = '' } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const normalizedCode = code.trim().toLowerCase();

  const [roomInfo, setRoomInfo] = useState<RoomSummary | null>(null);
  const [iceServers, setIceServers] = useState<RTCIceServer[]>([
    { urls: ['stun:stun.l.google.com:19302'] }
  ]);
  const [loadingRoom, setLoadingRoom] = useState(true);
  const [roomLoadError, setRoomLoadError] = useState<string | null>(null);

  const [passcodeInput, setPasscodeInput] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState(false);

  // Room encryption key (from URL #k=... or generated/entered)
  const initialKey = useMemo(() => {
    const fromHash = extractKeyFromHash();
    if (fromHash) return fromHash;
    const generated = generateRoomKeyString();
    window.history.replaceState(null, '', `#k=${encodeURIComponent(generated)}`);
    return generated;
  }, []);

  const [stageLayout, setStageLayout] = useState<StageLayout>('grid');
  const [sideOpen, setSideOpen] = useState(true);
  const [sideTab, setSideTab] = useState<SideTab>('chat');
  const [securityOpen, setSecurityOpen] = useState(false);
  const [pinnedSocketId, setPinnedSocketId] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [reactionPickerOpen, setReactionPickerOpen] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [kickedBanner, setKickedBanner] = useState<string | null>(null);

  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingRoom(true);
    setRoomLoadError(null);
    api.rooms
      .get(normalizedCode)
      .then((res) => {
        if (!active) return;
        setRoomInfo(res.room);
        setIceServers(res.iceServers);
      })
      .catch((err) => {
        if (!active) return;
        setRoomLoadError((err as Error).message || 'Room unavailable.');
      })
      .finally(() => {
        if (active) setLoadingRoom(false);
      });

    return () => {
      active = false;
    };
  }, [normalizedCode]);

  const session = useRoomSession({
    roomCode: normalizedCode,
    userId: user?.id || '',
    iceServers,
    initialKeyString: initialKey,
    passcode: passcodeInput || undefined,
    joined,
    onKicked: (reason) => {
      setJoined(false);
      setKickedBanner(reason);
    }
  });

  // Pre-join preview video attachment
  useEffect(() => {
    const el = previewVideoRef.current;
    if (!el || joined) return;
    if (session.localStream) {
      el.srcObject = session.localStream;
      el.play().catch(() => {});
    }
  }, [session.localStream, joined, session.videoEnabled]);

  // Call elapsed timer
  useEffect(() => {
    if (!joined) {
      setElapsedSeconds(0);
      return;
    }
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [joined]);

  const formattedDuration = useMemo(() => {
    const hrs = Math.floor(elapsedSeconds / 3600);
    const mins = Math.floor((elapsedSeconds % 3600) / 60);
    const secs = elapsedSeconds % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  }, [elapsedSeconds]);

  const handleEnterStudio = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    setJoining(true);
    try {
      const res = await api.rooms.join(normalizedCode, passcodeInput || undefined);
      setRoomInfo(res.room);
      setIceServers(res.iceServers);
      setJoined(true);
    } catch (err) {
      setJoinError((err as Error).message || 'Unable to enter room.');
    } finally {
      setJoining(false);
    }
  };

  const handleCopyInvite = () => {
    const url = `${window.location.origin}/room/${normalizedCode}#k=${encodeURIComponent(
      session.keyString
    )}`;
    navigator.clipboard.writeText(url);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  const isHost = (session.hostId || roomInfo?.hostId) === user?.id;

  // Build unified participant tile list (self + remote peers)
  const localParticipant = useMemo(() => {
    const fromServer = session.participants.find((p) => p.socketId === session.selfSocketId);
    return (
      fromServer || {
        socketId: session.selfSocketId || 'local',
        userId: user?.id || '',
        name: user?.name || 'You',
        avatarColor: user?.avatarColor || '#4F46E5',
        isHost,
        audioEnabled: session.audioEnabled,
        videoEnabled: session.videoEnabled,
        screenSharing: session.screenSharing,
        handRaised: session.handRaised,
        joinedAt: new Date().toISOString()
      }
    );
  }, [
    session.participants,
    session.selfSocketId,
    session.audioEnabled,
    session.videoEnabled,
    session.screenSharing,
    session.handRaised,
    user,
    isHost
  ]);

  const remoteParticipants = useMemo(
    () => session.participants.filter((p) => p.socketId !== session.selfSocketId),
    [session.participants, session.selfSocketId]
  );

  // Determine if anyone is screen sharing or pinned for Spotlight layout
  const activeScreenSharer = useMemo(() => {
    if (session.screenSharing) return localParticipant;
    return remoteParticipants.find((p) => p.screenSharing) || null;
  }, [session.screenSharing, localParticipant, remoteParticipants]);

  const spotlightParticipant = useMemo(() => {
    if (activeScreenSharer) return activeScreenSharer;
    if (pinnedSocketId) {
      if (pinnedSocketId === localParticipant.socketId) return localParticipant;
      return remoteParticipants.find((p) => p.socketId === pinnedSocketId) || null;
    }
    return null;
  }, [activeScreenSharer, pinnedSocketId, localParticipant, remoteParticipants]);

  if (loadingRoom) {
    return (
      <div className="min-h-screen bg-[#0B0F17] flex items-center justify-center text-sm text-slate-400">
        Loading studio room…
      </div>
    );
  }

  if (roomLoadError || kickedBanner) {
    return (
      <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-[#131924] p-7 text-center space-y-4">
          <h1 className="font-display text-xl font-bold text-white">
            {kickedBanner ? 'Session Ended' : 'Room Unavailable'}
          </h1>
          <p className="text-sm text-slate-400">{kickedBanner || roomLoadError}</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Return to Workspace
          </button>
        </div>
      </div>
    );
  }

  // PRE-JOIN GREEN ROOM
  if (!joined) {
    const needsPasscode = Boolean(roomInfo?.hasPasscode && roomInfo.hostId !== user?.id);
    return (
      <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col">
        <header className="border-b border-slate-800/80 px-6 lg:px-10 py-4 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            Workspace
          </button>

          <span className="font-mono text-xs text-slate-400 whitespace-nowrap shrink-0">
            {normalizedCode}
          </span>

          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 whitespace-nowrap shrink-0">
            <ShieldCheck className="h-4 w-4" />
            E2EE Ready
          </span>
        </header>

        <main className="mx-auto w-full max-w-[1040px] flex-1 px-6 py-10 flex items-center">
          <div className="grid w-full grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Live Camera Check */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#131924] p-4 flex flex-col">
              <div className="relative flex-1 min-h-[300px] overflow-hidden rounded-xl bg-[#0B0F17] flex items-center justify-center">
                <video
                  ref={previewVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-cover -scale-x-100 ${
                    session.localStream && session.videoEnabled ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                {(!session.localStream || !session.videoEnabled) && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6">
                    <div
                      className="h-16 w-16 rounded-full flex items-center justify-center text-xl font-bold text-white"
                      style={{ backgroundColor: user?.avatarColor || '#4F46E5' }}
                    >
                      {user?.name?.slice(0, 2).toUpperCase() || 'U'}
                    </div>
                    <p className="mt-3 text-sm text-slate-300">
                      {session.mediaError || 'Camera preview is turned off'}
                    </p>
                  </div>
                )}

                <div className="absolute bottom-4 inset-x-0 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={session.toggleAudio}
                    className={`flex h-11 w-11 items-center justify-center rounded-full border transition-colors ${
                      session.audioEnabled
                        ? 'border-slate-700 bg-slate-900/90 text-white hover:bg-slate-800'
                        : 'border-rose-500/50 bg-rose-600 text-white hover:bg-rose-500'
                    }`}
                    title={session.audioEnabled ? 'Mute microphone' : 'Unmute microphone'}
                  >
                    {session.audioEnabled ? (
                      <Mic className="h-5 w-5" />
                    ) : (
                      <MicOff className="h-5 w-5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={session.toggleVideo}
                    className={`flex h-11 w-11 items-center justify-center rounded-full border transition-colors ${
                      session.videoEnabled
                        ? 'border-slate-700 bg-slate-900/90 text-white hover:bg-slate-800'
                        : 'border-rose-500/50 bg-rose-600 text-white hover:bg-rose-500'
                    }`}
                    title={session.videoEnabled ? 'Turn camera off' : 'Turn camera on'}
                  >
                    {session.videoEnabled ? (
                      <Video className="h-5 w-5" />
                    ) : (
                      <VideoOff className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </div>

              {(session.devices.cameras.length > 0 || session.devices.mics.length > 0) && (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <select
                    value={session.selectedCameraId}
                    onChange={(e) => session.switchCamera(e.target.value)}
                    aria-label="Select camera"
                    className="rounded-lg border border-slate-800 bg-[#0B0F17] px-3 py-2 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">Default Camera</option>
                    {session.devices.cameras.map((cam, i) => (
                      <option key={cam.deviceId || i} value={cam.deviceId}>
                        {cam.label || `Camera ${i + 1}`}
                      </option>
                    ))}
                  </select>
                  <select
                    value={session.selectedMicId}
                    onChange={(e) => session.switchMic(e.target.value)}
                    aria-label="Select microphone"
                    className="rounded-lg border border-slate-800 bg-[#0B0F17] px-3 py-2 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">Default Microphone</option>
                    {session.devices.mics.map((mic, i) => (
                      <option key={mic.deviceId || i} value={mic.deviceId}>
                        {mic.label || `Microphone ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Join Configuration */}
            <form
              onSubmit={handleEnterStudio}
              className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#131924] p-7 flex flex-col justify-center space-y-5"
            >
              <div>
                <p className="text-xs text-slate-400">
                  Hosted by {roomInfo?.hostName} · {roomInfo?.activeParticipants ?? 0} active
                </p>
                <h1 className="mt-1 font-display text-2xl font-bold text-white">
                  {roomInfo?.title}
                </h1>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0B0F17] p-3.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Key Fingerprint</span>
                  <span className="font-mono text-emerald-400">AES-256-GCM</span>
                </div>
                <p className="font-mono text-xs text-slate-200">{session.keyFingerprint}</p>
              </div>

              {needsPasscode && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Room Passcode
                  </label>
                  <input
                    type="password"
                    required
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder="Enter room passcode"
                    className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  E2EE Room Key (Auto-loaded from invite link)
                </label>
                <input
                  type="text"
                  value={session.keyString}
                  onChange={(e) => {
                    session.setKeyString(e.target.value);
                    window.history.replaceState(
                      null,
                      '',
                      `#k=${encodeURIComponent(e.target.value)}`
                    );
                  }}
                  className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] px-3.5 py-2 font-mono text-xs text-slate-300 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {joinError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-200">
                  {joinError}
                </div>
              )}

              <button
                type="submit"
                disabled={joining}
                className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition-colors"
              >
                {joining ? 'Joining Studio…' : 'Enter Studio'}
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  // ACTIVE MEETING STUDIO
  const totalCount = 1 + remoteParticipants.length;
  const gridColsClass =
    totalCount <= 1
      ? 'grid-cols-1 max-w-4xl mx-auto'
      : totalCount === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : totalCount <= 4
      ? 'grid-cols-1 sm:grid-cols-2'
      : 'grid-cols-2 lg:grid-cols-3';

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#0B0F17] text-slate-100 flex flex-col">
      {/* Studio Top Bar */}
      <header className="h-14 shrink-0 border-b border-slate-800 bg-[#131924] px-4 lg:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-display text-sm font-bold text-white whitespace-nowrap shrink-0">
            Cadence
          </span>
          <span className="text-slate-700" aria-hidden="true">
            /
          </span>
          <span className="truncate text-sm font-medium text-slate-200 max-w-[200px] sm:max-w-xs">
            {session.roomTitle || roomInfo?.title}
          </span>
          <button
            type="button"
            onClick={handleCopyInvite}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-[#0B0F17] px-2.5 py-1 font-mono text-xs text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            {copiedInvite ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            {copiedInvite ? 'Copied Invite' : normalizedCode}
          </button>
        </div>

        {/* Center Stage Mode Switcher */}
        <div className="hidden md:flex items-center gap-1 rounded-lg bg-[#0B0F17] p-1 border border-slate-800">
          <button
            type="button"
            onClick={() => setStageLayout('grid')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              stageLayout === 'grid'
                ? 'bg-[#1B2333] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Stage
          </button>
          <button
            type="button"
            onClick={() => setStageLayout('split')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              stageLayout === 'split'
                ? 'bg-[#1B2333] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            Split Board
          </button>
          <button
            type="button"
            onClick={() => setStageLayout('whiteboard')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              stageLayout === 'whiteboard'
                ? 'bg-[#1B2333] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            Whiteboard
          </button>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="font-mono tabular-nums text-xs text-slate-300">
            {formattedDuration}
          </span>

          <button
            type="button"
            onClick={() => setSecurityOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">E2EE</span>
          </button>

          {isHost && (
            <button
              type="button"
              onClick={() => session.hostAction(undefined, 'toggle-lock')}
              title={session.isLocked ? 'Unlock room' : 'Lock room'}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                session.isLocked
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                  : 'border-slate-700 bg-[#0B0F17] text-slate-300 hover:text-white'
              }`}
            >
              {session.isLocked ? (
                <Lock className="h-3.5 w-3.5" />
              ) : (
                <Unlock className="h-3.5 w-3.5" />
              )}
              <span className="hidden lg:inline">{session.isLocked ? 'Locked' : 'Lock'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area + Collapsible Side Drawer */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Primary Stage */}
        <div className="relative flex-1 min-w-0 p-3 lg:p-4 flex flex-col overflow-hidden">
          {/* Ephemeral Floating Reactions */}
          {session.reactions.length > 0 && (
            <div className="pointer-events-none absolute bottom-6 left-6 z-30 flex flex-col gap-1.5">
              {session.reactions.map((r) => (
                <div
                  key={r.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700/70 bg-slate-900/90 px-3 py-1.5 text-xs text-white"
                >
                  <span className="text-base">{r.emoji}</span>
                  <span>{r.senderName}</span>
                </div>
              ))}
            </div>
          )}

          {stageLayout === 'grid' && (
            <>
              {spotlightParticipant ? (
                <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3">
                  <div className="flex-1 min-h-0">
                    <VideoTile
                      participant={spotlightParticipant}
                      stream={
                        spotlightParticipant.socketId === localParticipant.socketId
                          ? session.screenSharing
                            ? session.screenStream
                            : session.localStream
                          : session.remoteStreams[spotlightParticipant.socketId] || null
                      }
                      isLocal={spotlightParticipant.socketId === localParticipant.socketId}
                      isSpeaking={
                        spotlightParticipant.socketId === localParticipant.socketId
                          ? session.speakingMap.local
                          : session.speakingMap[spotlightParticipant.socketId]
                      }
                      isPinned={pinnedSocketId === spotlightParticipant.socketId}
                      viewerIsHost={isHost}
                      onTogglePin={() =>
                        setPinnedSocketId((cur) =>
                          cur === spotlightParticipant.socketId
                            ? null
                            : spotlightParticipant.socketId
                        )
                      }
                    />
                  </div>

                  {/* Participant Strip */}
                  <div className="flex lg:flex-col gap-3 lg:w-64 overflow-auto shrink-0">
                    {[localParticipant, ...remoteParticipants]
                      .filter((p) => p.socketId !== spotlightParticipant.socketId)
                      .map((p) => {
                        const isLocalTile = p.socketId === localParticipant.socketId;
                        return (
                          <div key={p.socketId} className="w-48 lg:w-full shrink-0">
                            <VideoTile
                              compact
                              participant={p}
                              stream={
                                isLocalTile
                                  ? session.localStream
                                  : session.remoteStreams[p.socketId] || null
                              }
                              isLocal={isLocalTile}
                              isSpeaking={
                                isLocalTile
                                  ? session.speakingMap.local
                                  : session.speakingMap[p.socketId]
                              }
                              viewerIsHost={isHost}
                              onTogglePin={() => setPinnedSocketId(p.socketId)}
                              onHostMute={() => session.hostAction(p.socketId, 'mute')}
                              onHostKick={() => session.hostAction(p.socketId, 'kick')}
                            />
                          </div>
                        );
                      })}
                  </div>
                </div>
              ) : (
                <div className={`flex-1 min-h-0 w-full grid gap-3 auto-rows-fr ${gridColsClass}`}>
                  <VideoTile
                    participant={localParticipant}
                    stream={session.screenSharing ? session.screenStream : session.localStream}
                    isLocal
                    isSpeaking={session.speakingMap.local}
                    isPinned={pinnedSocketId === localParticipant.socketId}
                    onTogglePin={() => setPinnedSocketId(localParticipant.socketId)}
                  />
                  {remoteParticipants.map((p) => (
                    <VideoTile
                      key={p.socketId}
                      participant={p}
                      stream={session.remoteStreams[p.socketId] || null}
                      isSpeaking={session.speakingMap[p.socketId]}
                      isPinned={pinnedSocketId === p.socketId}
                      viewerIsHost={isHost}
                      onTogglePin={() => setPinnedSocketId(p.socketId)}
                      onHostMute={() => session.hostAction(p.socketId, 'mute')}
                      onHostKick={() => session.hostAction(p.socketId, 'kick')}
                    />
                  ))}
                </div>
              )}
            </>
          )}

          {stageLayout === 'split' && (
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="lg:col-span-9 min-h-[340px]">
                <WhiteboardCanvas
                  ops={session.whiteboardOps}
                  remoteCursors={session.remoteCursors}
                  userId={user?.id || ''}
                  userName={user?.name || 'You'}
                  onEmitOp={session.emitWhiteboardOp}
                  onRemoveOp={session.removeWhiteboardOp}
                  onClear={session.clearWhiteboard}
                  onEmitCursor={session.emitCursor}
                />
              </div>
              <div className="lg:col-span-3 flex lg:flex-col gap-3 overflow-auto">
                <div className="w-52 lg:w-full shrink-0">
                  <VideoTile
                    compact
                    participant={localParticipant}
                    stream={session.screenSharing ? session.screenStream : session.localStream}
                    isLocal
                    isSpeaking={session.speakingMap.local}
                  />
                </div>
                {remoteParticipants.map((p) => (
                  <div key={p.socketId} className="w-52 lg:w-full shrink-0">
                    <VideoTile
                      compact
                      participant={p}
                      stream={session.remoteStreams[p.socketId] || null}
                      isSpeaking={session.speakingMap[p.socketId]}
                      viewerIsHost={isHost}
                      onHostMute={() => session.hostAction(p.socketId, 'mute')}
                      onHostKick={() => session.hostAction(p.socketId, 'kick')}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {stageLayout === 'whiteboard' && (
            <div className="relative flex-1 min-h-0">
              <WhiteboardCanvas
                ops={session.whiteboardOps}
                remoteCursors={session.remoteCursors}
                userId={user?.id || ''}
                userName={user?.name || 'You'}
                onEmitOp={session.emitWhiteboardOp}
                onRemoveOp={session.removeWhiteboardOp}
                onClear={session.clearWhiteboard}
                onEmitCursor={session.emitCursor}
              />
              <div className="hidden sm:block absolute bottom-4 right-4 w-52 z-20 shadow-xl">
                <VideoTile
                  compact
                  participant={localParticipant}
                  stream={session.localStream}
                  isLocal
                  isSpeaking={session.speakingMap.local}
                />
              </div>
            </div>
          )}
        </div>

        {/* Right Collaboration Sidebar */}
        {sideOpen && (
          <aside className="w-80 lg:w-96 shrink-0 border-l border-slate-800 bg-[#131924] flex flex-col">
            <div className="grid grid-cols-3 border-b border-slate-800 p-1.5 gap-1">
              <button
                type="button"
                onClick={() => setSideTab('chat')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors ${
                  sideTab === 'chat'
                    ? 'bg-[#1B2333] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Chat
              </button>
              <button
                type="button"
                onClick={() => setSideTab('files')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors ${
                  sideTab === 'files'
                    ? 'bg-[#1B2333] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FolderLock className="h-3.5 w-3.5" />
                Files ({session.sharedFiles.length})
              </button>
              <button
                type="button"
                onClick={() => setSideTab('people')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors ${
                  sideTab === 'people'
                    ? 'bg-[#1B2333] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                People ({totalCount})
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-hidden">
              {sideTab === 'chat' && (
                <ChatPanel
                  messages={session.chatMessages}
                  currentUserId={user?.id || ''}
                  onSendMessage={session.sendChatMessage}
                />
              )}

              {sideTab === 'files' && (
                <FileVaultPanel
                  files={session.sharedFiles}
                  currentUserId={user?.id || ''}
                  isHost={isHost}
                  onShareFile={(file) => session.shareEncryptedFile(file, user?.name || 'Member')}
                  onDecryptFile={session.decryptAndGetFileUrl}
                  onDeleteFile={session.deleteSharedFile}
                />
              )}

              {sideTab === 'people' && (
                <div className="h-full overflow-y-auto divide-y divide-slate-800/70">
                  {[localParticipant, ...remoteParticipants].map((p) => {
                    const isSelf = p.socketId === localParticipant.socketId;
                    return (
                      <div
                        key={p.socketId}
                        className="px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                            style={{ backgroundColor: p.avatarColor || '#4F46E5' }}
                          >
                            {p.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-100">
                              {p.name} {isSelf ? '(You)' : ''}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {p.isHost ? 'Host' : 'Participant'}
                              {p.handRaised ? ' · Hand raised' : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`p-1.5 rounded-md ${
                              p.audioEnabled ? 'text-slate-300' : 'text-rose-400'
                            }`}
                          >
                            {p.audioEnabled ? (
                              <Mic className="h-3.5 w-3.5" />
                            ) : (
                              <MicOff className="h-3.5 w-3.5" />
                            )}
                          </span>
                          {isHost && !isSelf && (
                            <button
                              type="button"
                              onClick={() => session.hostAction(p.socketId, 'kick')}
                              className="rounded-md border border-slate-700 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-500/20"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Bottom Studio Control Dock */}
      <footer className="h-18 shrink-0 border-t border-slate-800 bg-[#131924] px-4 lg:px-6 flex items-center justify-between gap-4">
        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
          <span
            className={`h-2 w-2 rounded-full ${
              session.connected ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          <span>{session.connected ? 'Signaling Connected' : 'Reconnecting…'}</span>
        </div>

        <div className="flex items-center gap-2 mx-auto sm:mx-0">
          <button
            type="button"
            onClick={session.toggleAudio}
            title={session.audioEnabled ? 'Mute microphone' : 'Unmute microphone'}
            className={`flex h-10 items-center gap-2 rounded-lg px-3.5 text-xs font-medium transition-colors ${
              session.audioEnabled
                ? 'bg-[#1B2333] text-slate-100 hover:bg-slate-700'
                : 'bg-rose-600 text-white hover:bg-rose-500'
            }`}
          >
            {session.audioEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            <span className="hidden md:inline">{session.audioEnabled ? 'Mute' : 'Unmute'}</span>
          </button>

          <button
            type="button"
            onClick={session.toggleVideo}
            title={session.videoEnabled ? 'Stop camera' : 'Start camera'}
            className={`flex h-10 items-center gap-2 rounded-lg px-3.5 text-xs font-medium transition-colors ${
              session.videoEnabled
                ? 'bg-[#1B2333] text-slate-100 hover:bg-slate-700'
                : 'bg-rose-600 text-white hover:bg-rose-500'
            }`}
          >
            {session.videoEnabled ? (
              <Video className="h-4 w-4" />
            ) : (
              <VideoOff className="h-4 w-4" />
            )}
            <span className="hidden md:inline">{session.videoEnabled ? 'Camera' : 'Start Cam'}</span>
          </button>

          <button
            type="button"
            onClick={session.toggleScreenShare}
            title={session.screenSharing ? 'Stop sharing screen' : 'Share screen'}
            className={`flex h-10 items-center gap-2 rounded-lg px-3.5 text-xs font-medium transition-colors ${
              session.screenSharing
                ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                : 'bg-[#1B2333] text-slate-100 hover:bg-slate-700'
            }`}
          >
            {session.screenSharing ? (
              <MonitorOff className="h-4 w-4" />
            ) : (
              <Monitor className="h-4 w-4" />
            )}
            <span className="hidden md:inline">
              {session.screenSharing ? 'Stop Share' : 'Share Screen'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              setStageLayout((cur) => (cur === 'grid' ? 'split' : 'grid'))
            }
            title="Toggle collaborative whiteboard"
            className={`flex h-10 items-center gap-2 rounded-lg px-3.5 text-xs font-medium transition-colors ${
              stageLayout !== 'grid'
                ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                : 'bg-[#1B2333] text-slate-100 hover:bg-slate-700'
            }`}
          >
            <PenTool className="h-4 w-4" />
            <span className="hidden md:inline">Whiteboard</span>
          </button>

          <button
            type="button"
            onClick={session.toggleHandRaise}
            title="Raise hand"
            className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
              session.handRaised
                ? 'bg-amber-500 text-slate-950'
                : 'bg-[#1B2333] text-slate-200 hover:bg-slate-700'
            }`}
          >
            <Hand className="h-4 w-4" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setReactionPickerOpen((o) => !o)}
              title="Send reaction"
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1B2333] text-slate-200 hover:bg-slate-700 transition-colors"
            >
              <Smile className="h-4 w-4" />
            </button>
            {reactionPickerOpen && (
              <div className="absolute bottom-12 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-xl border border-slate-700 bg-[#131924] p-1.5 shadow-xl z-30">
                {['👍', '👏', '🔥', '💡', '✅'].map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      session.sendReaction(em);
                      setReactionPickerOpen(false);
                    }}
                    className="h-8 w-8 rounded-lg hover:bg-slate-800 text-base transition-colors"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex h-10 items-center gap-2 rounded-lg bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-500 transition-colors"
          >
            <PhoneOff className="h-4 w-4" />
            <span>Leave</span>
          </button>

          {isHost && (
            <button
              type="button"
              onClick={() => {
                session.hostAction(undefined, 'end-meeting');
                navigate('/');
              }}
              className="hidden lg:inline-flex h-10 items-center rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 text-xs font-medium text-rose-200 hover:bg-rose-600 hover:text-white transition-colors"
            >
              End for All
            </button>
          )}
        </div>

        <div className="hidden sm:flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSideOpen((o) => !o)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
              sideOpen
                ? 'border-indigo-500/50 bg-indigo-600/15 text-indigo-300'
                : 'border-slate-700 bg-[#1B2333] text-slate-300 hover:text-white'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Panel</span>
          </button>
        </div>
      </footer>

      <SecurityDrawer
        open={securityOpen}
        onClose={() => setSecurityOpen(false)}
        roomCode={normalizedCode}
        keyString={session.keyString}
        keyFingerprint={session.keyFingerprint}
        auditPackets={session.auditPackets}
        onChangeKeyString={session.setKeyString}
      />
    </div>
  );
};
