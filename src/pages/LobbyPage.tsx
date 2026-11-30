import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  ArrowRight,
  Lock,
  Copy,
  Check,
  Trash2,
  LogOut,
  ShieldCheck,
  Video
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { RoomSummary } from '../types';
import { generateRoomKeyString } from '../utils/crypto';
import studioBanner from '../assets/images/studio_workspace_banner_1795881826499.jpg';

export const LobbyPage: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);

  const [newTitle, setNewTitle] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [joinInput, setJoinInput] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const fetchRooms = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const res = await api.rooms.list();
      setRooms(res.rooms);
    } catch {
      // Ignore transient load error
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const title = newTitle.trim() || `${user?.name || 'Team'}'s Studio`;
      const res = await api.rooms.create(title, newPasscode.trim() || undefined, true);
      const roomKey = generateRoomKeyString();
      navigate(`/room/${res.room.code}#k=${encodeURIComponent(roomKey)}`);
    } catch (err) {
      setCreateError((err as Error).message || 'Could not create studio room.');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    const raw = joinInput.trim();
    if (!raw) return;

    // Accept full invite URL (preserving #k=... fragment) or bare room code
    try {
      if (raw.includes('/room/')) {
        const parsed = new URL(raw.startsWith('http') ? raw : `${window.location.origin}${raw}`);
        const match = parsed.pathname.match(/\/room\/(cad-[a-z0-9]{4}-[a-z0-9]{4})/i);
        if (match) {
          navigate(`/room/${match[1].toLowerCase()}${parsed.hash}`);
          return;
        }
      }
    } catch {
      // Fall through to bare room code check
    }

    const normalized = raw.toLowerCase();
    if (!/^cad-[a-z0-9]{4}-[a-z0-9]{4}$/.test(normalized)) {
      setJoinError('Enter a valid room code (e.g., cad-ab12-cd34) or full invite URL.');
      return;
    }
    navigate(`/room/${normalized}`);
  };

  const handleQuickLaunch = () => {
    const quickTitle = `${user?.name || 'Studio'} Sync`;
    api.rooms
      .create(quickTitle, undefined, true)
      .then((res) => {
        const key = generateRoomKeyString();
        navigate(`/room/${res.room.code}#k=${encodeURIComponent(key)}`);
      })
      .catch(() => {});
  };

  const handleCopyInvite = (code: string) => {
    const key = generateRoomKeyString();
    const url = `${window.location.origin}/room/${code}#k=${encodeURIComponent(key)}`;
    navigator.clipboard.writeText(url);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleDeleteRoom = async (code: string) => {
    try {
      await api.rooms.delete(code);
      setRooms((prev) => prev.filter((r) => r.code !== code));
    } catch {
      // Ignore
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col">
      {/* 3-Zone Top Bar */}
      <header className="border-b border-slate-800/80 px-6 lg:px-10 py-4 flex items-center justify-between gap-8">
        <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          Cadence
        </span>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
          <a href="#launch" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Launch Studio
          </a>
          <a href="#rooms" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Active Rooms
          </a>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out ({user?.name})
          </button>
        </nav>

        <button
          type="button"
          onClick={handleQuickLaunch}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0"
        >
          <Video className="h-3.5 w-3.5" />
          New Studio
        </button>
      </header>

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-6 lg:px-10 py-10 space-y-10">
        {/* Launch & Join Split Grid */}
        <section id="launch" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#131924] p-7 space-y-6">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>Signed in as {user?.email}</span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-400 inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  E2EE Ready
                </span>
              </div>
              <h1
                className="mt-2 font-display text-2xl lg:text-3xl font-bold text-white"
                style={{ textWrap: 'balance' }}
              >
                Start or join an encrypted collaboration room
              </h1>
            </div>

            <form onSubmit={handleCreateRoom} className="space-y-4 border-b border-slate-800 pb-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Room Title
                  </label>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Architecture Design Review"
                    maxLength={80}
                    className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Access Passcode (Optional)
                  </label>
                  <input
                    type="password"
                    value={newPasscode}
                    onChange={(e) => setNewPasscode(e.target.value)}
                    placeholder="Min 4 characters"
                    maxLength={64}
                    className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              {createError && <p className="text-xs text-rose-400">{createError}</p>}

              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition-colors"
              >
                <Plus className="h-4 w-4" />
                {creating ? 'Provisioning Studio…' : 'Create Encrypted Room'}
              </button>
            </form>

            <form onSubmit={handleJoinRoom} className="space-y-2.5">
              <label className="block text-xs font-medium text-slate-300">
                Join Existing Room by Code or Invite URL
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value)}
                  placeholder="cad-xxxx-xxxx or paste invite link"
                  className="flex-1 rounded-lg border border-slate-800 bg-[#0B0F17] px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#1B2333] px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                >
                  Join Room
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
              {joinError && <p className="text-xs text-rose-400">{joinError}</p>}
            </form>
          </div>

          <div className="lg:col-span-5 relative overflow-hidden rounded-2xl border border-slate-800 bg-[#131924] min-h-[260px] flex flex-col justify-end">
            <img
              src={studioBanner}
              alt="Studio workspace"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-[#0B0F17]/55 to-transparent" />
            <div className="relative z-10 p-6 space-y-2">
              <p className="text-xs font-medium text-emerald-400">Client-Side Encryption Active</p>
              <p className="text-sm text-slate-200 leading-relaxed">
                Every new room generates an isolated 256-bit AES-GCM key in your browser. Share the invite URL to collaborate over WebRTC video, screen share, whiteboard, and file vault.
              </p>
            </div>
          </div>
        </section>

        {/* Active & Hosted Rooms Table */}
        <section id="rooms" className="rounded-2xl border border-slate-800 bg-[#131924] overflow-hidden">
          <div className="border-b border-slate-800 px-6 py-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-white">Studio Rooms</h2>
              <p className="text-xs text-slate-400">
                Rooms you host or recently joined
              </p>
            </div>
            <button
              type="button"
              onClick={fetchRooms}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
            >
              Refresh
            </button>
          </div>

          {loadingRooms ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-11 rounded-lg bg-slate-800/50 animate-pulse" />
              ))}
            </div>
          ) : rooms.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-300">No rooms created yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Create an encrypted room above to start a WebRTC video and whiteboard session.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                    <th className="py-3 px-6">Room Title</th>
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Host</th>
                    <th className="py-3 px-4 text-right">Active Peers</th>
                    <th className="py-3 px-4">Security</th>
                    <th className="py-3 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {rooms.map((room) => {
                    const isHost = room.hostId === user?.id;
                    return (
                      <tr key={room.id} className="hover:bg-slate-900/40 transition-colors">
                        <td className="py-3 px-6 font-medium text-white">{room.title}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-300">
                          {room.code}
                        </td>
                        <td className="py-3 px-4 text-slate-300 text-xs">{room.hostName}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-200">
                          {room.activeParticipants}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-300">
                          {room.isLocked ? (
                            <span className="inline-flex items-center gap-1 text-amber-400">
                              <Lock className="h-3.5 w-3.5" /> Locked
                            </span>
                          ) : room.hasPasscode ? (
                            <span className="inline-flex items-center gap-1 text-indigo-300">
                              <Lock className="h-3.5 w-3.5" /> Passcode
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-400">
                              <ShieldCheck className="h-3.5 w-3.5" /> E2EE
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-6 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopyInvite(room.code)}
                              title="Copy invite link with encryption key"
                              className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800 transition-colors"
                            >
                              {copiedCode === room.code ? (
                                <Check className="h-3.5 w-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              Invite
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate(`/room/${room.code}`)}
                              className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 transition-colors"
                            >
                              Open
                            </button>
                            {isHost && (
                              <button
                                type="button"
                                onClick={() => handleDeleteRoom(room.code)}
                                title="Delete room"
                                className="rounded-md p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
