import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CloudUpload, Eye, Filter, Printer } from 'lucide-react';
import type { BusinessId, Sale } from '../types/pos';
import {
  formatCurrency,
  getEarliestDate,
  getFormattedTicketCode,
  getLocalDateKey,
  normalizeTxt,
} from '../utils/posHelpers';
import { DateMonthBar } from '../components/DateMonthBar';
import { SearchBar } from '../components/SearchBar';

interface HistorialViewProps {
  business: BusinessId;
  sales: Sale[];
  onOpenSaleDetail: (saleId: string) => void;
  onPrintSale?: (sale: Sale) => void;
}

export const HistorialView: React.FC<HistorialViewProps> = ({
  business,
  sales,
  onOpenSaleDetail,
  onPrintSale,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | 'pagado' | 'pendiente'>('todos');
  const [statusOpen, setStatusOpen] = useState(false);
  const statusRef = useRef<HTMLDivElement>(null);
  const [monthDate, setMonthDate] = useState(() => new Date());
  const [exactDate, setExactDate] = useState('');

  useEffect(() => {
    if (!statusOpen) return;
    const onDown = (e: MouseEvent) => {
      if (statusRef.current && !statusRef.current.contains(e.target as Node)) {
        setStatusOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [statusOpen]);

  const firstSaleDate = useMemo(
    () => getEarliestDate(sales.map((s) => s.fecha)),
    [sales]
  );

  const filteredSales = useMemo(() => {
    const q = normalizeTxt(search.trim());
    return sales
      .filter((s) => {
        const isDebt = (s.pendiente || 0) > 0;
        if (statusFilter === 'pagado' && isDebt) return false;
        if (statusFilter === 'pendiente' && !isDebt) return false;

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
  }, [sales, search, statusFilter, exactDate, monthDate]);

  const totalFiltered = useMemo(
    () => filteredSales.reduce((acc, s) => acc + (s.total || 0), 0),
    [filteredSales]
  );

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
            {statusFilter !== 'todos' && (
              <span
                className={`ml-1.5 font-semibold ${
                  statusFilter === 'pagado' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                · {statusFilter === 'pagado' ? 'Pagados' : 'Pendientes'}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Folio, cliente, método..."
              className="min-w-0 flex-1 sm:w-56 sm:flex-initial"
            />

            <div ref={statusRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setStatusOpen((v) => !v)}
                aria-label="Filtrar por estado de pago"
                title={
                  statusFilter === 'todos'
                    ? 'Filtrar estado'
                    : statusFilter === 'pagado'
                      ? 'Filtro: Pagado'
                      : 'Filtro: Pendiente'
                }
                className={`flex h-10 w-10 items-center justify-center rounded-2xl border transition-colors sm:h-11 sm:w-11 ${
                  statusFilter === 'pagado'
                    ? 'border-emerald-400/60 bg-emerald-600/25 text-emerald-300'
                    : statusFilter === 'pendiente'
                      ? 'border-rose-400/60 bg-rose-600/25 text-rose-300'
                      : 'border-white/[0.07] bg-slate-900 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Filter className="h-4 w-4" />
              </button>
              {statusOpen && (
                <div className="absolute right-0 top-[calc(100%+6px)] z-50 w-40 rounded-2xl border border-slate-700 bg-slate-900 p-1.5 shadow-2xl">
                  {[
                    { id: 'todos', label: 'Todos' },
                    { id: 'pagado', label: 'Pagado' },
                    { id: 'pendiente', label: 'Pendiente' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setStatusFilter(opt.id as 'todos' | 'pagado' | 'pendiente');
                        setStatusOpen(false);
                      }}
                      className={`block w-full rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                        statusFilter === opt.id
                          ? opt.id === 'pendiente'
                            ? 'bg-rose-600 text-white'
                            : opt.id === 'pagado'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-indigo-600 text-white'
                          : 'text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <DateMonthBar
            monthDate={monthDate}
            exactDate={exactDate}
            minDate={firstSaleDate}
            onChangeMonth={setMonthDate}
            onChangeExactDate={setExactDate}
            accent="indigo"
            className="self-start sm:self-auto"
          />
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
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-indigo-400">
                        {getFormattedTicketCode(s)}
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className={isDebt ? 'font-semibold text-rose-400' : 'font-semibold text-emerald-400'}>
                        {isDebt ? 'Pendiente' : 'Pagado'}
                      </span>
                      {s.syncPending && (
                        <span
                          title="Esperando conexión para sincronizarse"
                          className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300"
                        >
                          <CloudUpload className="h-2.5 w-2.5" />
                          <span>En cola</span>
                        </span>
                      )}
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
                    <div className="flex items-center gap-1.5">
                      {onPrintSale && (
                        <button
                          type="button"
                          onClick={() => onPrintSale(s)}
                          aria-label="Imprimir ticket"
                          title="Imprimir ticket"
                          className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                      )}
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
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isDebt ? (
                            <span className="font-mono text-rose-400 tabular-nums">
                              Pendiente ({formatCurrency(s.pendiente)})
                            </span>
                          ) : (
                            <span className="text-emerald-400">Pagado</span>
                          )}
                          {s.syncPending && (
                            <span
                              title="Esperando conexión para sincronizarse"
                              className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300"
                            >
                              <CloudUpload className="h-2.5 w-2.5" />
                              <span>En cola</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-white tabular-nums">
                        {formatCurrency(s.total)}
                      </td>
                      <td className="p-3 text-center">
                        <div className="inline-flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenSaleDetail(s.id)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-indigo-400 hover:bg-slate-700"
                            title="Ver ticket"
                            aria-label="Ver ticket"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {onPrintSale && (
                            <button
                              type="button"
                              onClick={() => onPrintSale(s)}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25"
                              title="Imprimir ticket"
                              aria-label="Imprimir ticket"
                            >
                              <Printer className="h-4 w-4" />
                            </button>
                          )}
                        </div>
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
