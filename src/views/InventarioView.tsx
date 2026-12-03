import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Download,
  Infinity as InfinityIcon,
  MapPin,
  Package,
  Pencil,
  Plus,
  Tags,
  Trash2,
} from 'lucide-react';
import type {
  BusinessId,
  Entrada,
  Expense,
  InvSubTab,
  Merma,
  Product,
} from '../types/pos';
import { EXPENSE_CATEGORIES } from '../types/pos';
import {
  computePepsDeduction,
  exportInventoryCSV,
  formatCurrency,
  formatQtyLabel,
  getCostPrice,
  getEarliestDate,
  getEffectiveStock,
  getLocalDateKey,
  getProductLocationBreakdown,
  getSalePrice,
  isItemCombo,
  isItemPrepared,
  isItemUnlimited,
  normalizeTxt,
  parseFlexibleDate,
} from '../utils/posHelpers';
import { ActionMenu } from '../components/ActionMenu';
import { DateMonthBar } from '../components/DateMonthBar';
import { ProductAutocomplete } from '../components/ProductAutocomplete';
import { SearchBar } from '../components/SearchBar';
import { useStickyOffset } from '../hooks/useStickyOffset';

interface InventarioViewProps {
  business: BusinessId;
  activeSubTab: InvSubTab;
  onChangeSubTab: (sub: InvSubTab) => void;
  lowStockFilter: boolean;
  onToggleLowStockFilter: (v: boolean) => void;
  products: Product[];
  categories: string[];
  storageLocations: string[];
  entradas: Entrada[];
  mermas: Merma[];
  expenses: Expense[];
  onOpenManageCategories: () => void;
  onOpenManageLocations: () => void;
  onOpenTransferStock: (product?: Product) => void;
  onOpenProductModal: (productId?: string) => void;
  onDeleteProduct?: (productId: string) => void;
  onSaveLoteExisting: (params: {
    productId: string;
    qty: number;
    cost: number;
    ubicacion: string;
  }) => Promise<boolean>;
  onSaveLoteNewProduct: (params: {
    nombre: string;
    codigo: string;
    categoria: string;
    qty: number;
    stockMinimo: number;
    cost: number;
    price: number;
    isUnlimited: boolean;
    isPrepared: boolean;
    allowedOptionIds: string[];
    ubicacion: string;
  }) => Promise<boolean>;
  onOpenEditEntrada: (entrada: Entrada) => void;
  onSaveMerma: (params: {
    product: Product;
    mode: 'merma' | 'conteo';
    qtyOrStock: number;
    motivo: string;
    ubicacion?: string;
  }) => Promise<boolean>;
  onOpenExpenseModal: (expense?: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
}

const MERMA_REASONS = ['Caducado', 'Dañado / Roto', 'Derrame', 'Extravío'];

export const InventarioView: React.FC<InventarioViewProps> = ({
  business,
  activeSubTab,
  onChangeSubTab,
  lowStockFilter,
  onToggleLowStockFilter,
  products,
  categories,
  storageLocations,
  entradas,
  mermas,
  expenses,
  onOpenManageCategories,
  onOpenManageLocations,
  onOpenTransferStock,
  onOpenProductModal,
  onDeleteProduct,
  onSaveLoteExisting,
  onSaveLoteNewProduct,
  onOpenEditEntrada,
  onSaveMerma,
  onOpenExpenseModal,
  onDeleteExpense,
}) => {
  // Productos tab filters
  const [prodSearch, setProdSearch] = useState('');
  const [prodCatFilter, setProdCatFilter] = useState('Todas');
  const [prodLocFilter, setProdLocFilter] = useState('Todas');
  const { stickyRef, stickyHeight } = useStickyOffset([activeSubTab]);

  useEffect(() => {
    if (
      prodCatFilter !== 'Todas' &&
      !categories.some((c) => normalizeTxt(c) === normalizeTxt(prodCatFilter))
    ) {
      setProdCatFilter('Todas');
    }
  }, [prodCatFilter, categories]);

  // Entradas form & filters
  const [isNewProdMode, setIsNewProdMode] = useState(false);
  const [loteProduct, setLoteProduct] = useState<Product | null>(null);
  const [loteQty, setLoteQty] = useState('');
  const [loteCost, setLoteCost] = useState('');
  const [loteLocation, setLoteLocation] = useState(storageLocations[0] || '');
  const [newName, setNewName] = useState('');
  const [newBarcode, setNewBarcode] = useState('');
  const [newCat, setNewCat] = useState(categories[0] || 'General');
  const [newQty, setNewQty] = useState('');
  const [newMin, setNewMin] = useState('5');
  const [newCost, setNewCost] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newUnlimited, setNewUnlimited] = useState(false);
  const [newPrepared, setNewPrepared] = useState(false);
  const [newAllowedIds, setNewAllowedIds] = useState<string[]>([]);
  const [savingLote, setSavingLote] = useState(false);
  const [loteFormError, setLoteFormError] = useState('');

  const [entradasSearch, setEntradasSearch] = useState('');
  const [entradasMonth, setEntradasMonth] = useState(() => new Date());
  const [entradasDate, setEntradasDate] = useState('');

  // Mermas form & filters
  const [mermaProduct, setMermaProduct] = useState<Product | null>(null);
  const [mermaMode, setMermaMode] = useState<'merma' | 'conteo'>('merma');
  const [mermaQtyInput, setMermaQtyInput] = useState('');
  const [mermaReason, setMermaReason] = useState('');
  const [mermaLocation, setMermaLocation] = useState(storageLocations[0] || '');
  const [savingMerma, setSavingMerma] = useState(false);

  const [mermasSearch, setMermasSearch] = useState('');
  const [mermasMonth, setMermasMonth] = useState(() => new Date());
  const [mermasDate, setMermasDate] = useState('');

  // Gastos filters
  const [gastosSearch, setGastosSearch] = useState('');
  const [gastosCatFilter, setGastosCatFilter] = useState('Todas');
  const [gastosMonth, setGastosMonth] = useState(() => new Date());
  const [gastosDate, setGastosDate] = useState('');

  // Location Stock Totals across physical products
  const locationTotals = useMemo(() => {
    const counts: Record<string, number> = {};
    storageLocations.forEach((loc) => {
      counts[loc] = 0;
    });
    let unassignedTotal = 0;
    let totalPieces = 0;

    products.forEach((p) => {
      if (p.isRecipe || isItemCombo(p) || isItemUnlimited(p)) return;
      totalPieces += Math.max(0, Number(p.stockTotal || 0));
      const bd = getProductLocationBreakdown(p, storageLocations);
      storageLocations.forEach((loc) => {
        counts[loc] = (counts[loc] || 0) + (bd.byLocation[loc] || 0);
      });
      unassignedTotal += bd.unassigned;
    });

    return { counts, unassignedTotal, totalPieces };
  }, [products, storageLocations]);

  // Filtered Productos
  const filteredProducts = useMemo(() => {
    const q = normalizeTxt(prodSearch.trim());
    return products
      .filter((p) => {
        const matchSearch =
          !q || normalizeTxt(p.nombre).includes(q) || normalizeTxt(p.codigo).includes(q);
        const matchCat =
          prodCatFilter === 'Todas' ||
          normalizeTxt(p.categoria) === normalizeTxt(prodCatFilter);
        const isLow =
          !p.isRecipe &&
          !isItemCombo(p) &&
          !isItemUnlimited(p) &&
          Number(p.stockTotal || 0) <= Number(p.stockMinimo || 5);
        const matchLow = !lowStockFilter || isLow;

        let matchLoc = true;
        if (prodLocFilter !== 'Todas') {
          if (p.isRecipe || isItemCombo(p) || isItemUnlimited(p)) {
            matchLoc = false;
          } else {
            const bd = getProductLocationBreakdown(p, storageLocations);
            matchLoc =
              prodLocFilter === '__unassigned__'
                ? bd.unassigned > 0
                : (bd.byLocation[prodLocFilter] || 0) > 0;
          }
        }
        return matchSearch && matchCat && matchLow && matchLoc;
      })
      .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  }, [products, prodSearch, prodCatFilter, lowStockFilter, prodLocFilter, storageLocations]);

  const firstEntradaDate = useMemo(
    () => getEarliestDate(entradas.map((e) => e.fecha)),
    [entradas]
  );
  const firstMermaDate = useMemo(
    () => getEarliestDate(mermas.map((m) => m.fecha)),
    [mermas]
  );
  const firstGastoDate = useMemo(
    () => getEarliestDate(expenses.map((g) => g.fecha)),
    [expenses]
  );

