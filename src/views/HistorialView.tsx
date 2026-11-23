import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CloudUpload,
  Eye,
  Filter,
  HandCoins,
  MessageCircle,
  PackageMinus,
  PackagePlus,
  Printer,
  Receipt,
  Wallet,
} from 'lucide-react';
import type {
  BusinessId,
  CajaMovimiento,
  Customer,
  Entrada,
  Expense,
  Merma,
  Product,
  Sale,
} from '../types/pos';
import {
  buildAbonoWhatsAppMessage,
  type DateRangePreset,
  formatCurrency,
  getDateRangeBounds,
  getEarliestDate,
  getFormattedTicketCode,
  getLocalDateKey,
  isAbonoMovimiento,
  isItemUnlimited,
  normalizeTxt,
  openWhatsAppUrl,
  parseAbonoCustomerName,
} from '../utils/posHelpers';
import { DateMonthBar } from '../components/DateMonthBar';
import { SearchBar } from '../components/SearchBar';

interface HistorialViewProps {
  business: BusinessId;
  sales: Sale[];
  products: Product[];
  entradas: Entrada[];
  mermas: Merma[];
  cajaMovs: CajaMovimiento[];
  expenses: Expense[];
  customers: Customer[];
  onOpenSaleDetail: (saleId: string) => void;
  onPrintSale?: (sale: Sale) => void;
}

type HistorialSubTab = 'tickets' | 'transacciones' | 'abonos' | 'caja';
type TxTypeFilter = 'todos' | 'entrada' | 'venta' | 'merma' | 'conteo';
type CajaTypeFilter = 'todos' | 'ingreso' | 'abono' | 'retiro' | 'gasto';

interface ProductTransaction {
  id: string;
  kind: 'entrada' | 'venta' | 'merma' | 'conteo';
  delta: number;
  productId?: string;
  productName: string;
  badge: string;
  detail: string;
  location?: string;
  fecha: string;
  saleId?: string;
  ticketCode?: string;
}

interface UnifiedCajaMovement {
  id: string;
  kind: 'abono' | 'ingreso' | 'retiro' | 'gasto';
  direction: 'in' | 'out';
  title: string;
  subtitle: string;
  amount: number;
  fecha: string;
  badge: string;
  methodLabel?: string;
}

