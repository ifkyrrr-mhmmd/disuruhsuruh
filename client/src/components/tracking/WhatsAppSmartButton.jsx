import React from 'react';
import { MessageCircle } from 'lucide-react';
import { useAdminPhone } from '../../context/AdminContact';
import { createTrackingWaLink } from '../../lib/utils';

export default function WhatsAppSmartButton({ nanoId }) {
  const adminPhone = useAdminPhone();

  return (
    <a
      href={createTrackingWaLink(adminPhone, nanoId)}
      target="_blank"
      rel="noopener noreferrer"
      className="w-full inline-flex items-center justify-center gap-2.5 bg-forest-700 hover:bg-forest-800 text-white font-bold text-xs sm:text-sm py-3.5 px-4 rounded-xl shadow transition active:scale-[0.98]"
    >
      <MessageCircle className="w-5 h-5 fill-current" />
      <span>Hubungi Admin via WhatsApp ({adminPhone})</span>
    </a>
  );
}
