import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  increment,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  CheckCircle2,
  Database,
  History,
  Home,
  Info,
  Landmark,
  Menu,
  Package,
  QrCode,
  Shield,
  ShoppingCart,
  Utensils,
  UtensilsCrossed,
  Users,
  Vault,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  AppToast,
  BusinessId,
  CajaMovimiento,
  Customer,
  Entrada,
  Expense,
  ExpenseCategory,
  InvSubTab,
  Merma,
  PaymentMethod,
  Product,
  ProtectedAction,
  Sale,
  SaleItem,
  SecurityConfig,
} from './types/pos';
import type { TabId } from './types/pos';
import {
  computePepsDeduction,
  formatCurrency,
  getBusinessLabel,
  getCostPrice,
  getDefaultSecurityConfig,
  getLocalDateKey,
  getSalePrice,
  isItemPrepared,
  isItemUnlimited,
  normalizeTxt,
} from './utils/posHelpers';
import {
  getColName,
  getStoredFirebaseConfig,
  initFirebaseClient,
  saveStoredFirebaseConfig,
  testFirestoreServerConnection,
} from './services/firebase';
import { PWAInstallButton } from './components/PWAInstallButton';
import { CheckoutModal } from './components/CheckoutModal';
import { PostCheckoutModal } from './components/PostCheckoutModal';
import { PinModal } from './components/PinModal';
import { PinSettingsModal } from './components/PinSettingsModal';
import { ScannerModal } from './components/ScannerModal';
import {
  CustomItemModal,
  CustomerModal,
  DebtConsolidatedModal,
  OptionsSelectorModal,
  SaleDetailModal,
  TableModal,
} from './components/OperationalModals';
import {
  CajaModal,
  ConfigModal,
  EditEntradaModal,
  ExpenseModal,
  ManageCategoriesModal,
  ProductModal,
  QrMenuModal,
  TransferModal,
} from './components/AdminModals';
import { HomeView } from './views/HomeView';
import { VentaView } from './views/VentaView';
import { KdsView } from './views/KdsView';
import { HistorialView } from './views/HistorialView';
import { InventarioView } from './views/InventarioView';
import { ClientesView } from './views/ClientesView';
import { FinanzasView } from './views/FinanzasView';
import { ReinversionView } from './views/ReinversionView';

const DEFAULT_TABLES_BAR: Record<string, SaleItem[]> = {
  Barra: [],
  'Mesa 1': [],
  'Mesa 2': [],
  'Mesa 3': [],
};

