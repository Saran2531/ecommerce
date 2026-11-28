import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiMessageSquare, FiX, FiSend } from 'react-icons/fi';
import { aiService } from '../services/api.ts';
import { Product } from '../types/index.ts';
import { formatINR } from '../utils/currency.ts';
import { ProductImage } from './ProductImage.tsx';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  products?: Product[];
}

export const AiAssistantWidget: React.FC = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'Hi! Ask me for product recommendations in INR (₹), order tracking info, delivery fees, or return policies.'
    }
  ]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);

    try {
      const res = await aiService.askAssistant(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          products: res.products
        }
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Unable to reach shopping assistant right now. Please try again.' }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open AI Shopping Assistant"
          className="fixed bottom-5 left-5 z-40 px-4 py-3 bg-[#111111] hover:bg-[#27351B] text-white rounded-full shadow-lg flex items-center gap-2 text-xs font-bold cursor-pointer transition-colors"
        >
          <FiMessageSquare className="w-4 h-4" />
          <span>Shopping Assistant</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-5 left-5 z-50 w-[calc(100vw-2.5rem)] max-w-sm bg-white rounded-[28px] shadow-2xl border border-black/10 flex flex-col overflow-hidden max-h-[75vh]">
          <div className="bg-gradient-to-r from-[#27351B] to-[#3A4D28] text-white px-5 py-3.5 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-bold">BazaarKart Assistant</h3>
              <p className="text-[11px] text-[#DCE5CF]">Product advice &amp; order support</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="w-8 h-8 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <FiX className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F4F4F0]">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl text-xs whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-[#111111] text-white'
                      : 'bg-white border border-black/5 text-[#111111]'
                  }`}
                >
                  {m.text}
                </div>
                {m.products && m.products.length > 0 && (
                  <div className="mt-2 space-y-1.5 w-full">
                    {m.products.map((p) => (
                      <button
                        key={p._id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          navigate(`/product/${p._id}`);
                        }}
                        className="w-full p-2.5 bg-white border border-black/5 rounded-2xl flex items-center gap-2.5 hover:border-[#111111] text-left cursor-pointer transition-colors"
                      >
                        <ProductImage
                          src={p.images[0]}
                          alt={p.name}
                          className="w-10 h-10 object-cover shrink-0 bg-[#EAEAE5] rounded-xl"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-bold text-[#111111] truncate">{p.name}</p>
                          <p className="font-display text-xs font-extrabold text-[#3A4D28] tabular-nums">
                            {formatINR(p.price)}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && <p className="text-xs text-[#666660]">Thinking...</p>}
          </div>

          <form onSubmit={sendMessage} className="p-3 bg-white border-t border-black/5 flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask e.g. Best phone under ₹60,000..."
              className="flex-1 px-3.5 py-2 text-xs bg-[#F4F4F0] border border-black/8 rounded-full outline-none focus:border-[#111111]"
            />
            <button
              type="submit"
              disabled={loading}
              aria-label="Send message"
              className="w-9 h-9 bg-[#111111] hover:bg-[#27351B] text-white rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <FiSend className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
