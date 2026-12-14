import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Bot, Loader2, BotMessageSquare, Send, X } from 'lucide-react';
import api from '../../lib/api';
import ChatMessageBubble from './ChatMessageBubble';

const QUICK_PROMPTS = [
  'Apa saja layanan disuruhsuruh di Samarinda?',
  'Berapa tarif antar barang motor dan pickup?',
  'Bagaimana rincian tarif cleaning rumah dan tandon?',
];

const WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Halo, saya Aidis, asisten disuruhsuruh Samarinda. Mau tanya soal layanan, tarif, atau cara pesan?',
};

export default function FloatingChatWidget() {
  const { pathname } = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const didWarmup = useRef(false);
  const scrollRef = useRef(null);

  const isInternalPortal = pathname.startsWith('/admin') || pathname.startsWith('/mitra');

  useEffect(() => {
    try {
      localStorage.removeItem('disuruhsuruh_chat_session');
    } catch {
      // Storage can be unavailable in restricted browser contexts.
    }
  }, []);

  useEffect(() => {
    if (!isOpen || didWarmup.current || isInternalPortal) return;
    didWarmup.current = true;
    api.post('/chat/warmup', {}, { skipAuth: true }).catch(() => {});
  }, [isInternalPortal, isOpen]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending, isOpen]);

  const compact = pathname.startsWith('/order') || pathname.startsWith('/track');
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    const focus = (event) => setEditing(event.target.matches('input, textarea, select'));
    const blur = () => setEditing(false);
    document.addEventListener('focusin', focus);
    document.addEventListener('focusout', blur);
    return () => {
      document.removeEventListener('focusin', focus);
      document.removeEventListener('focusout', blur);
    };
  }, []);
  if (isInternalPortal) return null;

  const sendMessage = async (rawText) => {
    const text = String(rawText || '').trim();
    if (!text || sending) return;

    const tempId = `user-${Date.now()}`;
    setMessages((prev) => [...prev, { id: tempId, role: 'user', content: text }]);
    setInput('');
    setSending(true);

    try {
      const res = await api.post(
        '/chat',
        { message: text, persist_history: false },
        { timeout: 65000, skipAuth: true }
      );
      const data = res.data?.data;
      setMessages((prev) => [
        ...prev,
        {
          id: data?.message_id || `bot-${Date.now()}`,
          role: 'assistant',
          content: data?.reply || 'Maaf, belum ada jawaban saat ini.',
          suggest_whatsapp: Boolean(data?.suggest_whatsapp),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content:
            'Aidis sedang sulit dihubungi. Coba lagi sebentar atau hubungi Admin via WhatsApp.',
          suggest_whatsapp: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage(input);
  };

  return (
    <div className={'fixed right-4 md:bottom-6 md:right-6 z-40 max-w-[calc(100vw-2rem)] ' +
      (compact ? 'bottom-[max(1rem,env(safe-area-inset-bottom))] ' : 'bottom-20 ') +
      (editing && !isOpen ? 'max-md:hidden' : '')}>
      {isOpen && (
        <section
          aria-label="Aidis, asisten disuruhsuruh"
          className="mb-3 w-[calc(100vw-2rem)] sm:w-[360px] max-h-[72vh] bg-white border border-stone-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="bg-white text-stone-900 border-b border-stone-200 px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-brand-600 flex items-center justify-center">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="text-xs font-extrabold leading-tight">Aidis</p>
                <p className="text-[10px] text-stone-600">Tanya layanan & tarif Samarinda</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Tutup chat Aidis"
              className="p-1.5 rounded-lg text-stone-600 hover:bg-stone-100 hover:text-stone-900 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div data-lenis-prevent ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#FAF7F2]/60 min-h-[240px]">
            {messages.map((msg) => (
              <ChatMessageBubble key={msg.id} message={msg} />
            ))}

            {messages.length === 1 && !sending && (
              <div className="pt-1 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Pertanyaan Cepat</p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="text-left text-[11px] font-semibold bg-white hover:bg-brand-50 text-stone-700 hover:text-brand-800 border border-stone-200 hover:border-brand-300 px-2.5 py-1.5 rounded-xl transition"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-stone-500 bg-white border border-stone-200 rounded-xl px-3 py-2 w-fit">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-600" />
                <span>Aidis sedang menyiapkan jawaban...</span>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-2.5 bg-white border-t border-stone-200 flex items-center gap-2">
            <input
              type="text"
              maxLength={500}
              placeholder="Tulis pertanyaan Anda..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sending}
              className="flex-1 text-xs bg-stone-50 border border-stone-300 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Kirim pesan"
              className="p-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white transition disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          <p className="px-3 pb-2 text-[10px] text-stone-400 text-center bg-white">
            Chat ini dikosongkan saat tab ditutup atau halaman dimuat ulang.
          </p>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? 'Tutup Aidis' : 'Tanya Aidis'} aria-expanded={isOpen}
        className="ml-auto flex items-center justify-center gap-2 min-h-11 bg-white hover:bg-stone-50 text-stone-900 px-4 py-3 rounded-full shadow-md border border-stone-300 transition-colors focus-visible:ring-2 focus-visible:ring-brand-700"
      >
        {isOpen ? (
          <X className="w-4 h-4 text-brand-700" />
        ) : (
          <BotMessageSquare className="w-5 h-5 text-brand-700" />
        )}
        <span className={compact ? "hidden md:inline text-xs font-bold" : "text-xs font-bold"}>{isOpen ? 'Tutup' : 'Tanya Aidis'}</span>
      </button>
    </div>
  );
}
