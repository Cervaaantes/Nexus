import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Plus,
  ShoppingBag,
  Trash2,
  Utensils,
  UtensilsCrossed,
} from 'lucide-react';
import type { Sale, SaleItem } from '../types/pos';
import { formatCurrency, getFormattedTicketCode, normalizeTxt } from '../utils/posHelpers';
import { ActionMenu } from '../components/ActionMenu';
import { SearchBar } from '../components/SearchBar';

const BASE_TABLES = new Set(['Barra', 'Mesa 1', 'Mesa 2', 'Mesa 3']);

interface KdsViewProps {
  sales: Sale[];
  tablesState: Record<string, SaleItem[]>;
  activeTable: string;
  onSelectTable: (tableName: string) => void;
  onCreateTable: (tableName: string) => void;
  onDeleteTable?: (tableName: string) => void;
  onGoToVenta: () => void;
  onDispatch: (saleId: string) => Promise<void>;
}

export const KdsView: React.FC<KdsViewProps> = ({
  sales,
  tablesState,
  activeTable,
  onSelectTable,
  onCreateTable,
  onDeleteTable,
  onGoToVenta,
  onDispatch,
}) => {
  const [search, setSearch] = useState('');
  const [newTableName, setNewTableName] = useState('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const tableEntries = useMemo(() => Object.entries(tablesState), [tablesState]);
  const openTablesCount = useMemo(
    () => tableEntries.filter(([, items]) => items.length > 0).length,
    [tableEntries]
  );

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

  const handleAddTable = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTableName.trim();
    if (!clean) return;
    onCreateTable(clean);
    setNewTableName('');
  };

  return (
    <section className="flex-1 space-y-5 overflow-y-auto p-3 sm:p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-indigo-500/25 bg-indigo-600/15 text-indigo-400">
          <UtensilsCrossed className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
            Mesas y Comandas
          </h2>
          <p className="text-xs text-slate-400">
            Cuentas activas · 0-3 min Normal · 3-7 min Atención · +7 min Urgente
          </p>
        </div>
      </div>

      <div className="nexus-sticky-bar sticky top-0 z-20 -mx-3 flex items-center justify-between gap-2.5 px-3 py-2.5 sm:-mx-6 sm:px-6">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Buscar mesa o folio..."
          className="min-w-0 flex-1 sm:max-w-xs"
        />
        <span className="shrink-0 font-mono text-xs font-semibold text-slate-400 tabular-nums">
          {openTablesCount} abiertas · {pendingOrders.length} comandas
        </span>
      </div>

      {/* Mesas y Cuentas Abiertas */}
      <div className="surface-card space-y-3 rounded-3xl border border-white/[0.07] bg-slate-900/90 p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Utensils className="h-4 w-4 text-amber-400" />
            <h3 className="font-display text-sm font-bold text-white">Mesas y Cuentas</h3>
            <span className="text-xs font-semibold text-slate-400">
              · {openTablesCount} {openTablesCount === 1 ? 'abierta' : 'abiertas'}
            </span>
          </div>

          <form onSubmit={handleAddTable} className="flex gap-2">
            <input
              type="text"
              value={newTableName}
              onChange={(e) => setNewTableName(e.target.value)}
              placeholder="Nueva mesa"
              className="h-10 min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-white focus:border-indigo-500 focus:outline-none sm:w-44"
            />
            <button
              type="submit"
              className="flex h-10 shrink-0 items-center gap-1 rounded-xl bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Mesa</span>
            </button>
          </form>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {tableEntries.map(([name, items]) => {
            const count = items.reduce((acc, it) => acc + it.qty, 0);
            const sum = items.reduce((acc, it) => acc + it.price * it.qty, 0);
            const isActive = name === activeTable;
            const canDelete = Boolean(onDeleteTable) && count === 0 && !BASE_TABLES.has(name);

            return (
              <div
                key={name}
                className={`surface-card relative flex flex-col justify-between rounded-2xl border p-3 hover:-translate-y-0.5 ${
                  isActive
                    ? 'border-amber-500/70 bg-amber-500/15'
                    : count > 0
                      ? 'border-emerald-500/35 bg-slate-950'
                      : 'border-white/[0.07] bg-slate-950/90'
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => onSelectTable(name)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`truncate text-xs font-bold ${
                          isActive ? 'text-amber-300' : 'text-white'
                        }`}
                      >
                        {name}
                      </span>
                      {isActive && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />
                      )}
                    </div>
                    <div className="mt-1.5">
                      <span
                        className={`block text-[11px] font-semibold ${
                          count > 0 ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        {count > 0 ? `${count} arts.` : 'Libre'}
                      </span>
                      {count > 0 && (
                        <span className="font-mono text-xs font-bold text-white tabular-nums">
                          {formatCurrency(sum)}
                        </span>
                      )}
                    </div>
                  </button>
                  {canDelete && (
                    <ActionMenu
                      size="xs"
                      ariaLabel={`Opciones de ${name}`}
                      buttonClassName="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
                      items={[
                        {
                          label: 'Eliminar mesa',
                          icon: <Trash2 className="h-3.5 w-3.5" />,
                          onClick: () => onDeleteTable?.(name),
                          tone: 'danger',
                        },
                      ]}
                    />
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSelectTable(name);
                    onGoToVenta();
                  }}
                  className={`mt-2.5 flex h-8 w-full items-center justify-center gap-1 rounded-xl text-[11px] font-bold transition-colors ${
                    isActive || count > 0
                      ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <ShoppingBag className="h-3 w-3" />
                  <span>{count > 0 ? 'Cobrar / Ver' : 'Abrir'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Comandas Pendientes (KDS) */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <UtensilsCrossed className="h-4 w-4 text-emerald-400" />
          <h3 className="font-display text-sm font-bold text-white">
            Comandas en Barra ({pendingOrders.length})
          </h3>
        </div>

        {pendingOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-800 py-12 text-center">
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
                      <span
                        className={`flex items-center gap-1 font-mono text-xs font-bold tabular-nums ${statusTone.split(' ')[1]}`}
                      >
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
      </div>
    </section>
  );
};
