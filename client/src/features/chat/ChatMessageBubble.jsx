import React, { lazy, Suspense } from 'react';
import { MessageCircle } from 'lucide-react';
import { createWaLink } from '../../lib/utils';
import { useAdminPhone } from '../../context/AdminContact';

const Markdown = lazy(() => import('react-markdown'));

export default function ChatMessageBubble({ message }) {
  const adminPhone = useAdminPhone();
  const isUser = message.role === 'user';
  const waHref = createWaLink(
    adminPhone,
    'Halo Admin disuruhsuruh Samarinda, saya ingin bertanya lebih lanjut mengenai layanan.'
  );

  return (
    <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
          isUser
            ? 'bg-brand-600 text-white rounded-br-sm'
            : 'bg-stone-100 text-charcoal-900 border border-stone-200 rounded-bl-sm'
        }`}
      >
        {isUser ? message.content : (
          <div className="whitespace-normal break-words [overflow-wrap:anywhere] [&_ol]:list-decimal [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:pl-4 [&_pre]:whitespace-pre-wrap [&_a]:underline [&_h1]:font-bold [&_h2]:font-bold [&_h3]:font-bold [&>*+*]:mt-2">
            <Suspense fallback={message.content}>
              <Markdown skipHtml disallowedElements={['img']} components={{ a: ({ href, children }) =>
                /^https?:\/\//i.test(href || '') ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> : children
              }}>{message.content}</Markdown>
            </Suspense>
          </div>
        )}
      </div>

      {!isUser && message.suggest_whatsapp && (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-xl transition"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>Tanya Admin via WhatsApp</span>
        </a>
      )}
    </div>
  );
}
