import React, { useState, useRef, useEffect } from 'react';
import { Send, Lock, Eye, EyeOff } from 'lucide-react';
import { DecryptedChatMessage } from '../types';

interface ChatPanelProps {
  messages: DecryptedChatMessage[];
  currentUserId: string;
  onSendMessage: (text: string) => Promise<void>;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  currentUserId,
  onSendMessage
}) => {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [showCipherIds, setShowCipherIds] = useState<Record<string, boolean>>({});
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      await onSendMessage(trimmed);
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-800/80 px-4 py-2.5 flex items-center justify-between text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5 text-emerald-400" />
          Encrypted room chat
        </span>
        <span className="font-mono tabular-nums text-[11px] text-slate-500">
          AES-256-GCM
        </span>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center px-4">
            <p className="text-sm font-medium text-slate-300">No messages yet</p>
            <p className="mt-1 text-xs text-slate-500 max-w-[220px]">
              Messages are encrypted in your browser before crossing the signaling server.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn = msg.senderId === currentUserId;
            const showCipher = Boolean(showCipherIds[msg.id]);
            const timeLabel = new Date(msg.timestamp).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit'
            });
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
              >
                <div className="mb-1 flex items-center gap-2 text-[11px] text-slate-400">
                  <span className="font-medium text-slate-300">
                    {isOwn ? 'You' : msg.senderName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{timeLabel}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setShowCipherIds((prev) => ({
                        ...prev,
                        [msg.id]: !prev[msg.id]
                      }))
                    }
                    title={showCipher ? 'Hide ciphertext' : 'Inspect encrypted payload'}
                    className="text-slate-500 hover:text-slate-300 transition-colors"
                  >
                    {showCipher ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  </button>
                </div>

                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-sm break-words ${
                    msg.decryptFailed
                      ? 'border border-rose-500/40 bg-rose-950/30 text-rose-200'
                      : isOwn
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-800 bg-[#182030] text-slate-100'
                  }`}
                >
                  {msg.text}
                </div>

                {showCipher && (
                  <div className="mt-1.5 max-w-[90%] rounded-lg border border-slate-800 bg-slate-950/90 p-2 font-mono text-[10px] text-emerald-300/90 break-all">
                    <div>IV: {msg.iv}</div>
                    <div className="mt-0.5 text-slate-400">
                      Cipher: {msg.ciphertext.slice(0, 96)}
                      {msg.ciphertext.length > 96 ? '…' : ''}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-800 p-3 flex items-center gap-2"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Message room (encrypted)…"
          maxLength={2000}
          className="flex-1 rounded-lg border border-slate-800 bg-[#0B0F17] px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim() || sending}
          aria-label="Send message"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-40 transition-colors"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
