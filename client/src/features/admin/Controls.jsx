import React, { useEffect, useState } from 'react';
import * as Dropdown from '@radix-ui/react-dropdown-menu';
import { Ellipsis, Search } from 'lucide-react';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../components/ui/Select';
import api from '../../lib/api';
import { usePolling } from '../../hooks/usePolling';

export const services = {
  antar_barang: 'Antar barang',
  titip_beli: 'Titip beli',
  cleaning_rumah: 'Bersih rumah',
  cleaning_tandon: 'Bersih tandon',
  layanan_lainnya: 'Layanan lainnya',
};
export function Choice({ label, value, options, onChange }) {
  return (
    <Select value={value || 'all'} onValueChange={(v) => onChange(v === 'all' ? '' : v)}>
      <SelectTrigger aria-label={label} className="ds-choice">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(options).map(([k, v]) => (
          <SelectItem key={k} value={k}>
            {v}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
export function SearchBox({ label, value, change }) {
  return (
    <label className="ds-search">
      <Search size={16} />
      <input
        type="search" className="border-none"
        aria-label={label}
        placeholder={label}
        maxLength={100}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}
export function Actions({ label, items }) {
  return (
    <Dropdown.Root modal={false}>
      <Dropdown.Trigger className="ds-icon" aria-label={label}>
        <Ellipsis size={18} />
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content className="ds-menu" align="end" sideOffset={5} collisionPadding={10}>
          {items.filter(Boolean).map(([name, action, danger]) => (
            <Dropdown.Item key={name} onSelect={action} className={danger ? 'text-red-700' : ''}>
              {name}
            </Dropdown.Item>
          ))}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}

export function useReport(path, filters) {
  const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v && String(v).trim()));
  const url = '/admin/' + path + '?' + params;
  const [state, set] = useState({});
  const [retry, update] = useState(0);
  const [tick, refresh] = useState(0);
  usePolling(() => refresh((v) => v + 1), 30000, { immediate: false });
  useEffect(() => {
    if (filters.from && filters.to && filters.from > filters.to) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(url, { portal: 'admin', signal: controller.signal });
        if (!controller.signal.aborted) set({ url, data: res.data.data });
      } catch {
        if (!controller.signal.aborted) set({ url, error: true });
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url, retry, tick]);
  const data = state.url === url && state.data;
  const fallback =
    state.url === url && state.error ? (
      <div role="alert">
        Data gagal dimuat.{' '}
        <button className="ds-btn" onClick={() => update((v) => v + 1)}>
          Coba lagi
        </button>
      </div>
    ) : (
      <div role="status" className="h-28 animate-pulse rounded-2xl bg-stone-100 p-6 text-sm">
        Memuat data…
      </div>
    );
  return { data, fallback };
}

export function dateParams({ period, from, to }) {
  if (period === 'custom') return { from, to };
  if (!period) return {};
  const today = new Date(Date.now() + 8 * 3600000);
  const end = today.toISOString().slice(0, 10);
  if (period === 'year') today.setUTCMonth(0, 1);
  else if (period === 'month') today.setUTCDate(1);
  else today.setUTCDate(today.getUTCDate() - Number(period) + 1);
  return { from: today.toISOString().slice(0, 10), to: end };
}

export function Filters({ fields, change, children }) {
  return (
    <div className="ds-tools">
      <Choice
        label="Periode pesanan"
        value={fields.period}
        onChange={(v) => change('period', v)}
        options={{
          all: 'Semua waktu',
          1: 'Hari ini',
          7: '7 hari terakhir',
          30: '30 hari terakhir',
          month: 'Bulan ini',
          year: 'Tahun ini',
          custom: 'Pilih tanggal',
        }}
      />
      {fields.period === 'custom' && (
        <>
          <input
            aria-label="Dari tanggal"
            type="date"
            value={fields.from || ''}
            max={fields.to}
            onChange={(e) => change('from', e.target.value)}
          />
          <input
            aria-label="Sampai tanggal"
            type="date"
            value={fields.to || ''}
            min={fields.from}
            onChange={(e) => change('to', e.target.value)}
          />
        </>
      )}
      <Choice
        label="Jenis layanan"
        options={{ all: 'Semua layanan', ...services }}
        value={fields.service}
        onChange={(v) => change('service', v)}
      />
      {children}
    </div>
  );
}
