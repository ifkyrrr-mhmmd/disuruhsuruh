import React from 'react';
import { ClipboardList, Calculator, Bike, Wallet } from 'lucide-react';

const cards = [
  ['PENDING_REVIEW', 'Perlu ditinjau', 'pending_review', ClipboardList],
  ['AWAITING_FINAL_PRICE', 'Finalisasi harga', 'awaiting_final_price', Calculator],
  ['ACTIVE', 'Sedang berjalan', 'active', Bike],
  ['AWAITING_PAYMENT', 'Menunggu bayar', 'awaiting_payment', Wallet],
];
export default function AdminStatsGrid({ stats, active, select }) {
  return (
    <div className="ds-grid">
      {cards.map(([id, title, key, Icon]) => (
        <button
          key={id}
          className="ds-stat"
          aria-pressed={active === id}
          onClick={() => select(active === id ? 'ALL' : id)}
        >
          <span>{title}</span>
          <Icon size={17} />
          <strong>{stats[key]}</strong>
        </button>
      ))}
    </div>
  );
}
