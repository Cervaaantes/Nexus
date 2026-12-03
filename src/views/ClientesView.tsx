import React, { useMemo, useState } from 'react';
import { Eye, HandCoins, Pencil, Trash2, UserPlus, Users } from 'lucide-react';
import type { Customer, Sale } from '../types/pos';
import { formatCurrency, normalizeTxt } from '../utils/posHelpers';
import { ActionMenu, type ActionMenuItem } from '../components/ActionMenu';
import { SearchBar } from '../components/SearchBar';
import { useStickyOffset } from '../hooks/useStickyOffset';

interface ClientesViewProps {
  customers: Customer[];
  sales: Sale[];
  filterMode: 'todos' | 'fiados' | 'top';
  onChangeFilterMode: (mode: 'todos' | 'fiados' | 'top') => void;
  onOpenCustomerModal: (customer?: Customer) => void;
  onDeleteCustomer?: (customerId: string) => void;
  onOpenConsolidated: (customerId: string) => void;
  onPayDebt: (customerId: string) => void;
}

export const ClientesView: React.FC<ClientesViewProps> = ({
  customers,
  sales,
  filterMode,
  onChangeFilterMode,
  onOpenCustomerModal,
  onDeleteCustomer,
  onOpenConsolidated,
  onPayDebt,
}) => {
  const [search, setSearch] = useState('');
  const { stickyRef, stickyHeight } = useStickyOffset([filterMode]);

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
      {/* Scrollable Title */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-indigo-500/25 bg-indigo-600/15 text-indigo-400">
          <Users className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
            Clientes
          </h2>
          <p className="text-xs text-slate-400">
            {rows.length} {rows.length === 1 ? 'cliente' : 'clientes'} · Por cobrar:{' '}
            <span className="font-mono font-bold text-rose-400 tabular-nums">
              {formatCurrency(totalPorCobrar)}
            </span>
          </p>
        </div>
      </div>

      {/* Sticky Indispensable Search, Filter & Add Bar */}
      <div
        ref={stickyRef}
        className="nexus-sticky-bar sticky top-0 z-20 -mx-3 flex flex-col gap-2 px-3 py-2.5 sm:-mx-6 sm:px-6 md:flex-row md:items-center md:justify-between"
      >
        <div className="flex items-center gap-2 md:flex-1">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Buscar cliente o teléfono..."
            className="min-w-0 flex-1 sm:max-w-md"
          />
          <button
            type="button"
            onClick={() => onOpenCustomerModal()}
            className="btn-premium-indigo flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-2xl px-3.5 text-xs font-bold text-white whitespace-nowrap sm:h-11 md:hidden"
          >
            <UserPlus className="h-4 w-4" />
            <span>Cliente</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex flex-1 gap-1 rounded-2xl border border-slate-800 bg-slate-900 p-1 md:flex-initial">
            {[
              { id: 'fiados', label: 'Fiados' },
              { id: 'todos', label: 'Todos' },
              { id: 'top', label: 'Mejores' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeFilterMode(opt.id as 'todos' | 'fiados' | 'top')}
                className={`min-h-[36px] flex-1 rounded-xl px-3.5 text-xs font-bold transition-colors sm:flex-initial ${
                  filterMode === opt.id
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onOpenCustomerModal()}
            className="btn-premium-indigo hidden h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl px-4 text-xs font-bold text-white whitespace-nowrap md:flex"
          >
            <UserPlus className="h-4 w-4" />
            <span>Cliente</span>
          </button>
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
            {rows.map((c) => {
              const menuItems: ActionMenuItem[] = [
                {
                  label: 'Ver detalle',
                  icon: <Eye className="h-3.5 w-3.5" />,
                  onClick: () => onOpenConsolidated(c.id),
                  tone: 'indigo',
                },
              ];
              if (c.raw) {
                menuItems.push({
                  label: 'Editar',
                  icon: <Pencil className="h-3.5 w-3.5" />,
                  onClick: () => onOpenCustomerModal(c.raw),
                  tone: 'default',
                });
                if (onDeleteCustomer) {
                  menuItems.push({
                    label: 'Eliminar',
                    icon: <Trash2 className="h-3.5 w-3.5" />,
                    onClick: () => onDeleteCustomer(c.id),
                    tone: 'danger',
                  });
                }
              }
              return (
                <div
                  key={c.id}
                  className="surface-card flex items-center justify-between rounded-2xl border border-white/[0.07] bg-slate-900/90 p-3.5"
                >
                  <button
                    type="button"
                    onClick={() => onOpenConsolidated(c.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 pr-2 text-left"
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border font-display text-sm font-extrabold uppercase ${
                        c.deuda > 0
                          ? 'border-rose-500/35 bg-rose-500/10 text-rose-400'
                          : 'border-indigo-500/25 bg-indigo-500/10 text-indigo-400'
                      }`}
                    >
                      {(c.nombre || 'C').trim().charAt(0)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-white">{c.nombre}</p>
                      <p className="mt-0.5 font-mono text-xs text-slate-400">
                        {c.telefono || 'Sin teléfono'}
                      </p>
                      <p
                        className={`mt-1 font-mono text-xs font-bold tabular-nums ${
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
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {c.deuda > 0 && (
                      <button
                        type="button"
                        onClick={() => onPayDebt(c.id)}
                        aria-label="Registrar abono"
                        className="flex h-10 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white"
                      >
                        <HandCoins className="h-4 w-4" />
                        <span>Abonar</span>
                      </button>
                    )}
                    <ActionMenu
                      size="md"
                      ariaLabel={`Opciones de ${c.nombre}`}
                      items={menuItems}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="surface-card hidden overflow-x-clip rounded-2xl border border-white/[0.07] bg-slate-900/90 md:block">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead
                style={{ top: stickyHeight }}
                className="nexus-sticky-thead sticky z-10 text-xs text-slate-400"
              >
                <tr>
                  <th className="p-3">Cliente</th>
                  <th className="p-3 text-right">
                    {filterMode === 'top' ? 'Total Comprado' : 'Saldo'}
                  </th>
                  <th className="p-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-200">
                {rows.map((c) => {
                  const menuItems: ActionMenuItem[] = [
                    {
                      label: 'Ver detalle',
                      icon: <Eye className="h-3.5 w-3.5" />,
                      onClick: () => onOpenConsolidated(c.id),
                      tone: 'indigo',
                    },
                  ];
                  if (c.raw) {
                    menuItems.push({
                      label: 'Editar',
                      icon: <Pencil className="h-3.5 w-3.5" />,
                      onClick: () => onOpenCustomerModal(c.raw),
                      tone: 'default',
                    });
                    if (onDeleteCustomer) {
                      menuItems.push({
                        label: 'Eliminar',
                        icon: <Trash2 className="h-3.5 w-3.5" />,
                        onClick: () => onDeleteCustomer(c.id),
                        tone: 'danger',
                      });
                    }
                  }
                  return (
                    <tr key={c.id} className="hover:bg-slate-800/40">
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => onOpenConsolidated(c.id)}
                          className="flex items-center gap-3 text-left transition-colors hover:text-indigo-300"
                        >
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border font-display text-xs font-extrabold uppercase ${
                              c.deuda > 0
                                ? 'border-rose-500/35 bg-rose-500/10 text-rose-400'
                                : 'border-indigo-500/25 bg-indigo-500/10 text-indigo-400'
                            }`}
                          >
                            {(c.nombre || 'C').trim().charAt(0)}
                          </span>
                          <div>
                            <span className="block font-bold text-white">{c.nombre}</span>
                            <span className="font-mono text-xs text-slate-400">
                              {c.telefono || 'Sin teléfono'}
                            </span>
                          </div>
                        </button>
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
                          <ActionMenu
                            size="sm"
                            ariaLabel={`Opciones de ${c.nombre}`}
                            items={menuItems}
                          />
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