function getInitialCategories(business: BusinessId): string[] {
  try {
    const raw = localStorage.getItem(`pos_custom_categories_${business}`);
    if (raw) {
      const parsed = JSON.parse(raw) as string[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return business === 'drinks'
    ? ['Bebidas', 'Cervezas', 'Botellas', 'Preparados', 'Snacks']
    : ['General', 'Electrónica', 'Accesorios', 'Hogar'];
}

function getInitialSecurity(business: BusinessId): SecurityConfig {
  try {
    const raw = localStorage.getItem(`pos_security_${business}`);
    if (raw) {
      const parsed = JSON.parse(raw) as SecurityConfig;
      if (parsed && parsed.protectedActions) return parsed;
    }
  } catch {
    // ignore
  }
  return getDefaultSecurityConfig(business);
}

function getInitialTables(): Record<string, SaleItem[]> {
  try {
    const raw = localStorage.getItem('pos_tables_drinks');
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, SaleItem[]>;
      if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_TABLES_BAR };
}

export default function App() {
  const [{ db }] = useState<{ db: Firestore }>(() => {
    const { db: firestore } = initFirebaseClient();
    return { db: firestore };
  });

  // Branch & Navigation (Nexus Bar is primary default)
  const [business, setBusiness] = useState<BusinessId>('drinks');
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [invSubTab, setInvSubTab] = useState<InvSubTab>('prodList');
  const [lowStockFilter, setLowStockFilter] = useState(false);
  const [customerFilterMode, setCustomerFilterMode] = useState<'todos' | 'fiados' | 'top'>('fiados');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [invMenuOpen, setInvMenuOpen] = useState(true);

  // Network & Sync
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Live Firestore Data
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [mermas, setMermas] = useState<Merma[]>([]);
  const [entradas, setEntradas] = useState<Entrada[]>([]);
  const [cajaMovs, setCajaMovs] = useState<CajaMovimiento[]>([]);
  const [securityConfig, setSecurityConfig] = useState<SecurityConfig>(() =>
    getInitialSecurity('drinks')
  );
  const [customCategories, setCustomCategories] = useState<string[]>(() =>
    getInitialCategories('drinks')
  );

  // Venta / Cart / Tables (Tables strictly for 'drinks')
  const [posCart, setPosCart] = useState<SaleItem[]>([]);
  const [tablesState, setTablesState] = useState<Record<string, SaleItem[]>>(() =>
    getInitialTables()
  );
  const [activeTable, setActiveTable] = useState<string>('Barra');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('General');
  const [isSubmittingSale, setIsSubmittingSale] = useState(false);

  // Modals State
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutInitialMethod, setCheckoutInitialMethod] = useState<PaymentMethod>('Efectivo');
  const [postCheckoutSale, setPostCheckoutSale] = useState<Sale | null>(null);
  const [customItemOpen, setCustomItemOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [tablesOpen, setTablesOpen] = useState(false);
  const [prepSelectorProduct, setPrepSelectorProduct] = useState<Product | null>(null);

  const [detailSaleId, setDetailSaleId] = useState<string | null>(null);
  const [productModalState, setProductModalState] = useState<{
    open: boolean;
    productId?: string;
  }>({ open: false });
  const [manageCatsOpen, setManageCatsOpen] = useState(false);
  const [expenseModalState, setExpenseModalState] = useState<{
    open: boolean;
    expense: Expense | null;
  }>({ open: false, expense: null });
  const [editEntradaTarget, setEditEntradaTarget] = useState<Entrada | null>(null);
  const [customerModalState, setCustomerModalState] = useState<{
    open: boolean;
    customer: Customer | null;
    prefillName?: string;
  }>({ open: false, customer: null });
  const [consolidatedCustomerId, setConsolidatedCustomerId] = useState<string | null>(null);
  const [abonoCustomerId, setAbonoCustomerId] = useState<string | null>(null);
  const [abonoAmount, setAbonoAmount] = useState('');
  const [abonoBusy, setAbonoBusy] = useState(false);

  const [cajaOpen, setCajaOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [qrMenuOpen, setQrMenuOpen] = useState(false);
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [pinSettingsOpen, setPinSettingsOpen] = useState(false);

  // PIN Guard State
  const [pinModalState, setPinModalState] = useState<{
    open: boolean;
    mode: 'verify' | 'create';
    title: string;
    subtitle: string;
  }>({
    open: false,
    mode: 'verify',
    title: 'Autorización NIP',
    subtitle: 'Ingresa tu NIP de 4 dígitos',
  });
  const pendingPinActionRef = useRef<(() => void | Promise<void>) | null>(null);

  // Confirmation Dialog State (replaces native confirm())
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    tone: 'danger' | 'primary' | 'amber';
  }>({
    open: false,
    title: '',
    message: '',
    confirmLabel: 'Confirmar',
    tone: 'primary',
  });
  const pendingConfirmRef = useRef<(() => void | Promise<void>) | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<AppToast[]>([]);

  const notify = useCallback(
    (title: string, message: string, type: AppToast['type'] = 'info') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const askConfirm = useCallback(
    (
      opts: {
        title: string;
        message: string;
        confirmLabel?: string;
        tone?: 'danger' | 'primary' | 'amber';
      },
      onConfirm: () => void | Promise<void>
    ) => {
      pendingConfirmRef.current = onConfirm;
      setConfirmState({
        open: true,
        title: opts.title,
        message: opts.message,
        confirmLabel: opts.confirmLabel || 'Confirmar',
        tone: opts.tone || 'primary',
      });
    },
    []
  );

  const requirePin = useCallback(
    (action: ProtectedAction, callback: () => void | Promise<void>, customSubtitle?: string) => {
      if (
        securityConfig.pinEnabled &&
        securityConfig.pinHash &&
        securityConfig.protectedActions[action]
      ) {
        pendingPinActionRef.current = callback;
        setPinModalState({
          open: true,
          mode: 'verify',
          title: 'Autorización NIP',
          subtitle: customSubtitle || 'Ingresa tu NIP de 4 dígitos',
        });
        return;
      }
      void callback();
    },
    [securityConfig]
  );

  // Persist Bar tables
  useEffect(() => {
    try {
      localStorage.setItem('pos_tables_drinks', JSON.stringify(tablesState));
    } catch {
      // ignore quota errors
    }
  }, [tablesState]);

  // Network listeners + Firestore reachability check
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      notify('Conexión restablecida', 'Sincronizando cambios con la nube.', 'success');
    };
    const onOffline = () => {
      setIsOnline(false);
      notify('Modo sin internet', 'Las ventas se guardarán localmente.', 'warning');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    void testFirestoreServerConnection(db).then((ok) => {
      if (!ok && navigator.onLine) {
        // Still allow local cache operations without blocking
      }
    });

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [db, notify]);

  // Real-time Firestore Subscriptions with clean teardown on branch switch
  useEffect(() => {
    setSecurityConfig(getInitialSecurity(business));
    setCustomCategories(getInitialCategories(business));

    const unsubProds = onSnapshot(collection(db, getColName('productos', business)), (snap) => {
      setProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
    });

    const unsubCust = onSnapshot(collection(db, getColName('clientes', business)), (snap) => {
      setCustomers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, 'id'>) })));
    });

    const unsubSales = onSnapshot(collection(db, getColName('ventas', business)), (snap) => {
      setSales(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Sale, 'id'>) })));
    });

    const unsubExpenses = onSnapshot(collection(db, getColName('gastos', business)), (snap) => {
      setExpenses(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Expense, 'id'>) })));
    });

    const unsubMermas = onSnapshot(collection(db, getColName('mermas', business)), (snap) => {
      setMermas(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Merma, 'id'>) })));
    });

    const unsubEntradas = onSnapshot(collection(db, getColName('entradas', business)), (snap) => {
      setEntradas(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Entrada, 'id'>) })));
    });

    const unsubCaja = onSnapshot(
      collection(db, getColName('movimientos_caja', business)),
      (snap) => {
        setCajaMovs(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CajaMovimiento, 'id'>) }))
        );
      }
    );

    const secDocRef = doc(db, getColName('configuracion', business), 'security');
    const unsubSec = onSnapshot(secDocRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<SecurityConfig>;
        const defaults = getDefaultSecurityConfig(business);
        const merged: SecurityConfig = {
          ...defaults,
          ...data,
          protectedActions: {
            ...defaults.protectedActions,
            ...(data.protectedActions || {}),
          },
        };
        setSecurityConfig(merged);
        try {
          localStorage.setItem(`pos_security_${business}`, JSON.stringify(merged));
        } catch {
          // ignore
        }
      }
    });

    return () => {
      unsubProds();
      unsubCust();
      unsubSales();
      unsubExpenses();
      unsubMermas();
      unsubEntradas();
      unsubCaja();
      unsubSec();
    };
  }, [db, business]);

  // Merged Categories
  const categories = useMemo(() => {
    const set = new Set<string>(customCategories);
    products.forEach((p) => {
      if (p.categoria && p.categoria.trim()) set.add(p.categoria.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [customCategories, products]);

  // Active Cart (Nexus POS uses posCart; Nexus Bar uses tablesState[activeTable])
  const cart = useMemo(() => {
    if (business === 'drinks') {
      return tablesState[activeTable] || [];
    }
    return posCart;
  }, [business, tablesState, activeTable, posCart]);

  const setCartForActiveContext = useCallback(
    (updater: (prev: SaleItem[]) => SaleItem[]) => {
      if (business === 'drinks') {
        setTablesState((prev) => ({
          ...prev,
          [activeTable]: updater(prev[activeTable] || []),
        }));
      } else {
        setPosCart((prev) => updater(prev));
      }
    },
    [business, activeTable]
  );

  // Branch switch handler: ALWAYS resets to Home ('home') & closes transient panels
  const handleChangeBusiness = useCallback((nextBiz: BusinessId) => {
    setBusiness(nextBiz);
    setActiveTab('home');
    setInvSubTab('prodList');
    setLowStockFilter(false);
    setSidebarOpen(false);
    setCheckoutOpen(false);
    setTablesOpen(false);
    setSelectedCustomerId('General');
    setDetailSaleId(null);
    setConsolidatedCustomerId(null);
    setAbonoCustomerId(null);
  }, []);

  // Navigation handler
  const handleNavigate = useCallback(
    (
      tab: TabId,
      options?: {
        subTab?: InvSubTab;
        lowStockOnly?: boolean;
        customerFilter?: 'todos' | 'fiados' | 'top';
      }
    ) => {
      // Never allow KDS on Nexus POS
      const safeTab: TabId = business === 'comercial' && tab === 'kds' ? 'home' : tab;
      setActiveTab(safeTab);
      setSidebarOpen(false);
      if (options?.subTab) setInvSubTab(options.subTab);
      if (options?.lowStockOnly !== undefined) {
        setInvSubTab('prodList');
        setLowStockFilter(options.lowStockOnly);
      } else if (safeTab === 'inventario' && !options?.subTab) {
        setLowStockFilter(false);
      }
      if (options?.customerFilter) {
        setCustomerFilterMode(options.customerFilter);
      }
    },
    [business]
  );

  // KPI Metrics for Home
  const homeMetrics = useMemo(() => {
    const todayKey = getLocalDateKey(new Date());
    const salesToday = sales
      .filter((s) => getLocalDateKey(s.fecha) === todayKey)
      .reduce((acc, s) => acc + (s.total || 0), 0);

    const lowStockCount = products.filter(
      (p) =>
        !p.isRecipe &&
        !isItemUnlimited(p) &&
        Number(p.stockTotal || 0) <= Number(p.stockMinimo || 5)
    ).length;

    const totalReceivable = customers.reduce(
      (acc, c) => acc + (parseFloat(String(c.deuda ?? c.deudaTotal ?? 0)) || 0),
      0
    );

    return { salesToday, lowStockCount, totalReceivable };
  }, [sales, products, customers]);

  const kdsPendingCount = useMemo(
    () =>
      business === 'drinks'
        ? sales.filter((s) => s.kdsStatus !== 'Listo' && (s.items || []).length > 0).length
        : 0,
    [business, sales]
  );

  const logoSrc = business === 'drinks' ? '/logo-bar.svg' : '/logo-pos.svg';

  // Cart Operations
  const pushProductToCart = useCallback(
    (p: Product) => {
      setCartForActiveContext((prev) => {
        const idx = prev.findIndex((it) => it.id === p.id && !it.linkedOptionId);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
          return next;
        }
        return [
          ...prev,
          {
            id: p.id,
            nombre: p.nombre,
            price: getSalePrice(p),
            cost: getCostPrice(p),
            qty: 1,
          },
        ];
      });
    },
    [setCartForActiveContext]
  );

  const handleAddProduct = useCallback(
    (p: Product) => {
      if (isItemPrepared(p)) {
        setPrepSelectorProduct(p);
        return;
      }
      const stock = Number(p.stockTotal || 0);
      if (!p.isRecipe && !isItemUnlimited(p) && stock <= 0) {
        askConfirm(
          {
            title: 'Producto sin stock',
            message: `"${p.nombre}" tiene 0 piezas en sistema. ¿Agregarlo de todos modos?`,
            confirmLabel: 'Agregar',
            tone: 'amber',
          },
          () => pushProductToCart(p)
        );
        return;
      }
      pushProductToCart(p);
    },
    [askConfirm, pushProductToCart]
  );

  const handleSelectPreparedOption = useCallback(
    (prep: Product, opt: Product) => {
      const addAction = () => {
        const cartItemId = `${prep.id}_${opt.id}`;
        setCartForActiveContext((prev) => {
          const idx = prev.findIndex((it) => it.id === cartItemId);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
            return next;
          }
          return [
            ...prev,
            {
              id: cartItemId,
              nombre: `${prep.nombre} (${opt.nombre})`,
              price: getSalePrice(prep),
              cost: getCostPrice(opt) || getCostPrice(prep),
              qty: 1,
              linkedOptionId: opt.id,
              prepId: prep.id,
            },
          ];
        });
      };

      if (!isItemUnlimited(opt) && Number(opt.stockTotal || 0) <= 0) {
        askConfirm(
          {
            title: 'Base sin stock',
            message: `"${opt.nombre}" tiene 0 piezas. ¿Agregar preparado de todos modos?`,
            confirmLabel: 'Agregar',
            tone: 'amber',
          },
          addAction
        );
        return;
      }
      addAction();
    },
    [askConfirm, setCartForActiveContext]
  );

  const handleAddCustomItem = useCallback(
    (name: string, price: number) => {
      setCartForActiveContext((prev) => [
        ...prev,
        {
          id: `custom_${Date.now()}`,
          nombre: name,
          price,
          cost: 0,
          qty: 1,
        },
      ]);
    },
    [setCartForActiveContext]
  );

  const handleUpdateQty = useCallback(
    (index: number, delta: number) => {
      setCartForActiveContext((prev) => {
        const next = [...prev];
        if (!next[index]) return prev;
        const nextQty = next[index].qty + delta;
        if (nextQty <= 0) next.splice(index, 1);
        else next[index] = { ...next[index], qty: nextQty };
        return next;
      });
    },
    [setCartForActiveContext]
  );

  const handleClearCart = useCallback(() => {
    setCartForActiveContext(() => []);
  }, [setCartForActiveContext]);

  const handleScanBarcode = useCallback(
    (code: string) => {
      const clean = normalizeTxt(code.trim());
      if (!clean) return;
      const found = products.find((p) => p.codigo && normalizeTxt(p.codigo) === clean);
      if (found) {
        handleAddProduct(found);
        notify('Escáner', `${found.nombre} agregado al ticket.`, 'success');
      } else {
        notify('Sin coincidencia', `Código "${code}" no encontrado.`, 'warning');
      }
    },
    [products, handleAddProduct, notify]
  );

  // Execute Sale with PEPS (FIFO) Batch Deduction
  const executeCheckout = useCallback(
    async (params: {
      method: PaymentMethod;
      abonoInicial: number;
      montoRecibido: number;
      cambio: number;
    }) => {
      if (cart.length === 0 || isSubmittingSale) return;
      if (params.method === 'Crédito' && selectedCustomerId === 'General') {
        notify('Cliente requerido', 'Selecciona un cliente registrado para fiar.', 'warning');
        return;
      }

      setIsSubmittingSale(true);
      try {
        const total = cart.reduce((acc, it) => acc + it.price * it.qty, 0);
        const abono = params.method === 'Crédito' ? Math.min(total, Math.max(0, params.abonoInicial)) : total;
        const pendiente = params.method === 'Crédito' ? Math.max(0, total - abono) : 0;

        const customerObj = customers.find((c) => c.id === selectedCustomerId);
        const customerName =
          selectedCustomerId === 'General' || !customerObj
            ? 'Cliente General'
            : customerObj.nombre;

        // Track mutable batch remaining across items in the same checkout
        const workingEntradas: Entrada[] = entradas.map((e) => ({ ...e }));
        const stockDecMap: Record<string, number> = {};
        const batchRemainingMap: Record<string, number> = {};

        const processedItems: SaleItem[] = cart.map((item) => {
          if (item.id.startsWith('custom_')) {
            return { ...item };
          }
          const targetId = item.linkedOptionId || item.id;
          const targetProd = products.find((p) => p.id === targetId);
          if (!targetProd || targetProd.isRecipe || isItemUnlimited(targetProd)) {
            return { ...item };
          }

          const peps = computePepsDeduction(targetProd, item.qty, workingEntradas);
          peps.batchUpdates.forEach((bu) => {
            batchRemainingMap[bu.entradaId] = bu.newRemaining;
            const targetBatch = workingEntradas.find((w) => w.id === bu.entradaId);
            if (targetBatch) targetBatch.cantidadRestante = bu.newRemaining;
          });

          stockDecMap[targetProd.id] = (stockDecMap[targetProd.id] || 0) + item.qty;

          return {
            ...item,
            cost: peps.unitCost,
            loteDeductions: peps.loteDeductions,
          };
        });

        const saleRef = doc(collection(db, getColName('ventas', business)));
        const folio = `T-${Math.floor(10000 + Math.random() * 89999)}`;
        const nowIso = new Date().toISOString();

        const salePayload: Omit<Sale, 'id'> = {
          folio,
          fecha: nowIso,
          metodo: params.method,
          cliente: customerName,
          clienteId: selectedCustomerId,
          total,
          abonoInicial: abono,
          pendiente,
          montoRecibido: params.montoRecibido,
          cambio: params.cambio,
          items: processedItems,
          ...(business === 'drinks'
            ? { mesa: activeTable || 'Barra', kdsStatus: 'Pendiente' as const }
            : {}),
        };

        const batch = writeBatch(db);
        batch.set(saleRef, salePayload);

        // Apply PEPS batch updates
        Object.entries(batchRemainingMap).forEach(([entradaId, newRemaining]) => {
          batch.update(doc(db, getColName('entradas', business), entradaId), {
            cantidadRestante: newRemaining,
          });
        });

        // Apply Product stockTotal decrements
        Object.entries(stockDecMap).forEach(([prodId, qtyToSub]) => {
          batch.update(doc(db, getColName('productos', business), prodId), {
            stockTotal: increment(-qtyToSub),
          });
        });

        // Apply Customer debt increment if credit
        if (params.method === 'Crédito' && selectedCustomerId !== 'General' && pendiente > 0) {
          batch.update(doc(db, getColName('clientes', business), selectedCustomerId), {
            deuda: increment(pendiente),
          });
        }

        await batch.commit();

        // Clear cart / table and auto-reset customer to Cliente General
        if (business === 'drinks') {
          setTablesState((prev) => ({ ...prev, [activeTable]: [] }));
        } else {
          setPosCart([]);
        }
        setSelectedCustomerId('General');
        setCheckoutOpen(false);
        setPostCheckoutSale({ id: saleRef.id, ...salePayload });
      } catch (err) {
        notify(
          'Error al cobrar',
          err instanceof Error ? err.message : 'No se pudo completar la venta.',
          'error'
        );
      } finally {
        setIsSubmittingSale(false);
      }
    },
    [
      cart,
      isSubmittingSale,
      selectedCustomerId,
      customers,
      entradas,
      products,
      db,
      business,
      activeTable,
      notify,
    ]
  );

  // KDS Dispatch (Nexus Bar only)
  const handleDispatchKds = useCallback(
    async (saleId: string) => {
      try {
        await updateDoc(doc(db, getColName('ventas', business), saleId), {
          kdsStatus: 'Listo',
        });
        notify('Comanda lista', 'Marcada como despachada.', 'success');
      } catch {
        notify('Error', 'No se pudo actualizar la comanda.', 'error');
      }
    },
    [db, business, notify]
  );

  // Sale Refund (PIN protected + PEPS batch restoration + Debt adjustment)
  const executeRefundSale = useCallback(
    async (sale: Sale, quantities: Record<number, number>) => {
      const items = sale.items || [];
      let refundAmount = 0;
      const newItems: SaleItem[] = [];
      const stockIncMap: Record<string, number> = {};
      const loteIncMap: Record<string, number> = {};

      items.forEach((it, idx) => {
        const retQty = Math.min(it.qty, Math.max(0, quantities[idx] || 0));
        let nextLoteDeductions = it.loteDeductions ? it.loteDeductions.map((ld) => ({ ...ld })) : undefined;
        if (retQty > 0) {
          refundAmount += it.price * retQty;
          if (!it.id.startsWith('custom_')) {
            const targetId = it.linkedOptionId || it.prepId || it.id;
            const targetProd = products.find((p) => p.id === targetId);
            if (targetProd && !targetProd.isRecipe && !isItemUnlimited(targetProd)) {
              stockIncMap[targetId] = (stockIncMap[targetId] || 0) + retQty;
            }
            // Restore PEPS batches proportionally & trim remaining item loteDeductions
            if (nextLoteDeductions && nextLoteDeductions.length > 0) {
              let leftToRestore = retQty;
              for (let i = nextLoteDeductions.length - 1; i >= 0 && leftToRestore > 0; i--) {
                const ld = nextLoteDeductions[i];
                const restoreTake = Math.min(leftToRestore, ld.qty);
                loteIncMap[ld.entradaId] = (loteIncMap[ld.entradaId] || 0) + restoreTake;
                ld.qty = Math.max(0, ld.qty - restoreTake);
                leftToRestore -= restoreTake;
              }
              nextLoteDeductions = nextLoteDeductions.filter((ld) => ld.qty > 0);
            }
          }
        }
        const remainingQty = it.qty - retQty;
        if (remainingQty > 0) {
          newItems.push({
            ...it,
            qty: remainingQty,
            ...(nextLoteDeductions && nextLoteDeductions.length > 0
              ? { loteDeductions: nextLoteDeductions }
              : {}),
          });
        }
      });

      if (refundAmount <= 0) return;

      const batch = writeBatch(db);

      Object.entries(stockIncMap).forEach(([prodId, qty]) => {
        if (products.some((p) => p.id === prodId)) {
          batch.update(doc(db, getColName('productos', business), prodId), {
            stockTotal: increment(qty),
          });
        }
      });

      Object.entries(loteIncMap).forEach(([entradaId, qty]) => {
        if (entradas.some((e) => e.id === entradaId)) {
          batch.update(doc(db, getColName('entradas', business), entradaId), {
            cantidadRestante: increment(qty),
          });
        }
      });

      const newTotal = newItems.reduce((acc, it) => acc + it.price * it.qty, 0);
      const oldPendiente = Number(sale.pendiente || 0);
      const paidBefore = Math.max(0, (sale.total || 0) - oldPendiente);
      const newPendiente = sale.metodo === 'Crédito' ? Math.max(0, newTotal - paidBefore) : 0;
      const debtReduction = Math.max(0, oldPendiente - newPendiente);
      const cashToReturn =
        sale.metodo === 'Crédito' ? Math.max(0, paidBefore - newTotal) : refundAmount;

      if (debtReduction > 0 && sale.clienteId && sale.clienteId !== 'General') {
        const cust = customers.find((c) => c.id === sale.clienteId);
        if (cust) {
          const curDebt = Number(cust.deuda ?? cust.deudaTotal ?? 0);
          batch.update(doc(db, getColName('clientes', business), sale.clienteId), {
            deuda: Math.max(0, curDebt - debtReduction),
          });
        }
      }

      if (cashToReturn > 0) {
        const movRef = doc(collection(db, getColName('movimientos_caja', business)));
        batch.set(movRef, {
          tipo: 'Retiro',
          concepto: `Devolución ${sale.folio || sale.id.slice(0, 6)}`,
          monto: cashToReturn,
          fecha: new Date().toISOString(),
        });
      }

      const saleRef = doc(db, getColName('ventas', business), sale.id);
      if (newItems.length === 0) {
        batch.delete(saleRef);
        setDetailSaleId(null);
      } else {
        batch.update(saleRef, {
          items: newItems,
          total: newTotal,
          pendiente: newPendiente,
          abonoInicial: Math.max(0, newTotal - newPendiente),
        });
      }

      await batch.commit();
      notify('Devolución aplicada', `Reembolso de ${formatCurrency(refundAmount)}.`, 'success');
    },
    [db, business, products, entradas, customers, notify]
  );

  const handleRefundSale = useCallback(
    async (sale: Sale, quantities: Record<number, number>) => {
      requirePin(
        'refunds',
        () => executeRefundSale(sale, quantities),
        'Autoriza la devolución del ticket'
      );
    },
    [requirePin, executeRefundSale]
  );

  // Categories CRUD
  const saveCategoriesList = useCallback(
    (nextList: string[]) => {
      setCustomCategories(nextList);
      try {
        localStorage.setItem(`pos_custom_categories_${business}`, JSON.stringify(nextList));
      } catch {
        // ignore
      }
    },
    [business]
  );

  const handleAddCategory = useCallback(
    (name: string) => {
      if (categories.some((c) => normalizeTxt(c) === normalizeTxt(name))) return;
      saveCategoriesList([...customCategories, name]);
    },
    [categories, customCategories, saveCategoriesList]
  );

  const handleRenameCategory = useCallback(
    async (oldName: string, newName: string) => {
      const next = customCategories.map((c) => (c === oldName ? newName : c));
      if (!next.includes(newName)) next.push(newName);
      saveCategoriesList(next);

      const affected = products.filter((p) => p.categoria === oldName);
      if (affected.length > 0) {
        const batch = writeBatch(db);
        affected.forEach((p) => {
          batch.update(doc(db, getColName('productos', business), p.id), {
            categoria: newName,
          });
        });
        await batch.commit();
      }
      notify('Categoría actualizada', `"${oldName}" → "${newName}"`, 'success');
    },
    [customCategories, saveCategoriesList, products, db, business, notify]
  );

  const handleDeleteCategory = useCallback(
    (name: string) => {
      askConfirm(
        {
          title: 'Eliminar categoría',
          message: `¿Quitar "${name}" de la lista de categorías?`,
          confirmLabel: 'Eliminar',
          tone: 'danger',
        },
        () => {
          saveCategoriesList(customCategories.filter((c) => c !== name));
        }
      );
    },
    [askConfirm, customCategories, saveCategoriesList]
  );

  // Product CRUD
  const handleSaveProduct = useCallback(
    async (payload: {
      id?: string;
      nombre: string;
      codigo: string;
      categoria: string;
      precioCosto: number;
      precioVenta: number;
      stockMinimo: number;
      isUnlimited: boolean;
      isPrepared: boolean;
      allowedOptionIds: string[];
    }) => {
      const colName = getColName('productos', business);
      const data: Record<string, unknown> = {
        nombre: payload.nombre,
        codigo: payload.codigo,
        categoria: payload.categoria,
        precioCosto: payload.precioCosto,
        precioVenta: payload.precioVenta,
        stockMinimo: payload.isUnlimited || payload.isPrepared ? 5 : payload.stockMinimo,
        isUnlimited: payload.isUnlimited || payload.isPrepared,
        isPrepared: payload.isPrepared,
        allowedOptionIds: payload.isPrepared ? payload.allowedOptionIds : [],
      };
      if (!payload.id) {
        data.stockTotal = payload.isUnlimited || payload.isPrepared ? 999999 : 0;
        await addDoc(collection(db, colName), data);
        notify('Producto creado', payload.nombre, 'success');
      } else {
        if (payload.isUnlimited || payload.isPrepared) {
          data.stockTotal = 999999;
        }
        await updateDoc(doc(db, colName, payload.id), data);
        notify('Producto actualizado', payload.nombre, 'success');
      }
    },
    [db, business, notify]
  );

  const handleDeleteProduct = useCallback(
    async (id: string) => {
      askConfirm(
        {
          title: 'Eliminar producto',
          message: '¿Seguro que deseas eliminar este producto del catálogo?',
          confirmLabel: 'Eliminar',
          tone: 'danger',
        },
        async () => {
          await deleteDoc(doc(db, getColName('productos', business), id));
          setProductModalState({ open: false });
          notify('Producto eliminado', 'Se quitó del catálogo.', 'info');
        }
      );
    },
    [askConfirm, db, business, notify]
  );

  // Entradas (Lotes PEPS)
  const handleSaveLoteExisting = useCallback(
    async (params: { productId: string; qty: number; cost: number }): Promise<boolean> => {
      const prod = products.find((p) => p.id === params.productId);
      if (!prod || params.qty <= 0) {
        notify('Datos inválidos', 'Selecciona un producto y cantidad mayor a cero.', 'warning');
        return false;
      }
      const batch = writeBatch(db);
      const prodRef = doc(db, getColName('productos', business), prod.id);
      const updates: Record<string, unknown> = {
        stockTotal: increment(params.qty),
      };
      if (params.cost > 0) updates.precioCosto = params.cost;
      batch.update(prodRef, updates);

      const entRef = doc(collection(db, getColName('entradas', business)));
      batch.set(entRef, {
        productoId: prod.id,
        productoNombre: prod.nombre,
        cantidad: params.qty,
        cantidadRestante: params.qty,
        costoUnitario: params.cost,
        inversionTotal: params.qty * params.cost,
        fecha: new Date().toISOString(),
      });

      await batch.commit();
      notify('Lote PEPS registrado', `+${params.qty} pzs de ${prod.nombre}`, 'success');
      return true;
    },
    [products, db, business, notify]
  );

  const handleSaveLoteNewProduct = useCallback(
    async (params: {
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
    }): Promise<boolean> => {
      if (!params.nombre || params.price <= 0) {
        notify('Datos incompletos', 'Ingresa nombre y precio de venta válido.', 'warning');
        return false;
      }

      const batch = writeBatch(db);
      const prodRef = doc(collection(db, getColName('productos', business)));
      const initialStock = params.isUnlimited || params.isPrepared ? 999999 : Math.max(0, params.qty);

      batch.set(prodRef, {
        nombre: params.nombre,
        codigo: params.codigo,
        categoria: params.categoria,
        precioCosto: params.cost,
        precioVenta: params.price,
        stockMinimo: params.stockMinimo || 5,
        stockTotal: initialStock,
        isUnlimited: params.isUnlimited || params.isPrepared,
        isPrepared: params.isPrepared,
        allowedOptionIds: params.allowedOptionIds,
      });

      if (!params.isUnlimited && !params.isPrepared && params.qty > 0) {
        const entRef = doc(collection(db, getColName('entradas', business)));
        batch.set(entRef, {
          productoId: prodRef.id,
          productoNombre: params.nombre,
          cantidad: params.qty,
          cantidadRestante: params.qty,
          costoUnitario: params.cost,
          inversionTotal: params.qty * params.cost,
          fecha: new Date().toISOString(),
        });
      }

      await batch.commit();
      notify('Producto y lote creados', params.nombre, 'success');
      return true;
    },
    [db, business, notify]
  );

  const handleSaveEditedEntrada = useCallback(
    async (entrada: Entrada, newQty: number, newCost: number) => {
      const oldQty = Number(entrada.cantidad || 0);
      const oldRem = entrada.cantidadRestante !== undefined ? Number(entrada.cantidadRestante) : oldQty;
      const diff = newQty - oldQty;
      const newRem = Math.max(0, oldRem + diff);

      const batch = writeBatch(db);
      batch.update(doc(db, getColName('entradas', business), entrada.id), {
        cantidad: newQty,
        cantidadRestante: newRem,
        costoUnitario: newCost,
        inversionTotal: newQty * newCost,
      });

      const targetProd =
        (entrada.productoId && products.find((p) => p.id === entrada.productoId)) ||
        products.find((p) => normalizeTxt(p.nombre) === normalizeTxt(entrada.productoNombre));

      if (targetProd && !isItemUnlimited(targetProd) && diff !== 0) {
        batch.update(doc(db, getColName('productos', business), targetProd.id), {
          stockTotal: Math.max(0, Number(targetProd.stockTotal || 0) + diff),
          ...(newCost > 0 ? { precioCosto: newCost } : {}),
        });
      }

      await batch.commit();
      notify('Entrada actualizada', entrada.productoNombre, 'success');
    },
    [db, business, products, notify]
  );

  const handleQuickAdjustBatch = useCallback(
    (params: {
      entrada: Entrada;
      product?: Product;
      currentRemaining: number;
      newRemaining: number;
      syncStock: boolean;
      reasonMode: 'ventas' | 'merma';
      motivo?: string;
    }) => {
      const qtyInit = Math.max(0, Number(params.entrada.cantidad || 0));
      const clampedNewRem = Math.max(0, Math.min(qtyInit, Math.round(params.newRemaining)));
      const diff = clampedNewRem - params.currentRemaining;
      const actionKey: ProtectedAction =
        params.reasonMode === 'merma' && diff < 0 ? 'mermas' : 'editEntries';

      requirePin(
        actionKey,
        async () => {
          try {
            const batch = writeBatch(db);
            batch.update(doc(db, getColName('entradas', business), params.entrada.id), {
              cantidadRestante: clampedNewRem,
            });

            const targetProd =
              params.product ||
              (params.entrada.productoId &&
                products.find((p) => p.id === params.entrada.productoId)) ||
              products.find(
                (p) => normalizeTxt(p.nombre) === normalizeTxt(params.entrada.productoNombre || '')
              );

            if (params.syncStock && targetProd && !isItemUnlimited(targetProd) && diff !== 0) {
              batch.update(doc(db, getColName('productos', business), targetProd.id), {
                stockTotal: Math.max(0, Number(targetProd.stockTotal || 0) + diff),
              });
            }

            if (params.reasonMode === 'merma' && diff < 0) {
              const lossQty = Math.abs(diff);
              const unitCost =
                Number(params.entrada.costoUnitario ?? params.entrada.costo ?? 0) ||
                (qtyInit > 0 && Number(params.entrada.inversionTotal || 0) > 0
                  ? Number(params.entrada.inversionTotal) / qtyInit
                  : targetProd
                    ? getCostPrice(targetProd)
                    : 0);

              const mermaRef = doc(collection(db, getColName('mermas', business)));
              batch.set(mermaRef, {
                productoId: targetProd?.id || params.entrada.productoId || '',
                productoNombre: targetProd?.nombre || params.entrada.productoNombre || 'Producto',
                motivo: params.motivo?.trim() || 'Ajuste rápido / baja de lote',
                tipoAjuste: 'conteo',
                cantidadPerdida: lossQty,
                costoTotalPerdida: lossQty * unitCost,
                fecha: new Date().toISOString(),
                loteDeductions: [
                  {
                    entradaId: params.entrada.id,
                    qty: lossQty,
                    costoUnitario: unitCost,
                  },
                ],
              });
            }

            await batch.commit();
            notify(
              clampedNewRem === 0 ? 'Lote liquidado' : 'Lote ajustado',
              `${targetProd?.nombre || params.entrada.productoNombre}: quedan ${clampedNewRem}/${qtyInit} pzs`,
              'success'
            );
          } catch {
            notify('Error', 'No se pudo actualizar el lote.', 'error');
          }
        },
        'Autoriza el ajuste rápido de lote'
      );
    },
    [requirePin, db, business, products, notify]
  );

  // Mermas & Conteo Físico (PIN Protected + PEPS Deduction)
  const handleSaveMerma = useCallback(
    async (params: {
      product: Product;
      mode: 'merma' | 'conteo';
      qtyOrStock: number;
      motivo: string;
    }): Promise<boolean> => {
      if (!params.motivo.trim()) {
        notify('Motivo requerido', 'Indica el motivo del ajuste o merma.', 'warning');
        return false;
      }

      const currentStock = Number(params.product.stockTotal || 0);
      const lossQty =
        params.mode === 'merma'
          ? Math.max(0, params.qtyOrStock)
          : currentStock - Math.max(0, params.qtyOrStock);

      if (lossQty === 0) {
        notify('Sin diferencia', 'La cantidad coincide con el inventario actual.', 'info');
        return false;
      }

      const actionKey: ProtectedAction = params.mode === 'conteo' ? 'manualStock' : 'mermas';

      return new Promise<boolean>((resolve) => {
        requirePin(
          actionKey,
          async () => {
            try {
              const batch = writeBatch(db);
              const nextStock =
                params.mode === 'merma'
                  ? Math.max(0, currentStock - lossQty)
                  : Math.max(0, params.qtyOrStock);

              batch.update(doc(db, getColName('productos', business), params.product.id), {
                stockTotal: nextStock,
              });

              let totalCostLoss = 0;
              let loteDeductions = undefined;

              if (lossQty > 0) {
                const peps = computePepsDeduction(params.product, lossQty, entradas);
                totalCostLoss = peps.totalCost;
                loteDeductions = peps.loteDeductions;
                peps.batchUpdates.forEach((bu) => {
                  batch.update(doc(db, getColName('entradas', business), bu.entradaId), {
                    cantidadRestante: bu.newRemaining,
                  });
                });
              } else {
                // Physical count surplus (negative loss = inventory gain)
                totalCostLoss = lossQty * getCostPrice(params.product);
              }

              const mermaRef = doc(collection(db, getColName('mermas', business)));
              batch.set(mermaRef, {
                productoId: params.product.id,
                productoNombre: params.product.nombre,
                motivo: params.motivo,
                tipoAjuste: params.mode,
                cantidadPerdida: lossQty,
                costoTotalPerdida: totalCostLoss,
                fecha: new Date().toISOString(),
                ...(loteDeductions ? { loteDeductions } : {}),
              });

              await batch.commit();
              notify('Ajuste aplicado', `${params.product.nombre} actualizado.`, 'success');
              resolve(true);
            } catch {
              notify('Error', 'No se pudo aplicar la merma.', 'error');
              resolve(false);
            }
          },
          params.mode === 'conteo'
            ? 'Autoriza el ajuste físico de inventario'
            : 'Autoriza el registro de merma'
        );
      });
    },
    [requirePin, db, business, entradas, notify]
  );

  // Expenses CRUD (with Insumos + optional PIN guard)
  const handleSaveExpense = useCallback(
    async (data: {
      id?: string;
      concepto: string;
      categoria: ExpenseCategory;
      monto: number;
    }): Promise<boolean> => {
      return new Promise<boolean>((resolve) => {
        requirePin(
          'expenses',
          async () => {
            try {
              const colName = getColName('gastos', business);
              if (data.id) {
                await updateDoc(doc(db, colName, data.id), {
                  concepto: data.concepto,
                  categoria: data.categoria,
                  monto: data.monto,
                });
                notify('Gasto actualizado', data.concepto, 'success');
              } else {
                await addDoc(collection(db, colName), {
                  concepto: data.concepto,
                  categoria: data.categoria,
                  monto: data.monto,
                  fecha: new Date().toISOString(),
                });
                notify('Gasto registrado', `${data.categoria} · ${formatCurrency(data.monto)}`, 'success');
              }
              resolve(true);
            } catch {
              notify('Error', 'No se pudo guardar el gasto.', 'error');
              resolve(false);
            }
          },
          'Autoriza el registro del gasto'
        );
      });
    },
    [requirePin, db, business, notify]
  );

  const handleDeleteExpense = useCallback(
    (expense: Expense) => {
      askConfirm(
        {
          title: 'Eliminar gasto',
          message: `¿Eliminar "${expense.concepto}" por ${formatCurrency(expense.monto)}?`,
          confirmLabel: 'Eliminar',
          tone: 'danger',
        },
        () => {
          requirePin('expenses', async () => {
            await deleteDoc(doc(db, getColName('gastos', business), expense.id));
            notify('Gasto eliminado', expense.concepto, 'info');
          });
        }
      );
    },
    [askConfirm, requirePin, db, business, notify]
  );

  // Customers CRUD & Debt Payments
  const handleSaveCustomer = useCallback(
    async (data: { id?: string; nombre: string; telefono: string }) => {
      const colName = getColName('clientes', business);
      if (data.id) {
        await updateDoc(doc(db, colName, data.id), {
          nombre: data.nombre,
          telefono: data.telefono,
        });
        notify('Cliente actualizado', data.nombre, 'success');
      } else {
        const docRef = await addDoc(collection(db, colName), {
          nombre: data.nombre,
          telefono: data.telefono,
          deuda: 0,
        });
        setSelectedCustomerId(docRef.id);
        notify('Cliente registrado', data.nombre, 'success');
      }
    },
    [db, business, notify]
  );

  const handleDeleteCustomer = useCallback(
    async (id: string) => {
      askConfirm(
        {
          title: 'Eliminar cliente',
          message: '¿Seguro que deseas eliminar este cliente?',
          confirmLabel: 'Eliminar',
          tone: 'danger',
        },
        async () => {
          await deleteDoc(doc(db, getColName('clientes', business), id));
          if (selectedCustomerId === id) setSelectedCustomerId('General');
          setCustomerModalState({ open: false, customer: null });
          notify('Cliente eliminado', 'Registro borrado.', 'info');
        }
      );
    },
    [askConfirm, db, business, selectedCustomerId, notify]
  );

  const abonoCustomerObj = useMemo(
    () => customers.find((c) => c.id === abonoCustomerId) || null,
    [customers, abonoCustomerId]
  );

  const handleOpenAbono = useCallback(
    (customerId: string) => {
      const cust = customers.find((c) => c.id === customerId);
      const debt = cust ? Number(cust.deuda ?? cust.deudaTotal ?? 0) : 0;
      setAbonoCustomerId(customerId);
      setAbonoAmount(debt > 0 ? String(debt) : '');
    },
    [customers]
  );

  const handleConfirmAbono = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!abonoCustomerObj || abonoBusy) return;
      const amount = parseFloat(abonoAmount);
      const currentDebt = Number(abonoCustomerObj.deuda ?? abonoCustomerObj.deudaTotal ?? 0);
      if (!amount || amount <= 0) return;
      const effective = Math.min(amount, currentDebt > 0 ? currentDebt : amount);

      setAbonoBusy(true);
      try {
        const batch = writeBatch(db);
        let remainingPayment = effective;

        const pendingTickets = sales
          .filter(
            (s) =>
              (s.pendiente || 0) > 0 &&
              (s.clienteId === abonoCustomerObj.id ||
                normalizeTxt(s.cliente) === normalizeTxt(abonoCustomerObj.nombre))
          )
          .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());

        for (const t of pendingTickets) {
          if (remainingPayment <= 0) break;
          const pay = Math.min(remainingPayment, t.pendiente);
          batch.update(doc(db, getColName('ventas', business), t.id), {
            pendiente: Math.max(0, t.pendiente - pay),
          });
          remainingPayment -= pay;
        }

        batch.update(doc(db, getColName('clientes', business), abonoCustomerObj.id), {
          deuda: Math.max(0, currentDebt - effective),
        });

        const movRef = doc(collection(db, getColName('movimientos_caja', business)));
        batch.set(movRef, {
          tipo: 'Ingreso',
          concepto: `Abono: ${abonoCustomerObj.nombre}`,
          monto: effective,
          fecha: new Date().toISOString(),
        });

        await batch.commit();
        setAbonoCustomerId(null);
        setAbonoAmount('');
        notify('Abono aplicado', `${abonoCustomerObj.nombre} · ${formatCurrency(effective)}`, 'success');
      } finally {
        setAbonoBusy(false);
      }
    },
    [abonoCustomerObj, abonoBusy, abonoAmount, sales, db, business, notify]
  );

  // Caja Chica Movement
  const handleAddCajaMovement = useCallback(
    async (tipo: 'Ingreso' | 'Retiro', concepto: string, monto: number) => {
      await addDoc(collection(db, getColName('movimientos_caja', business)), {
        tipo,
        concepto,
        monto,
        fecha: new Date().toISOString(),
      });
      notify(tipo, `${concepto} · ${formatCurrency(monto)}`, 'success');
    },
    [db, business, notify]
  );

  // Security Config Save
  const handleSaveSecurityConfig = useCallback(
    async (next: SecurityConfig) => {
      setSecurityConfig(next);
      try {
        localStorage.setItem(`pos_security_${business}`, JSON.stringify(next));
      } catch {
        // ignore
      }
      await setDoc(doc(db, getColName('configuracion', business), 'security'), next, {
        merge: true,
      });
      notify('Seguridad actualizada', 'Configuración de NIP guardada.', 'success');
    },
    [db, business, notify]
  );

  // QR Menu URL Save

  const handleSaveQrUrl = useCallback(
    async (url: string) => {
      localStorage.setItem(`pos_qr_menu_link_${business}`, url);
      await handleSaveSecurityConfig({ ...securityConfig, qrMenuUrl: url });
    },
    [business, securityConfig, handleSaveSecurityConfig]
  );

  // Active detail sale
  const activeDetailSale = useMemo(
    () => sales.find((s) => s.id === detailSaleId) || null,
    [sales, detailSaleId]
  );

  const editingProduct = useMemo(
    () => products.find((p) => p.id === productModalState.productId) || null,
    [products, productModalState.productId]
  );

  const cartTotal = useMemo(
    () => cart.reduce((acc, it) => acc + it.price * it.qty, 0),
    [cart]
  );

  return (
    <div className="nexus-shell flex h-[100dvh] w-screen flex-col overflow-hidden text-slate-100 select-none">
      {/* HEADER */}
      <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-1.5 border-b border-white/[0.06] bg-slate-900/80 px-2.5 backdrop-blur-xl shadow-[0_4px_24px_-8px_rgba(0,0,0,0.7)] sm:gap-2 sm:px-5">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Abrir menú"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.06] bg-slate-800/80 text-slate-200 transition-colors hover:bg-slate-700 sm:h-10 sm:w-10"
          >
            <Menu className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>

          <select
            value={business}
            onChange={(e) => handleChangeBusiness(e.target.value as BusinessId)}
            aria-label="Seleccionar sucursal"
            className="h-9 max-w-[110px] truncate rounded-xl border border-indigo-400/30 bg-slate-950/90 px-2 text-xs font-bold text-indigo-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] focus:border-indigo-400 focus:outline-none sm:h-10 sm:max-w-none sm:px-2.5 sm:text-sm"
          >
            <option value="drinks">Nexus Bar</option>
            <option value="comercial">Nexus POS</option>
          </select>

          <span
            title={isOnline ? 'En línea' : 'Sin conexión'}
            className={`hidden items-center gap-1 text-xs font-semibold sm:inline-flex ${
              isOnline ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {/* STRICTLY ONLY IN NEXUS BAR ('drinks') */}
          {business === 'drinks' && (
            <>
              <button
                type="button"
                onClick={() => setTablesOpen(true)}
                aria-label={`Mesa activa: ${activeTable}`}
                title={`Mesa: ${activeTable}`}
                className="flex h-9 w-9 items-center justify-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/15 text-xs font-bold text-amber-300 hover:bg-amber-500/25 whitespace-nowrap sm:h-10 sm:w-auto sm:px-2.5"
              >
                <Utensils className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                <span className="hidden max-w-[68px] truncate sm:inline">{activeTable}</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('kds')}
                aria-label="Comandas KDS"
                title="Comandas KDS"
                className={`relative flex h-9 w-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap sm:h-10 sm:w-auto sm:px-2.5 ${
                  activeTab === 'kds'
                    ? 'border-emerald-400 bg-emerald-600 text-white'
                    : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                }`}
              >
                <UtensilsCrossed className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">KDS</span>
                {kdsPendingCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[9px] font-bold text-white sm:static sm:h-5 sm:min-w-[20px] sm:text-[10px]">
                    {kdsPendingCount}
                  </span>
                )}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => handleNavigate('home')}
            aria-label="Inicio"
            title="Inicio"
            className={`flex h-9 w-9 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-all sm:h-10 sm:w-auto sm:px-2.5 ${
              activeTab === 'home'
                ? 'btn-premium-indigo text-white'
                : 'border border-white/[0.06] bg-slate-800/70 text-slate-300 hover:bg-slate-700/80'
            }`}
          >
            <Home className="h-4 w-4" />
            <span className="hidden md:inline">Inicio</span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('venta')}
            aria-label="Venta rápida"
            title="Venta rápida"
            className={`flex h-9 w-9 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap sm:h-10 sm:w-auto sm:px-3 ${
              activeTab === 'venta'
                ? 'btn-premium-emerald text-white'
                : 'btn-premium-indigo text-white'
            }`}
          >
            <ShoppingCart className="h-4 w-4" />
            <span className="hidden sm:inline">Venta</span>
          </button>

          <button
            type="button"
            onClick={() => setTransferOpen(true)}
            aria-label="Datos SPEI"
            title="Datos SPEI"
            className="flex h-9 w-9 items-center justify-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/10 text-xs font-bold text-cyan-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] hover:bg-cyan-500/20 whitespace-nowrap sm:h-10 sm:w-auto sm:px-2.5"
          >
            <Landmark className="h-4 w-4" />
            <span className="hidden sm:inline">SPEI</span>
          </button>
        </div>
      </header>

      {/* SIDEBAR DRAWER */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-50 flex bg-black/75 backdrop-blur-sm"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-72 flex-col border-r border-white/[0.07] bg-slate-900/95 backdrop-blur-xl shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h2 className="font-display text-base font-extrabold text-white">
                  {getBusinessLabel(business)}
                </h2>
                <p className="text-[11px] font-medium text-indigo-400">
                  {isOnline ? 'Sincronización activa' : 'Modo sin internet'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="flex-1 space-y-1 overflow-y-auto p-3 text-sm">
              <button
                type="button"
                onClick={() => handleNavigate('home')}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 font-semibold transition-colors ${
                  activeTab === 'home'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Home className="h-4 w-4 text-indigo-400" />
                <span>Inicio</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavigate('venta')}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 font-semibold transition-colors ${
                  activeTab === 'venta'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <ShoppingCart className="h-4 w-4 text-emerald-400" />
                <span>Venta</span>
              </button>

              {business === 'drinks' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleNavigate('kds')}
                    className={`flex min-h-[42px] w-full items-center justify-between rounded-xl px-3.5 font-semibold transition-colors ${
                      activeTab === 'kds'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <UtensilsCrossed className="h-4 w-4 text-emerald-400" />
                      <span>Comandas</span>
                    </span>
                    {kdsPendingCount > 0 && (
                      <span className="rounded-full bg-rose-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                        {kdsPendingCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSidebarOpen(false);
                      setTablesOpen(true);
                    }}
                    className="flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 font-semibold text-amber-300 hover:bg-slate-800"
                  >
                    <Utensils className="h-4 w-4" />
                    <span>Mesas ({activeTable})</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => handleNavigate('historial')}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 font-semibold transition-colors ${
                  activeTab === 'historial'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <History className="h-4 w-4 text-indigo-400" />
                <span>Historial</span>
              </button>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setInvMenuOpen((v) => !v)}
                  className="flex min-h-[42px] w-full items-center justify-between rounded-xl px-3.5 font-semibold text-slate-300 hover:bg-slate-800"
                >
                  <span className="flex items-center gap-3">
                    <Package className="h-4 w-4 text-indigo-400" />
                    <span>Inventarios</span>
                  </span>
                  <span className="text-xs text-slate-500">{invMenuOpen ? '−' : '+'}</span>
                </button>
                {invMenuOpen && (
                  <div className="ml-6 mt-1 space-y-1 border-l border-slate-800 pl-3 text-xs">
                    {(
                      [
                        { sub: 'prodList', label: 'Productos' },
                        { sub: 'lotes', label: 'Entradas PEPS' },
                        { sub: 'ajustes', label: 'Mermas' },
                        { sub: 'gastos', label: 'Gastos' },
                      ] as Array<{ sub: InvSubTab; label: string }>
                    ).map((item) => (
                      <button
                        key={item.sub}
                        type="button"
                        onClick={() => handleNavigate('inventario', { subTab: item.sub })}
                        className={`block min-h-[36px] w-full rounded-lg px-2.5 text-left font-medium transition-colors ${
                          activeTab === 'inventario' && invSubTab === item.sub
                            ? 'bg-indigo-600/25 font-bold text-indigo-300'
                            : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleNavigate('clientes', { customerFilter: 'fiados' })}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 font-semibold transition-colors ${
                  activeTab === 'clientes'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Users className="h-4 w-4 text-amber-400" />
                <span>Clientes</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavigate('utilidades')}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 font-semibold transition-colors ${
                  activeTab === 'utilidades'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <BarChart3 className="h-4 w-4 text-rose-400" />
                <span>Finanzas</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavigate('reinversion')}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 font-semibold transition-colors ${
                  activeTab === 'reinversion'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Boxes className="h-4 w-4 text-emerald-400" />
                <span>Inversión</span>
              </button>

              <div className="my-2 border-t border-slate-800 pt-2 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setSidebarOpen(false);
                    setCajaOpen(true);
                  }}
                  className="flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 font-semibold text-slate-300 hover:bg-slate-800"
                >
                  <Vault className="h-4 w-4 text-amber-400" />
                  <span>Caja Chica</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSidebarOpen(false);
                    setQrMenuOpen(true);
                  }}
                  className="flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 font-semibold text-slate-300 hover:bg-slate-800"
                >
                  <QrCode className="h-4 w-4 text-indigo-400" />
                  <span>Menú QR</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSidebarOpen(false);
                    setPinSettingsOpen(true);
                  }}
                  className="flex min-h-[42px] w-full items-center justify-between rounded-xl px-3.5 font-semibold text-slate-300 hover:bg-slate-800"
                >
                  <span className="flex items-center gap-3">
                    <Shield className="h-4 w-4 text-emerald-400" />
                    <span>Seguridad NIP</span>
                  </span>
                  <span
                    className={`text-[10px] font-bold ${
                      securityConfig.pinEnabled ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {securityConfig.pinEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSidebarOpen(false);
                    requirePin('dbConfig', () => setConfigModalOpen(true));
                  }}
                  className="flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 font-semibold text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <Database className="h-4 w-4" />
                  <span>Config DB</span>
                </button>
              </div>
            </nav>

            <div className="border-t border-slate-800 p-3">
              <PWAInstallButton variant="full" />
            </div>
          </aside>
        </div>
      )}

      {/* MAIN VIEW AREA */}
      <main className="flex min-h-0 flex-1 overflow-hidden">
        {activeTab === 'home' && (
          <HomeView
            business={business}
            isOnline={isOnline}
            logoSrc={logoSrc}
            salesToday={homeMetrics.salesToday}
            lowStockCount={homeMetrics.lowStockCount}
            totalReceivable={homeMetrics.totalReceivable}
            onNavigate={(tab, opts) => handleNavigate(tab, opts)}
          />
        )}

        {activeTab === 'venta' && (
          <VentaView
            business={business}
            products={products}
            customers={customers}
            sales={sales}
            categories={categories}
            cart={cart}
            selectedCustomerId={selectedCustomerId}
            activeTable={activeTable}
            isSubmitting={isSubmittingSale}
            onSelectCustomer={(id) => setSelectedCustomerId(id)}
            onCreateCustomer={(prefillName) =>
              setCustomerModalState({ open: true, customer: null, prefillName })
            }
            onAddProduct={handleAddProduct}
            onUpdateQty={handleUpdateQty}
            onClearCart={handleClearCart}
            onOpenCustomItem={() => setCustomItemOpen(true)}
            onOpenScanner={() => setScannerOpen(true)}
            onOpenTables={() => setTablesOpen(true)}
            onOpenCheckout={(method) => {
              setCheckoutInitialMethod(method || 'Efectivo');
              setCheckoutOpen(true);
            }}
          />
        )}

        {activeTab === 'kds' && business === 'drinks' && (
          <KdsView sales={sales} onDispatch={handleDispatchKds} />
        )}

        {activeTab === 'historial' && (
          <HistorialView
            business={business}
            sales={sales}
            onOpenSaleDetail={(id) => setDetailSaleId(id)}
          />
        )}

        {activeTab === 'inventario' && (
          <InventarioView
            business={business}
            activeSubTab={invSubTab}
            onChangeSubTab={setInvSubTab}
            lowStockFilter={lowStockFilter}
            onToggleLowStockFilter={setLowStockFilter}
            products={products}
            categories={categories}
            entradas={entradas}
            mermas={mermas}
            expenses={expenses}
            onOpenManageCategories={() => setManageCatsOpen(true)}
            onOpenProductModal={(pid) => setProductModalState({ open: true, productId: pid })}
            onSaveLoteExisting={handleSaveLoteExisting}
            onSaveLoteNewProduct={handleSaveLoteNewProduct}
            onOpenEditEntrada={(ent) =>
              requirePin('editEntries', () => setEditEntradaTarget(ent))
            }
            onSaveMerma={handleSaveMerma}
            onOpenExpenseModal={(exp) =>
              setExpenseModalState({ open: true, expense: exp || null })
            }
            onDeleteExpense={handleDeleteExpense}
          />
        )}

        {activeTab === 'clientes' && (
          <ClientesView
            customers={customers}
            sales={sales}
            filterMode={customerFilterMode}
            onChangeFilterMode={setCustomerFilterMode}
            onOpenCustomerModal={(cust) =>
              setCustomerModalState({ open: true, customer: cust || null })
            }
            onOpenConsolidated={(cid) => setConsolidatedCustomerId(cid)}
            onPayDebt={handleOpenAbono}
          />
        )}

        {activeTab === 'utilidades' && (
          <FinanzasView
            business={business}
            products={products}
            sales={sales}
            expenses={expenses}
            mermas={mermas}
          />
        )}

        {activeTab === 'reinversion' && (
          <ReinversionView
            products={products}
            entradas={entradas}
            sales={sales}
            mermas={mermas}
            categories={categories}
            onAdjustBatch={handleQuickAdjustBatch}
          />
        )}
      </main>

      {/* MODALS */}
      <CheckoutModal
        open={checkoutOpen}
        business={business}
        total={cartTotal}
        customers={customers}
        selectedCustomerId={selectedCustomerId}
        initialMethod={checkoutInitialMethod}
        isSubmitting={isSubmittingSale}
        onSelectCustomer={(id) => setSelectedCustomerId(id)}
        onCreateCustomer={(prefillName) =>
          setCustomerModalState({ open: true, customer: null, prefillName })
        }
        onClose={() => setCheckoutOpen(false)}
        onConfirm={executeCheckout}
      />

      <PostCheckoutModal
        sale={postCheckoutSale}
        business={business}
        customers={customers}
        onClose={() => setPostCheckoutSale(null)}
      />

      <CustomItemModal
        open={customItemOpen}
        onClose={() => setCustomItemOpen(false)}
        onAdd={handleAddCustomItem}
      />

      <ScannerModal
        open={scannerOpen}
        onScan={handleScanBarcode}
        onClose={() => setScannerOpen(false)}
      />

      <OptionsSelectorModal
        prepProduct={prepSelectorProduct}
        products={products}
        onClose={() => setPrepSelectorProduct(null)}
        onSelectOption={handleSelectPreparedOption}
      />

      {business === 'drinks' && (
        <TableModal
          open={tablesOpen}
          tablesState={tablesState}
          activeTable={activeTable}
          onSelectTable={(t) => setActiveTable(t)}
          onCreateTable={(name) => {
            setTablesState((prev) => ({
              ...prev,
              [name]: prev[name] || [],
            }));
            setActiveTable(name);
          }}
          onClose={() => setTablesOpen(false)}
        />
      )}

      <SaleDetailModal
        sale={activeDetailSale}
        business={business}
        customers={customers}
        onClose={() => setDetailSaleId(null)}
        onRefund={handleRefundSale}
      />

      <ProductModal
        open={productModalState.open}
        editingProduct={editingProduct}
        products={products}
        categories={categories}
        onClose={() => setProductModalState({ open: false })}
        onOpenManageCategories={() => setManageCatsOpen(true)}
        onSave={handleSaveProduct}
        onDelete={handleDeleteProduct}
      />

      <ManageCategoriesModal
        open={manageCatsOpen}
        categories={categories}
        onClose={() => setManageCatsOpen(false)}
        onAdd={handleAddCategory}
        onRename={(oldN, newN) => void handleRenameCategory(oldN, newN)}
        onDelete={handleDeleteCategory}
      />

      <ExpenseModal
        open={expenseModalState.open}
        editingExpense={expenseModalState.expense}
        onClose={() => setExpenseModalState({ open: false, expense: null })}
        onSave={handleSaveExpense}
      />

      <EditEntradaModal
        entrada={editEntradaTarget}
        onClose={() => setEditEntradaTarget(null)}
        onSave={handleSaveEditedEntrada}
      />

      <CustomerModal
        open={customerModalState.open}
        editingCustomer={customerModalState.customer}
        prefillName={customerModalState.prefillName}
        onClose={() => setCustomerModalState({ open: false, customer: null })}
        onSave={handleSaveCustomer}
        onDelete={handleDeleteCustomer}
      />

      <DebtConsolidatedModal
        customerId={consolidatedCustomerId}
        business={business}
        customers={customers}
        sales={sales}
        filterMode={customerFilterMode}
        onClose={() => setConsolidatedCustomerId(null)}
        onPayDebt={handleOpenAbono}
      />

      <CajaModal
        open={cajaOpen}
        business={business}
        sales={sales}
        cajaMovs={cajaMovs}
        expenses={expenses}
        onClose={() => setCajaOpen(false)}
        onAddMovement={handleAddCajaMovement}
      />

      <TransferModal
        open={transferOpen}
        business={business}
        onClose={() => setTransferOpen(false)}
        onNotify={(msg) => notify('SPEI', msg, 'info')}
      />

      <QrMenuModal
        open={qrMenuOpen}
        business={business}
        initialUrl={securityConfig.qrMenuUrl || ''}
        onSaveUrl={(url) => void handleSaveQrUrl(url)}
        onClose={() => setQrMenuOpen(false)}
      />

      <ConfigModal
        open={configModalOpen}
        currentConfigJson={JSON.stringify(getStoredFirebaseConfig(), null, 2)}
        onSave={(jsonStr) => {
          try {
            saveStoredFirebaseConfig(jsonStr);
            setConfigModalOpen(false);
            notify('Configuración guardada', 'Reinicia la pestaña si cambiaste el proyecto.', 'success');
          } catch (err) {
            notify(
              'JSON inválido',
              err instanceof Error ? err.message : 'Verifica la estructura.',
              'error'
            );
          }
        }}
        onClose={() => setConfigModalOpen(false)}
        onCopied={() => notify('Copiado', 'Configuración JSON copiada.', 'info')}
      />

      <PinSettingsModal
        open={pinSettingsOpen}
        business={business}
        config={securityConfig}
        onClose={() => setPinSettingsOpen(false)}
        onSaveConfig={handleSaveSecurityConfig}
        onRequestSetPin={() => {
          pendingPinActionRef.current = null;
          setPinModalState({
            open: true,
            mode: 'create',
            title: 'Configurar NIP',
            subtitle: 'Ingresa 4 dígitos',
          });
        }}
      />

      <PinModal
        open={pinModalState.open}
        mode={pinModalState.mode}
        title={pinModalState.title}
        subtitle={pinModalState.subtitle}
        expectedHash={securityConfig.pinHash}
        onSuccess={(_code, hash) => {
          setPinModalState((prev) => ({ ...prev, open: false }));
          if (pinModalState.mode === 'create') {
            void handleSaveSecurityConfig({
              ...securityConfig,
              pinHash: hash,
              pinEnabled: true,
            });
          } else if (pendingPinActionRef.current) {
            const fn = pendingPinActionRef.current;
            pendingPinActionRef.current = null;
            void fn();
          }
        }}
        onCancel={() => {
          pendingPinActionRef.current = null;
          setPinModalState((prev) => ({ ...prev, open: false }));
        }}
      />

      {/* Abono / Debt Payment Modal */}
      {abonoCustomerObj && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmAbono}
            className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-6"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div>
                <h3 className="font-display text-sm font-bold text-emerald-400">
                  Registrar Abono
                </h3>
                <p className="text-xs font-semibold text-white">{abonoCustomerObj.nombre}</p>
              </div>
              <button
                type="button"
                onClick={() => setAbonoCustomerId(null)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950 p-3.5 text-xs">
              <span className="text-slate-400">Adeudo actual</span>
              <span className="font-mono text-base font-bold text-rose-400 tabular-nums">
                {formatCurrency(
                  Number(abonoCustomerObj.deuda ?? abonoCustomerObj.deudaTotal ?? 0)
                )}
              </span>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs text-slate-400">Monto del abono ($)</label>
                <button
                  type="button"
                  onClick={() =>
                    setAbonoAmount(
                      String(Number(abonoCustomerObj.deuda ?? abonoCustomerObj.deudaTotal ?? 0))
                    )
                  }
                  className="text-xs font-bold text-emerald-400 hover:underline"
                >
                  Liquidar todo
                </button>
              </div>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={abonoAmount}
                onChange={(e) => setAbonoAmount(e.target.value)}
                required
                autoFocus
                className="h-12 w-full rounded-2xl border border-slate-800 bg-slate-950 px-3 font-mono text-lg font-bold text-emerald-400 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAbonoCustomerId(null)}
                className="min-h-[44px] flex-1 rounded-2xl bg-slate-800 text-xs font-bold text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={abonoBusy}
                className="min-h-[44px] flex-1 rounded-2xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {abonoBusy ? 'Aplicando...' : 'Aplicar Abono'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Custom In-App Confirmation Modal */}
      {confirmState.open && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xs space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-5">
            <h3 className="font-display text-sm font-bold text-white">{confirmState.title}</h3>
            <p className="text-xs leading-relaxed text-slate-300">{confirmState.message}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  pendingConfirmRef.current = null;
                  setConfirmState((prev) => ({ ...prev, open: false }));
                }}
                className="min-h-[42px] flex-1 rounded-xl bg-slate-800 text-xs font-bold text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = pendingConfirmRef.current;
                  pendingConfirmRef.current = null;
                  setConfirmState((prev) => ({ ...prev, open: false }));
                  if (fn) void fn();
                }}
                className={`min-h-[42px] flex-1 rounded-xl text-xs font-bold text-white ${
                  confirmState.tone === 'danger'
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : confirmState.tone === 'amber'
                      ? 'bg-amber-600 hover:bg-amber-500'
                      : 'bg-indigo-600 hover:bg-indigo-500'
                }`}
              >
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Stack */}
      <div className="pointer-events-none fixed right-3 top-16 z-[100] flex max-w-xs flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-2xl border bg-slate-900/95 p-3 shadow-2xl backdrop-blur-md ${
              t.type === 'success'
                ? 'border-emerald-500/40'
                : t.type === 'error'
                  ? 'border-rose-500/40'
                  : t.type === 'warning'
                    ? 'border-amber-500/40'
                    : 'border-indigo-500/40'
            }`}
          >
            {t.type === 'success' && (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            )}
            {t.type === 'error' && (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            )}
            {t.type === 'warning' && (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            )}
            {t.type === 'info' && <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />}
            <div className="min-w-0 text-xs">
              <p className="font-bold text-white">{t.title}</p>
              <p className="text-slate-300">{t.message}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
