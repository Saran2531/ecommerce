import React, { useState } from 'react';
import { ShieldCheck, KeyRound, Copy, Check, RefreshCw, X } from 'lucide-react';
import { SecurityAuditPacket } from '../types';
import { generateRoomKeyString } from '../utils/crypto';

interface SecurityDrawerProps {
  open: boolean;
  onClose: () => void;
  roomCode: string;
  keyString: string;
  keyFingerprint: string;
  auditPackets: SecurityAuditPacket[];
  onChangeKeyString: (newKey: string) => void;
}

export const SecurityDrawer: React.FC<SecurityDrawerProps> = ({
  open,
  onClose,
  roomCode,
  keyString,
  keyFingerprint,
  auditPackets,
  onChangeKeyString
}) => {
  const [customPasskey, setCustomPasskey] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  if (!open) return null;

  const inviteUrl = `${window.location.origin}/room/${roomCode}#k=${encodeURIComponent(keyString)}`;

  const handleCopyInvite = () => {
    navigator.clipboard.writeText(inviteUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyKey = () => {
    navigator.clipboard.writeText(keyString);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleApplyPasskey = (e: React.FormEvent) => {
    e.preventDefault();
    if (customPasskey.trim().length < 4) return;
    onChangeKeyString(customPasskey.trim());
    window.history.replaceState(null, '', `#k=${encodeURIComponent(customPasskey.trim())}`);
    setCustomPasskey('');
  };

  const handleRotateKey = () => {
    const fresh = generateRoomKeyString();
    onChangeKeyString(fresh);
    window.history.replaceState(null, '', `#k=${encodeURIComponent(fresh)}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65">
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-[#131924] text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h2 className="font-display text-base font-semibold">Encryption & Security</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Active Cipher Overview */}
          <div className="space-y-2 border-b border-slate-800 pb-5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Media Transport</span>
              <span className="font-mono text-emerald-400">DTLS 1.2 + SRTP</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Data & Canvas Cipher</span>
              <span className="font-mono text-emerald-400">AES-256-GCM (Web Crypto)</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Key Fingerprint (SHA-256)</span>
              <span className="font-mono tabular-nums text-slate-200">{keyFingerprint}</span>
            </div>
          </div>

          {/* Invite Link & Key Management */}
          <div className="space-y-3 border-b border-slate-800 pb-5">
            <h3 className="text-sm font-medium text-white">Room Encryption Key</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              The encryption key stays in the URL hash fragment (<code className="font-mono text-slate-300">#k=</code>) and is never sent to the server.
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyInvite}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500 transition-colors"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedLink ? 'Invite Link Copied' : 'Copy Encrypted Invite Link'}
              </button>
              <button
                type="button"
                onClick={handleCopyKey}
                title="Copy raw room key"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
              >
                {copiedKey ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <KeyRound className="h-3.5 w-3.5" />}
                Key
              </button>
              <button
                type="button"
                onClick={handleRotateKey}
                title="Generate new room key"
                className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-[#0B0F17] p-2 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>

            <form onSubmit={handleApplyPasskey} className="pt-2 flex items-center gap-2">
              <input
                type="text"
                value={customPasskey}
                onChange={(e) => setCustomPasskey(e.target.value)}
                placeholder="Enter shared passkey or paste key…"
                className="flex-1 rounded-lg border border-slate-800 bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={customPasskey.trim().length < 4}
                className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 transition-colors"
              >
                Apply
              </button>
            </form>
          </div>

          {/* Live Ciphertext Verification Log */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-white">Live Ciphertext Envelope Log</h3>
              <span className="font-mono tabular-nums text-[11px] text-slate-500">
                {auditPackets.length} packets
              </span>
            </div>

            {auditPackets.length === 0 ? (
              <p className="text-xs text-slate-500">
                Send a chat message, draw on the whiteboard, or share a file to inspect its encrypted AES-GCM envelope.
              </p>
            ) : (
              <div className="space-y-2">
                {auditPackets.map((pkt) => (
                  <div
                    key={pkt.id}
                    className="rounded-lg border border-slate-800 bg-[#0B0F17] p-2.5 text-[11px] font-mono"
                  >
                    <div className="flex items-center justify-between text-slate-300">
                      <span>
                        {pkt.direction.toUpperCase()} · {pkt.kind.toUpperCase()}
                      </span>
                      <span className="text-emerald-400">{pkt.cipherSuite}</span>
                    </div>
                    <div className="mt-1 text-slate-500 truncate">IV: {pkt.ivPreview}</div>
                    <div className="text-slate-400 truncate">Data: {pkt.ciphertextPreview}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
