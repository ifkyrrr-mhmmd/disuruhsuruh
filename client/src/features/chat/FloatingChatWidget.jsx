import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Bot, Loader2, MessageSquare, Send, Sparkles, X } from 'lucide-react';
import api from '../../lib/api';
import ChatMessageBubble from './ChatMessageBubble';

const SESSION_KEY = 'disuruhsuruh_chat_session';

const QUICK_PROMPTS = [
  'Apa saja layanan disuruhsuruh di Samarinda?',
  'Berapa tarif antar barang motor dan pickup?',
  'Bagaimana rincian tarif cleaning rumah dan tandon?',
];

const WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Halo! Saya Asisten disuruhsuruh Samarinda. Tanyakan seputar layanan, estimasi tarif SOP, atau cara pesan di sini.',
};

export default function FloatingChatWidget() {
  const { pathname } = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const scrollRef = useRef(null);

  const isInternalPortal = pathname.startsWith('/admin') || pathname.startsWith('/mitra');

  useEffect(() => {
    if (!isOpen || historyLoaded || isInternalPortal) return;
    setHistoryLoaded(true);
    api.post('/chat/warmup', {}, { skipAuth: true }).catch(() => {});

    const savedToken = localStorage.getItem(SESSION_KEY);
    if (!savedToken) return;

    api
      .get(`/chat/${savedToken}`, { skipAuth: true })
      .then((res) => {
        const fetched = res.data?.data?.messages || [];
        if (fetched.length > 0) {
          setMessages([WELCOME_MESSAGE, ...fetched]);
        }
      })
      .catch(() => {
        localStorage.removeItem(SESSION_KEY);
      });
  }, [historyLoaded, isInternalPortal, isOpen]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending, isOpen]);

  if (isInternalPortal) return null;

  const sendMessage = async (rawText) => {
    const text = String(rawText || '').trim();
    if (!text || sending) return;

    const tempId = `user-${Date.now()}`;
    setMessages((prev) => [...prev, { id: tempId, role: 'user', content: text }]);
    setInput('');
    setSending(true);

    try {
      const savedToken = localStorage.getItem(SESSION_KEY) || undefined;
      const res = await api.post(
        '/chat',
        { session_token: savedToken, message: text },
        { timeout: 65000, skipAuth: true }
      );
      const data = res.data?.data;
      if (data?.session_token) {
        localStorage.setItem(SESSION_KEY, data.session_token);
      }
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
            'Koneksi ke asisten sedang sibuk. Silakan coba lagi sebentar lagi atau hubungi Admin via WhatsApp.',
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
    <div className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40">
      {isOpen && (
        <section
          aria-label="Asisten Virtual disuruhsuruh"
          className="mb-3 w-[calc(100vw-2rem)] sm:w-[360px] max-h-[72vh] bg-white border border-stone-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="bg-charcoal-900 text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-brand-600 flex items-center justify-center">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="text-xs font-extrabold leading-tight">Asisten disuruhsuruh</p>
                <p className="text-[10px] text-stone-300">Tanya layanan & tarif Samarinda</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Tutup asisten chat"
              className="p-1.5 rounded-lg text-stone-300 hover:bg-white/10 hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#FAF7F2]/60 min-h-[240px]">
            {messages.map((msg) => (
              <ChatMessageBubble key={msg.id} message={msg} />
            ))}

            {messages.length === 1 && !sending && (
              <div className="pt-1 space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-brand-600" />
                  <span>Pertanyaan Cepat:</span>
                </span>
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
                <span>Asisten sedang menyiapkan jawaban...</span>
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
            Jawaban otomatis berbasis pengetahuan disuruhsuruh; konfirmasi detail khusus ke Admin.
          </p>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? 'Tutup asisten chat' : 'Buka asisten chat disuruhsuruh'}
        className="ml-auto flex items-center gap-2 bg-charcoal-900 hover:bg-black text-white px-4 py-3 rounded-full shadow-xl border border-white/10 transition active:scale-95"
      >
        {isOpen ? (
          <X className="w-4 h-4 text-brand-400" />
        ) : (
          <MessageSquare className="w-4 h-4 text-brand-400" />
        )}
        <span className="text-xs font-bold">{isOpen ? 'Tutup' : 'Tanya Asisten'}</span>
      </button>
    </div>
  );
}
