import React, { useMemo, useState } from 'react';
import { Eye, HandCoins, Pencil, UserPlus } from 'lucide-react';
import type { Customer, Sale } from '../types/pos';
import { formatCurrency, normalizeTxt } from '../utils/posHelpers';
import { SearchBar } from '../components/SearchBar';

interface ClientesViewProps {
  customers: Customer[];
  sales: Sale[];
  filterMode: 'todos' | 'fiados' | 'top';
  onChangeFilterMode: (mode: 'todos' | 'fiados' | 'top') => void;
  onOpenCustomerModal: (customer?: Customer) => void;
  onOpenConsolidated: (customerId: string) => void;
  onPayDebt: (customerId: string) => void;
}

export const ClientesView: React.FC<ClientesViewProps> = ({
  customers,
  sales,
  filterMode,
  onChangeFilterMode,
  onOpenCustomerModal,
  onOpenConsolidated,
  onPayDebt,
}) => {
  const [search, setSearch] = useState('');

  const { rows, totalPorCobrar } = useMemo(() => {
    const q = normalizeTxt(search.trim());
    const cmap: Record<
      string,
      { id: string; nombre: string; telefono: string; deuda: number; spent: number; raw?: Customer }
    > = {};

    customers.forEach((c) => {
      const totalSpent = sales
        .filter((sl) => sl.clienteId === c.id || sl.cliente === c.nombre)
        .reduce((acc, sl) => acc + (sl.total || 0), 0);
      cmap[c.id] = {
        id: c.id,
        nombre: c.nombre,
        telefono: c.telefono || '',
        deuda: parseFloat(String(c.deuda ?? c.deudaTotal ?? 0)) || 0,
        spent: totalSpent,
        raw: c,
      };
    });

    const ticketDebtSum: Record<string, number> = {};
    sales
      .filter((x) => (x.pendiente || 0) > 0)
      .forEach((x) => {
        const key = x.clienteId || x.cliente;
        if (key === 'General') return;
        ticketDebtSum[key] = (ticketDebtSum[key] || 0) + Number(x.pendiente || 0);
        if (!cmap[key]) {
          cmap[key] = {
            id: key,
            nombre: x.cliente || 'Cliente',
            telefono: '',
            deuda: ticketDebtSum[key],
            spent: x.total || 0,
          };
        } else if (!cmap[key].raw && cmap[key].deuda > 0) {
          cmap[key].deuda = ticketDebtSum[key];
          cmap[key].spent += x.total || 0;
        }
      });

    Object.entries(ticketDebtSum).forEach(([key, sum]) => {
      if (cmap[key] && cmap[key].deuda === 0 && sum > 0) {
        cmap[key].deuda = sum;
      }
    });

    const all = Object.values(cmap);
    const grandDebt = all.reduce((acc, c) => acc + c.deuda, 0);

    let filtered = all.filter(
      (c) => normalizeTxt(c.nombre).includes(q) || normalizeTxt(c.telefono).includes(q)
    );

    if (filterMode === 'fiados') {
      filtered = filtered.filter((c) => c.deuda > 0);
    }
    if (filterMode === 'top') {
      filtered = filtered.filter((c) => c.spent > 0).sort((a, b) => b.spent - a.spent);
    } else {
      filtered.sort((a, b) => {
        if (a.deuda > 0 && b.deuda <= 0) return -1;
        if (b.deuda > 0 && a.deuda <= 0) return 1;
        return a.nombre.localeCompare(b.nombre);
      });
    }

    return { rows: filtered, totalPorCobrar: grandDebt };
  }, [customers, sales, search, filterMode]);

  return (
    <section className="flex-1 space-y-4 overflow-y-auto p-3 sm:p-6">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-800 pb-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-white sm:text-xl">Clientes</h2>
          <p className="text-xs text-slate-400">
            Por cobrar:{' '}
            <span className="font-mono font-bold text-rose-400 tabular-nums">
              {formatCurrency(totalPorCobrar)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenCustomerModal()}
          className="btn-premium-indigo flex h-11 items-center justify-center gap-1.5 rounded-2xl px-4 text-xs font-bold text-white whitespace-nowrap"
        >
          <UserPlus className="h-4 w-4" />
          <span>Cliente</span>
        </button>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Buscar cliente o teléfono..."
          className="w-full sm:max-w-md"
        />

        <div className="flex gap-1 rounded-2xl border border-slate-800 bg-slate-900 p-1">
          {[
            { id: 'fiados', label: 'Fiados' },
            { id: 'todos', label: 'Todos' },
            { id: 'top', label: 'Mejores' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeFilterMode(opt.id as 'todos' | 'fiados' | 'top')}
              className={`min-h-[38px] flex-1 rounded-xl px-3.5 text-xs font-bold transition-colors sm:flex-initial ${
                filterMode === opt.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 py-12 text-center text-sm text-slate-500">
          No se encontraron clientes.
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-2.5 md:hidden">
            {rows.map((c) => (
              <div
                key={c.id}
                className="surface-card flex items-center justify-between rounded-2xl border border-white/[0.07] bg-slate-900/90 p-3.5"
              >
                <div className="min-w-0 flex-1 pr-2">
                  <p className="truncate text-sm font-bold text-white">{c.nombre}</p>
                  <p className="mt-0.5 font-mono text-xs text-slate-400">
                    {c.telefono || 'Sin teléfono'}
                  </p>
                  <p
                    className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                      filterMode === 'top'
                        ? 'text-indigo-400'
                        : c.deuda > 0
                          ? 'text-rose-400'
                          : 'text-emerald-400'
                    }`}
                  >
                    {filterMode === 'top'
                      ? `Comprado: ${formatCurrency(c.spent)}`
                      : c.deuda > 0
                        ? `Debe: ${formatCurrency(c.deuda)}`
                        : 'Al corriente'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenConsolidated(c.id)}
                    aria-label="Ver historial"
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-indigo-400"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  {c.deuda > 0 && (
                    <button
                      type="button"
                      onClick={() => onPayDebt(c.id)}
                      aria-label="Registrar abono"
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white"
                    >
                      <HandCoins className="h-4 w-4" />
                    </button>
                  )}
                  {c.raw && (
                    <button
                      type="button"
                      onClick={() => onOpenCustomerModal(c.raw)}
                      aria-label="Editar cliente"
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-slate-300"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="surface-card hidden overflow-x-auto rounded-2xl border border-white/[0.07] bg-slate-900/90 md:block">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-800 bg-slate-950/60 text-xs text-slate-400">
                <tr>
                  <th className="p-3">Cliente</th>
                  <th className="p-3 text-right">
                    {filterMode === 'top' ? 'Total Comprado' : 'Saldo'}
                  </th>
                  <th className="p-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-200">
                {rows.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-800/40">
                    <td className="p-3">
                      <span className="block font-bold text-white">{c.nombre}</span>
                      <span className="font-mono text-xs text-slate-400">
                        {c.telefono || 'Sin teléfono'}
                      </span>
                    </td>
                    <td
                      className={`p-3 text-right font-mono font-bold tabular-nums ${
                        filterMode === 'top'
                          ? 'text-indigo-400'
                          : c.deuda > 0
                            ? 'text-rose-400'
                            : 'text-emerald-400'
                      }`}
                    >
                      {filterMode === 'top'
                        ? formatCurrency(c.spent)
                        : formatCurrency(c.deuda)}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenConsolidated(c.id)}
                          className="flex h-9 items-center gap-1 rounded-xl bg-slate-800 px-3 text-xs font-semibold text-indigo-300 hover:bg-slate-700"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Detalle</span>
                        </button>
                        {c.deuda > 0 && (
                          <button
                            type="button"
                            onClick={() => onPayDebt(c.id)}
                            className="flex h-9 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-500"
                          >
                            <HandCoins className="h-3.5 w-3.5" />
                            <span>Abonar</span>
                          </button>
                        )}
                        {c.raw && (
                          <button
                            type="button"
                            onClick={() => onOpenCustomerModal(c.raw)}
                            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};
