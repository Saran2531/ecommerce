import React, { useState } from 'react';
import { ArrowRight, ShieldCheck, Video, PenTool, FileLock2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import studioBanner from '../assets/images/studio_workspace_banner_1795881826499.jpg';

export const AuthPage: React.FC = () => {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
    } catch (err) {
      setError((err as Error).message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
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
          <a href="#capabilities" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Capabilities
          </a>
          <a href="#encryption" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Encryption
          </a>
          <a href="#architecture" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Architecture
          </a>
        </nav>

        <button
          type="button"
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setError(null);
          }}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0"
        >
          {mode === 'login' ? 'Create Account' : 'Sign In'}
        </button>
      </header>

      {/* Main Split Viewport */}
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-6 lg:px-10 py-10 lg:py-14 flex items-center">
        <div className="grid w-full grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Studio Showcase */}
          <div className="lg:col-span-7 relative overflow-hidden rounded-2xl border border-slate-800 bg-[#131924] min-h-[380px] flex flex-col justify-end">
            <img
              src={studioBanner}
              alt="Cadence acoustic conference studio"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-[#0B0F17]/75 to-black/25" />

            <div className="relative z-10 p-7 lg:p-9 space-y-5">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <span>WebRTC Media</span>
                <span aria-hidden="true">·</span>
                <span>AES-256-GCM</span>
                <span aria-hidden="true">·</span>
                <span>Socket.io Signaling</span>
              </div>

              <h1
                className="font-display text-3xl lg:text-4xl font-bold text-white leading-tight max-w-xl"
                style={{ textWrap: 'balance' }}
              >
                Real-time video, shared canvas, and encrypted file exchange in one studio.
              </h1>

              <div
                id="capabilities"
                className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-700/60"
              >
                <div className="flex items-start gap-2.5">
                  <Video className="h-4 w-4 text-indigo-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-white">Multi-User WebRTC</p>
                    <p className="text-xs text-slate-400">Peer video, audio & screen sharing</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <PenTool className="h-4 w-4 text-indigo-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-white">Live Whiteboard</p>
                    <p className="text-xs text-slate-400">Synchronized strokes, shapes & text</p>
                  </div>
                </div>
                <div id="encryption" className="flex items-start gap-2.5">
                  <FileLock2 className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-white">Encrypted Vault & P2P</p>
                    <p className="text-xs text-slate-400">Client-side AES-256-GCM files</p>
                  </div>
                </div>
                <div id="architecture" className="flex items-start gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-white">Zero-Knowledge Keys</p>
                    <p className="text-xs text-slate-400">Keys stay in URL hash fragments</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Auth Form */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#131924] p-7 lg:p-9 flex flex-col justify-center">
            <div className="flex items-center gap-1 rounded-lg bg-[#0B0F17] p-1 border border-slate-800 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 rounded-md py-2 text-xs font-medium transition-colors ${
                  mode === 'login'
                    ? 'bg-[#1B2333] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`flex-1 rounded-md py-2 text-xs font-medium transition-colors ${
                  mode === 'register'
                    ? 'bg-[#1B2333] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Create Account
              </button>
            </div>

            <h2 className="font-display text-2xl font-bold text-white">
              {mode === 'login' ? 'Sign in to your studio' : 'Create a studio account'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-400">
              {mode === 'login'
                ? 'Authenticate to host encrypted meetings or join an active room.'
                : 'Your identity signs WebRTC signaling sessions and room ownership.'}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                  className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition-colors"
              >
                <span>
                  {submitting
                    ? 'Authenticating…'
                    : mode === 'login'
                    ? 'Continue to Workspace'
                    : 'Create Studio Account'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
};
