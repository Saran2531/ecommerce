import React, { useEffect, useRef } from 'react';
import { Mic, MicOff, Monitor, Pin, PinOff, Hand, Shield, UserX, VolumeX } from 'lucide-react';
import { Participant } from '../types';

interface VideoTileProps {
  participant: Participant;
  stream: MediaStream | null;
  isLocal?: boolean;
  isSpeaking?: boolean;
  isPinned?: boolean;
  viewerIsHost?: boolean;
  compact?: boolean;
  onTogglePin?: () => void;
  onHostMute?: () => void;
  onHostKick?: () => void;
}

export const VideoTile: React.FC<VideoTileProps> = ({
  participant,
  stream,
  isLocal = false,
  isSpeaking = false,
  isPinned = false,
  viewerIsHost = false,
  compact = false,
  onTogglePin,
  onHostMute,
  onHostKick
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const hasLiveVideo =
    Boolean(stream && stream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled)) &&
    (participant.videoEnabled || participant.screenSharing);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (stream) {
      if (el.srcObject !== stream) {
        el.srcObject = stream;
      }
      el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [stream, hasLiveVideo]);

  const initials = participant.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <div
      className={`group relative overflow-hidden rounded-xl bg-[#131924] transition-all duration-150 ${
        isSpeaking
          ? 'ring-2 ring-emerald-500 border border-emerald-500/60'
          : 'border border-slate-800/90'
      } ${compact ? 'h-32 w-full' : 'h-full w-full min-h-[180px]'}`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal}
        className={`h-full w-full object-cover ${
          isLocal && !participant.screenSharing ? '-scale-x-100' : ''
        } ${hasLiveVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      />

      {!hasLiveVideo && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#131924]">
          <div
            className={`flex items-center justify-center rounded-full font-display font-semibold text-white select-none ${
              compact ? 'h-10 w-10 text-sm' : 'h-16 w-16 text-xl'
            }`}
            style={{ backgroundColor: participant.avatarColor || '#4F46E5' }}
          >
            {initials || 'U'}
          </div>
          {!compact && (
            <span className="mt-2.5 text-xs text-slate-400">
              {participant.videoEnabled ? 'Connecting video…' : 'Camera off'}
            </span>
          )}
        </div>
      )}

      {/* Top-right action controls (Pin / Host Moderation) */}
      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
        {onTogglePin && (
          <button
            type="button"
            onClick={onTogglePin}
            title={isPinned ? 'Unpin from stage' : 'Pin to stage'}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-950/80 text-slate-200 hover:bg-indigo-600 hover:text-white border border-slate-700/70 transition-colors"
          >
            {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
          </button>
        )}
        {viewerIsHost && !isLocal && onHostMute && participant.audioEnabled && (
          <button
            type="button"
            onClick={onHostMute}
            title="Mute participant"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-950/80 text-slate-200 hover:bg-amber-600 hover:text-white border border-slate-700/70 transition-colors"
          >
            <VolumeX className="h-3.5 w-3.5" />
          </button>
        )}
        {viewerIsHost && !isLocal && onHostKick && (
          <button
            type="button"
            onClick={onHostKick}
            title="Remove from room"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-950/80 text-slate-200 hover:bg-rose-600 hover:text-white border border-slate-700/70 transition-colors"
          >
            <UserX className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Top-left hand raise / screen indicator */}
      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
        {participant.handRaised && (
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/90 px-2 py-0.5 text-[11px] font-medium text-slate-950">
            <Hand className="h-3 w-3" />
            Raised
          </span>
        )}
        {participant.screenSharing && (
          <span className="inline-flex items-center gap-1 rounded-md bg-indigo-600/90 px-2 py-0.5 text-[11px] font-medium text-white">
            <Monitor className="h-3 w-3" />
            Screen
          </span>
        )}
      </div>

      {/* Bottom measured contrast scrim & identity */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate text-xs font-medium text-slate-100">
            {participant.name}
            {isLocal ? ' (You)' : ''}
          </span>
          {participant.isHost && (
            <span className="inline-flex items-center gap-0.5 text-[11px] text-indigo-300 shrink-0">
              <Shield className="h-3 w-3" />
              Host
            </span>
          )}
        </div>
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
            participant.audioEnabled
              ? isSpeaking
                ? 'bg-emerald-500/25 text-emerald-300'
                : 'bg-slate-900/70 text-slate-200'
              : 'bg-rose-500/25 text-rose-300'
          }`}
          aria-label={participant.audioEnabled ? 'Microphone on' : 'Microphone muted'}
        >
          {participant.audioEnabled ? (
            <Mic className="h-3.5 w-3.5" />
          ) : (
            <MicOff className="h-3.5 w-3.5" />
          )}
        </span>
      </div>
    </div>
  );
};
