import { useState } from 'react';
import { pickupExtras } from '../../../../server/src/utils/pickupTariff';
import { formatRupiah } from '../../lib/utils';

export default function PickupCharges({ order, onApply }) {
  const { needs_helper, included_helper_fee } = order.dynamic_payload;
  const [helperHours, setHelperHours] = useState(1);
  const [driverHours, setDriverHours] = useState(0);
  const [waitBlocks, setWaitBlocks] = useState(0);
  const base = Number(order.mitra_predicted_price ?? order.initial_estimated_price) - Number(included_helper_fee || 0);
  const fees = pickupExtras({ helpers: needs_helper ? 1 : 0, helperHours, driverHours, waitBlocks });
  const parts = [
    needs_helper && 'Helper ' + helperHours + ' jam',
    driverHours > 0 && 'Sopir ikut angkat ' + driverHours + ' jam',
    waitBlocks > 0 && 'Tunggu tambahan ' + waitBlocks * 30 + ' menit',
  ].filter(Boolean);
  return (
    <fieldset className="grid gap-3 text-xs">
      <legend className="mb-2 font-bold">Biaya pickup sebelum angkat dan tunggu · {formatRupiah(base)}</legend>
      {[[needs_helper && 'Helper (1 orang)', helperHours, setHelperHours, fees.helper],
        ['Sopir ikut angkat', driverHours, setDriverHours, fees.driver],
        ['Tunggu setelah 30 menit pertama', waitBlocks, setWaitBlocks, fees.waiting]
      ].map(([label, value, update, amount], index) => label && (
        <label key={label} className="grid gap-1">
          {label} · {formatRupiah(amount)}
          <select className="min-h-11 rounded-xl border bg-white px-3 text-base sm:text-sm" value={value}
            onChange={e => update(Number(e.target.value))}>
            {index !== 0 && <option value={0}>Tidak ada</option>}
            {Array.from({ length: 23 }, (_, i) => index === 2 ? i + 1 : 1 + i / 2).map(n =>
              <option key={n} value={n}>{index === 2 ? n * 30 + ' menit' : n.toLocaleString('id-ID') + ' jam'}</option>)}
          </select>
        </label>
      ))}
      <button type="button" className="min-h-11 rounded-xl border bg-white font-bold text-brand-700"
        onClick={() => onApply(base + fees.total, parts.join(', ') || 'Tarif pickup tanpa tambahan')}>
        Gunakan total {formatRupiah(base + fees.total)}
      </button>
    </fieldset>
  );
}