export const HistorialView: React.FC<HistorialViewProps> = ({
  business,
  sales,
  products,
  entradas,
  mermas,
  cajaMovs,
  expenses,
  customers,
  onOpenSaleDetail,
  onPrintSale,
}) => {
  const [subTab, setSubTab] = useState<HistorialSubTab>('tickets');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | 'pagado' | 'pendiente'>('todos');
  const [txFilter, setTxFilter] = useState<TxTypeFilter>('todos');
  const [movFilter, setMovFilter] = useState<CajaTypeFilter>('todos');
  const [statusOpen, setStatusOpen] = useState(false);
  const statusRef = useRef<HTMLDivElement>(null);
  const [monthDate, setMonthDate] = useState(() => new Date());
  const [exactDate, setExactDate] = useState('');
  const [datePreset, setDatePreset] = useState<DateRangePreset | 'custom'>('mes');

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

  const earliestRecordDate = useMemo(
    () =>
      getEarliestDate([
        ...sales.map((s) => s.fecha),
        ...entradas.map((e) => e.fecha),
        ...mermas.map((m) => m.fecha),
        ...cajaMovs.map((m) => m.fecha),
        ...expenses.map((g) => g.fecha),
      ]),
    [sales, entradas, mermas, cajaMovs, expenses]
  );

  const handleSelectPreset = (preset: DateRangePreset) => {
    const now = new Date();
    setDatePreset(preset);
    if (preset === 'hoy') {
      setMonthDate(now);
      setExactDate(getLocalDateKey(now));
    } else if (preset === 'ayer') {
      const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      setMonthDate(yesterday);
      setExactDate(getLocalDateKey(yesterday));
    } else if (preset === 'semana') {
      setMonthDate(now);
      setExactDate('');
    } else if (preset === 'semana_pasada') {
      const b = getDateRangeBounds('semana_pasada', now);
      setMonthDate(b ? b.start : now);
      setExactDate('');
    } else if (preset === 'mes') {
      setMonthDate(now);
      setExactDate('');
    } else if (preset === 'mes_pasado') {
      setMonthDate(new Date(now.getFullYear(), now.getMonth() - 1, 1));
      setExactDate('');
    } else {
      setExactDate('');
    }
  };

  const handleManualMonthChange = (next: Date) => {
    setDatePreset('custom');
    setMonthDate(next);
  };

  const handleManualExactDateChange = (iso: string) => {
    if (!iso) {
      setExactDate('');
      setDatePreset('custom');
      return;
    }
    const todayKey = getLocalDateKey(new Date());
    setExactDate(iso);
    setDatePreset(iso === todayKey ? 'hoy' : 'custom');
  };

  const dateBounds = useMemo(() => {
    if (
      datePreset === 'hoy' ||
      datePreset === 'ayer' ||
      datePreset === 'semana' ||
      datePreset === 'semana_pasada'
    ) {
      return getDateRangeBounds(datePreset);
    }
    return null;
  }, [datePreset]);

  const matchesDateFilter = (fechaStr: string) => {
    if (datePreset === 'todos') return true;
    const d = new Date(fechaStr);
    if (Number.isNaN(d.getTime())) return false;
    if (dateBounds) {
      return d.getTime() >= dateBounds.start.getTime() && d.getTime() <= dateBounds.end.getTime();
    }
    if (exactDate) {
      return getLocalDateKey(d) === exactDate;
    }
    return d.getMonth() === monthDate.getMonth() && d.getFullYear() === monthDate.getFullYear();
  };

  const normalizedQuery = normalizeTxt(search.trim());

  const productById = useMemo(() => {
    const map = new Map<string, Product>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  const filteredSales = useMemo(() => {
    const q = normalizedQuery;
    return sales
      .filter((s) => {
        const isDebt = (s.pendiente || 0) > 0;
        if (statusFilter === 'pagado' && isDebt) return false;
        if (statusFilter === 'pendiente' && !isDebt) return false;

        const matchItem =
          q && (s.items || []).some((it) => normalizeTxt(it.nombre).includes(q));
        const matchSearch =
          !q ||
          normalizeTxt(s.cliente).includes(q) ||
          normalizeTxt(s.id).includes(q) ||
          normalizeTxt(getFormattedTicketCode(s)).includes(q) ||
          normalizeTxt(s.metodo).includes(q) ||
          normalizeTxt(s.mesa || '').includes(q) ||
          normalizeTxt(s.nota || '').includes(q) ||
          Boolean(matchItem);
        if (!matchSearch) return false;

        return matchesDateFilter(s.fecha);
      })
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
  }, [sales, normalizedQuery, statusFilter, datePreset, dateBounds, exactDate, monthDate]); // eslint-disable-line react-hooks/exhaustive-deps

  // Product Traceability / Kardex Transactions
  const allProductTransactionsPeriod = useMemo<ProductTransaction[]>(() => {
    const list: ProductTransaction[] = [];

    // 1. Entradas (+)
    entradas.forEach((ent) => {
      if (!matchesDateFilter(ent.fecha)) return;
      const qty = Number(ent.cantidad || 0);
      if (qty <= 0) return;
      const costUnit = Number(ent.costoUnitario ?? ent.costo ?? 0);
      list.push({
        id: `ent-${ent.id}`,
        kind: 'entrada',
        delta: qty,
        productId: ent.productoId,
        productName: ent.productoNombre || 'Producto',
        badge: 'Entrada',
        detail: `Lote nuevo · Costo ${formatCurrency(costUnit)} c/u`,
        location: ent.ubicacion,
        fecha: ent.fecha,
      });
    });

    // 2. Salidas por Venta (-)
    sales.forEach((s) => {
      if (!matchesDateFilter(s.fecha)) return;
      const ticketCode = getFormattedTicketCode(s);
      const clientName = s.cliente || 'Cliente General';

      (s.items || []).forEach((it, idx) => {
        const qtySold = Number(it.qty || 0);
        if (qtySold <= 0) return;

        // Combo components
        if (it.comboDeductions && it.comboDeductions.length > 0) {
          it.comboDeductions.forEach((cd, cIdx) => {
            const compQty = Number(cd.qtyPerCombo || 0) * qtySold;
            if (compQty <= 0) return;
            const compProd = productById.get(cd.productId);
            list.push({
              id: `sale-${s.id}-${idx}-c-${cIdx}`,
              kind: 'venta',
              delta: -compQty,
              productId: cd.productId,
              productName: compProd?.nombre || it.nombre,
              badge: 'Venta',
              detail: `${ticketCode} · ${clientName} (en ${it.nombre})`,
              fecha: s.fecha,
              saleId: s.id,
              ticketCode,
            });
          });
          return;
        }

        // Preparado with linked base option
        if (it.linkedOptionId) {
          const optProd = productById.get(it.linkedOptionId);
          list.push({
            id: `sale-${s.id}-${idx}-opt`,
            kind: 'venta',
            delta: -qtySold,
            productId: it.linkedOptionId,
            productName: optProd?.nombre || it.nombre,
            badge: 'Venta',
            detail: `${ticketCode} · ${clientName} (en ${it.nombre})`,
            fecha: s.fecha,
            saleId: s.id,
            ticketCode,
          });
          return;
        }

        // Skip custom free-entry items or pure unlimited items
        if (String(it.id).startsWith('custom-')) return;
        const catalogProd = productById.get(it.id);
        if (catalogProd && isItemUnlimited(catalogProd)) return;

        list.push({
          id: `sale-${s.id}-${idx}`,
          kind: 'venta',
          delta: -qtySold,
          productId: it.id,
          productName: catalogProd?.nombre || it.nombre,
          badge: 'Venta',
          detail: `${ticketCode} · ${clientName}`,
          fecha: s.fecha,
          saleId: s.id,
          ticketCode,
        });
      });
    });

    // 3. Mermas & Conteos físicos
    mermas.forEach((m) => {
      if (!matchesDateFilter(m.fecha)) return;
      const loss = Number(m.cantidadPerdida || 0);
      if (loss === 0) return;
      const isConteo = m.tipoAjuste === 'conteo';
      const delta = isConteo ? -loss : -Math.abs(loss);
      list.push({
        id: `merma-${m.id}`,
        kind: isConteo ? 'conteo' : 'merma',
        delta,
        productId: m.productoId,
        productName: m.productoNombre || 'Producto',
        badge: isConteo ? 'Conteo' : 'Merma',
        detail: m.motivo || (isConteo ? 'Ajuste físico' : 'Merma'),
        location: m.ubicacion,
        fecha: m.fecha,
      });
    });

    return list.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
  }, [entradas, sales, mermas, productById, datePreset, dateBounds, exactDate, monthDate]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredProductTransactions = useMemo(() => {
    const q = normalizedQuery;
    return allProductTransactionsPeriod.filter((tx) => {
      if (txFilter !== 'todos' && tx.kind !== txFilter) return false;
      if (!q) return true;
      return (
        normalizeTxt(tx.productName).includes(q) ||
        normalizeTxt(tx.detail).includes(q) ||
        normalizeTxt(tx.location || '').includes(q) ||
        normalizeTxt(tx.badge).includes(q) ||
        normalizeTxt(tx.ticketCode || '').includes(q)
      );
    });
  }, [allProductTransactionsPeriod, txFilter, normalizedQuery]);

  const txSummary = useMemo(() => {
    let entries = 0;
    let exits = 0;
    filteredProductTransactions.forEach((tx) => {
      if (tx.delta > 0) entries += tx.delta;
      else exits += Math.abs(tx.delta);
    });
    return { entries, exits, net: entries - exits };
  }, [filteredProductTransactions]);

  const abonosPeriodList = useMemo(() => {
    return cajaMovs
      .filter((m) => isAbonoMovimiento(m) && matchesDateFilter(m.fecha))
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
  }, [cajaMovs, datePreset, dateBounds, exactDate, monthDate]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredAbonos = useMemo(() => {
    const q = normalizedQuery;
    if (!q) return abonosPeriodList;
    return abonosPeriodList.filter((m) => {
      const custName = parseAbonoCustomerName(m);
      const methodLabel = m.metodo === 'Transferencia' ? 'spei transferencia' : m.metodo || 'efectivo';
      return (
        normalizeTxt(custName).includes(q) ||
        normalizeTxt(m.concepto).includes(q) ||
        normalizeTxt(methodLabel).includes(q)
      );
    });
  }, [abonosPeriodList, normalizedQuery]);

  const allCajaPeriod = useMemo<UnifiedCajaMovement[]>(() => {
    const list: UnifiedCajaMovement[] = [];
    cajaMovs.forEach((m) => {
      if (!matchesDateFilter(m.fecha)) return;
      const isAbono = isAbonoMovimiento(m);
      const methodTxt =
        m.metodo === 'Transferencia' ? 'SPEI' : m.metodo || 'Efectivo';
      if (isAbono) {
        const custName = parseAbonoCustomerName(m);
        const hasBalances =
          typeof m.saldoAnterior === 'number' && typeof m.saldoRestante === 'number';
        list.push({
          id: `mov-${m.id}`,
          kind: 'abono',
          direction: 'in',
          title: `Abono: ${custName}`,
          subtitle: hasBalances
            ? `Antes ${formatCurrency(m.saldoAnterior!)} -> Restante ${formatCurrency(m.saldoRestante!)}`
            : m.concepto,
          amount: Number(m.monto || 0),
          fecha: m.fecha,
          badge: 'Abono',
          methodLabel: methodTxt,
        });
      } else if (m.tipo === 'Ingreso') {
        list.push({
          id: `mov-${m.id}`,
          kind: 'ingreso',
          direction: 'in',
          title: m.concepto || 'Ingreso a caja',
          subtitle: `Entrada a caja (${methodTxt})`,
          amount: Number(m.monto || 0),
          fecha: m.fecha,
          badge: 'Ingreso',
          methodLabel: methodTxt,
        });
      } else {
        list.push({
          id: `mov-${m.id}`,
          kind: 'retiro',
          direction: 'out',
          title: m.concepto || 'Retiro de caja',
          subtitle: 'Salida de caja chica',
          amount: Number(m.monto || 0),
          fecha: m.fecha,
          badge: 'Retiro',
          methodLabel: methodTxt,
        });
      }
    });

    expenses.forEach((g) => {
      if (!matchesDateFilter(g.fecha)) return;
      list.push({
        id: `exp-${g.id}`,
        kind: 'gasto',
        direction: 'out',
        title: g.concepto || 'Gasto operativo',
        subtitle: g.categoria ? `Categoría: ${g.categoria}` : 'Gasto registrado',
        amount: Number(g.monto || 0),
        fecha: g.fecha,
        badge: g.categoria || 'Gasto',
      });
    });

    return list.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
  }, [cajaMovs, expenses, datePreset, dateBounds, exactDate, monthDate]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredCajaMovements = useMemo(() => {
    const q = normalizedQuery;
    return allCajaPeriod.filter((mv) => {
      if (movFilter !== 'todos' && mv.kind !== movFilter) return false;
      if (!q) return true;
      return (
        normalizeTxt(mv.title).includes(q) ||
        normalizeTxt(mv.subtitle).includes(q) ||
        normalizeTxt(mv.badge).includes(q) ||
        normalizeTxt(mv.methodLabel || '').includes(q)
      );
    });
  }, [allCajaPeriod, movFilter, normalizedQuery]);

  const totalFilteredSales = useMemo(
    () => filteredSales.reduce((acc, s) => acc + (s.total || 0), 0),
    [filteredSales]
  );

  const matchedProductUnits = useMemo(() => {
    if (!normalizedQuery) return 0;
    return filteredSales.reduce(
      (sum, s) =>
        sum +
        (s.items || []).reduce(
          (iSum, it) =>
            normalizeTxt(it.nombre).includes(normalizedQuery) ? iSum + Number(it.qty || 0) : iSum,
          0
        ),
      0
    );
  }, [filteredSales, normalizedQuery]);

  const totalFilteredAbonos = useMemo(
    () => filteredAbonos.reduce((acc, m) => acc + Number(m.monto || 0), 0),
    [filteredAbonos]
  );

  const movSummary = useMemo(() => {
    let entradasSum = 0;
    let salidasSum = 0;
    filteredCajaMovements.forEach((m) => {
      if (m.direction === 'in') entradasSum += m.amount;
      else salidasSum += m.amount;
    });
    return { entradas: entradasSum, salidas: salidasSum, neto: entradasSum - salidasSum };
  }, [filteredCajaMovements]);

  const customerByIdOrName = useMemo(() => {
    const byId = new Map<string, Customer>();
    const byName = new Map<string, Customer>();
    customers.forEach((c) => {
      byId.set(c.id, c);
      byName.set(normalizeTxt(c.nombre), c);
    });
    return { byId, byName };
  }, [customers]);

  const handleResendAbonoWhatsApp = (m: CajaMovimiento) => {
    const custName = parseAbonoCustomerName(m);
    const matchedCust =
      (m.clienteId ? customerByIdOrName.byId.get(m.clienteId) : undefined) ||
      customerByIdOrName.byName.get(normalizeTxt(custName));
    const msg = buildAbonoWhatsAppMessage({
      customerName: custName,
      business,
      paymentMethod: m.metodo || 'Efectivo',
      amountPaid: Number(m.monto || 0),
      previousDebt: Number(m.saldoAnterior ?? 0),
      newDebt: Number(m.saldoRestante ?? 0),
      fecha: m.fecha,
    });
    openWhatsAppUrl(msg, matchedCust?.telefono);
  };

  return (
    <section className="flex-1 space-y-4 overflow-y-auto p-3 sm:p-6">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-800 pb-3 lg:flex-row lg:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-white sm:text-xl">Historial</h2>
          {subTab === 'tickets' && (
            <p className="text-xs text-slate-400">
              {filteredSales.length} tickets ·{' '}
              {matchedProductUnits > 0 && (
                <>
                  <span className="font-mono font-bold text-indigo-300 tabular-nums">
                    {matchedProductUnits} pzs
                  </span>{' '}
                  ·{' '}
                </>
              )}
              <span className="font-mono font-bold text-emerald-400 tabular-nums">
                {formatCurrency(totalFilteredSales)}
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
          )}
          {subTab === 'transacciones' && (
            <p className="text-xs text-slate-400">
              {filteredProductTransactions.length} movimientos · Entradas{' '}
              <span className="font-mono font-bold text-emerald-400 tabular-nums">
                +{txSummary.entries}
              </span>{' '}
              · Salidas{' '}
              <span className="font-mono font-bold text-rose-400 tabular-nums">
                -{txSummary.exits}
              </span>
            </p>
          )}
          {subTab === 'abonos' && (
            <p className="text-xs text-slate-400">
              {filteredAbonos.length} abonos ·{' '}
              <span className="font-mono font-bold text-emerald-400 tabular-nums">
                +{formatCurrency(totalFilteredAbonos)}
              </span>
            </p>
          )}
          {subTab === 'caja' && (
            <p className="text-xs text-slate-400">
              {filteredCajaMovements.length} movimientos · Entradas{' '}
              <span className="font-mono font-bold text-emerald-400 tabular-nums">
                +{formatCurrency(movSummary.entradas)}
              </span>{' '}
              · Salidas{' '}
              <span className="font-mono font-bold text-rose-400 tabular-nums">
                -{formatCurrency(movSummary.salidas)}
              </span>
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder={
                subTab === 'tickets'
                  ? 'Producto, cliente, folio...'
                  : subTab === 'transacciones'
                    ? 'Producto, ticket, ubicación...'
                    : subTab === 'abonos'
                      ? 'Cliente o método...'
                      : 'Concepto, cliente, gasto...'
              }
              className="min-w-0 flex-1 sm:w-56 sm:flex-initial"
            />

            {subTab === 'tickets' && (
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
            )}
          </div>

          <DateMonthBar
            monthDate={monthDate}
            exactDate={exactDate}
            activePreset={datePreset}
            onSelectPreset={handleSelectPreset}
            minDate={earliestRecordDate}
            onChangeMonth={handleManualMonthChange}
            onChangeExactDate={handleManualExactDateChange}
            accent="indigo"
            className="self-start sm:self-auto"
          />
        </div>
      </div>

      {/* Mini Sub-Tabs */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-white/[0.07] bg-slate-900 p-1 text-xs">
          <button
            type="button"
            onClick={() => setSubTab('tickets')}
            className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3 font-bold whitespace-nowrap transition-colors ${
              subTab === 'tickets'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Receipt className="h-3.5 w-3.5" />
            <span>Tickets</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('transacciones')}
            className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3 font-bold whitespace-nowrap transition-colors ${
              subTab === 'transacciones'
                ? 'bg-cyan-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Transacciones</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('abonos')}
            className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3 font-bold whitespace-nowrap transition-colors ${
              subTab === 'abonos'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <HandCoins className="h-3.5 w-3.5" />
            <span>Abonos</span>
            {abonosPeriodList.length > 0 && (
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-extrabold ${
                  subTab === 'abonos'
                    ? 'bg-white/20 text-white'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {abonosPeriodList.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('caja')}
            className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3 font-bold whitespace-nowrap transition-colors ${
              subTab === 'caja'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Wallet className="h-3.5 w-3.5" />
            <span>Caja</span>
          </button>
        </div>

        {subTab === 'transacciones' && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {(
              [
                { id: 'todos', label: 'Todos' },
                { id: 'entrada', label: 'Entradas' },
                { id: 'venta', label: 'Ventas' },
                { id: 'merma', label: 'Mermas' },
                { id: 'conteo', label: 'Conteos' },
              ] as Array<{ id: TxTypeFilter; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTxFilter(opt.id)}
                className={`rounded-xl border px-2.5 py-1 font-bold transition-colors ${
                  txFilter === opt.id
                    ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                    : 'border-white/[0.07] bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {subTab === 'caja' && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {(
              [
                { id: 'todos', label: 'Todos' },
                { id: 'abono', label: 'Abonos' },
                { id: 'ingreso', label: 'Ingresos' },
                { id: 'retiro', label: 'Retiros' },
                { id: 'gasto', label: 'Gastos' },
              ] as Array<{ id: CajaTypeFilter; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMovFilter(opt.id)}
                className={`rounded-xl border px-2.5 py-1 font-bold transition-colors ${
                  movFilter === opt.id
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border-white/[0.07] bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TAB 1: TICKETS */}
      {subTab === 'tickets' && (
        <>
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
                  const matchedItems = normalizedQuery
                    ? (s.items || []).filter((it) =>
                        normalizeTxt(it.nombre).includes(normalizedQuery)
                      )
                    : [];
                  return (
                    <div
                      key={s.id}
                      className="surface-card flex items-center justify-between rounded-2xl border border-white/[0.07] bg-slate-900/90 p-3.5"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-indigo-400">
                            {getFormattedTicketCode(s)}
                          </span>
                          <span className="text-slate-600">·</span>
                          <span
                            className={
                              isDebt ? 'font-semibold text-rose-400' : 'font-semibold text-emerald-400'
                            }
                          >
                            {isDebt ? `Debe ${formatCurrency(s.pendiente)}` : 'Pagado'}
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
                        {matchedItems.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {matchedItems.map((it, idx) => (
                              <span
                                key={idx}
                                className="rounded-md border border-indigo-500/35 bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-bold text-indigo-200"
                              >
                                {it.qty}x {it.nombre}
                              </span>
                            ))}
                          </div>
                        )}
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
                      const matchedItems = normalizedQuery
                        ? (s.items || []).filter((it) =>
                            normalizeTxt(it.nombre).includes(normalizedQuery)
                          )
                        : [];
                      return (
                        <tr key={s.id} className="hover:bg-slate-800/40">
                          <td className="p-3">
                            <span className="block font-mono text-xs font-bold text-indigo-400">
                              {getFormattedTicketCode(s)}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {dt.toLocaleDateString('es-MX')}{' '}
                              {dt.toLocaleTimeString('es-MX', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </td>
                          <td className="p-3 font-medium text-white">
                            <div>
                              {s.cliente || 'Cliente General'}
                              {business === 'drinks' && s.mesa && (
                                <span className="ml-2 text-xs text-amber-400">· {s.mesa}</span>
                              )}
                            </div>
                            {matchedItems.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {matchedItems.map((it, idx) => (
                                  <span
                                    key={idx}
                                    className="rounded-md border border-indigo-500/35 bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-bold text-indigo-200"
                                  >
                                    {it.qty}x {it.nombre}
                                  </span>
                                ))}
                              </div>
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
        </>
      )}

      {/* TAB 2: TRANSACCIONES (PRODUCT KARDEX) */}
      {subTab === 'transacciones' && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-white/[0.07] bg-slate-900/90 p-3">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Entradas
              </span>
              <span className="font-mono text-sm font-extrabold text-emerald-400 tabular-nums sm:text-base">
                +{txSummary.entries} pzs
              </span>
            </div>
            <div className="rounded-2xl border border-white/[0.07] bg-slate-900/90 p-3">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Salidas
              </span>
              <span className="font-mono text-sm font-extrabold text-rose-400 tabular-nums sm:text-base">
                -{txSummary.exits} pzs
              </span>
            </div>
            <div className="rounded-2xl border border-white/[0.07] bg-slate-900/90 p-3">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Balance
              </span>
              <span
                className={`font-mono text-sm font-extrabold tabular-nums sm:text-base ${
                  txSummary.net >= 0 ? 'text-cyan-300' : 'text-amber-400'
                }`}
              >
                {txSummary.net >= 0 ? `+${txSummary.net}` : txSummary.net} pzs
              </span>
            </div>
          </div>

          {filteredProductTransactions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 py-12 text-center text-sm text-slate-500">
              No hay movimientos de productos en este período.
            </div>
          ) : (
            <div className="space-y-2">
              {filteredProductTransactions.map((tx) => {
                const dt = new Date(tx.fecha);
                const isIn = tx.delta > 0;
                const badgeClass =
                  tx.kind === 'entrada'
                    ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                    : tx.kind === 'venta'
                      ? 'border-indigo-500/35 bg-indigo-500/15 text-indigo-300'
                      : tx.kind === 'merma'
                        ? 'border-rose-500/35 bg-rose-500/15 text-rose-300'
                        : 'border-cyan-500/35 bg-cyan-500/15 text-cyan-300';
                return (
                  <div
                    key={tx.id}
                    className="surface-card flex items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-slate-900/90 p-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                          isIn
                            ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
                            : 'border-rose-500/30 bg-rose-500/15 text-rose-400'
                        }`}
                      >
                        {isIn ? (
                          <PackagePlus className="h-4 w-4" />
                        ) : (
                          <PackageMinus className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${badgeClass}`}
                          >
                            {tx.badge}
                          </span>
                          {tx.location && (
                            <span className="rounded-md border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                              {tx.location}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs font-bold text-white sm:text-sm">
                          {tx.productName}
                        </p>
                        <p className="truncate text-[11px] text-slate-400">
                          {dt.toLocaleDateString('es-MX')}{' '}
                          {dt.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}{' '}
                          · {tx.detail}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`font-mono text-sm font-extrabold tabular-nums sm:text-base ${
                          isIn ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {tx.delta > 0 ? `+${tx.delta}` : tx.delta} pzs
                      </span>
                      {tx.saleId && (
                        <button
                          type="button"
                          onClick={() => onOpenSaleDetail(tx.saleId!)}
                          title="Abrir ticket"
                          aria-label="Abrir ticket"
                          className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-800 text-indigo-300 hover:bg-slate-700"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 3: ABONOS */}
      {subTab === 'abonos' && (
        <>
          {filteredAbonos.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 py-12 text-center text-sm text-slate-500">
              No hay abonos registrados en este período.
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="space-y-2.5 md:hidden">
                {filteredAbonos.map((m) => {
                  const dt = new Date(m.fecha);
                  const custName = parseAbonoCustomerName(m);
                  const methodLabel =
                    m.metodo === 'Transferencia' ? 'SPEI' : m.metodo || 'Efectivo';
                  const hasBalances =
                    typeof m.saldoAnterior === 'number' && typeof m.saldoRestante === 'number';
                  const cleared = hasBalances && m.saldoRestante! <= 0.009;
                  return (
                    <div
                      key={m.id}
                      className="surface-card space-y-2.5 rounded-2xl border border-white/[0.07] bg-slate-900/90 p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-white">{custName}</p>
                          <p className="text-[11px] text-slate-400">
                            {dt.toLocaleDateString('es-MX')}{' '}
                            {dt.toLocaleTimeString('es-MX', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}{' '}
                            · <span className="font-semibold text-indigo-300">{methodLabel}</span>
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-base font-extrabold text-emerald-400 tabular-nums">
                          +{formatCurrency(m.monto)}
                        </span>
                      </div>

                      {hasBalances ? (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/90 px-3 py-2 text-xs">
                          <div>
                            <span className="block text-[10px] text-slate-500">Debía antes</span>
                            <span className="font-mono font-semibold text-slate-300 tabular-nums">
                              {formatCurrency(m.saldoAnterior!)}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="block text-[10px] text-slate-500">Quedó a deber</span>
                            <span
                              className={`font-mono font-bold tabular-nums ${
                                cleared ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {cleared ? '$0.00 (Liquidado)' : formatCurrency(m.saldoRestante!)}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[11px] italic text-slate-500">
                          Registro previo sin desglose de saldo anterior/después
                        </p>
                      )}

                      {hasBalances && (
                        <button
                          type="button"
                          onClick={() => handleResendAbonoWhatsApp(m)}
                          className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>Enviar Comprobante por WhatsApp</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="surface-card hidden overflow-x-auto rounded-2xl border border-white/[0.07] bg-slate-900/90 md:block">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-slate-800 bg-slate-950/60 text-xs text-slate-400">
                    <tr>
                      <th className="p-3">Fecha</th>
                      <th className="p-3">Cliente</th>
                      <th className="p-3">Método</th>
                      <th className="p-3 text-right">Antes</th>
                      <th className="p-3 text-right">Abonó</th>
                      <th className="p-3 text-right">Después</th>
                      <th className="p-3 text-center">WhatsApp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-200">
                    {filteredAbonos.map((m) => {
                      const dt = new Date(m.fecha);
                      const custName = parseAbonoCustomerName(m);
                      const methodLabel =
                        m.metodo === 'Transferencia' ? 'SPEI' : m.metodo || 'Efectivo';
                      const hasBalances =
                        typeof m.saldoAnterior === 'number' &&
                        typeof m.saldoRestante === 'number';
                      const cleared = hasBalances && m.saldoRestante! <= 0.009;
                      return (
                        <tr key={m.id} className="hover:bg-slate-800/40">
                          <td className="p-3 text-xs text-slate-400">
                            <span className="block font-medium text-slate-200">
                              {dt.toLocaleDateString('es-MX')}
                            </span>
                            <span className="text-[11px]">
                              {dt.toLocaleTimeString('es-MX', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </td>
                          <td className="p-3 font-semibold text-white">{custName}</td>
                          <td className="p-3 text-xs text-indigo-300">{methodLabel}</td>
                          <td className="p-3 text-right font-mono text-slate-300 tabular-nums">
                            {hasBalances ? formatCurrency(m.saldoAnterior!) : '—'}
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-emerald-400 tabular-nums">
                            +{formatCurrency(m.monto)}
                          </td>
                          <td
                            className={`p-3 text-right font-mono font-bold tabular-nums ${
                              hasBalances
                                ? cleared
                                  ? 'text-emerald-400'
                                  : 'text-rose-400'
                                : 'text-slate-500'
                            }`}
                          >
                            {hasBalances
                              ? cleared
                                ? '$0.00 (Liquidado)'
                                : formatCurrency(m.saldoRestante!)
                              : '—'}
                          </td>
                          <td className="p-3 text-center">
                            {hasBalances ? (
                              <button
                                type="button"
                                onClick={() => handleResendAbonoWhatsApp(m)}
                                title="Enviar comprobante por WhatsApp"
                                aria-label="Enviar comprobante por WhatsApp"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                              >
                                <MessageCircle className="h-4 w-4" />
                              </button>
                            ) : (
                              <span className="text-xs text-slate-600">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      {/* TAB 4: CAJA Y GASTOS */}
      {subTab === 'caja' && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-white/[0.07] bg-slate-900/90 p-3">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Entradas
              </span>
              <span className="font-mono text-sm font-extrabold text-emerald-400 tabular-nums sm:text-base">
                +{formatCurrency(movSummary.entradas)}
              </span>
            </div>
            <div className="rounded-2xl border border-white/[0.07] bg-slate-900/90 p-3">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Salidas
              </span>
              <span className="font-mono text-sm font-extrabold text-rose-400 tabular-nums sm:text-base">
                -{formatCurrency(movSummary.salidas)}
              </span>
            </div>
            <div className="rounded-2xl border border-white/[0.07] bg-slate-900/90 p-3">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Neto
              </span>
              <span
                className={`font-mono text-sm font-extrabold tabular-nums sm:text-base ${
                  movSummary.neto >= 0 ? 'text-indigo-300' : 'text-rose-400'
                }`}
              >
                {formatCurrency(movSummary.neto)}
              </span>
            </div>
          </div>

          {filteredCajaMovements.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 py-12 text-center text-sm text-slate-500">
              No hay movimientos ni gastos en este período.
            </div>
          ) : (
            <div className="space-y-2">
              {filteredCajaMovements.map((mv) => {
                const dt = new Date(mv.fecha);
                const isIn = mv.direction === 'in';
                const badgeClass =
                  mv.kind === 'abono'
                    ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                    : mv.kind === 'ingreso'
                      ? 'border-cyan-500/35 bg-cyan-500/15 text-cyan-300'
                      : mv.kind === 'retiro'
                        ? 'border-amber-500/35 bg-amber-500/15 text-amber-300'
                        : 'border-rose-500/35 bg-rose-500/15 text-rose-300';
                return (
                  <div
                    key={mv.id}
                    className="surface-card flex items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-slate-900/90 p-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                          isIn
                            ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
                            : 'border-rose-500/30 bg-rose-500/15 text-rose-400'
                        }`}
                      >
                        {isIn ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${badgeClass}`}
                          >
                            {mv.badge}
                          </span>
                          {mv.methodLabel && (
                            <span className="text-[10px] font-semibold text-indigo-300">
                              · {mv.methodLabel}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs font-bold text-white sm:text-sm">
                          {mv.title}
                        </p>
                        <p className="truncate text-[11px] text-slate-400">
                          {dt.toLocaleDateString('es-MX')}{' '}
                          {dt.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}{' '}
                          · {mv.subtitle}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 font-mono text-sm font-extrabold tabular-nums sm:text-base ${
                        isIn ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {isIn ? '+' : '-'}
                      {formatCurrency(mv.amount)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
};
