import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Boxes,
  ChevronDown,
  ChevronRight,
  Filter,
  Layers,
  Minus,
  Plus,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { Entrada, Merma, Product, Sale } from '../types/pos';
import {
  formatCurrency,
  getCostPrice,
  getEarliestDate,
  getSalePrice,
  isItemCombo,
  isItemPrepared,
  isItemUnlimited,
  MONTH_NAMES,
  normalizeTxt,
} from '../utils/posHelpers';
import { DateMonthBar } from '../components/DateMonthBar';
import { SearchBar } from '../components/SearchBar';

interface AdjustBatchPayload {
  entrada: Entrada;
  product?: Product;
  currentRemaining: number;
  newRemaining: number;
  syncStock: boolean;
  reasonMode: 'ventas' | 'merma';
  motivo?: string;
}

interface ReinversionViewProps {
  products: Product[];
  entradas: Entrada[];
  sales: Sale[];
  mermas: Merma[];
  categories: string[];
  onAdjustBatch?: (params: AdjustBatchPayload) => void;
  embedded?: boolean;
}

interface BatchMetrics {
  id: string;
  entradaRef: Entrada;
  productRef?: Product;
  lotNumber: number;
  productId: string;
  productName: string;
  category: string;
  fecha: string;
  qtyInitial: number;
  qtyRemaining: number;
  qtyMerma: number;
  qtySold: number;
  unitCost: number;
  totalInvested: number;
  capitalToSeparate: number;
  warehouseValue: number;
  revenue: number;
  profit: number;
  recoveryPct: number;
  isLiquidated: boolean;
}

interface UntrackedSaleLot {
  qtyLeft: number;
  unitPrice: number;
}

