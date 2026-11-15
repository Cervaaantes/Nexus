import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, X } from 'lucide-react';
import type { BusinessId, Sale } from '../types/pos';
import {
  formatCurrency,
  getFormattedTicketCode,
  getLocalDateKey,
  MONTH_NAMES,
  normalizeTxt,
} from '../utils/posHelpers';
import { SearchBar } from '../components/SearchBar';

interface HistorialViewProps {
  business: BusinessId;
  sales: Sale[];
  onOpenSaleDetail: (saleId: string) => void;
}

export const HistorialView: React.FC<HistorialViewProps> = ({
  business,
  sales,
  onOpenSaleDetail,
}) => {
  const [search, setSearch] = useState('');
  const [monthDate, setMonthDate] = useState(() => new Date());
  const [exactDate, setExactDate] = useState('');

  const filteredSales = useMemo(() => {
    const q = normalizeTxt(search.trim());
    return sales
      .filter((s) => {
        const matchSearch =
          !q ||
          normalizeTxt(s.cliente).includes(q) ||
          normalizeTxt(s.id).includes(q) ||
          normalizeTxt(getFormattedTicketCode(s)).includes(q) ||
          normalizeTxt(s.metodo).includes(q);
        if (!matchSearch) return false;

        const d = new Date(s.fecha);
        if (exactDate) {
          return getLocalDateKey(d) === exactDate;
        }
        return (
          d.getMonth() === monthDate.getMonth() && d.getFullYear() === monthDate.getFullYear()
        );
      })
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
  }, [sales, search, exactDate, monthDate]);

  const totalFiltered = useMemo(
    () => filteredSales.reduce((acc, s) => acc + (s.total || 0), 0),
    [filteredSales]
  );

  const stepMonth = (delta: number) => {
    setExactDate('');
    setMonthDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  return (
    <section className="flex-1 space-y-4 overflow-y-auto p-3 sm:p-6">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-800 pb-3 lg:flex-row lg:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-white sm:text-xl">Historial</h2>
          <p className="text-xs text-slate-400">
            {filteredSales.length} tickets ·{' '}
            <span className="font-mono font-bold text-emerald-400 tabular-nums">
              {formatCurrency(totalFiltered)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Folio, cliente, método..."
            className="w-full sm:w-64"
          />

          <div className="flex h-11 items-center gap-1 rounded-2xl border border-slate-800 bg-slate-900 px-2">
            <button
              type="button"
              onClick={() => setExactDate(getLocalDateKey(new Date()))}
              className={`h-8 rounded-lg px-2 text-xs font-bold transition-colors ${
                exactDate === getLocalDateKey(new Date())
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              aria-label="Mes anterior"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-indigo-400 hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="w-20 text-center text-xs font-bold text-slate-200">
              {MONTH_NAMES[monthDate.getMonth()].slice(0, 3)} {monthDate.getFullYear()}
            </span>
            <button
              type="button"
              onClick={() => stepMonth(1)}
              aria-label="Mes siguiente"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-indigo-400 hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <input
              type="date"
              value={exactDate}
              onChange={(e) => setExactDate(e.target.value)}
              title="Filtrar por día exacto"
              className="ml-1 h-8 rounded-lg border border-slate-800 bg-slate-950 px-2 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
            />
            {exactDate && (
              <button
                type="button"
                onClick={() => setExactDate('')}
                title="Quitar fecha"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-400 hover:bg-slate-800"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {filteredSales.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 py-12 text-center text-sm text-slate-500">
          No hay ventas en este período.
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-2.5 md:hidden">
            {filteredSales.map((s) => {
              const dt = new Date(s.fecha);
              const isDebt = (s.pendiente || 0) > 0;
              return (
                <div
                  key={s.id}
                  className="surface-card flex items-center justify-between rounded-2xl border border-white/[0.07] bg-slate-900/90 p-3.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-indigo-400">
                        {getFormattedTicketCode(s)}
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className={isDebt ? 'font-semibold text-rose-400' : 'font-semibold text-emerald-400'}>
                        {isDebt ? 'Deuda' : 'Pagado'}
                      </span>
                    </div>
                    <p className="truncate text-sm font-semibold text-white">
                      {s.cliente || 'Cliente General'}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {dt.toLocaleDateString('es-MX')}{' '}
                      {dt.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })} ·{' '}
                      {s.metodo}
                      {business === 'drinks' && s.mesa ? ` · ${s.mesa}` : ''}
                    </p>
                  </div>

                  <div className="ml-3 flex flex-col items-end gap-2">
                    <span
                      className={`font-mono text-base font-bold tabular-nums ${
                        isDebt ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {formatCurrency(s.total)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenSaleDetail(s.id)}
                      className="flex min-h-[38px] items-center gap-1 rounded-xl bg-slate-800 px-3 text-xs font-bold text-indigo-300 hover:bg-slate-700"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Ticket</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="surface-card hidden overflow-x-auto rounded-2xl border border-white/[0.07] bg-slate-900/90 md:block">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-800 bg-slate-950/60 text-xs text-slate-400">
                <tr>
                  <th className="p-3">Folio / Fecha</th>
                  <th className="p-3">Cliente</th>
                  <th className="p-3">Método</th>
                  <th className="p-3">Estatus</th>
                  <th className="p-3 text-right">Total</th>
                  <th className="p-3 text-center">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-200">
                {filteredSales.map((s) => {
                  const dt = new Date(s.fecha);
                  const isDebt = (s.pendiente || 0) > 0;
                  return (
                    <tr key={s.id} className="hover:bg-slate-800/40">
                      <td className="p-3">
                        <span className="block font-mono text-xs font-bold text-indigo-400">
                          {getFormattedTicketCode(s)}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {dt.toLocaleDateString('es-MX')}{' '}
                          {dt.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>
                      <td className="p-3 font-medium text-white">
                        {s.cliente || 'Cliente General'}
                        {business === 'drinks' && s.mesa && (
                          <span className="ml-2 text-xs text-amber-400">· {s.mesa}</span>
                        )}
                      </td>
                      <td className="p-3 text-xs text-slate-300">{s.metodo}</td>
                      <td className="p-3 text-xs font-semibold">
                        {isDebt ? (
                          <span className="text-rose-400">Deuda ({formatCurrency(s.pendiente)})</span>
                        ) : (
                          <span className="text-emerald-400">Pagado</span>
                        )}
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-white tabular-nums">
                        {formatCurrency(s.total)}
                      </td>
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          onClick={() => onOpenSaleDetail(s.id)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-indigo-400 hover:bg-slate-700"
                          title="Ver ticket"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};