  // Filtered Entradas
  const filteredEntradas = useMemo(() => {
    const q = normalizeTxt(entradasSearch.trim());
    return entradas
      .filter((e) => {
        const dt = new Date(e.fecha);
        const matchDate = entradasDate
          ? getLocalDateKey(dt) === entradasDate
          : dt.getMonth() === entradasMonth.getMonth() &&
            dt.getFullYear() === entradasMonth.getFullYear();
        if (!matchDate) return false;
        if (!q) return true;
        return (
          normalizeTxt(e.productoNombre).includes(q) ||
          dt.toLocaleDateString('es-MX').includes(entradasSearch.trim())
        );
      })
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
  }, [entradas, entradasSearch, entradasDate, entradasMonth]);

  const entradasTotals = useMemo(() => {
    return filteredEntradas.reduce(
      (acc, e) => {
        const qty = Number(e.cantidad || 0);
        const cost = Number(e.costoUnitario ?? e.costo ?? 0);
        const inv = Number(e.inversionTotal || 0) || qty * cost;
        return { qty: acc.qty + qty, inv: acc.inv + inv };
      },
      { qty: 0, inv: 0 }
    );
  }, [filteredEntradas]);

  const entradasByDay = useMemo(() => {
    const groups: Array<{
      dateKey: string;
      dateLabel: string;
      items: Entrada[];
      dayQty: number;
      dayInv: number;
    }> = [];
    const map: Record<string, (typeof groups)[number]> = {};

    filteredEntradas.forEach((e) => {
      const dateKey = getLocalDateKey(e.fecha) || 'sin-fecha';
      if (!map[dateKey]) {
        const dt = new Date(e.fecha);
        const dateLabel = Number.isNaN(dt.getTime())
          ? dateKey
          : dt.toLocaleDateString('es-MX', {
              weekday: 'short',
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            });
        const grp = { dateKey, dateLabel, items: [], dayQty: 0, dayInv: 0 };
        map[dateKey] = grp;
        groups.push(grp);
      }
      const cant = Number(e.cantidad || 0);
      const cost = Number(e.costoUnitario ?? e.costo ?? 0);
      const inv = Number(e.inversionTotal || 0) || cant * cost;
      map[dateKey].items.push(e);
      map[dateKey].dayQty += cant;
      map[dateKey].dayInv += inv;
    });
    return groups;
  }, [filteredEntradas]);

  // Preview PEPS loss in Mermas
  const mermaLossQty = useMemo(() => {
    if (!mermaProduct) return 0;
    const val = parseInt(mermaQtyInput, 10);
    if (Number.isNaN(val)) return 0;
    if (mermaMode === 'merma') return Math.max(0, val);
    return Number(mermaProduct.stockTotal || 0) - Math.max(0, val);
  }, [mermaProduct, mermaMode, mermaQtyInput]);

  const mermaPreviewCost = useMemo(() => {
    if (!mermaProduct || mermaLossQty <= 0) return 0;
    return computePepsDeduction(mermaProduct, mermaLossQty, entradas).totalCost;
  }, [mermaProduct, mermaLossQty, entradas]);

  // Filtered Mermas
  const filteredMermas = useMemo(() => {
    const q = normalizeTxt(mermasSearch.trim());
    return mermas
      .filter((m) => {
        const dt = new Date(m.fecha);
        const matchDate = mermasDate
          ? getLocalDateKey(dt) === mermasDate
          : dt.getMonth() === mermasMonth.getMonth() &&
            dt.getFullYear() === mermasMonth.getFullYear();
        if (!matchDate) return false;
        if (!q) return true;
        return (
          normalizeTxt(m.productoNombre).includes(q) ||
          normalizeTxt(m.motivo).includes(q)
        );
      })
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
  }, [mermas, mermasSearch, mermasDate, mermasMonth]);

  const mermasTotals = useMemo(
    () =>
      filteredMermas.reduce(
        (acc, m) => ({
          qty: acc.qty + Number(m.cantidadPerdida || 0),
          cost: acc.cost + Number(m.costoTotalPerdida || 0),
        }),
        { qty: 0, cost: 0 }
      ),
    [filteredMermas]
  );

  const mermasByDay = useMemo(() => {
    const groups: Array<{
      dateKey: string;
      dateLabel: string;
      items: Merma[];
      dayQty: number;
      dayCost: number;
    }> = [];
    const map: Record<string, (typeof groups)[number]> = {};

    filteredMermas.forEach((m) => {
      const dateKey = getLocalDateKey(m.fecha) || 'sin-fecha';
      if (!map[dateKey]) {
        const dt = new Date(m.fecha);
        const dateLabel = Number.isNaN(dt.getTime())
          ? dateKey
          : dt.toLocaleDateString('es-MX', {
              weekday: 'short',
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            });
        const grp = { dateKey, dateLabel, items: [], dayQty: 0, dayCost: 0 };
        map[dateKey] = grp;
        groups.push(grp);
      }
      map[dateKey].items.push(m);
      map[dateKey].dayQty += Number(m.cantidadPerdida || 0);
      map[dateKey].dayCost += Number(m.costoTotalPerdida || 0);
    });
    return groups;
  }, [filteredMermas]);

  // Filtered Gastos
  const filteredExpenses = useMemo(() => {
    const q = normalizeTxt(gastosSearch.trim());
    return expenses
      .filter((g) => {
        const dt = parseFlexibleDate(g.fecha);
        if (!dt) return false;
        const matchDate = gastosDate
          ? getLocalDateKey(dt) === gastosDate
          : dt.getMonth() === gastosMonth.getMonth() &&
            dt.getFullYear() === gastosMonth.getFullYear();
        if (!matchDate) return false;

        const cat = g.categoria || 'Otros';
        const matchCat =
          gastosCatFilter === 'Todas' ||
          normalizeTxt(cat) === normalizeTxt(gastosCatFilter);
        if (!matchCat) return false;

        if (!q) return true;
        const qtyTxt =
          g.cantidad && g.cantidad > 0
            ? `${formatQtyLabel(g.cantidad)} ${g.unidad || 'pz'}`
            : '';
        return (
          normalizeTxt(g.concepto).includes(q) ||
          normalizeTxt(cat).includes(q) ||
          normalizeTxt(qtyTxt).includes(q)
        );
      })
      .sort(
        (a, b) =>
          (parseFlexibleDate(b.fecha)?.getTime() || 0) -
          (parseFlexibleDate(a.fecha)?.getTime() || 0)
      );
  }, [expenses, gastosSearch, gastosCatFilter, gastosDate, gastosMonth]);

  const totalExpenses = useMemo(
    () => filteredExpenses.reduce((acc, g) => acc + Number(g.monto || 0), 0),
    [filteredExpenses]
  );

  const expensesByDay = useMemo(() => {
    const groups: Array<{
      dateKey: string;
      dateLabel: string;
      items: Expense[];
      dayTotal: number;
    }> = [];
    const map: Record<string, (typeof groups)[number]> = {};

    filteredExpenses.forEach((g) => {
      const dateKey = getLocalDateKey(g.fecha) || 'sin-fecha';
      if (!map[dateKey]) {
        const dt = parseFlexibleDate(g.fecha);
        const dateLabel = !dt
          ? dateKey
          : dt.toLocaleDateString('es-MX', {
              weekday: 'short',
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            });
        const grp = { dateKey, dateLabel, items: [], dayTotal: 0 };
        map[dateKey] = grp;
        groups.push(grp);
      }
      map[dateKey].items.push(g);
      map[dateKey].dayTotal += Number(g.monto || 0);
    });
    return groups;
  }, [filteredExpenses]);

  const resetLoteForm = () => {
    setLoteProduct(null);
    setLoteQty('');
    setLoteCost('');
    setNewName('');
    setNewBarcode('');
    setNewCat(categories[0] || 'General');
    setNewQty('');
    setNewMin('5');
    setNewCost('');
    setNewPrice('');
    setNewUnlimited(false);
    setNewPrepared(false);
    setNewAllowedIds([]);
  };