export const ReinversionView: React.FC<ReinversionViewProps> = ({
  products,
  entradas,
  sales,
  mermas,
  categories,
  onAdjustBatch,
  embedded = false,
}) => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('Todas');
  const [catOpen, setCatOpen] = useState(false);
  const catRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'productos' | 'lotes'>('productos');
  const [statusFilter, setStatusFilter] = useState<'todos' | 'activos' | 'liquidados'>('todos');
  const [monthMode, setMonthMode] = useState<'todos' | 'mes'>('todos');
  const [selectedMonth, setSelectedMonth] = useState(() => new Date());
  const [expandedProds, setExpandedProds] = useState<Record<string, boolean>>({});
  const [adjustTarget, setAdjustTarget] = useState<BatchMetrics | null>(null);
  const [adjustRem, setAdjustRem] = useState<number>(0);
  const [adjustSyncStock, setAdjustSyncStock] = useState<boolean>(true);
  const [adjustReasonMode, setAdjustReasonMode] = useState<'ventas' | 'merma'>('ventas');
  const [adjustMotivo, setAdjustMotivo] = useState<string>('');

  useEffect(() => {
    if (!catOpen) return;
    const onDown = (e: MouseEvent) => {
      if (catRef.current && !catRef.current.contains(e.target as Node)) {
        setCatOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [catOpen]);

  const firstEntradaDate = useMemo(
    () => getEarliestDate(entradas.map((e) => e.fecha)),
    [entradas]
  );

  const {
    batchList,
    productGroups,
    totalInvestedAll,
    totalToSeparate,
    totalWarehouse,
    totalProfit,
  } = useMemo(() => {
    const productById: Record<string, Product> = {};
    const productByName: Record<string, Product> = {};
    products.forEach((p) => {
      productById[p.id] = p;
      productByName[normalizeTxt(p.nombre)] = p;
    });

    const resolveProductKey = (
      prodId?: string,
      prodName?: string
    ): { prod: Product | undefined; key: string } => {
      let prod =
        (prodId && productById[prodId]) ||
        (prodName ? productByName[normalizeTxt(prodName)] : undefined);
      if (!prod && prodName) {
        const parenMatch = prodName.match(/\(([^)]+)\)\s*$/);
        if (parenMatch) {
          prod = productByName[normalizeTxt(parenMatch[1])];
        }
      }
      const key = prod?.id || normalizeTxt(prodName || '');
      return { prod, key };
    };

    // 1. Tracked sales & mermas per entradaId + chronological queues for legacy untracked items
    const salesByEntrada: Record<string, { qty: number; rev: number; cost: number }> = {};
    const untrackedSalesByProd: Record<string, UntrackedSaleLot[]> = {};

    const sortedSales = [...sales].sort(
      (a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime()
    );

    sortedSales.forEach((s) => {
      (s.items || []).forEach((it) => {
        if (it.comboDeductions && it.comboDeductions.length > 0) {
          const lineRev = (it.price || 0) * Math.max(1, Number(it.qty || 1));
          const weights = it.comboDeductions.map((cd) => {
            const compProd = productById[cd.productId];
            const saleW = compProd ? getSalePrice(compProd) : 0;
            return (saleW > 0 ? saleW : 1) * Math.max(1, Number(cd.qtyPerCombo || 1));
          });
          const totalWeight = weights.reduce((a, b) => a + b, 0);

          it.comboDeductions.forEach((cd, cdIdx) => {
            const share =
              totalWeight > 0 ? weights[cdIdx] / totalWeight : 1 / it.comboDeductions!.length;
            const compRev = lineRev * share;
            const compTotalQty = Math.max(1, Number(cd.qtyPerCombo || 1)) * Math.max(1, Number(it.qty || 1));

            if (cd.loteDeductions && cd.loteDeductions.length > 0) {
              const sumLotQty = cd.loteDeductions.reduce((acc, ld) => acc + ld.qty, 0);
              cd.loteDeductions.forEach((ld) => {
                if (!salesByEntrada[ld.entradaId]) {
                  salesByEntrada[ld.entradaId] = { qty: 0, rev: 0, cost: 0 };
                }
                const lotRev = sumLotQty > 0 ? compRev * (ld.qty / sumLotQty) : 0;
                salesByEntrada[ld.entradaId].qty += ld.qty;
                salesByEntrada[ld.entradaId].rev += lotRev;
                salesByEntrada[ld.entradaId].cost += ld.qty * (ld.costoUnitario || 0);
              });
            } else {
              const compProd = productById[cd.productId];
              const { key } = resolveProductKey(cd.productId, compProd?.nombre);
              if (key) {
                if (!untrackedSalesByProd[key]) untrackedSalesByProd[key] = [];
                untrackedSalesByProd[key].push({
                  qtyLeft: compTotalQty,
                  unitPrice: compTotalQty > 0 ? compRev / compTotalQty : 0,
                });
              }
            }
          });
        } else if (it.loteDeductions && it.loteDeductions.length > 0) {
          it.loteDeductions.forEach((ld) => {
            if (!salesByEntrada[ld.entradaId]) {
              salesByEntrada[ld.entradaId] = { qty: 0, rev: 0, cost: 0 };
            }
            salesByEntrada[ld.entradaId].qty += ld.qty;
            salesByEntrada[ld.entradaId].rev += ld.qty * (it.price || 0);
            salesByEntrada[ld.entradaId].cost += ld.qty * (ld.costoUnitario || 0);
          });
        } else if (!String(it.id || '').startsWith('custom_')) {
          const targetId = it.linkedOptionId || it.id;
          const { key } = resolveProductKey(targetId, it.nombre);
          if (!key) return;
          if (!untrackedSalesByProd[key]) untrackedSalesByProd[key] = [];
          untrackedSalesByProd[key].push({
            qtyLeft: Math.max(0, Number(it.qty || 1)),
            unitPrice: Number(it.price || 0),
          });
        }
      });
    });

    const mermasByEntrada: Record<string, number> = {};
    const untrackedMermasByProd: Record<string, number> = {};

    mermas.forEach((m) => {
      if (m.loteDeductions && m.loteDeductions.length > 0) {
        m.loteDeductions.forEach((ld) => {
          mermasByEntrada[ld.entradaId] = (mermasByEntrada[ld.entradaId] || 0) + ld.qty;
        });
      } else if ((m.cantidadPerdida || 0) > 0) {
        const { key } = resolveProductKey(m.productoId, m.productoNombre);
        if (!key) return;
        untrackedMermasByProd[key] =
          (untrackedMermasByProd[key] || 0) + Number(m.cantidadPerdida || 0);
      }
    });

    // 2. Group entradas by product (oldest first for PEPS/FIFO)
    const sortedEntradas = [...entradas].sort(
      (a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime()
    );

    const entradasByProd: Record<
      string,
      Array<{
        entrada: Entrada;
        prod: Product | undefined;
        rawName: string;
      }>
    > = {};

    sortedEntradas.forEach((e) => {
      const rawName = e.productoNombre || (e as { nombre?: string }).nombre || 'Producto';
      const { prod, key } = resolveProductKey(e.productoId, rawName);
      if (!key) return;
      if (prod && (prod.isRecipe || isItemPrepared(prod) || isItemUnlimited(prod) || isItemCombo(prod))) {
        return;
      }
      if (!entradasByProd[key]) entradasByProd[key] = [];
      entradasByProd[key].push({ entrada: e, prod, rawName });
    });

    // 3. Reconcile remaining qty & historical/PEPS metrics per product batch
    const computedBatches: BatchMetrics[] = [];

    Object.entries(entradasByProd).forEach(([key, list]) => {
      const prod = list.find((x) => x.prod)?.prod;
      const qtyInitials = list.map((x) => Math.max(0, Number(x.entrada.cantidad || 0)));
      const explicitRems = list.map((x, idx) =>
        x.entrada.cantidadRestante !== undefined && x.entrada.cantidadRestante !== null
          ? Math.max(0, Math.min(qtyInitials[idx], Number(x.entrada.cantidadRestante)))
          : null
      );

      const hasLegacyMissingRem = explicitRems.some((r) => r === null);
      const reconciledRems = explicitRems.map((r, idx) => (r !== null ? r : qtyInitials[idx]));

      if (prod) {
        const physicalStock = Math.max(0, Number(prod.stockTotal || 0));

        if (hasLegacyMissingRem) {
          // Legacy batches lack cantidadRestante: distribute physical warehouse stock newest -> oldest
          const explicitSum = explicitRems.reduce<number>(
            (acc, r) => acc + (r !== null ? r : 0),
            0
          );
          let legacyStockLeft = Math.max(0, physicalStock - explicitSum);

          for (let i = list.length - 1; i >= 0; i--) {
            if (explicitRems[i] === null) {
              const give = Math.min(qtyInitials[i], legacyStockLeft);
              reconciledRems[i] = give;
              legacyStockLeft -= give;
            }
          }
        }

        // If physical stock is lower than batch remaining sum (e.g. legacy sales before PEPS), reconcile oldest first
        const remSum = reconciledRems.reduce((a, b) => a + b, 0);
        if (remSum > physicalStock) {
          let overflow = remSum - physicalStock;
          for (let i = 0; i < list.length && overflow > 0; i++) {
            const take = Math.min(reconciledRems[i], overflow);
            reconciledRems[i] -= take;
            overflow -= take;
          }
        }
      }

      const untrackedQueue = untrackedSalesByProd[key] || [];
      let untrackedQueueIdx = 0;
      let untrackedMermaLeft = untrackedMermasByProd[key] || 0;

      list.forEach(({ entrada: e, prod: itemProd, rawName }, idx) => {
        const qtyInitial = qtyInitials[idx];
        const qtyRemaining = reconciledRems[idx];
        const rawInv = Number(e.inversionTotal || 0);
        const rawUnit = Number(e.costoUnitario ?? e.costo ?? 0);
        const unitCost =
          rawUnit > 0
            ? rawUnit
            : qtyInitial > 0 && rawInv > 0
              ? rawInv / qtyInitial
              : itemProd
                ? getCostPrice(itemProd)
                : 0;
        const totalInvested = rawInv > 0 ? rawInv : qtyInitial * unitCost;

        const trackedSale = salesByEntrada[e.id] || { qty: 0, rev: 0, cost: 0 };
        const trackedMermaQty = mermasByEntrada[e.id] || 0;

        const depletedTotal = Math.max(0, qtyInitial - qtyRemaining);
        const untrackedDepleted = Math.max(
          0,
          depletedTotal - trackedSale.qty - trackedMermaQty
        );

        const untrackedMermaAlloc = Math.min(untrackedDepleted, untrackedMermaLeft);
        untrackedMermaLeft -= untrackedMermaAlloc;
        const untrackedSoldQty = Math.max(0, untrackedDepleted - untrackedMermaAlloc);

        // Consume actual untracked sales chronologically for accurate revenue & profit
        let soldNeed = untrackedSoldQty;
        let untrackedRev = 0;
        while (soldNeed > 0 && untrackedQueueIdx < untrackedQueue.length) {
          const lot = untrackedQueue[untrackedQueueIdx];
          if (lot.qtyLeft <= 0) {
            untrackedQueueIdx++;
            continue;
          }
          const take = Math.min(soldNeed, lot.qtyLeft);
          untrackedRev += take * lot.unitPrice;
          lot.qtyLeft -= take;
          soldNeed -= take;
          if (lot.qtyLeft <= 0) untrackedQueueIdx++;
        }

        if (soldNeed > 0) {
          const fallbackPrice = itemProd ? getSalePrice(itemProd) : unitCost;
          untrackedRev += soldNeed * fallbackPrice;
        }

        const qtySold = trackedSale.qty + untrackedSoldQty;
        const trackedCost = trackedSale.cost > 0 ? trackedSale.cost : trackedSale.qty * unitCost;
        const capitalToSeparate = trackedCost + untrackedSoldQty * unitCost;
        const revenue = trackedSale.rev + untrackedRev;
        const warehouseValue = qtyRemaining * unitCost;
        const profit = revenue - capitalToSeparate;
        const recoveryPct =
          totalInvested > 0
            ? Math.min(100, Math.round((capitalToSeparate / totalInvested) * 100))
            : qtyRemaining <= 0
              ? 100
              : 0;

        computedBatches.push({
          id: e.id,
          entradaRef: e,
          productRef: itemProd,
          lotNumber: idx + 1,
          productId: key,
          productName: itemProd?.nombre || rawName,
          category: itemProd?.categoria || 'General',
          fecha: e.fecha,
          qtyInitial,
          qtyRemaining,
          qtyMerma: trackedMermaQty + untrackedMermaAlloc,
          qtySold,
          unitCost,
          totalInvested,
          capitalToSeparate,
          warehouseValue,
          revenue,
          profit,
          recoveryPct,
          isLiquidated: qtyRemaining <= 0,
        });
      });
    });

    // 4. Filter by Search, Category, Status, and Month
    const q = normalizeTxt(search.trim());
    const targetMonth = selectedMonth.getMonth();
    const targetYear = selectedMonth.getFullYear();

    const matchesFilters = (b: BatchMetrics) => {
      const matchText = !q || normalizeTxt(b.productName).includes(q);
      const matchCat =
        catFilter === 'Todas' || normalizeTxt(b.category) === normalizeTxt(catFilter);
      const matchStatus =
        statusFilter === 'todos' ||
        (statusFilter === 'activos' && !b.isLiquidated) ||
        (statusFilter === 'liquidados' && b.isLiquidated);
      let matchMonth = true;
      if (monthMode === 'mes') {
        const dt = new Date(b.fecha);
        matchMonth = dt.getMonth() === targetMonth && dt.getFullYear() === targetYear;
      }
      return matchText && matchCat && matchStatus && matchMonth;
    };

    const filteredBatches = computedBatches
      .filter(matchesFilters)
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());

    // Rollup by product (preserving 1ª, 2ª, 3ª inversion inside each product)
    const groupMap: Record<
      string,
      {
        productId: string;
        productName: string;
        category: string;
        totalInvested: number;
        totalToSeparate: number;
        totalWarehouse: number;
        totalProfit: number;
        batches: BatchMetrics[];
      }
    > = {};

    filteredBatches
      .slice()
      .sort((a, b) => a.lotNumber - b.lotNumber)
      .forEach((b) => {
        if (!groupMap[b.productId]) {
          groupMap[b.productId] = {
            productId: b.productId,
            productName: b.productName,
            category: b.category,
            totalInvested: 0,
            totalToSeparate: 0,
            totalWarehouse: 0,
            totalProfit: 0,
            batches: [],
          };
        }
        const grp = groupMap[b.productId];
        grp.totalInvested += b.totalInvested;
        grp.totalToSeparate += b.capitalToSeparate;
        grp.totalWarehouse += b.warehouseValue;
        grp.totalProfit += b.profit;
        grp.batches.push(b);
      });

    const groups = Object.values(groupMap).sort(
      (a, b) => b.totalToSeparate - a.totalToSeparate || a.productName.localeCompare(b.productName)
    );

    const sums = filteredBatches.reduce(
      (acc, b) => ({
        invested: acc.invested + b.totalInvested,
        separate: acc.separate + b.capitalToSeparate,
        warehouse: acc.warehouse + b.warehouseValue,
        profit: acc.profit + b.profit,
      }),
      { invested: 0, separate: 0, warehouse: 0, profit: 0 }
    );

    return {
      batchList: filteredBatches,
      productGroups: groups,
      totalInvestedAll: sums.invested,
      totalToSeparate: sums.separate,
      totalWarehouse: sums.warehouse,
      totalProfit: sums.profit,
    };
  }, [
    products,
    entradas,
    sales,
    mermas,
    search,
    catFilter,
    statusFilter,
    monthMode,
    selectedMonth,
  ]);

  const toggleExpand = (productId: string) => {
    setExpandedProds((prev) => ({
      ...prev,
      [productId]: prev[productId] === undefined ? false : !prev[productId],
    }));
  };

  const activePeriodLabel =
    monthMode === 'mes'
      ? `${MONTH_NAMES[selectedMonth.getMonth()]} ${selectedMonth.getFullYear()}`
      : 'Todo el historial';

  const openAdjustModal = (batch: BatchMetrics) => {
    setAdjustTarget(batch);
    setAdjustRem(batch.qtyRemaining);
    setAdjustSyncStock(true);
    setAdjustReasonMode('ventas');
    setAdjustMotivo('');
  };

  const handleConfirmAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget || !onAdjustBatch) return;
    const clamped = Math.max(0, Math.min(adjustTarget.qtyInitial, Math.round(adjustRem)));
    onAdjustBatch({
      entrada: adjustTarget.entradaRef,
      product: adjustTarget.productRef,
      currentRemaining: adjustTarget.qtyRemaining,
      newRemaining: clamped,
      syncStock: adjustSyncStock,
      reasonMode: adjustReasonMode,
      motivo: adjustMotivo,
    });
    setAdjustTarget(null);
  };

  const WrapperTag = embedded ? 'div' : 'section';
  const wrapperClass = embedded ? 'space-y-4' : 'flex-1 space-y-4 overflow-y-auto p-3 sm:p-6';

  return (
    <WrapperTag className={wrapperClass}>
      <div
        className={`flex flex-col justify-between gap-3 sm:flex-row sm:items-center ${
          embedded ? '' : 'border-b border-slate-800 pb-3'
        }`}
      >
        <div className="flex items-center gap-2.5">
          {!embedded && <Boxes className="h-5 w-5 text-emerald-400" />}
          <div>
            {!embedded && (
              <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                Inversión por Lotes (PEPS)
              </h2>
            )}
            <p className="text-xs text-slate-400">
              Capital a separar y ganancia acumulada ·{' '}
              <span className="font-semibold text-indigo-300">{activePeriodLabel}</span>
            </p>
          </div>
        </div>

        <div className="flex gap-1 self-start rounded-2xl border border-slate-800 bg-slate-900 p-1 text-xs sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('productos')}
            className={`min-h-[36px] rounded-xl px-3.5 font-bold transition-colors whitespace-nowrap ${
              viewMode === 'productos'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Por Producto
          </button>
          <button
            type="button"
            onClick={() => setViewMode('lotes')}
            className={`min-h-[36px] rounded-xl px-3.5 font-bold transition-colors whitespace-nowrap ${
              viewMode === 'lotes'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Todos los Lotes
          </button>
        </div>
      </div>

      {/* Top Financial Rollup KPIs */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <div className="surface-card rounded-2xl border border-white/[0.07] bg-slate-900/90 p-3.5">
          <span className="text-[11px] font-semibold text-slate-400">Total Invertido</span>
          <p className="mt-1 font-mono text-lg font-bold text-slate-100 tabular-nums">
            {formatCurrency(totalInvestedAll)}
          </p>
        </div>

        <div className="surface-card rounded-2xl border border-amber-500/35 bg-amber-950/25 p-3.5">
          <span className="text-[11px] font-bold text-amber-400">Dinero a Separar</span>
          <p className="mt-1 font-mono text-lg font-extrabold text-amber-300 tabular-nums">
            {formatCurrency(totalToSeparate)}
          </p>
        </div>

        <div className="surface-card rounded-2xl border border-indigo-500/30 bg-indigo-950/25 p-3.5">
          <span className="text-[11px] font-bold text-indigo-400">En Almacén</span>
          <p className="mt-1 font-mono text-lg font-bold text-indigo-300 tabular-nums">
            {formatCurrency(totalWarehouse)}
          </p>
        </div>

        <div className="surface-card rounded-2xl border border-emerald-500/30 bg-emerald-950/25 p-3.5">
          <span className="text-[11px] font-bold text-emerald-400">Ganancia</span>
          <p
            className={`mt-1 font-mono text-lg font-extrabold tabular-nums ${
              totalProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatCurrency(totalProfit)}
          </p>
        </div>
      </div>

      {/* Filters Row (Search + Funnel Category, Month Filter, Status) */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Buscar producto..."
            className="min-w-0 flex-1 sm:w-52 sm:flex-initial"
          />

          <div ref={catRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setCatOpen((v) => !v)}
              aria-label="Filtrar categoría"
              title={catFilter === 'Todas' ? 'Categoría' : `Cat: ${catFilter}`}
              className={`flex h-10 w-10 items-center justify-center rounded-2xl border transition-colors sm:h-11 sm:w-11 ${
                catFilter !== 'Todas'
                  ? 'border-indigo-400/60 bg-indigo-600/25 text-indigo-300'
                  : 'border-white/[0.07] bg-slate-900 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Filter className="h-4 w-4" />
            </button>
            {catOpen && (
              <div className="absolute right-0 top-[calc(100%+6px)] z-50 max-h-60 w-48 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-1.5 shadow-2xl">
                {['Todas', ...categories].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setCatFilter(c);
                      setCatOpen(false);
                    }}
                    className={`block w-full rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                      catFilter === c
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    {c === 'Todas' ? 'Todas las categorías' : c}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Month Filter (single compact row) */}
        <div className="flex items-center gap-1.5">
          <DateMonthBar
            monthDate={selectedMonth}
            exactDate=""
            minDate={firstEntradaDate}
            showTodos
            todosActive={monthMode === 'todos'}
            onSelectTodos={() => setMonthMode('todos')}
            hideHoy
            hideDatePicker
            onChangeMonth={(next) => {
              setSelectedMonth(next);
              setMonthMode('mes');
            }}
            onChangeExactDate={() => {}}
            accent="indigo"
          />

          <button
            type="button"
            onClick={() => {
              setSelectedMonth(new Date());
              setMonthMode('mes');
            }}
            className={`h-10 rounded-2xl border px-2.5 text-xs font-bold transition-colors whitespace-nowrap sm:h-11 sm:px-3 ${
              monthMode === 'mes' &&
              selectedMonth.getMonth() === new Date().getMonth() &&
              selectedMonth.getFullYear() === new Date().getFullYear()
                ? 'border-indigo-400/50 bg-indigo-600 text-white'
                : 'border-white/[0.07] bg-slate-900/90 text-slate-300 hover:text-white'
            }`}
          >
            Este mes
          </button>
        </div>

        <div className="flex h-10 w-full items-center gap-1 rounded-2xl border border-slate-800 bg-slate-900 p-1 text-xs sm:h-11 sm:w-auto">
          {[
            { id: 'todos', label: 'Todos' },
            { id: 'activos', label: 'En curso' },
            { id: 'liquidados', label: 'Liquidados' },
          ].map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id as 'todos' | 'activos' | 'liquidados')}
              className={`h-8 flex-1 rounded-xl px-3 font-semibold transition-colors whitespace-nowrap sm:h-9 sm:flex-initial ${
                statusFilter === st.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {(viewMode === 'productos' ? productGroups.length === 0 : batchList.length === 0) ? (
        <div className="rounded-2xl border border-dashed border-slate-800 py-12 text-center text-sm text-slate-500">
          {monthMode === 'mes'
            ? `Sin lotes registrados en ${MONTH_NAMES[selectedMonth.getMonth()]} ${selectedMonth.getFullYear()}.`
            : 'Sin lotes registrados para mostrar. Registra entradas en Inventarios para ver cada inversión.'}
        </div>
      ) : viewMode === 'productos' ? (
        /* VIEW 1: GROUPED BY PRODUCT WITH 1ª, 2ª, 3ª INVERSION BREAKDOWN */
        <div className="space-y-3">
          {productGroups.map((grp) => {
            const isExpanded = expandedProds[grp.productId] !== false;
            return (
              <div
                key={grp.productId}
                className="surface-card overflow-hidden rounded-2xl border border-white/[0.07] bg-slate-900/90"
              >
                <button
                  type="button"
                  onClick={() => toggleExpand(grp.productId)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-slate-800/40"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-indigo-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">{grp.productName}</p>
                      <p className="text-xs text-slate-400">
                        {grp.category} · {grp.batches.length}{' '}
                        {grp.batches.length === 1 ? 'lote' : 'lotes'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-right text-xs">
                    <div>
                      <span className="block text-[10px] text-slate-500">A separar</span>
                      <span className="font-mono text-sm font-extrabold text-amber-300 tabular-nums">
                        {formatCurrency(grp.totalToSeparate)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">Almacén</span>
                      <span className="font-mono text-sm font-bold text-indigo-400 tabular-nums">
                        {formatCurrency(grp.totalWarehouse)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">Ganancia</span>
                      <span
                        className={`font-mono text-sm font-bold tabular-nums ${
                          grp.totalProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {formatCurrency(grp.totalProfit)}
                      </span>
                    </div>
                  </div>
                </button>

                {isExpanded && (
                  <div className="divide-y divide-slate-800/80 border-t border-slate-800 bg-slate-950/60">
                    {grp.batches.map((b) => (
                      <div key={b.id} className="space-y-2.5 p-3.5 sm:px-5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-display font-bold text-indigo-300">
                              {b.lotNumber}ª Inversión
                            </span>
                            <span className="text-slate-600">·</span>
                            <span className="text-slate-400">
                              {new Date(b.fecha).toLocaleDateString('es-MX')}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span
                              className={`font-semibold ${
                                b.isLiquidated ? 'text-emerald-400' : 'text-amber-300'
                              }`}
                            >
                              {b.isLiquidated
                                ? 'Liquidado'
                                : `Quedan ${b.qtyRemaining}/${b.qtyInitial} pzs`}
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                              Costo: {formatCurrency(b.unitCost)}/pz · Vendidas: {b.qtySold}
                            </span>
                            {onAdjustBatch && (
                              <button
                                type="button"
                                onClick={() => openAdjustModal(b)}
                                className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 text-[11px] font-semibold text-slate-300 transition-colors hover:border-indigo-500/60 hover:text-white"
                              >
                                <SlidersHorizontal className="h-3 w-3 text-indigo-400" />
                                <span>Ajustar</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          <div className="rounded-xl border border-slate-800 bg-slate-900 p-2.5">
                            <span className="block text-[10px] text-slate-500">Invertido</span>
                            <span className="font-mono text-xs font-bold text-slate-200 tabular-nums">
                              {formatCurrency(b.totalInvested)}
                            </span>
                          </div>
                          <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-2.5">
                            <span className="block text-[10px] font-semibold text-amber-400">
                              Separar (recuperado)
                            </span>
                            <span className="font-mono text-sm font-extrabold text-amber-300 tabular-nums">
                              {formatCurrency(b.capitalToSeparate)}
                            </span>
                          </div>
                          <div className="rounded-xl border border-slate-800 bg-slate-900 p-2.5">
                            <span className="block text-[10px] text-slate-500">Por recuperar</span>
                            <span className="font-mono text-xs font-bold text-indigo-300 tabular-nums">
                              {formatCurrency(b.warehouseValue)}
                            </span>
                          </div>
                          <div className="rounded-xl border border-slate-800 bg-slate-900 p-2.5">
                            <span className="block text-[10px] text-slate-500">Ganancia</span>
                            <span
                              className={`font-mono text-xs font-bold tabular-nums ${
                                b.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {b.profit >= 0 ? '+' : ''}
                              {formatCurrency(b.profit)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                            <div
                              className={`h-full transition-all ${
                                b.recoveryPct >= 100 ? 'bg-emerald-500' : 'bg-amber-400'
                              }`}
                              style={{ width: `${b.recoveryPct}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] font-semibold text-slate-400 tabular-nums">
                            {b.recoveryPct}% recuperado
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* VIEW 2: FLAT CHRONOLOGICAL LIST OF ALL BATCHES */
        <div className="space-y-2.5">
          {batchList.map((b) => (
            <div
              key={b.id}
              className="surface-card space-y-2.5 rounded-2xl border border-white/[0.07] bg-slate-900/90 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-indigo-400" />
                  <span className="text-sm font-bold text-white">{b.productName}</span>
                  <span className="text-xs font-bold text-indigo-300">
                    ({b.lotNumber}ª Inversión)
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400">
                    {new Date(b.fecha).toLocaleDateString('es-MX')}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span
                    className={`font-semibold ${
                      b.isLiquidated ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {b.isLiquidated
                      ? 'Liquidado'
                      : `${b.qtyRemaining}/${b.qtyInitial} pzs disp.`}
                  </span>
                  {onAdjustBatch && (
                    <button
                      type="button"
                      onClick={() => openAdjustModal(b)}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2 text-[11px] font-semibold text-slate-300 transition-colors hover:border-indigo-500/60 hover:text-white"
                    >
                      <SlidersHorizontal className="h-3 w-3 text-indigo-400" />
                      <span>Ajustar</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                  <span className="block text-[10px] text-slate-500">
                    Invertido ({b.qtyInitial} pzs)
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-200 tabular-nums">
                    {formatCurrency(b.totalInvested)}
                  </span>
                </div>
                <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-2.5">
                  <span className="block text-[10px] font-semibold text-amber-400">
                    Separar ({b.qtySold} vend.)
                  </span>
                  <span className="font-mono text-sm font-extrabold text-amber-300 tabular-nums">
                    {formatCurrency(b.capitalToSeparate)}
                  </span>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                  <span className="block text-[10px] text-slate-500">Por recuperar</span>
                  <span className="font-mono text-xs font-bold text-indigo-300 tabular-nums">
                    {formatCurrency(b.warehouseValue)}
                  </span>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                  <span className="block text-[10px] text-slate-500">Ganancia</span>
                  <span
                    className={`font-mono text-xs font-bold tabular-nums ${
                      b.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {b.profit >= 0 ? '+' : ''}
                    {formatCurrency(b.profit)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Quick Batch Adjustment Modal */}
      {adjustTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setAdjustTarget(null)}
        >
          <form
            onSubmit={handleConfirmAdjust}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-400">
                  Ajuste rápido · {adjustTarget.lotNumber}ª Inversión
                </p>
                <h3 className="font-display text-base font-bold text-white">
                  {adjustTarget.productName}
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Lote original: {adjustTarget.qtyInitial} pzs · Costo:{' '}
                  {formatCurrency(adjustTarget.unitCost)}/pz
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                aria-label="Cerrar"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 rounded-2xl border border-slate-800 bg-slate-950 p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300">Piezas restantes en lote</span>
                <span className="font-mono text-slate-400 tabular-nums">
                  Actual: {adjustTarget.qtyRemaining}/{adjustTarget.qtyInitial}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustRem((v) => Math.max(0, v - 1))}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  type="number"
                  min={0}
                  max={adjustTarget.qtyInitial}
                  step={1}
                  value={adjustRem}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    setAdjustRem(
                      Number.isFinite(n)
                        ? Math.max(0, Math.min(adjustTarget.qtyInitial, Math.round(n)))
                        : 0
                    );
                  }}
                  className="h-11 w-full rounded-xl border border-slate-700 bg-slate-900 text-center font-mono text-lg font-bold text-white tabular-nums focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setAdjustRem((v) => Math.min(adjustTarget.qtyInitial, v + 1))}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAdjustRem(0)}
                  className="rounded-xl border border-amber-500/35 bg-amber-950/30 px-2.5 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-amber-950/60"
                >
                  Liquidar lote (0 pzs)
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustRem(adjustTarget.qtyInitial)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:text-white"
                >
                  Restaurar ({adjustTarget.qtyInitial} pzs)
                </button>
              </div>
            </div>

            {adjustRem < adjustTarget.qtyRemaining && (
              <div className="space-y-2">
                <span className="block text-[11px] font-semibold text-slate-400">
                  Motivo de la salida ({adjustTarget.qtyRemaining - adjustRem} pzs)
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setAdjustReasonMode('ventas')}
                    className={`rounded-xl border p-2.5 text-left transition-colors ${
                      adjustReasonMode === 'ventas'
                        ? 'border-indigo-500 bg-indigo-600/20 text-white'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="block font-bold">Ventas previas</span>
                    <span className="text-[10px] opacity-80">Suma a Separar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustReasonMode('merma')}
                    className={`rounded-xl border p-2.5 text-left transition-colors ${
                      adjustReasonMode === 'merma'
                        ? 'border-rose-500 bg-rose-600/20 text-white'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="block font-bold">Merma / consumo</span>
                    <span className="text-[10px] opacity-80">Baja sin ganancia</span>
                  </button>
                </div>

                {adjustReasonMode === 'merma' && (
                  <input
                    type="text"
                    value={adjustMotivo}
                    onChange={(e) => setAdjustMotivo(e.target.value)}
                    placeholder="Motivo opcional (ej. ajuste inicial, merma)"
                    className="h-10 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                )}
              </div>
            )}

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5 text-xs">
              <span className="text-slate-300">Sincronizar stock físico en Productos</span>
              <input
                type="checkbox"
                checked={adjustSyncStock}
                onChange={(e) => setAdjustSyncStock(e.target.checked)}
                className="h-4 w-4 accent-indigo-500"
              />
            </label>

            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs">
              <span className="text-slate-400">Nuevo valor en almacén</span>
              <span className="font-mono font-bold text-indigo-300 tabular-nums">
                {formatCurrency(adjustRem * adjustTarget.unitCost)}
              </span>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="h-11 flex-1 rounded-2xl border border-slate-700 bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={adjustRem === adjustTarget.qtyRemaining}
                className="h-11 flex-1 rounded-2xl bg-indigo-600 text-xs font-bold text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Guardar ajuste
              </button>
            </div>
          </form>
        </div>
      )}
    </WrapperTag>
  );
};
