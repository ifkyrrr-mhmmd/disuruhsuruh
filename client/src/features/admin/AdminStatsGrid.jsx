import React from 'react';
import { AlertTriangle, Bike, CheckCircle2, Clock, DollarSign, Wallet } from 'lucide-react';
import { formatRupiah } from '../../lib/utils';

export default function AdminStatsGrid({ stats }) {
  const cards = [
    {
      label: 'Perlu Ditinjau',
      value: stats.pending_review ?? stats.pending ?? 0,
      icon: Clock,
      boxClass: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Butuh Finalisasi',
      value: stats.awaiting_final_price ?? 0,
      icon: AlertTriangle,
      boxClass: 'bg-red-50 text-red-600',
    },
    {
      label: 'Menunggu Bayar',
      value: stats.awaiting_payment ?? 0,
      icon: Wallet,
      boxClass: 'bg-orange-50 text-orange-600',
    },
    {
      label: 'Sedang Jalan',
      value: stats.active ?? 0,
      icon: Bike,
      boxClass: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Selesai',
      value: stats.completed ?? 0,
      icon: CheckCircle2,
      boxClass: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Omzet Lunas',
      value: formatRupiah(stats.revenue_idr || 0),
      icon: DollarSign,
      boxClass: 'bg-brand-50 text-brand-600',
      valueClass: 'text-base sm:text-lg text-brand-600',
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="bg-white p-2.5 sm:p-3.5 rounded-2xl border border-stone-200 shadow-sm flex items-center gap-3"
          >
            <div className={`w-9 h-9 rounded-xl hidden sm:flex lg:hidden xl:flex items-center justify-center shrink-0 ${card.boxClass}`}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] text-stone-500 uppercase font-bold block">
                {card.label}
              </span>
              <span className={`font-black text-charcoal-900 block break-words ${card.valueClass || 'text-xl'}`}>
                {card.value}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