  const handleSubmitLote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingLote) return;
    setLoteFormError('');

    if (isNewProdMode) {
      if (!newName.trim() || !(parseFloat(newPrice || '0') > 0)) {
        setLoteFormError('Ingresa el nombre del producto y un precio de venta mayor a $0.');
        return;
      }
    } else {
      if (!loteProduct) {
        setLoteFormError('Selecciona un producto de la lista desplegable primero.');
        return;
      }
      if (!(parseInt(loteQty || '0', 10) > 0)) {
        setLoteFormError('Ingresa una cantidad de piezas mayor a 0.');
        return;
      }
    }

    const targetLoc = loteLocation || storageLocations[0] || 'Principal';
    setSavingLote(true);
    try {
      let ok = false;
      if (isNewProdMode) {
        ok = await onSaveLoteNewProduct({
          nombre: newName.trim(),
          codigo: newBarcode.trim(),
          categoria: newCat || categories[0] || 'General',
          qty: newUnlimited ? 999999 : parseInt(newQty || '0', 10),
          stockMinimo: newUnlimited ? 5 : parseInt(newMin || '5', 10),
          cost: parseFloat(newCost || '0'),
          price: parseFloat(newPrice || '0'),
          isUnlimited: newUnlimited,
          isPrepared: newPrepared,
          allowedOptionIds: newPrepared ? newAllowedIds : [],
          ubicacion: targetLoc,
        });
      } else if (loteProduct) {
        ok = await onSaveLoteExisting({
          productId: loteProduct.id,
          qty: parseInt(loteQty || '0', 10),
          cost: parseFloat(loteCost || '0'),
          ubicacion: targetLoc,
        });
      }
      if (ok) resetLoteForm();
    } finally {
      setSavingLote(false);
    }
  };

  const handleSubmitMerma = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mermaProduct || savingMerma) return;
    setSavingMerma(true);
    try {
      const ok = await onSaveMerma({
        product: mermaProduct,
        mode: mermaMode,
        qtyOrStock: parseInt(mermaQtyInput || '0', 10),
        motivo: mermaReason.trim(),
        ubicacion: mermaLocation || storageLocations[0],
      });
      if (ok) {
        setMermaProduct(null);
        setMermaQtyInput('');
        setMermaReason('');
      }
    } finally {
      setSavingMerma(false);
    }
  };

  const baseProductsForPrepared = useMemo(
    () => products.filter((p) => !p.isRecipe && !isItemPrepared(p) && !isItemCombo(p)),
    [products]
  );

  const subTabs: Array<{ id: InvSubTab; label: string }> = [
    { id: 'prodList', label: 'Productos' },
    { id: 'lotes', label: 'Entradas' },
    { id: 'ajustes', label: 'Mermas' },
    { id: 'gastos', label: 'Gastos' },
  ];

  return (
    <section className="flex-1 space-y-4 overflow-y-auto p-3 sm:p-6">
      {/* Scrollable Page Title & Secondary Tools */}
      <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-indigo-500/25 bg-indigo-600/15 text-indigo-400">
            <Package className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
              Inventarios
            </h2>
            <p className="text-xs text-slate-400">
              {products.length} {products.length === 1 ? 'producto' : 'productos'} ·{' '}
              <span className="font-mono font-bold text-indigo-400 tabular-nums">
                {locationTotals.totalPieces}
              </span>{' '}
              pzs en sistema
            </p>
          </div>
        </div>

        {activeSubTab === 'prodList' && (
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onOpenManageLocations}
              className="nexus-header-chip flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-slate-900/90 px-3 text-xs font-semibold text-cyan-300 transition-colors hover:border-cyan-400/40 hover:bg-slate-800/80 whitespace-nowrap sm:h-10"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Ubicaciones</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenTransferStock()}
              className="nexus-header-chip flex h-9 items-center gap-1.5 rounded-xl border border-cyan-500/25 bg-cyan-500/[0.08] px-3 text-xs font-semibold text-cyan-200 transition-colors hover:border-cyan-400/45 hover:bg-cyan-500/[0.14] whitespace-nowrap sm:h-10"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>Mover</span>
            </button>
            <button
              type="button"
              onClick={onOpenManageCategories}
              className="nexus-header-chip flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-slate-900/90 px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-indigo-400/40 hover:bg-slate-800/80 whitespace-nowrap sm:h-10"
            >
              <Tags className="h-3.5 w-3.5 text-indigo-400" />
              <span>Categorías</span>
            </button>
            <button
              type="button"
              onClick={() => exportInventoryCSV(products, business)}
              className="nexus-header-chip flex h-9 items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.08] px-3 text-xs font-semibold text-emerald-300 transition-colors hover:border-emerald-400/45 hover:bg-emerald-500/[0.14] whitespace-nowrap sm:h-10"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </button>
          </div>
        )}

        {activeSubTab === 'gastos' && (
          <div className="text-xs text-slate-400">
            Total del período:{' '}
            <span className="font-mono text-sm font-bold text-rose-400 tabular-nums">
              {formatCurrency(totalExpenses)}
            </span>
          </div>
        )}
      </div>

      {/* Sticky Indispensable Navigation & Search Bar */}
      <div
        ref={stickyRef}
        className="nexus-sticky-bar sticky top-0 z-20 -mx-3 flex flex-col gap-2 px-3 py-2.5 sm:-mx-6 sm:px-6 xl:flex-row xl:items-center xl:justify-between"
      >
        <div className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto rounded-xl border border-white/[0.08] bg-slate-900/90 p-1">
          {subTabs.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => onChangeSubTab(st.id)}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-all whitespace-nowrap sm:px-3.5 ${
                activeSubTab === st.id
                  ? 'btn-premium-indigo font-bold text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        {activeSubTab === 'prodList' && (
          <div className="flex flex-1 items-center gap-1.5 sm:gap-2 xl:justify-end">
            <SearchBar
              value={prodSearch}
              onChange={setProdSearch}
              placeholder="Buscar producto o código..."
              className="min-w-0 flex-1 sm:max-w-xs"
            />
            <select
              value={prodCatFilter}
              onChange={(e) => setProdCatFilter(e.target.value)}
              className="hidden h-10 rounded-xl border border-white/[0.08] bg-slate-900/90 px-3 text-xs font-semibold text-slate-200 transition-colors focus:border-indigo-500 focus:outline-none sm:block sm:h-11"
            >
              <option value="Todas">Cat: Todas</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onToggleLowStockFilter(!lowStockFilter)}
              className={`flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap sm:h-11 sm:px-3.5 ${
                lowStockFilter
                  ? 'border-rose-500 bg-rose-600 text-white shadow-sm'
                  : 'border-rose-500/25 bg-slate-900/90 text-rose-400 hover:border-rose-500/45 hover:bg-rose-500/10'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">A Surtir</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenProductModal()}
              className="btn-premium-indigo flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold text-white whitespace-nowrap sm:h-11 sm:px-4"
            >
              <Plus className="h-4 w-4" />
              <span>Producto</span>
            </button>
          </div>
        )}

        {activeSubTab === 'gastos' && (
          <div className="flex flex-1 items-center gap-2 xl:justify-end">
            <SearchBar
              value={gastosSearch}
              onChange={setGastosSearch}
              placeholder="Buscar gasto..."
              className="min-w-0 flex-1 sm:max-w-xs"
            />
            <button
              type="button"
              onClick={() => onOpenExpenseModal()}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-bold text-white transition-colors hover:bg-rose-500 whitespace-nowrap sm:h-11 sm:px-4"
            >
              <Plus className="h-4 w-4" />
              <span>Gasto</span>
            </button>
          </div>
        )}
      </div>

      {/* SUBTAB 1: PRODUCTOS */}
      {activeSubTab === 'prodList' && (
        <div className="space-y-4">
          <div className="sm:hidden">
            <select
              value={prodCatFilter}
              onChange={(e) => setProdCatFilter(e.target.value)}
              className="h-10 w-full rounded-2xl border border-slate-800 bg-slate-900 px-3 text-xs font-semibold text-slate-200 focus:border-indigo-500 focus:outline-none"
            >
              <option value="Todas">Categoría: Todas</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Stock by Location Segmented Strip */}
          <div className="no-scrollbar inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-white/[0.08] bg-slate-900/85 p-1">
            <button
              type="button"
              onClick={() => setProdLocFilter('Todas')}
              className={`flex min-h-[32px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-all whitespace-nowrap ${
                prodLocFilter === 'Todas'
                  ? 'bg-cyan-500/20 font-bold text-cyan-200 ring-1 ring-cyan-500/35'
                  : 'text-slate-400 hover:bg-white/[0.04] hover:text-white'
              }`}
            >
              <span>Todas</span>
              <span className="text-[11px] opacity-80 tabular-nums">{locationTotals.totalPieces}</span>
            </button>
            {storageLocations.map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => setProdLocFilter(loc)}
                className={`flex min-h-[32px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-all whitespace-nowrap ${
                  prodLocFilter === loc
                    ? 'bg-cyan-500/20 font-bold text-cyan-200 ring-1 ring-cyan-500/35'
                    : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <span>{loc}</span>
                <span className="text-[11px] text-cyan-400 tabular-nums">
                  {locationTotals.counts[loc] || 0}
                </span>
              </button>
            ))}
            {locationTotals.unassignedTotal > 0 && (
              <button
                type="button"
                onClick={() => setProdLocFilter('__unassigned__')}
                className={`flex min-h-[32px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-all whitespace-nowrap ${
                  prodLocFilter === '__unassigned__'
                    ? 'bg-amber-500/20 font-bold text-amber-200 ring-1 ring-amber-500/35'
                    : 'text-amber-300/90 hover:bg-amber-500/10'
                }`}
              >
                <span>Sin ubicar</span>
                <span className="text-[11px] opacity-90 tabular-nums">
                  {locationTotals.unassignedTotal}
                </span>
              </button>
            )}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 py-12 text-center text-sm text-slate-500">
              No hay productos para mostrar.
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="space-y-2 md:hidden">
                {filteredProducts.map((p) => {
                  const unlim = isItemUnlimited(p);
                  const combo = isItemCombo(p);
                  const effStock = getEffectiveStock(p, products);
                  const low = !unlim && !combo && (p.stockTotal || 0) <= (p.stockMinimo || 5);
                  const bd =
                    !unlim && !combo ? getProductLocationBreakdown(p, storageLocations) : null;
                  const activeLocEntries = bd
                    ? Object.entries(bd.byLocation).filter(([, q]) => q > 0)
                    : [];
                  return (
                    <div
                      key={p.id}
                      className="surface-card flex items-center justify-between gap-2 rounded-2xl border border-white/[0.07] bg-slate-900/90 p-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-sm font-semibold text-white">
                          {p.nombre}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {p.categoria || 'General'} ·{' '}
                          {combo ? (
                            <span className="font-semibold text-indigo-400 tabular-nums">
                              Combo ({p.comboItems?.length || 0} arts.) · {effStock} disp.
                            </span>
                          ) : unlim ? (
                            <span className="font-semibold text-amber-400">Ilimitado</span>
                          ) : (
                            <span className={`font-medium tabular-nums ${low ? 'font-semibold text-rose-400' : 'text-slate-200'}`}>
                              {p.stockTotal || 0} pzs (mín {p.stockMinimo || 5})
                            </span>
                          )}
                        </p>
                        {bd && (activeLocEntries.length > 0 || bd.unassigned > 0) && (
                          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                            {activeLocEntries.map(([locName, locQty], idx) => (
                              <React.Fragment key={locName}>
                                {idx > 0 && <span className="mx-1 text-slate-600">·</span>}
                                <span className="text-cyan-400/90">
                                  {locName}: <span className="font-semibold">{locQty}</span>
                                </span>
                              </React.Fragment>
                            ))}
                            {bd.unassigned > 0 && (
                              <>
                                {activeLocEntries.length > 0 && (
                                  <span className="mx-1 text-slate-600">·</span>
                                )}
                                <span className="text-amber-400/90">
                                  Sin ubicar: <span className="font-semibold">{bd.unassigned}</span>
                                </span>
                              </>
                            )}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-display text-sm font-bold tracking-tight text-indigo-400 tabular-nums">
                          {formatCurrency(getSalePrice(p))}
                        </span>
                        <ActionMenu
                          size="md"
                          ariaLabel={`Opciones de ${p.nombre}`}
                          items={[
                            {
                              label: 'Editar',
                              icon: <Pencil className="h-3.5 w-3.5" />,
                              onClick: () => onOpenProductModal(p.id),
                              tone: 'indigo',
                            },
                            ...(!unlim && !combo
                              ? [
                                  {
                                    label: 'Mover ubicación',
                                    icon: <ArrowLeftRight className="h-3.5 w-3.5" />,
                                    onClick: () => onOpenTransferStock(p),
                                    tone: 'cyan' as const,
                                  },
                                ]
                              : []),
                            ...(onDeleteProduct
                              ? [
                                  {
                                    label: 'Eliminar',
                                    icon: <Trash2 className="h-3.5 w-3.5" />,
                                    onClick: () => onDeleteProduct(p.id),
                                    tone: 'danger' as const,
                                  },
                                ]
                              : []),
                          ]}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="surface-card hidden overflow-x-clip rounded-2xl border border-white/[0.08] bg-slate-900/90 md:block">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead
                    style={{ top: stickyHeight }}
                    className="nexus-sticky-thead sticky z-10 text-[11px] font-semibold uppercase tracking-wider text-slate-400"
                  >
                    <tr>
                      <th className="px-4 py-3">Producto / Categoría</th>
                      <th className="px-4 py-3">Stock / Ubicaciones</th>
                      <th className="px-4 py-3 text-right">Costo</th>
                      <th className="px-4 py-3 text-right">Venta</th>
                      <th className="px-4 py-3 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-slate-200">
                    {filteredProducts.map((p) => {
                      const unlim = isItemUnlimited(p);
                      const combo = isItemCombo(p);
                      const effStock = getEffectiveStock(p, products);
                      const low = !unlim && !combo && (p.stockTotal || 0) <= (p.stockMinimo || 5);
                      const bd =
                        !unlim && !combo ? getProductLocationBreakdown(p, storageLocations) : null;
                      const activeLocEntries = bd
                        ? Object.entries(bd.byLocation).filter(([, q]) => q > 0)
                        : [];
                      return (
                        <tr key={p.id} className="transition-colors hover:bg-white/[0.025]">
                          <td className="px-4 py-3.5">
                            <span className="block font-display text-[13.5px] font-semibold text-white">
                              {p.nombre}
                            </span>
                            <span className="text-xs text-slate-400">
                              {p.categoria || 'General'}
                              {p.codigo ? ` · ${p.codigo}` : ''}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-xs tabular-nums">
                            {combo ? (
                              <span className="font-semibold text-indigo-400">
                                Combo ({p.comboItems?.length || 0} arts.) · {effStock} disp.
                              </span>
                            ) : unlim ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
                                <InfinityIcon className="h-3.5 w-3.5" /> Ilimitado
                              </span>
                            ) : (
                              <div>
                                <span
                                  className={
                                    low
                                      ? 'font-semibold text-rose-400'
                                      : 'font-medium text-slate-200'
                                  }
                                >
                                  {p.stockTotal || 0} pzs (mín {p.stockMinimo || 5})
                                </span>
                                {bd && (activeLocEntries.length > 0 || bd.unassigned > 0) && (
                                  <p className="mt-0.5 text-[11px] text-slate-400">
                                    {activeLocEntries.map(([locName, locQty], idx) => (
                                      <React.Fragment key={locName}>
                                        {idx > 0 && <span className="mx-1.5 text-slate-600">·</span>}
                                        <span className="text-cyan-400/90">
                                          {locName}: <span className="font-semibold">{locQty}</span>
                                        </span>
                                      </React.Fragment>
                                    ))}
                                    {bd.unassigned > 0 && (
                                      <>
                                        {activeLocEntries.length > 0 && (
                                          <span className="mx-1.5 text-slate-600">·</span>
                                        )}
                                        <span className="text-amber-400/90">
                                          Sin ubicar:{' '}
                                          <span className="font-semibold">{bd.unassigned}</span>
                                        </span>
                                      </>
                                    )}
                                  </p>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right text-xs font-medium text-slate-400 tabular-nums">
                            {formatCurrency(getCostPrice(p))}
                          </td>
                          <td className="px-4 py-3.5 text-right font-display text-sm font-bold tracking-tight text-indigo-400 tabular-nums">
                            {formatCurrency(getSalePrice(p))}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <ActionMenu
                              size="sm"
                              ariaLabel={`Opciones de ${p.nombre}`}
                              items={[
                                {
                                  label: 'Editar',
                                  icon: <Pencil className="h-3.5 w-3.5" />,
                                  onClick: () => onOpenProductModal(p.id),
                                  tone: 'indigo',
                                },
                                ...(!unlim && !combo
                                  ? [
                                      {
                                        label: 'Mover ubicación',
                                        icon: <ArrowLeftRight className="h-3.5 w-3.5" />,
                                        onClick: () => onOpenTransferStock(p),
                                        tone: 'cyan' as const,
                                      },
                                    ]
                                  : []),
                                ...(onDeleteProduct
                                  ? [
                                      {
                                        label: 'Eliminar',
                                        icon: <Trash2 className="h-3.5 w-3.5" />,
                                        onClick: () => onDeleteProduct(p.id),
                                        tone: 'danger' as const,
                                      },
                                    ]
                                  : []),
                              ]}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* SUBTAB 2: ENTRADAS (LOTES PEPS) */}
      {activeSubTab === 'lotes' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSubmitLote}
            className="max-w-lg space-y-3 rounded-3xl border border-slate-800 bg-slate-900 p-4 sm:p-5"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="font-display text-sm font-bold text-indigo-400">
                Registrar Entrada (Lote PEPS)
              </h3>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-emerald-400">
                <input
                  type="checkbox"
                  checked={isNewProdMode}
                  onChange={(e) => setIsNewProdMode(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-700 bg-slate-950 accent-emerald-500"
                />
                <span>¿Producto nuevo?</span>
              </label>
            </div>

            {!isNewProdMode ? (
              <div className="space-y-3">
                <ProductAutocomplete
                  products={baseProductsForPrepared}
                  selectedProductId={loteProduct?.id || ''}
                  onSelect={(prod) => {
                    setLoteProduct(prod);
                    if (prod) {
                      const c = getCostPrice(prod);
                      setLoteCost(c > 0 ? String(c) : '');
                    } else {
                      setLoteCost('');
                    }
                  }}
                  placeholder="Buscar producto existente..."
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="number"
                    min="1"
                    value={loteQty}
                    onChange={(e) => setLoteQty(e.target.value)}
                    placeholder="Piezas que entran"
                    className="h-11 rounded-2xl border border-slate-800 bg-slate-950 px-3 font-mono text-sm font-bold text-emerald-400 focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={loteCost}
                    onChange={(e) => setLoteCost(e.target.value)}
                    placeholder="Costo unitario ($)"
                    className="h-11 rounded-2xl border border-slate-800 bg-slate-950 px-3 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nombre del producto *"
                  className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newBarcode}
                    onChange={(e) => setNewBarcode(e.target.value)}
                    placeholder="Código de barras"
                    className="h-11 rounded-2xl border border-slate-800 bg-slate-950 px-3 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  />
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value)}
                    className="h-11 rounded-2xl border border-slate-800 bg-slate-950 px-3 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                {!newUnlimited && (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min="1"
                      value={newQty}
                      onChange={(e) => setNewQty(e.target.value)}
                      placeholder="Piezas entran *"
                      className="h-11 rounded-2xl border border-slate-800 bg-slate-950 px-3 font-mono text-sm font-bold text-emerald-400 focus:border-indigo-500 focus:outline-none"
                    />
                    <input
                      type="number"
                      min="1"
                      value={newMin}
                      onChange={(e) => setNewMin(e.target.value)}
                      placeholder="Stock mínimo"
                      className="h-11 rounded-2xl border border-slate-800 bg-slate-950 px-3 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={newCost}
                    onChange={(e) => setNewCost(e.target.value)}
                    placeholder="Costo ($)"
                    className="h-11 rounded-2xl border border-slate-800 bg-slate-950 px-3 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="Venta ($) *"
                    className="h-11 rounded-2xl border border-slate-800 bg-slate-950 px-3 font-mono text-sm font-bold text-indigo-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="flex gap-5 border-t border-slate-800 pt-2">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-amber-400">
                    <input
                      type="checkbox"
                      checked={newUnlimited}
                      onChange={(e) => setNewUnlimited(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-700 bg-slate-950 accent-amber-500"
                    />
                    <span>Ilimitado</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-indigo-400">
                    <input
                      type="checkbox"
                      checked={newPrepared}
                      onChange={(e) => setNewPrepared(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-700 bg-slate-950 accent-indigo-500"
                    />
                    <span>Preparado</span>
                  </label>
                </div>

                {newPrepared && (
                  <div className="space-y-1.5 rounded-2xl border border-slate-800 bg-slate-950 p-3">
                    <span className="block text-[11px] font-semibold text-slate-300">
                      Opciones base permitidas:
                    </span>
                    <div className="max-h-28 space-y-1 overflow-y-auto">
                      {baseProductsForPrepared.map((bp) => (
                        <label
                          key={bp.id}
                          className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs text-slate-200 hover:bg-slate-900"
                        >
                          <input
                            type="checkbox"
                            checked={newAllowedIds.includes(bp.id)}
                            onChange={(e) =>
                              setNewAllowedIds((prev) =>
                                e.target.checked
                                  ? [...prev, bp.id]
                                  : prev.filter((id) => id !== bp.id)
                              )
                            }
                            className="h-3.5 w-3.5 accent-indigo-500"
                          />
                          <span>{bp.nombre}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {(!isNewProdMode || !newUnlimited) && (
              <div className="space-y-1">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Ubicación donde entra</span>
                </label>
                <select
                  value={loteLocation || storageLocations[0] || ''}
                  onChange={(e) => setLoteLocation(e.target.value)}
                  className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 text-xs font-semibold text-white focus:border-cyan-500 focus:outline-none"
                >
                  {storageLocations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {loteFormError && (
              <p className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-300">
                {loteFormError}
              </p>
            )}

            <button
              type="submit"
              disabled={savingLote}
              className="min-h-[46px] w-full rounded-2xl bg-indigo-600 text-xs font-bold text-white transition-colors hover:bg-indigo-500 disabled:opacity-50"
            >
              {savingLote ? 'Guardando...' : 'Registrar Entrada'}
            </button>
          </form>

          {/* Entradas History with Daily Grouping & Subtotals */}
          <div className="space-y-3 border-t border-slate-800 pt-4">
            <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-display text-sm font-bold text-indigo-400">
                  Historial de Lotes (PEPS)
                </h3>
                <p className="text-xs text-slate-400">
                  +{entradasTotals.qty} pzs ·{' '}
                  <span className="font-mono font-bold text-indigo-300 tabular-nums">
                    {formatCurrency(entradasTotals.inv)}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SearchBar
                  value={entradasSearch}
                  onChange={setEntradasSearch}
                  placeholder="Buscar entrada..."
                  className="w-full sm:w-52"
                />
                <DateMonthBar
                  monthDate={entradasMonth}
                  exactDate={entradasDate}
                  minDate={firstEntradaDate}
                  onChangeMonth={setEntradasMonth}
                  onChangeExactDate={setEntradasDate}
                  accent="indigo"
                />
              </div>
            </div>

            {entradasByDay.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-800 py-10 text-center text-sm text-slate-500">
                Sin entradas en este período.
              </div>
            ) : (
              <>
                {/* Mobile Daily Grouped Cards */}
                <div className="space-y-3 md:hidden">
                  {entradasByDay.map((grp) => (
                    <div
                      key={grp.dateKey}
                      className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900"
                    >
                      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/80 px-3.5 py-2">
                        <span className="text-xs font-bold capitalize text-indigo-300">
                          {grp.dateLabel}
                        </span>
                        <span className="font-mono text-xs font-bold text-indigo-300 tabular-nums">
                          +{grp.dayQty} pzs · {formatCurrency(grp.dayInv)}
                        </span>
                      </div>
                      <div className="divide-y divide-slate-800">
                        {grp.items.map((e) => {
                          const cant = Number(e.cantidad || 0);
                          const rem =
                            e.cantidadRestante !== undefined ? Number(e.cantidadRestante) : cant;
                          const cost = Number(e.costoUnitario ?? e.costo ?? 0);
                          const inv = Number(e.inversionTotal || 0) || cant * cost;
                          const dt = new Date(e.fecha);
                          return (
                            <div
                              key={e.id}
                              className="flex items-center justify-between gap-2 p-3"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-bold text-white">
                                  {e.productoNombre}
                                </p>
                                <p className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                                  {dt.toLocaleTimeString('es-MX', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}{' '}
                                  · +{cant} pzs (disp {rem}) · {formatCurrency(cost)}/u
                                  {e.ubicacion ? ` · ${e.ubicacion}` : ''}
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-sm font-bold text-indigo-400 tabular-nums">
                                  {formatCurrency(inv)}
                                </span>
                                <ActionMenu
                                  size="sm"
                                  ariaLabel={`Opciones de ${e.productoNombre}`}
                                  items={[
                                    {
                                      label: 'Editar lote',
                                      icon: <Pencil className="h-3.5 w-3.5" />,
                                      onClick: () => onOpenEditEntrada(e),
                                      tone: 'indigo',
                                    },
                                  ]}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex items-center justify-between border-t border-indigo-500/20 bg-indigo-950/25 px-3.5 py-2 text-xs">
                        <span className="font-semibold text-slate-300">Subtotal del día</span>
                        <span className="font-mono font-bold text-indigo-300 tabular-nums">
                          {formatCurrency(grp.dayInv)}
                        </span>
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center justify-between rounded-2xl border border-emerald-500/35 bg-emerald-950/20 p-3.5">
                    <div>
                      <span className="block text-xs font-bold text-emerald-400">
                        Gran Total Invertido
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        +{entradasTotals.qty} piezas en período
                      </span>
                    </div>
                    <span className="font-mono text-base font-extrabold text-emerald-400 tabular-nums">
                      {formatCurrency(entradasTotals.inv)}
                    </span>
                  </div>
                </div>

                {/* Desktop Table with Daily Subtotals & Grand Total Footer */}
                <div className="surface-card hidden overflow-x-clip rounded-2xl border border-slate-800 bg-slate-900 md:block">
                  <table className="w-full text-left text-xs">
                    <thead
                      style={{ top: stickyHeight }}
                      className="nexus-sticky-thead sticky z-10 text-slate-400"
                    >
                      <tr>
                        <th className="p-3">Hora</th>
                        <th className="p-3">Producto</th>
                        <th className="p-3 text-center">Ingreso / Restante PEPS</th>
                        <th className="p-3 text-right">Costo</th>
                        <th className="p-3 text-right">Inversión</th>
                        <th className="p-3 text-center">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-200">
                      {entradasByDay.map((grp) => (
                        <React.Fragment key={grp.dateKey}>
                          <tr className="bg-slate-950/85">
                            <td colSpan={6} className="px-3 py-2 text-xs font-bold capitalize text-indigo-300">
                              Fecha: {grp.dateLabel}
                            </td>
                          </tr>
                          {grp.items.map((e) => {
                            const cant = Number(e.cantidad || 0);
                            const rem =
                              e.cantidadRestante !== undefined ? Number(e.cantidadRestante) : cant;
                            const cost = Number(e.costoUnitario ?? e.costo ?? 0);
                            const inv = Number(e.inversionTotal || 0) || cant * cost;
                            const dt = new Date(e.fecha);
                            return (
                              <tr key={e.id} className="hover:bg-slate-800/40">
                                <td className="p-3 font-mono text-slate-400 tabular-nums">
                                  {dt.toLocaleTimeString('es-MX', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </td>
                                <td className="p-3 font-display text-[13px] font-semibold text-white">
                                  <span>{e.productoNombre}</span>
                                  {e.ubicacion && (
                                    <span className="ml-2 text-[11px] font-medium text-cyan-400/90">
                                      · {e.ubicacion}
                                    </span>
                                  )}
                                </td>
                                <td className="p-3 text-center font-mono tabular-nums">
                                  <span className="font-bold text-emerald-400">+{cant}</span>
                                  <span className="text-slate-500"> · disp </span>
                                  <span className={rem > 0 ? 'font-bold text-indigo-300' : 'text-slate-500'}>
                                    {rem}
                                  </span>
                                </td>
                                <td className="p-3 text-right font-mono tabular-nums">
                                  {formatCurrency(cost)}
                                </td>
                                <td className="p-3 text-right font-mono font-bold text-indigo-400 tabular-nums">
                                  {formatCurrency(inv)}
                                </td>
                                <td className="p-3 text-center">
                                  <ActionMenu
                                    size="sm"
                                    ariaLabel={`Opciones de ${e.productoNombre}`}
                                    items={[
                                      {
                                        label: 'Editar lote',
                                        icon: <Pencil className="h-3.5 w-3.5" />,
                                        onClick: () => onOpenEditEntrada(e),
                                        tone: 'indigo',
                                      },
                                    ]}
                                  />
                                </td>
                              </tr>
                            );
                          })}
                          <tr className="border-b-2 border-slate-800 bg-indigo-950/25">
                            <td colSpan={2} className="px-3 py-2 text-right font-semibold text-slate-300">
                              Subtotal invertido del día:
                            </td>
                            <td className="px-3 py-2 text-center font-mono font-bold text-emerald-300 tabular-nums">
                              +{grp.dayQty} pzs
                            </td>
                            <td className="px-3 py-2" />
                            <td className="px-3 py-2 text-right font-mono font-bold text-indigo-300 tabular-nums">
                              {formatCurrency(grp.dayInv)}
                            </td>
                            <td className="px-3 py-2" />
                          </tr>
                        </React.Fragment>
                      ))}
                    </tbody>
                    <tfoot className="border-t-2 border-emerald-500/30 bg-emerald-950/20">
                      <tr>
                        <td colSpan={2} className="p-3 text-right text-xs font-bold text-emerald-300">
                          Gran Total Invertido:
                        </td>
                        <td className="p-3 text-center font-mono text-xs font-bold text-emerald-300 tabular-nums">
                          +{entradasTotals.qty} pzs
                        </td>
                        <td className="p-3" />
                        <td className="p-3 text-right font-mono text-sm font-extrabold text-emerald-400 tabular-nums">
                          {formatCurrency(entradasTotals.inv)}
                        </td>
                        <td className="p-3" />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 3: MERMAS */}
      {activeSubTab === 'ajustes' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSubmitMerma}
            className="max-w-lg space-y-3 rounded-3xl border border-slate-800 bg-slate-900 p-4 sm:p-5"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="font-display text-sm font-bold text-amber-400">
                Mermas y Ajuste Físico
              </h3>
              <div className="flex gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMermaMode('merma');
                    setMermaQtyInput('');
                  }}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition-colors ${
                    mermaMode === 'merma'
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Merma
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMermaMode('conteo');
                    setMermaQtyInput(
                      mermaProduct ? String(mermaProduct.stockTotal || 0) : ''
                    );
                  }}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition-colors ${
                    mermaMode === 'conteo'
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Conteo físico
                </button>
              </div>
            </div>

            <ProductAutocomplete
              products={baseProductsForPrepared}
              selectedProductId={mermaProduct?.id || ''}
              onSelect={(prod) => {
                setMermaProduct(prod);
                if (prod && mermaMode === 'conteo') {
                  setMermaQtyInput(String(prod.stockTotal || 0));
                } else {
                  setMermaQtyInput('');
                }
              }}
              placeholder="Buscar producto dañado o a ajustar..."
            />

            {mermaProduct && (
              <div className="space-y-2">
                <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs">
                  <span className="text-slate-400">Stock actual en sistema</span>
                  <span className="font-mono font-bold text-white tabular-nums">
                    {mermaProduct.stockTotal || 0} pzs
                  </span>
                </div>
                {mermaMode === 'merma' &&
                  mermaProduct.stockByLocation &&
                  Object.keys(mermaProduct.stockByLocation).length > 0 && (
                    <div>
                      <label className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-cyan-300">
                        <MapPin className="h-3 w-3" />
                        <span>¿De qué ubicación se perdió?</span>
                      </label>
                      <select
                        value={mermaLocation || storageLocations[0] || ''}
                        onChange={(e) => setMermaLocation(e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                      >
                        {storageLocations.map((loc) => (
                          <option key={loc} value={loc}>
                            {loc} ({mermaProduct.stockByLocation?.[loc] || 0} pzs)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="number"
                min={mermaMode === 'merma' ? '1' : '0'}
                value={mermaQtyInput}
                onChange={(e) => setMermaQtyInput(e.target.value)}
                placeholder={mermaMode === 'merma' ? 'Piezas dañadas' : 'Stock físico real'}
                className="h-11 rounded-2xl border border-slate-800 bg-slate-950 px-3 font-mono text-sm font-bold text-amber-400 focus:border-amber-500 focus:outline-none"
              />
              <input
                type="text"
                value={mermaReason}
                onChange={(e) => setMermaReason(e.target.value)}
                placeholder="Motivo de pérdida *"
                className="h-11 rounded-2xl border border-slate-800 bg-slate-950 px-3 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {MERMA_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setMermaReason(reason)}
                  className={`min-h-[34px] rounded-xl border px-3 text-xs font-semibold transition-colors ${
                    mermaReason === reason
                      ? 'border-amber-500 bg-amber-600/20 text-amber-300'
                      : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                  }`}
                >
                  {reason}
                </button>
              ))}
            </div>

            {mermaProduct && mermaLossQty > 0 && (
              <div className="flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-950/20 px-3 py-2 text-xs">
                <span className="text-rose-300">Pérdida estimada PEPS</span>
                <span className="font-mono font-bold text-rose-400 tabular-nums">
                  -{mermaLossQty} pzs · {formatCurrency(mermaPreviewCost)}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={savingMerma || !mermaProduct}
              className="min-h-[46px] w-full rounded-2xl bg-amber-600 text-xs font-bold text-white transition-colors hover:bg-amber-500 disabled:opacity-40"
            >
              {savingMerma ? 'Aplicando...' : 'Aplicar Merma (NIP)'}
            </button>
          </form>

          {/* Mermas History with Daily Grouping & Subtotals */}
          <div className="space-y-3 border-t border-slate-800 pt-4">
            <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-display text-sm font-bold text-amber-400">
                  Historial de Mermas
                </h3>
                <p className="text-xs text-slate-400">
                  {mermasTotals.qty > 0 ? `-${mermasTotals.qty}` : `+${Math.abs(mermasTotals.qty)}`} pzs ·{' '}
                  <span className="font-mono font-bold text-rose-400 tabular-nums">
                    {formatCurrency(Math.abs(mermasTotals.cost))}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SearchBar
                  value={mermasSearch}
                  onChange={setMermasSearch}
                  placeholder="Buscar merma..."
                  className="w-full sm:w-52"
                />
                <DateMonthBar
                  monthDate={mermasMonth}
                  exactDate={mermasDate}
                  minDate={firstMermaDate}
                  onChangeMonth={setMermasMonth}
                  onChangeExactDate={setMermasDate}
                  accent="amber"
                />
              </div>
            </div>

            {mermasByDay.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-800 py-10 text-center text-sm text-slate-500">
                Sin mermas en este período.
              </div>
            ) : (
              <>
                {/* Mobile Daily Grouped Cards */}
                <div className="space-y-3 md:hidden">
                  {mermasByDay.map((grp) => (
                    <div
                      key={grp.dateKey}
                      className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900"
                    >
                      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/80 px-3.5 py-2">
                        <span className="text-xs font-bold capitalize text-amber-300">
                          {grp.dateLabel}
                        </span>
                        <span className="font-mono text-xs font-bold text-rose-400 tabular-nums">
                          {grp.dayQty > 0 ? `-${grp.dayQty}` : `+${Math.abs(grp.dayQty)}`} pzs ·{' '}
                          {formatCurrency(Math.abs(grp.dayCost))}
                        </span>
                      </div>
                      <div className="divide-y divide-slate-800">
                        {grp.items.map((m) => {
                          const loss = m.cantidadPerdida > 0;
                          const dt = new Date(m.fecha);
                          return (
                            <div
                              key={m.id}
                              className="flex items-center justify-between gap-2 p-3"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-bold text-white">
                                  {m.productoNombre}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">
                                  {dt.toLocaleTimeString('es-MX', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}{' '}
                                  · {m.motivo}
                                </p>
                              </div>
                              <div className="text-right font-mono tabular-nums">
                                <span
                                  className={`block text-xs font-bold ${
                                    loss ? 'text-rose-400' : 'text-emerald-400'
                                  }`}
                                >
                                  {loss ? '-' : '+'}
                                  {Math.abs(m.cantidadPerdida)} pzs
                                </span>
                                <span
                                  className={`text-xs font-bold ${
                                    loss ? 'text-rose-400' : 'text-emerald-400'
                                  }`}
                                >
                                  {formatCurrency(Math.abs(m.costoTotalPerdida || 0))}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex items-center justify-between border-t border-amber-500/20 bg-amber-950/20 px-3.5 py-2 text-xs">
                        <span className="font-semibold text-slate-300">Subtotal del día</span>
                        <span className="font-mono font-bold text-amber-300 tabular-nums">
                          {formatCurrency(Math.abs(grp.dayCost))}
                        </span>
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center justify-between rounded-2xl border border-rose-500/35 bg-rose-950/20 p-3.5">
                    <div>
                      <span className="block text-xs font-bold text-rose-400">
                        Gran Total Mermas
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {mermasTotals.qty > 0
                          ? `-${mermasTotals.qty}`
                          : `+${Math.abs(mermasTotals.qty)}`}{' '}
                        piezas en período
                      </span>
                    </div>
                    <span className="font-mono text-base font-extrabold text-rose-400 tabular-nums">
                      {formatCurrency(Math.abs(mermasTotals.cost))}
                    </span>
                  </div>
                </div>

                {/* Desktop Table with Daily Subtotals & Grand Total Footer */}
                <div className="surface-card hidden overflow-x-clip rounded-2xl border border-slate-800 bg-slate-900 md:block">
                  <table className="w-full text-left text-xs">
                    <thead
                      style={{ top: stickyHeight }}
                      className="nexus-sticky-thead sticky z-10 text-slate-400"
                    >
                      <tr>
                        <th className="p-3">Hora</th>
                        <th className="p-3">Producto</th>
                        <th className="p-3">Motivo</th>
                        <th className="p-3 text-center">Piezas</th>
                        <th className="p-3 text-right">Impacto</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-200">
                      {mermasByDay.map((grp) => (
                        <React.Fragment key={grp.dateKey}>
                          <tr className="bg-slate-950/85">
                            <td colSpan={5} className="px-3 py-2 text-xs font-bold capitalize text-amber-300">
                              Fecha: {grp.dateLabel}
                            </td>
                          </tr>
                          {grp.items.map((m) => {
                            const loss = m.cantidadPerdida > 0;
                            const dt = new Date(m.fecha);
                            return (
                              <tr key={m.id} className="hover:bg-slate-800/40">
                                <td className="p-3 font-mono text-slate-400 tabular-nums">
                                  {dt.toLocaleTimeString('es-MX', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </td>
                                <td className="p-3 font-bold text-white">{m.productoNombre}</td>
                                <td className="p-3 text-slate-300">{m.motivo}</td>
                                <td
                                  className={`p-3 text-center font-mono font-bold tabular-nums ${
                                    loss ? 'text-rose-400' : 'text-emerald-400'
                                  }`}
                                >
                                  {loss ? '-' : '+'}
                                  {Math.abs(m.cantidadPerdida)}
                                </td>
                                <td
                                  className={`p-3 text-right font-mono font-bold tabular-nums ${
                                    loss ? 'text-rose-400' : 'text-emerald-400'
                                  }`}
                                >
                                  {formatCurrency(Math.abs(m.costoTotalPerdida || 0))}
                                </td>
                              </tr>
                            );
                          })}
                          <tr className="border-b-2 border-slate-800 bg-amber-950/20">
                            <td colSpan={3} className="px-3 py-2 text-right font-semibold text-slate-300">
                              Subtotal merma del día:
                            </td>
                            <td className="px-3 py-2 text-center font-mono font-bold text-amber-300 tabular-nums">
                              {grp.dayQty > 0 ? `-${grp.dayQty}` : `+${Math.abs(grp.dayQty)}`} pzs
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold text-rose-400 tabular-nums">
                              {formatCurrency(Math.abs(grp.dayCost))}
                            </td>
                          </tr>
                        </React.Fragment>
                      ))}
                    </tbody>
                    <tfoot className="border-t-2 border-rose-500/30 bg-rose-950/20">
                      <tr>
                        <td colSpan={3} className="p-3 text-right text-xs font-bold text-rose-300">
                          Gran Total Mermas:
                        </td>
                        <td className="p-3 text-center font-mono text-xs font-bold text-rose-300 tabular-nums">
                          {mermasTotals.qty > 0
                            ? `-${mermasTotals.qty}`
                            : `+${Math.abs(mermasTotals.qty)}`}{' '}
                          pzs
                        </td>
                        <td className="p-3 text-right font-mono text-sm font-extrabold text-rose-400 tabular-nums">
                          {formatCurrency(Math.abs(mermasTotals.cost))}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 4: GASTOS (WITH INSUMOS + MONTH/CATEGORY FILTERS) */}
      {activeSubTab === 'gastos' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={gastosCatFilter}
              onChange={(e) => setGastosCatFilter(e.target.value)}
              className="h-10 rounded-2xl border border-slate-800 bg-slate-900 px-3 text-xs font-semibold text-slate-200 focus:border-rose-500 focus:outline-none sm:h-11"
            >
              <option value="Todas">Cat: Todas</option>
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <DateMonthBar
              monthDate={gastosMonth}
              exactDate={gastosDate}
              minDate={firstGastoDate}
              onChangeMonth={setGastosMonth}
              onChangeExactDate={setGastosDate}
              accent="rose"
            />
          </div>

          {expensesByDay.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 py-12 text-center text-sm text-slate-500">
              Sin gastos registrados en este período.
            </div>
          ) : (
            <>
              {/* Mobile Daily Grouped Cards */}
              <div className="space-y-3 md:hidden">
                {expensesByDay.map((grp) => (
                  <div
                    key={grp.dateKey}
                    className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900"
                  >
                    <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/80 px-3.5 py-2">
                      <span className="text-xs font-bold capitalize text-rose-300">
                        {grp.dateLabel}
                      </span>
                      <span className="font-mono text-xs font-bold text-rose-400 tabular-nums">
                        {grp.items.length} {grp.items.length === 1 ? 'gasto' : 'gastos'} ·{' '}
                        {formatCurrency(grp.dayTotal)}
                      </span>
                    </div>
                    <div className="divide-y divide-slate-800">
                      {grp.items.map((g) => {
                        const qtyNum = Number(g.cantidad || 0);
                        const hasQty = qtyNum > 0;
                        const unitLabel = String(g.unidad || 'pz').toUpperCase();
                        const unitCost = hasQty ? Number(g.monto || 0) / qtyNum : 0;
                        const parsedDt = parseFlexibleDate(g.fecha);
                        return (
                          <div
                            key={g.id}
                            className="flex items-center justify-between gap-2 p-3"
                          >
                            <div className="min-w-0 flex-1 pr-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="truncate text-sm font-bold text-white">{g.concepto}</p>
                                {hasQty && (
                                  <span className="rounded-md border border-slate-700 bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-200">
                                    {formatQtyLabel(qtyNum)} {unitLabel}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-slate-400">
                                {g.categoria || 'Otros'} ·{' '}
                                {parsedDt
                                  ? parsedDt.toLocaleTimeString('es-MX', {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : '--:--'}
                                {hasQty && (
                                  <span className="text-slate-500">
                                    {' '}
                                    · {formatCurrency(unitCost)}/{unitLabel}
                                  </span>
                                )}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm font-bold text-rose-400 tabular-nums">
                                {formatCurrency(g.monto)}
                              </span>
                              <ActionMenu
                                size="sm"
                                ariaLabel={`Opciones de ${g.concepto}`}
                                items={[
                                  {
                                    label: 'Editar',
                                    icon: <Pencil className="h-3.5 w-3.5" />,
                                    onClick: () => onOpenExpenseModal(g),
                                    tone: 'indigo',
                                  },
                                  {
                                    label: 'Eliminar',
                                    icon: <Trash2 className="h-3.5 w-3.5" />,
                                    onClick: () => onDeleteExpense(g),
                                    tone: 'danger',
                                  },
                                ]}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-between border-t border-rose-500/20 bg-rose-950/20 px-3.5 py-2 text-xs">
                      <span className="font-semibold text-slate-300">Subtotal del día</span>
                      <span className="font-mono font-bold text-rose-400 tabular-nums">
                        {formatCurrency(grp.dayTotal)}
                      </span>
                    </div>
                  </div>
                ))}
                <div className="flex items-center justify-between rounded-2xl border border-rose-500/35 bg-rose-950/20 p-3.5">
                  <div>
                    <span className="block text-xs font-bold text-rose-400">
                      Gran Total Gastos
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {filteredExpenses.length}{' '}
                      {filteredExpenses.length === 1 ? 'registro' : 'registros'}
                    </span>
                  </div>
                  <span className="font-mono text-base font-extrabold text-rose-400 tabular-nums">
                    {formatCurrency(totalExpenses)}
                  </span>
                </div>
              </div>

              {/* Desktop Table with Daily Subtotals & Grand Total Footer */}
              <div className="surface-card hidden overflow-x-clip rounded-2xl border border-slate-800 bg-slate-900 md:block">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead
                    style={{ top: stickyHeight }}
                    className="nexus-sticky-thead sticky z-10 text-xs text-slate-400"
                  >
                    <tr>
                      <th className="p-3">Hora</th>
                      <th className="p-3">Categoría</th>
                      <th className="p-3">Concepto</th>
                      <th className="p-3 text-right">Cant. / Unidad</th>
                      <th className="p-3 text-right">Monto</th>
                      <th className="p-3 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-200">
                    {expensesByDay.map((grp) => (
                      <React.Fragment key={grp.dateKey}>
                        <tr className="bg-slate-950/85">
                          <td colSpan={6} className="px-3 py-2 text-xs font-bold capitalize text-rose-300">
                            Fecha: {grp.dateLabel}
                          </td>
                        </tr>
                        {grp.items.map((g) => {
                          const qtyNum = Number(g.cantidad || 0);
                          const hasQty = qtyNum > 0;
                          const unitLabel = String(g.unidad || 'pz').toUpperCase();
                          const unitCost = hasQty ? Number(g.monto || 0) / qtyNum : 0;
                          const parsedDt = parseFlexibleDate(g.fecha);
                          return (
                            <tr key={g.id} className="hover:bg-slate-800/40">
                              <td className="p-3 font-mono text-xs text-slate-400 tabular-nums">
                                {parsedDt
                                  ? parsedDt.toLocaleTimeString('es-MX', {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : '--:--'}
                              </td>
                              <td className="p-3 text-xs font-semibold text-indigo-300">
                                {g.categoria || 'Otros'}
                              </td>
                              <td className="p-3 font-bold text-white">{g.concepto}</td>
                              <td className="p-3 text-right">
                                {hasQty ? (
                                  <div>
                                    <span className="font-mono text-xs font-bold text-slate-200 tabular-nums">
                                      {formatQtyLabel(qtyNum)} {unitLabel}
                                    </span>
                                    <span className="block font-mono text-[10px] text-slate-500 tabular-nums">
                                      {formatCurrency(unitCost)}/{unitLabel}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-xs text-slate-600">—</span>
                                )}
                              </td>
                              <td className="p-3 text-right font-mono font-bold text-rose-400 tabular-nums">
                                {formatCurrency(g.monto)}
                              </td>
                              <td className="p-3 text-center">
                                <ActionMenu
                                  size="sm"
                                  ariaLabel={`Opciones de ${g.concepto}`}
                                  items={[
                                    {
                                      label: 'Editar',
                                      icon: <Pencil className="h-3.5 w-3.5" />,
                                      onClick: () => onOpenExpenseModal(g),
                                      tone: 'indigo',
                                    },
                                    {
                                      label: 'Eliminar',
                                      icon: <Trash2 className="h-3.5 w-3.5" />,
                                      onClick: () => onDeleteExpense(g),
                                      tone: 'danger',
                                    },
                                  ]}
                                />
                              </td>
                            </tr>
                          );
                        })}
                        <tr className="border-b-2 border-slate-800 bg-rose-950/20 text-xs">
                          <td colSpan={4} className="px-3 py-2 text-right font-semibold text-slate-300">
                            Subtotal gastos del día ({grp.items.length}):
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-bold text-rose-300 tabular-nums">
                            {formatCurrency(grp.dayTotal)}
                          </td>
                          <td className="px-3 py-2" />
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                  <tfoot className="border-t-2 border-rose-500/30 bg-rose-950/25">
                    <tr>
                      <td colSpan={4} className="p-3 text-right text-xs font-bold text-rose-300">
                        Gran Total Gastos ({filteredExpenses.length}):
                      </td>
                      <td className="p-3 text-right font-mono text-sm font-extrabold text-rose-400 tabular-nums">
                        {formatCurrency(totalExpenses)}
                      </td>
                      <td className="p-3" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
};
