import { redactContacts } from '../utils/privacy.js';
import crypto from 'crypto';
import axios from 'axios';
import chatRepository from '../repositories/chat.repository.js';
import { NotFoundError } from '../exceptions/index.js';

const FALLBACK_REPLY =
  'Mohon maaf, asisten otomatis sedang memproses antrean atau belum dapat menjangkau jawaban tersebut. Silakan langsung buat pesanan lewat formulir kami atau hubungi Admin disuruhsuruh via WhatsApp untuk bantuan cepat.';

const getRagConfig = () => {
  const baseUrl = (process.env.RAG_API_URL || 'https://disuruhsuruh-rag-api.onrender.com').replace(/\/$/, '');
  const token = process.env.RAG_API_TOKEN || '';
  const timeout = Number(process.env.RAG_TIMEOUT_MS) || 60000;
  return { baseUrl, token, timeout };
};

export const sanitizeRagAnswer = (rawText) => {
  if (typeof rawText !== 'string') return '';
  return rawText
    .replace(/[\u00A0\u202F]/g, ' ')
    .replace(/\u2014/g, ' - ')
    .replace(/\s*\[(?:FAQ|DOC|SOP|SRC|REF)[-_]?\d+\]/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .trim();
};

export const warmupRagService = () => {
  if (process.env.NODE_ENV === 'test') return;
  const { baseUrl } = getRagConfig();
  axios.get(`${baseUrl}/health`, { timeout: 15000 }).catch(() => {});
};

export const sendChatMessage = async ({ sessionToken, message, persistHistory = true, ipAddress = '' }) => {
  message = redactContacts(message);
  let session;
  if (persistHistory) {
    const ipHash = ipAddress ? crypto.createHash('sha256').update(String(ipAddress)).digest('hex') : null;
    session = await chatRepository.findOrCreateSession({ sessionToken, ipHash });
    await chatRepository.insertMessage({ sessionId: session.id, role: 'user', content: message });
  }

  const startTime = Date.now();
  const { baseUrl, token, timeout } = getRagConfig();

  let reply = FALLBACK_REPLY;
  let ragStatus = 'fallback';
  let sources = [];
  let isFallback = true;
  let modelName = 'rag-fallback-v1';

  if (token && process.env.NODE_ENV !== 'test') {
    try {
      const res = await axios.post(
        `${baseUrl}/chat`,
        { query: message },
        {
          timeout,
          maxRedirects: 0,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const answer = sanitizeRagAnswer(res.data?.answer);
      if (answer) {
        reply = answer;
        ragStatus = res.data.status || 'answered';
        sources = Array.isArray(res.data.sources) ? res.data.sources : [];
        isFallback = false;
        modelName = 'disuruhsuruh-rag-api';
      }
    } catch {
      isFallback = true;
      ragStatus = 'fallback';
    }
  }

  const latencyMs = Date.now() - startTime;
  const savedAssistant = session && await chatRepository.insertMessage({
    sessionId: session.id,
    role: 'assistant',
    content: reply,
    modelName,
    isFallback,
    latencyMs,
  });

  return {
    session_token: session?.session_token ?? null,
    message_id: savedAssistant?.id ?? null,
    reply,
    rag_status: ragStatus,
    is_fallback: isFallback,
    suggest_whatsapp: isFallback || ragStatus === 'insufficient_context',
    sources,
    disclaimer: 'Jawaban asisten bersumber dari basis pengetahuan eksperimental; konfirmasikan detail khusus dengan Admin.',
  };
};

export const getChatHistory = async (sessionToken) => {
  const session = await chatRepository.findSessionByToken(sessionToken);
  if (!session) {
    throw new NotFoundError('Sesi percakapan tidak ditemukan.');
  }
  const messages = await chatRepository.listMessagesBySessionId(session.id);
  return {
    session_token: session.session_token,
    messages,
  };
};

export default { sanitizeRagAnswer, warmupRagService, sendChatMessage, getChatHistory };
