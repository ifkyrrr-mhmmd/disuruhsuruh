import React, { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '../../components/ui/Dialog';
import { Loader2, MessageSquare, Send } from 'lucide-react';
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
    'Halo! Saya Asisten disuruhsuruh Samarinda. Tanyakan seputar layanan, estimasi tarif, atau cara pesan di sini.',
};

export default function FloatingChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const scrollRef = useRef(null);


  useEffect(() => {
    if (!isOpen || historyLoaded) return;
    setHistoryLoaded(true);
    api.post('/chat/warmup', {}, { skipAuth: true }).catch(() => {});

    const savedToken = localStorage.getItem(SESSION_KEY);
    if (!savedToken) return;

    api
      .get(`/chat/${savedToken}`, { skipAuth: true })
      .then((res) => {
        const fetched = res.data?.data?.messages || [];
        if (fetched.length > 0) {
          setMessages((prev) => [WELCOME_MESSAGE, ...fetched, ...prev.slice(1)]);
        }
      })
      .catch(() => {
        localStorage.removeItem(SESSION_KEY);
      });
  }, [historyLoaded, isOpen]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending, isOpen]);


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
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold text-stone-700 hover:bg-stone-100">
          <MessageSquare className="size-4" aria-hidden="true" />
          Tanya asisten
        </button>
      </DialogTrigger>
      <DialogContent onOpenAutoFocus={(event) => { event.preventDefault(); event.currentTarget?.focus(); }} className="flex max-h-[min(42rem,calc(100dvh-1.5rem))] flex-col gap-0 overflow-hidden p-0 sm:p-0">
        <div className="shrink-0 border-b border-stone-200 p-4 pr-16">
          <DialogTitle>Asisten disuruhsuruh</DialogTitle>
          <DialogDescription>Tanya tentang layanan dan tarif di Samarinda.</DialogDescription>
        </div>

        <div ref={scrollRef} role="log" aria-label="Percakapan" className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[#FAF7F2] p-4">
          {messages.map((msg) => <ChatMessageBubble key={msg.id} message={msg} />)}
          {messages.length === 1 && !sending && (
            <div className="flex flex-wrap gap-2">
              {QUICK_PROMPTS.map((prompt) => (
                <button key={prompt} type="button" onClick={() => sendMessage(prompt)} className="min-h-11 rounded-lg border border-stone-300 bg-white px-3 py-2 text-left text-sm font-semibold text-stone-700 hover:bg-brand-50">
                  {prompt}
                </button>
              ))}
            </div>
          )}
          {sending && (
            <p className="flex items-center gap-2 text-sm text-stone-600">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Menyiapkan jawaban…
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="flex shrink-0 gap-2 border-t border-stone-200 p-3">
          <label className="sr-only" htmlFor="chat-message">Pertanyaan Anda</label>
          <input
            id="chat-message"
            type="text"
            maxLength={500}
            placeholder="Tulis pertanyaan Anda..."
            value={input}
            onChange={(event) => setInput(event.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-stone-300 px-3 py-2 text-base"
          />
          <button type="submit" disabled={sending || !input.trim()} aria-label="Kirim pesan" className="flex size-11 items-center justify-center rounded-lg bg-brand-700 text-white hover:bg-brand-800 disabled:opacity-50">
            <Send className="size-4" aria-hidden="true" />
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
