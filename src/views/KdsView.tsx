import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, Clock } from 'lucide-react';
import type { Sale } from '../types/pos';
import { getFormattedTicketCode, normalizeTxt } from '../utils/posHelpers';
import { SearchBar } from '../components/SearchBar';

interface KdsViewProps {
  sales: Sale[];
  onDispatch: (saleId: string) => Promise<void>;
}

export const KdsView: React.FC<KdsViewProps> = ({ sales, onDispatch }) => {
  const [search, setSearch] = useState('');

  const pendingOrders = useMemo(() => {
    const q = normalizeTxt(search.trim());
    return sales
      .filter((s) => s.kdsStatus !== 'Listo' && (s.items || []).length > 0)
      .filter((s) => {
        if (!q) return true;
        return (
          normalizeTxt(s.mesa).includes(q) ||
          normalizeTxt(getFormattedTicketCode(s)).includes(q) ||
          normalizeTxt(s.cliente).includes(q)
        );
      })
      .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());
  }, [sales, search]);

  const now = Date.now();

  return (
    <section className="flex-1 space-y-4 overflow-y-auto p-3 sm:p-6">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-800 pb-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-white sm:text-xl">Comandas KDS</h2>
          <p className="text-xs text-slate-400">
            0-3 min Normal · 3-7 min Atención · +7 min Urgente
          </p>
        </div>
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Buscar mesa o folio..."
          className="w-full sm:w-64"
        />
      </div>

      {pendingOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-800 py-14 text-center">
          <CheckCircle2 className="mb-2 h-8 w-8 text-emerald-400" />
          <p className="text-sm font-semibold text-slate-300">Todo despachado</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {pendingOrders.map((s) => {
            const mins = Math.max(0, Math.floor((now - new Date(s.fecha).getTime()) / 60000));
            const statusTone =
              mins >= 7
                ? 'border-rose-500/50 text-rose-400'
                : mins >= 3
                  ? 'border-amber-500/50 text-amber-400'
                  : 'border-emerald-500/40 text-emerald-400';

            return (
              <div
                key={s.id}
                className={`surface-card flex flex-col justify-between rounded-2xl border bg-slate-900/90 p-4 ${statusTone.split(' ')[0]}`}
              >
                <div>
                  <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="font-mono text-xs font-bold text-indigo-400">
                      {getFormattedTicketCode(s)} · {s.mesa || 'Barra'}
                    </span>
                    <span className={`flex items-center gap-1 font-mono text-xs font-bold tabular-nums ${statusTone.split(' ')[1]}`}>
                      <Clock className="h-3.5 w-3.5" />
                      {mins} min
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {(s.items || []).map((it, idx) => (
                      <div
                        key={idx}
                        className="flex justify-between border-b border-slate-800/60 pb-1 text-xs text-slate-100"
                      >
                        <span className="font-mono font-bold text-indigo-400">{it.qty}x</span>
                        <span className="flex-1 pl-2">{it.nombre}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void onDispatch(s.id)}
                  className="btn-premium-emerald mt-4 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-bold text-white transition-all"
                >
                  <Check className="h-4 w-4" />
                  <span>Listo</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
