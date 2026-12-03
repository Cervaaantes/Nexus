import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  increment,
  onSnapshot,
  setDoc,
  updateDoc,
  waitForPendingWrites,
  writeBatch,
  type Firestore,
  type WriteBatch,
} from 'firebase/firestore';
import {
  AlertTriangle,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CloudUpload,
  History,
  Home,
  Info,
  Landmark,
  Lock,
  Menu,
  Moon,
  Package,
  ShoppingCart,
  Sliders,
  Sun,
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
  ComboComponent,
  ComboItemDeduction,
  ConfigSubTab,
  Customer,
  Entrada,
  Expense,
  ExpenseCategory,
  FinanzasSubTab,
  InvSubTab,
  Merma,
  PaymentMethod,
  PaymentSplit,
  Product,
  ProtectedAction,
  Sale,
  SaleItem,
  SecurityConfig,
  StockTransferLog,
  StylePreset,
  SurfacePattern,
  TabId,
  ThemeMode,
} from './types/pos';
import {
  computeLocationDeductionMap,
  computeLocationRestoreMap,
  computePepsDeduction,
  formatCurrency,
  getBusinessLabel,
  getCostPrice,
  getDefaultSecurityConfig,
  getEffectiveStock,
  getLocalDateKey,
  getNextConsecutiveTicketFolio,
  getSalePrice,
  getStorageLocations,
  isItemCombo,
  isItemPrepared,
  isItemUnlimited,
  normalizeTxt,
} from './utils/posHelpers';
import {
  CUSTOM_VAR_KEYS,
  VALID_STYLE_PRESETS,
  buildCustomThemeVars,
} from './utils/themePalette';
import {
  getColName,
  getStoredFirebaseConfig,
  initFirebaseClient,
  saveStoredFirebaseConfig,
  testFirestoreServerConnection,
} from './services/firebase';
import { PWAInstallButton } from './components/PWAInstallButton';
import { BrandLogo } from './components/BrandLogo';
import { CheckoutModal } from './components/CheckoutModal';
import { PostCheckoutModal } from './components/PostCheckoutModal';
import { PinModal } from './components/PinModal';
import { PinSettingsModal } from './components/PinSettingsModal';
import { BarLockOverlay } from './components/BarLockOverlay';
import {
  ManageLocationsModal,
  TransferStockModal,
  UNASSIGNED_LOC_KEY,
} from './components/LocationModals';
import {
  AbonoModal,
  type AbonoPaymentMethod,
  type AbonoReceiptInfo,
} from './components/AbonoModal';
import { PrintableReceipt } from './components/PrintableReceipt';
import { PullToRefreshIndicator, usePullToRefresh } from './components/PullToRefresh';
import { ScannerModal, type ScanFeedbackResult } from './components/ScannerModal';
import { SyncQueueModal } from './components/SyncQueueModal';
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
  LogoModal,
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
import { ConfigView } from './views/ConfigView';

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
      if (Array.isArray(parsed)) return parsed;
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

const DEVICE_DEFAULT_BIZ_KEY = 'nexus_device_default_business';
const BAR_SESSION_TIMEOUT_MS = 20 * 60 * 1000;

function getInitialTransfers(biz: BusinessId): StockTransferLog[] {
  try {
    const raw = localStorage.getItem(`nexus_transfers_${biz}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as StockTransferLog[];
    }
  } catch {
    // ignore
  }
  return [];
}

function getInitialDeviceDefaultBusiness(): BusinessId {
  try {
    return localStorage.getItem(DEVICE_DEFAULT_BIZ_KEY) === 'drinks' ? 'drinks' : 'comercial';
  } catch {
    return 'comercial';
  }
}

export default function App() {
  const [{ db }] = useState<{ db: Firestore }>(() => {
    const { db: firestore } = initFirebaseClient();
    return { db: firestore };
  });

  // Branch & Navigation (New/other devices default to Nexus POS; owner device can opt into Nexus Bar)
  const [deviceDefaultBusiness, setDeviceDefaultBusiness] = useState<BusinessId>(
    getInitialDeviceDefaultBusiness
  );
  const [business, setBusiness] = useState<BusinessId>(getInitialDeviceDefaultBusiness);
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [invSubTab, setInvSubTab] = useState<InvSubTab>('prodList');
  const [finanzasSubTab, setFinanzasSubTab] = useState<FinanzasSubTab>('resumen');
  const [configSubTab, setConfigSubTab] = useState<ConfigSubTab>('apariencia');
  const [lowStockFilter, setLowStockFilter] = useState(false);
  const [customerFilterMode, setCustomerFilterMode] = useState<'todos' | 'fiados' | 'top'>('fiados');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [invMenuOpen, setInvMenuOpen] = useState(false);
  const [configMenuOpen, setConfigMenuOpen] = useState(false);
  const [branchMenuOpen, setBranchMenuOpen] = useState(false);
  const branchMenuRef = useRef<HTMLDivElement | null>(null);
  const [printSale, setPrintSale] = useState<Sale | null>(null);
  const mainContainerRef = useRef<HTMLElement | null>(null);

  // Personalization: Theme Mode, Style Preset & Animated Halo
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem('nexus_theme_mode') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [stylePreset, setStylePreset] = useState<StylePreset>(() => {
    try {
      const saved = localStorage.getItem('nexus_style_preset') as StylePreset | null;
      if (saved && VALID_STYLE_PRESETS.has(saved)) return saved;
    } catch {
      // ignore
    }
    return 'nexus';
  });
  const [customAccentColor, setCustomAccentColor] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('nexus_custom_accent');
      if (saved && /^#[0-9a-fA-F]{6}$/.test(saved)) return saved;
    } catch {
      // ignore
    }
    return '#2563eb';
  });
  const [haloEnabled, setHaloEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('nexus_halo_enabled') !== 'false';
    } catch {
      return true;
    }
  });
  const [surfacePattern, setSurfacePattern] = useState<SurfacePattern>(() => {
    try {
      const saved = localStorage.getItem('nexus_surface_pattern') as SurfacePattern | null;
      if (saved === 'grid' || saved === 'aura' || saved === 'pure') return saved;
    } catch {
      // ignore
    }
    return 'grid';
  });

  // Network & Sync
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncQueueOpen, setSyncQueueOpen] = useState(false);
  const [syncingNow, setSyncingNow] = useState(false);
  const prevPendingSyncCountRef = useRef(0);

  // Live Firestore Data
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [mermas, setMermas] = useState<Merma[]>([]);
  const [entradas, setEntradas] = useState<Entrada[]>([]);
  const [cajaMovs, setCajaMovs] = useState<CajaMovimiento[]>([]);
  const [stockTransfers, setStockTransfers] = useState<StockTransferLog[]>(() =>
    getInitialTransfers(getInitialDeviceDefaultBusiness())
  );
  const [securityConfig, setSecurityConfig] = useState<SecurityConfig>(() =>
    getInitialSecurity(getInitialDeviceDefaultBusiness())
  );
  const [drinksSecurity, setDrinksSecurity] = useState<SecurityConfig>(() =>
    getInitialSecurity('drinks')
  );
  const [customCategories, setCustomCategories] = useState<string[]>(() =>
    getInitialCategories(getInitialDeviceDefaultBusiness())
  );

  // Venta / Cart / Tables (Tables strictly for 'drinks')
  const [posCart, setPosCart] = useState<SaleItem[]>([]);
  const [tablesState, setTablesState] = useState<Record<string, SaleItem[]>>(() =>
    getInitialTables()
  );
  const [activeTable, setActiveTable] = useState<string>('Barra');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('General');
  const [isSubmittingSale, setIsSubmittingSale] = useState(false);
  const [ticketMetaByContext, setTicketMetaByContext] = useState<
    Record<string, { discountType: 'amount' | 'percent'; discountValue: string; orderNote: string }>
  >({});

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
  const [abonoBusy, setAbonoBusy] = useState(false);

  const [cajaOpen, setCajaOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [qrMenuOpen, setQrMenuOpen] = useState(false);
  const [logoModalOpen, setLogoModalOpen] = useState(false);
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [pinSettingsOpen, setPinSettingsOpen] = useState(false);
  const [manageLocationsOpen, setManageLocationsOpen] = useState(false);
  const [transferStockModalState, setTransferStockModalState] = useState<{
    open: boolean;
    product: Product | null;
  }>({ open: false, product: null });
  const [barSessionUnlocked, setBarSessionUnlocked] = useState(false);
  const lastBarActivityRef = useRef<number>(Date.now());

  // PIN Guard State
  const [pinModalState, setPinModalState] = useState<{
    open: boolean;
    mode: 'verify' | 'create';
    title: string;
    subtitle: string;
    expectedHash?: string;
  }>({
    open: false,
    mode: 'verify',
    title: 'Autorización NIP',
    subtitle: 'Ingresa tu NIP de 4 dígitos',
  });
  const pendingPinActionRef = useRef<((hash?: string) => void | Promise<void>) | null>(null);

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

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, message: string, type: AppToast['type'] = 'info') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-1), { id, title, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 2400);
    },
    []
  );

  // Auto-select existing value when focusing any input/textarea so users can overwrite fast
  useEffect(() => {
    const nonSelectableTypes = new Set([
      'checkbox',
      'radio',
      'file',
      'date',
      'time',
      'datetime-local',
      'month',
      'week',
      'range',
      'color',
      'button',
      'submit',
      'reset',
      'image',
      'hidden',
    ]);

    const selectElText = (el: HTMLInputElement | HTMLTextAreaElement) => {
      if (!el.value || el.readOnly || el.disabled) return;
      if (document.activeElement !== el) return;
      try {
        el.select();
      } catch {
        // Ignore input types that reject programmatic selection
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target;
      if (
        !(target instanceof HTMLInputElement) &&
        !(target instanceof HTMLTextAreaElement)
      ) {
        return;
      }
      if (target instanceof HTMLInputElement && nonSelectableTypes.has(target.type)) {
        return;
      }
      if (!target.value || target.readOnly || target.disabled) return;

      const focusedAt = Date.now();
      requestAnimationFrame(() => selectElText(target));

      const handleMouseUp = () => {
        if (Date.now() - focusedAt > 500) return;
        try {
          if (
            (target instanceof HTMLInputElement && target.type === 'number') ||
            target.selectionStart === target.selectionEnd
          ) {
            selectElText(target);
          }
        } catch {
          selectElText(target);
        }
      };

      target.addEventListener('mouseup', handleMouseUp, { once: true });
      setTimeout(() => target.removeEventListener('mouseup', handleMouseUp), 500);
    };

    document.addEventListener('focusin', handleFocusIn);
    return () => document.removeEventListener('focusin', handleFocusIn);
  }, []);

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

  // Sync theme, style preset, custom accent, halo & pattern preference to <html> and localStorage
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = themeMode;
    root.dataset.style = stylePreset;
    root.dataset.halo = haloEnabled ? 'on' : 'off';
    root.dataset.pattern = surfacePattern;

    if (stylePreset === 'custom') {
      const vars = buildCustomThemeVars(customAccentColor, themeMode);
      CUSTOM_VAR_KEYS.forEach((key) => {
        root.style.setProperty(key, vars[key]);
      });
    } else {
      CUSTOM_VAR_KEYS.forEach((key) => {
        root.style.removeProperty(key);
      });
    }

    try {
      localStorage.setItem('nexus_theme_mode', themeMode);
      localStorage.setItem('nexus_style_preset', stylePreset);
      localStorage.setItem('nexus_custom_accent', customAccentColor);
      localStorage.setItem('nexus_halo_enabled', String(haloEnabled));
      localStorage.setItem('nexus_surface_pattern', surfacePattern);
    } catch {
      // ignore
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', themeMode === 'light' ? '#f2f4f8' : '#040710');
    }
  }, [themeMode, stylePreset, customAccentColor, haloEnabled, surfacePattern]);

  // Keep viewport height synced with visualViewport so bottom checkout bar rises above mobile keyboard
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return;
    const syncHeight = () => {
      const h = Math.round(vv.height);
      if (h > 200) {
        document.documentElement.style.setProperty('--nexus-vv-height', `${h}px`);
      }
    };
    syncHeight();
    vv.addEventListener('resize', syncHeight);
    vv.addEventListener('scroll', syncHeight);
    return () => {
      vv.removeEventListener('resize', syncHeight);
      vv.removeEventListener('scroll', syncHeight);
    };
  }, []);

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
    setStockTransfers(getInitialTransfers(business));

    const warnedCols = new Set<string>();
    const onColError = (colLabel: string) => (err: { code?: string; message?: string }) => {
      if (err?.code === 'permission-denied') {
        if (!warnedCols.has(colLabel)) {
          warnedCols.add(colLabel);
          console.warn(`Firestore sin permiso de lectura en "${colLabel}".`);
        }
        return;
      }
      console.warn(`Error en suscripción "${colLabel}":`, err?.message || err);
    };

    const unsubProds = onSnapshot(
      collection(db, getColName('productos', business)),
      (snap) => {
        setProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
      },
      onColError(getColName('productos', business))
    );

    const unsubCust = onSnapshot(
      collection(db, getColName('clientes', business)),
      (snap) => {
        setCustomers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, 'id'>) })));
      },
      onColError(getColName('clientes', business))
    );

    const unsubSales = onSnapshot(
      collection(db, getColName('ventas', business)),
      { includeMetadataChanges: true },
      (snap) => {
        setSales(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Sale, 'id'>),
            syncPending: d.metadata.hasPendingWrites,
          }))
        );
      },
      onColError(getColName('ventas', business))
    );

    const unsubExpenses = onSnapshot(
      collection(db, getColName('gastos', business)),
      (snap) => {
        setExpenses(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Expense, 'id'>) })));
      },
      onColError(getColName('gastos', business))
    );

    const unsubMermas = onSnapshot(
      collection(db, getColName('mermas', business)),
      (snap) => {
        setMermas(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Merma, 'id'>) })));
      },
      onColError(getColName('mermas', business))
    );

    const unsubEntradas = onSnapshot(
      collection(db, getColName('entradas', business)),
      (snap) => {
        setEntradas(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Entrada, 'id'>) })));
      },
      onColError(getColName('entradas', business))
    );

    const unsubCaja = onSnapshot(
      collection(db, getColName('movimientos_caja', business)),
      (snap) => {
        setCajaMovs(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CajaMovimiento, 'id'>) }))
        );
      },
      onColError(getColName('movimientos_caja', business))
    );

    const secDocRef = doc(db, getColName('configuracion', business), 'security');
    const unsubSec = onSnapshot(
      secDocRef,
      (snap) => {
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
          if (business === 'drinks') {
            setDrinksSecurity(merged);
          }
          try {
            localStorage.setItem(`pos_security_${business}`, JSON.stringify(merged));
          } catch {
            // ignore
          }
        }
      },
      onColError(getColName('configuracion', business))
    );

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

  // Keep Nexus Bar security lock state synced across devices even when starting on Nexus POS
  useEffect(() => {
    if (business === 'drinks') return;
    const drinksSecRef = doc(db, getColName('configuracion', 'drinks'), 'security');
    const unsub = onSnapshot(
      drinksSecRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<SecurityConfig>;
          const defaults = getDefaultSecurityConfig('drinks');
          const merged: SecurityConfig = {
            ...defaults,
            ...data,
            protectedActions: {
              ...defaults.protectedActions,
              ...(data.protectedActions || {}),
            },
          };
          setDrinksSecurity(merged);
          try {
            localStorage.setItem('pos_security_drinks', JSON.stringify(merged));
          } catch {
            // ignore
          }
        }
      },
      () => {
        // Fallback to local pos_security_drinks if Firestore rules restrict configuracion_drinks
      }
    );
    return () => unsub();
  }, [db, business]);

  // Merged Categories & Storage Locations
  const categories = useMemo(() => {
    const map = new Map<string, string>();
    customCategories.forEach((c) => {
      const trimmed = c.trim();
      if (trimmed && !map.has(normalizeTxt(trimmed))) {
        map.set(normalizeTxt(trimmed), trimmed);
      }
    });
    products.forEach((p) => {
      const trimmed = (p.categoria || '').trim();
      if (trimmed && !map.has(normalizeTxt(trimmed))) {
        map.set(normalizeTxt(trimmed), trimmed);
      }
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [customCategories, products]);

  const storageLocations = useMemo(
    () => getStorageLocations(business, securityConfig),
    [business, securityConfig]
  );

  const isBarPinConfigured = Boolean(
    drinksSecurity.lockBarAccess && drinksSecurity.pinEnabled && drinksSecurity.pinHash
  );
  const shouldShowBarLockGate =
    business === 'drinks' && isBarPinConfigured && !barSessionUnlocked;

  useEffect(() => {
    if (business !== 'drinks' || !isBarPinConfigured || !barSessionUnlocked) return;

    let lastRecorded = Date.now();
    lastBarActivityRef.current = lastRecorded;

    const markActivity = () => {
      const now = Date.now();
      if (now - lastRecorded >= 3000) {
        lastRecorded = now;
        lastBarActivityRef.current = now;
      }
    };

    const checkTimeout = () => {
      if (Date.now() - lastBarActivityRef.current >= BAR_SESSION_TIMEOUT_MS) {
        setBarSessionUnlocked(false);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkTimeout();
      }
    };

    window.addEventListener('pointerdown', markActivity, { passive: true, capture: true });
    window.addEventListener('touchstart', markActivity, { passive: true, capture: true });
    window.addEventListener('keydown', markActivity, { capture: true });
    window.addEventListener('scroll', markActivity, { passive: true, capture: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    const intervalId = window.setInterval(checkTimeout, 10_000);

    return () => {
      window.removeEventListener('pointerdown', markActivity, { capture: true });
      window.removeEventListener('touchstart', markActivity, { capture: true });
      window.removeEventListener('keydown', markActivity, { capture: true });
      window.removeEventListener('scroll', markActivity, { capture: true });
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, [business, isBarPinConfigured, barSessionUnlocked]);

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

  const activeTicketContextKey = business === 'drinks' ? activeTable : 'pos';
  const activeTicketMeta = useMemo(
    () =>
      ticketMetaByContext[activeTicketContextKey] || {
        discountType: 'amount' as const,
        discountValue: '',
        orderNote: '',
      },
    [ticketMetaByContext, activeTicketContextKey]
  );

  const handleChangeDiscount = useCallback(
    (discountType: 'amount' | 'percent', discountValue: string) => {
      setTicketMetaByContext((prev) => ({
        ...prev,
        [activeTicketContextKey]: {
          ...(prev[activeTicketContextKey] || { orderNote: '' }),
          discountType,
          discountValue,
        },
      }));
    },
    [activeTicketContextKey]
  );

  const handleChangeOrderNote = useCallback(
    (orderNote: string) => {
      setTicketMetaByContext((prev) => ({
        ...prev,
        [activeTicketContextKey]: {
          ...(prev[activeTicketContextKey] || { discountType: 'amount', discountValue: '' }),
          orderNote,
        },
      }));
    },
    [activeTicketContextKey]
  );

  const closeSidebar = useCallback(() => {
    setSidebarOpen(false);
    setInvMenuOpen(false);
    setConfigMenuOpen(false);
  }, []);

  useEffect(() => {
    if (!branchMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (branchMenuRef.current && !branchMenuRef.current.contains(e.target as Node)) {
        setBranchMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBranchMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [branchMenuOpen]);

  // Branch switch handler: ALWAYS resets to Home ('home') & closes transient panels
  const applyBusinessSwitch = useCallback((nextBiz: BusinessId) => {
    setBusiness(nextBiz);
    setActiveTab('home');
    setInvSubTab('prodList');
    setFinanzasSubTab('resumen');
    setLowStockFilter(false);
    setSidebarOpen(false);
    setInvMenuOpen(false);
    setConfigMenuOpen(false);
    setCheckoutOpen(false);
    setTablesOpen(false);
    setSelectedCustomerId('General');
    setDetailSaleId(null);
    setConsolidatedCustomerId(null);
    setAbonoCustomerId(null);
  }, []);

  const handleChangeBusiness = useCallback(
    (nextBiz: BusinessId) => {
      if (nextBiz === 'drinks' && business !== 'drinks' && isBarPinConfigured) {
        if (barSessionUnlocked) {
          lastBarActivityRef.current = Date.now();
          applyBusinessSwitch('drinks');
          return;
        }
        pendingPinActionRef.current = () => {
          lastBarActivityRef.current = Date.now();
          setBarSessionUnlocked(true);
          applyBusinessSwitch('drinks');
        };
        setPinModalState({
          open: true,
          mode: 'verify',
          title: 'Acceso a Nexus Bar',
          subtitle: 'Ingresa tu NIP de 4 dígitos para entrar al Bar',
          expectedHash: drinksSecurity.pinHash,
        });
        return;
      }
      applyBusinessSwitch(nextBiz);
    },
    [business, isBarPinConfigured, barSessionUnlocked, drinksSecurity.pinHash, applyBusinessSwitch]
  );

  // Navigation handler
  const handleNavigate = useCallback(
    (
      tab: TabId,
      options?: {
        subTab?: InvSubTab;
        finanzasSubTab?: FinanzasSubTab;
        configSubTab?: ConfigSubTab;
        lowStockOnly?: boolean;
        customerFilter?: 'todos' | 'fiados' | 'top';
      }
    ) => {
      // Never allow KDS on Nexus POS
      const safeTab: TabId = business === 'comercial' && tab === 'kds' ? 'home' : tab;
      setActiveTab(safeTab);
      setSidebarOpen(false);
      setInvMenuOpen(false);
      setConfigMenuOpen(false);
      if (options?.subTab) setInvSubTab(options.subTab);
      if (options?.finanzasSubTab) setFinanzasSubTab(options.finanzasSubTab);
      if (options?.configSubTab) setConfigSubTab(options.configSubTab);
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
        !isItemCombo(p) &&
        !isItemUnlimited(p) &&
        Number(p.stockTotal || 0) <= Number(p.stockMinimo || 5)
    ).length;

    const totalReceivable = customers.reduce(
      (acc, c) => acc + (parseFloat(String(c.deuda ?? c.deudaTotal ?? 0)) || 0),
      0
    );

    return { salesToday, lowStockCount, totalReceivable };
  }, [sales, products, customers]);

  const debtorsCount = useMemo(
    () =>
      customers.filter((c) => (parseFloat(String(c.deuda ?? c.deudaTotal ?? 0)) || 0) > 0).length,
    [customers]
  );

  const kdsPendingCount = useMemo(
    () =>
      business === 'drinks'
        ? sales.filter((s) => s.kdsStatus !== 'Listo' && (s.items || []).length > 0).length
        : 0,
    [business, sales]
  );

  const pendingSyncSales = useMemo(
    () =>
      sales
        .filter((s) => s.syncPending)
        .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()),
    [sales]
  );

  useEffect(() => {
    const prev = prevPendingSyncCountRef.current;
    const curr = pendingSyncSales.length;
    if (prev > 0 && curr === 0 && isOnline) {
      notify(
        'Sincronización completa',
        'Todas las ventas pendientes se subieron a la nube.',
        'success'
      );
    }
    prevPendingSyncCountRef.current = curr;
  }, [pendingSyncSales.length, isOnline, notify]);

  const commitBatchOfflineSafe = useCallback(
    async (batch: WriteBatch, queuedMessage: string): Promise<'synced' | 'queued'> => {
      const commitPromise = batch.commit();
      commitPromise.catch((err) => {
        notify(
          'Error al sincronizar',
          err instanceof Error ? err.message : 'No se pudo subir un cambio pendiente.',
          'error'
        );
      });

      const onlineNow = typeof navigator === 'undefined' ? true : navigator.onLine;
      const waitMs = onlineNow ? 1200 : 250;
      const outcome = await Promise.race<'synced' | 'queued'>([
        commitPromise.then(() => 'synced' as const),
        new Promise<'queued'>((resolve) => {
          setTimeout(() => resolve('queued'), waitMs);
        }),
      ]);

      if (outcome === 'queued') {
        notify('Guardado en cola local', queuedMessage, 'warning');
      }
      return outcome;
    },
    [notify]
  );

  const handleRetrySync = useCallback(async () => {
    if (syncingNow) return;
    setSyncingNow(true);
    try {
      const online = typeof navigator === 'undefined' ? true : navigator.onLine;
      if (!online) {
        notify(
          'Sin internet',
          'Las ventas permanecerán en la cola hasta recuperar la conexión.',
          'warning'
        );
        return;
      }

      const reachable = await testFirestoreServerConnection(db);
      if (!reachable) {
        notify(
          'Servidor inaccesible',
          'Hay red local, pero aún no se alcanza Firebase. Se reintentará automáticamente.',
          'warning'
        );
        return;
      }

      const done = await Promise.race<'ok' | 'timeout'>([
        waitForPendingWrites(db).then(() => 'ok' as const),
        new Promise<'timeout'>((resolve) => {
          setTimeout(() => resolve('timeout'), 4500);
        }),
      ]);

      if (done === 'ok') {
        notify('Sincronizado', 'Cola de pendientes vacía y al día.', 'success');
      } else {
        notify(
          'Sincronizando en segundo plano',
          'Algunos registros siguen subiéndose a la nube.',
          'info'
        );
      }
    } finally {
      setSyncingNow(false);
    }
  }, [syncingNow, db, notify]);

  const handlePullRefresh = useCallback(async () => {
    try {
      if ('serviceWorker' in navigator && navigator.onLine) {
        await Promise.race([
          navigator.serviceWorker.getRegistration().then(async (reg) => {
            if (!reg) return;
            await reg.update();
            const pending = reg.installing || reg.waiting;
            if (pending) {
              await new Promise<void>((resolve) => {
                const onState = () => {
                  if (pending.state === 'activated' || pending.state === 'redundant') {
                    pending.removeEventListener('statechange', onState);
                    resolve();
                  }
                };
                pending.addEventListener('statechange', onState);
                setTimeout(resolve, 1200);
              });
            }
          }),
          new Promise<void>((resolve) => setTimeout(resolve, 2000)),
        ]);
      }
    } catch {
      // ignore SW update check errors offline
    }
    await new Promise<void>((resolve) => setTimeout(resolve, 200));
    window.location.reload();
  }, []);

  const anyModalOpen = Boolean(
    shouldShowBarLockGate ||
      sidebarOpen ||
      checkoutOpen ||
      postCheckoutSale ||
      customItemOpen ||
      scannerOpen ||
      tablesOpen ||
      prepSelectorProduct ||
      detailSaleId ||
      productModalState.open ||
      manageCatsOpen ||
      manageLocationsOpen ||
      transferStockModalState.open ||
      expenseModalState.open ||
      editEntradaTarget ||
      customerModalState.open ||
      consolidatedCustomerId ||
      abonoCustomerId ||
      cajaOpen ||
      transferOpen ||
      qrMenuOpen ||
      logoModalOpen ||
      configModalOpen ||
      syncQueueOpen ||
      pinSettingsOpen ||
      pinModalState.open ||
      confirmState.open
  );

  const pullToRefresh = usePullToRefresh(mainContainerRef, {
    disabled: anyModalOpen,
    onRefresh: handlePullRefresh,
  });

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
      const stock = getEffectiveStock(p, products);
      if (!p.isRecipe && !isItemUnlimited(p) && stock <= 0) {
        askConfirm(
          {
            title: isItemCombo(p) ? 'Combo sin stock disponible' : 'Producto sin stock',
            message: isItemCombo(p)
              ? `Uno o más ingredientes de "${p.nombre}" tienen 0 existencias. ¿Agregarlo de todos modos?`
              : `"${p.nombre}" tiene 0 piezas en sistema. ¿Agregarlo de todos modos?`,
            confirmLabel: 'Agregar',
            tone: 'amber',
          },
          () => pushProductToCart(p)
        );
        return;
      }
      pushProductToCart(p);
    },
    [askConfirm, products, pushProductToCart]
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
    setTicketMetaByContext((prev) => {
      const next = { ...prev };
      delete next[activeTicketContextKey];
      return next;
    });
  }, [setCartForActiveContext, activeTicketContextKey]);

  const handleScanBarcode = useCallback(
    (code: string): ScanFeedbackResult => {
      const clean = normalizeTxt(code.trim());
      if (!clean) return { found: false, code };
      const found = products.find((p) => p.codigo && normalizeTxt(p.codigo) === clean);
      if (found) {
        handleAddProduct(found);
        notify('Escáner', `${found.nombre} agregado al ticket.`, 'success');
        return {
          found: true,
          code,
          productName: found.nombre,
          price: getSalePrice(found),
        };
      }
      notify('Sin coincidencia', `Código "${code}" no encontrado.`, 'warning');
      return { found: false, code };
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
      paymentSplits?: PaymentSplit[];
    }) => {
      if (cart.length === 0 || isSubmittingSale) return;
      if (params.method === 'Crédito' && selectedCustomerId === 'General') {
        notify('Cliente requerido', 'Selecciona un cliente registrado para fiar.', 'warning');
        return;
      }

      setIsSubmittingSale(true);
      try {
        const subtotal = cart.reduce((acc, it) => acc + it.price * it.qty, 0);
        const rawDisc = parseFloat(activeTicketMeta.discountValue) || 0;
        const discountAmount =
          rawDisc > 0 && subtotal > 0
            ? activeTicketMeta.discountType === 'percent'
              ? Math.min(subtotal, Math.round(subtotal * (Math.min(100, rawDisc) / 100) * 100) / 100)
              : Math.min(subtotal, rawDisc)
            : 0;
        const total = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
        const abono = params.method === 'Crédito' ? Math.min(total, Math.max(0, params.abonoInicial)) : total;
        const pendiente = params.method === 'Crédito' ? Math.max(0, total - abono) : 0;
        const cleanNote = activeTicketMeta.orderNote.trim();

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
          if (!targetProd) {
            return { ...item };
          }

          if (isItemCombo(targetProd) && targetProd.comboItems) {
            let comboUnitCost = 0;
            const comboDeductions: ComboItemDeduction[] = targetProd.comboItems.map((comp) => {
              const compProd = products.find((p) => p.id === comp.productId);
              const compPerQty = Math.max(1, Number(comp.qty || 1));
              const compTotalQty = compPerQty * item.qty;

              if (!compProd || compProd.isRecipe || isItemUnlimited(compProd)) {
                comboUnitCost += (compProd ? getCostPrice(compProd) : 0) * compPerQty;
                return { productId: comp.productId, qtyPerCombo: compPerQty };
              }

              const peps = computePepsDeduction(compProd, compTotalQty, workingEntradas);
              peps.batchUpdates.forEach((bu) => {
                batchRemainingMap[bu.entradaId] = bu.newRemaining;
                const targetBatch = workingEntradas.find((w) => w.id === bu.entradaId);
                if (targetBatch) targetBatch.cantidadRestante = bu.newRemaining;
              });

              stockDecMap[compProd.id] = (stockDecMap[compProd.id] || 0) + compTotalQty;
              comboUnitCost += peps.unitCost * compPerQty;

              return {
                productId: compProd.id,
                qtyPerCombo: compPerQty,
                loteDeductions: peps.loteDeductions,
              };
            });

            return {
              ...item,
              cost: comboUnitCost > 0 ? comboUnitCost : item.cost,
              comboDeductions,
            };
          }

          if (targetProd.isRecipe || isItemUnlimited(targetProd)) {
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
        const { folio, folioSeq } = getNextConsecutiveTicketFolio(business, sales);
        const nowIso = new Date().toISOString();

        const salePayload: Omit<Sale, 'id'> = {
          folio,
          folioSeq,
          fecha: nowIso,
          metodo: params.method,
          cliente: customerName,
          clienteId: selectedCustomerId,
          total,
          ...(discountAmount > 0 ? { subtotal, descuento: discountAmount } : {}),
          ...(cleanNote ? { nota: cleanNote } : {}),
          abonoInicial: abono,
          pendiente,
          montoRecibido: params.montoRecibido,
          cambio: params.cambio,
          ...(params.paymentSplits && params.paymentSplits.length > 0
            ? { paymentSplits: params.paymentSplits }
            : {}),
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

        // Apply Product stockTotal & location stock decrements
        Object.entries(stockDecMap).forEach(([prodId, qtyToSub]) => {
          const prod = products.find((p) => p.id === prodId);
          const nextLocMap = computeLocationDeductionMap(prod, qtyToSub, storageLocations);
          batch.update(doc(db, getColName('productos', business), prodId), {
            stockTotal: increment(-qtyToSub),
            ...(nextLocMap ? { stockByLocation: nextLocMap } : {}),
          });
        });

        // Apply Customer debt increment if credit
        if (params.method === 'Crédito' && selectedCustomerId !== 'General' && pendiente > 0) {
          batch.update(doc(db, getColName('clientes', business), selectedCustomerId), {
            deuda: increment(pendiente),
          });
        }

        await commitBatchOfflineSafe(
          batch,
          `Ticket ${folio} esperando internet para subirse.`
        );

        // Clear cart / table and auto-reset customer to Cliente General
        if (business === 'drinks') {
          setTablesState((prev) => ({ ...prev, [activeTable]: [] }));
        } else {
          setPosCart([]);
        }
        setTicketMetaByContext((prev) => {
          const next = { ...prev };
          delete next[activeTicketContextKey];
          return next;
        });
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
      storageLocations,
      db,
      business,
      activeTable,
      activeTicketMeta,
      activeTicketContextKey,
      commitBatchOfflineSafe,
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
        let nextComboDeductions = it.comboDeductions
          ? it.comboDeductions.map((cd) => ({
              ...cd,
              loteDeductions: cd.loteDeductions ? cd.loteDeductions.map((ld) => ({ ...ld })) : undefined,
            }))
          : undefined;

        if (retQty > 0) {
          refundAmount += it.price * retQty;
          if (!it.id.startsWith('custom_')) {
            if (nextComboDeductions && nextComboDeductions.length > 0) {
              nextComboDeductions.forEach((cd) => {
                const restoreCompQty = retQty * Math.max(1, Number(cd.qtyPerCombo || 1));
                const compProd = products.find((p) => p.id === cd.productId);
                if (compProd && !compProd.isRecipe && !isItemUnlimited(compProd)) {
                  stockIncMap[cd.productId] = (stockIncMap[cd.productId] || 0) + restoreCompQty;
                }
                if (cd.loteDeductions && cd.loteDeductions.length > 0) {
                  let leftToRestore = restoreCompQty;
                  for (let i = cd.loteDeductions.length - 1; i >= 0 && leftToRestore > 0; i--) {
                    const ld = cd.loteDeductions[i];
                    const restoreTake = Math.min(leftToRestore, ld.qty);
                    loteIncMap[ld.entradaId] = (loteIncMap[ld.entradaId] || 0) + restoreTake;
                    ld.qty = Math.max(0, ld.qty - restoreTake);
                    leftToRestore -= restoreTake;
                  }
                  cd.loteDeductions = cd.loteDeductions.filter((ld) => ld.qty > 0);
                }
              });
            } else {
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
        }
        const remainingQty = it.qty - retQty;
        if (remainingQty > 0) {
          newItems.push({
            ...it,
            qty: remainingQty,
            ...(nextLoteDeductions && nextLoteDeductions.length > 0
              ? { loteDeductions: nextLoteDeductions }
              : {}),
            ...(nextComboDeductions && nextComboDeductions.length > 0
              ? { comboDeductions: nextComboDeductions }
              : {}),
          });
        }
      });

      if (refundAmount <= 0) return;

      const batch = writeBatch(db);

      Object.entries(stockIncMap).forEach(([prodId, qty]) => {
        const prod = products.find((p) => p.id === prodId);
        if (prod) {
          const nextLocMap = computeLocationRestoreMap(prod, qty, storageLocations);
          batch.update(doc(db, getColName('productos', business), prodId), {
            stockTotal: increment(qty),
            ...(nextLocMap ? { stockByLocation: nextLocMap } : {}),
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
    [db, business, products, storageLocations, entradas, customers, notify]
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
      const trimmedNew = newName.trim();
      if (!trimmedNew) return;
      const oldKey = normalizeTxt(oldName);
      const next = customCategories.map((c) => (normalizeTxt(c) === oldKey ? trimmedNew : c));
      if (!next.some((c) => normalizeTxt(c) === normalizeTxt(trimmedNew))) {
        next.push(trimmedNew);
      }
      saveCategoriesList(next);

      const affected = products.filter((p) => normalizeTxt(p.categoria) === oldKey);
      if (affected.length > 0) {
        try {
          for (let i = 0; i < affected.length; i += 400) {
            const batch = writeBatch(db);
            affected.slice(i, i + 400).forEach((p) => {
              batch.update(doc(db, getColName('productos', business), p.id), {
                categoria: trimmedNew,
              });
            });
            await batch.commit();
          }
        } catch (err) {
          notify('Error al actualizar productos', (err as Error).message, 'error');
          return;
        }
      }
      notify('Categoría actualizada', `"${oldName}" → "${trimmedNew}"`, 'success');
    },
    [customCategories, saveCategoriesList, products, db, business, notify]
  );

  const handleDeleteCategory = useCallback(
    (name: string) => {
      const targetKey = normalizeTxt(name);
      const affected = products.filter((p) => normalizeTxt(p.categoria) === targetKey);
      const msg =
        affected.length > 0
          ? `¿Eliminar "${name}" de las categorías? ${affected.length} producto${affected.length === 1 ? '' : 's'} quedará${affected.length === 1 ? '' : 'n'} sin categoría asignada.`
          : `¿Quitar "${name}" de la lista de categorías?`;

      askConfirm(
        {
          title: 'Eliminar categoría',
          message: msg,
          confirmLabel: 'Eliminar',
          tone: 'danger',
        },
        async () => {
          const nextCustom = customCategories.filter((c) => normalizeTxt(c) !== targetKey);
          saveCategoriesList(nextCustom);

          if (affected.length > 0) {
            try {
              for (let i = 0; i < affected.length; i += 400) {
                const batch = writeBatch(db);
                affected.slice(i, i + 400).forEach((p) => {
                  batch.update(doc(db, getColName('productos', business), p.id), {
                    categoria: '',
                  });
                });
                await batch.commit();
              }
            } catch (err) {
              notify('Error al quitar categoría de productos', (err as Error).message, 'error');
              return;
            }
          }

          notify('Categoría eliminada', `"${name}" fue removida correctamente`, 'success');
        }
      );
    },
    [askConfirm, customCategories, saveCategoriesList, products, db, business, notify]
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
      isCombo?: boolean;
      comboItems?: ComboComponent[];
    }) => {
      const colName = getColName('productos', business);
      const comboActive = Boolean(payload.isCombo && payload.comboItems && payload.comboItems.length > 0);
      const data: Record<string, unknown> = {
        nombre: payload.nombre,
        codigo: payload.codigo,
        categoria: payload.categoria,
        precioCosto: payload.precioCosto,
        precioVenta: payload.precioVenta,
        stockMinimo: comboActive || payload.isUnlimited || payload.isPrepared ? 5 : payload.stockMinimo,
        isUnlimited: comboActive ? false : payload.isUnlimited || payload.isPrepared,
        isPrepared: comboActive ? false : payload.isPrepared,
        allowedOptionIds: !comboActive && payload.isPrepared ? payload.allowedOptionIds : [],
        isCombo: comboActive,
        comboItems: comboActive ? payload.comboItems : [],
      };
      if (!payload.id) {
        data.stockTotal = !comboActive && (payload.isUnlimited || payload.isPrepared) ? 999999 : 0;
        await addDoc(collection(db, colName), data);
        notify('Producto creado', payload.nombre, 'success');
      } else {
        if (comboActive) {
          data.stockTotal = 0;
        } else if (payload.isUnlimited || payload.isPrepared) {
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
    async (params: {
      productId: string;
      qty: number;
      cost: number;
      ubicacion: string;
    }): Promise<boolean> => {
      const prod = products.find((p) => p.id === params.productId);
      if (!prod || params.qty <= 0) {
        notify('Datos inválidos', 'Selecciona un producto y cantidad mayor a cero.', 'warning');
        return false;
      }
      const targetLoc = params.ubicacion?.trim() || storageLocations[0] || 'Principal';
      const prevStock = Number(prod.stockTotal || 0);
      const deficitCovered = prevStock < 0 ? Math.min(params.qty, Math.abs(prevStock)) : 0;
      const netAddedToStock = Math.max(0, params.qty - deficitCovered);

      const nextLocMap: Record<string, number> = {};
      Object.entries(prod.stockByLocation || {}).forEach(([k, v]) => {
        const qty = Math.max(0, Number(v || 0));
        if (qty > 0) nextLocMap[k] = qty;
      });
      if (netAddedToStock > 0) {
        nextLocMap[targetLoc] = (nextLocMap[targetLoc] || 0) + netAddedToStock;
      }

      const batch = writeBatch(db);
      const prodRef = doc(db, getColName('productos', business), prod.id);
      const updates: Record<string, unknown> = {
        stockTotal: increment(params.qty),
        stockByLocation: nextLocMap,
      };
      if (params.cost > 0) updates.precioCosto = params.cost;
      batch.update(prodRef, updates);

      const entRef = doc(collection(db, getColName('entradas', business)));
      batch.set(entRef, {
        productoId: prod.id,
        productoNombre: prod.nombre,
        cantidad: params.qty,
        cantidadRestante: netAddedToStock,
        costoUnitario: params.cost,
        inversionTotal: params.qty * params.cost,
        ubicacion: targetLoc,
        fecha: new Date().toISOString(),
      });

      await batch.commit();
      notify(
        'Lote PEPS registrado',
        deficitCovered > 0
          ? `+${params.qty} pzs de ${prod.nombre} (cubrió ${deficitCovered} en negativo · ${netAddedToStock} en ${targetLoc})`
          : `+${params.qty} pzs de ${prod.nombre} (${targetLoc})`,
        'success'
      );
      return true;
    },
    [products, storageLocations, db, business, notify]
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
      ubicacion: string;
    }): Promise<boolean> => {
      if (!params.nombre || params.price <= 0) {
        notify('Datos incompletos', 'Ingresa nombre y precio de venta válido.', 'warning');
        return false;
      }

      const targetLoc = params.ubicacion?.trim() || storageLocations[0] || 'Principal';
      const batch = writeBatch(db);
      const prodRef = doc(collection(db, getColName('productos', business)));
      const initialStock = params.isUnlimited || params.isPrepared ? 999999 : Math.max(0, params.qty);
      const trackLocations = !params.isUnlimited && !params.isPrepared && params.qty > 0;

      batch.set(prodRef, {
        nombre: params.nombre,
        codigo: params.codigo,
        categoria: params.categoria,
        precioCosto: params.cost,
        precioVenta: params.price,
        stockMinimo: params.stockMinimo || 5,
        stockTotal: initialStock,
        ...(trackLocations ? { stockByLocation: { [targetLoc]: params.qty } } : {}),
        isUnlimited: params.isUnlimited || params.isPrepared,
        isPrepared: params.isPrepared,
        allowedOptionIds: params.allowedOptionIds,
      });

      if (trackLocations) {
        const entRef = doc(collection(db, getColName('entradas', business)));
        batch.set(entRef, {
          productoId: prodRef.id,
          productoNombre: params.nombre,
          cantidad: params.qty,
          cantidadRestante: params.qty,
          costoUnitario: params.cost,
          inversionTotal: params.qty * params.cost,
          ubicacion: targetLoc,
          fecha: new Date().toISOString(),
        });
      }

      await batch.commit();
      notify('Producto y lote creados', `${params.nombre} · ${targetLoc}`, 'success');
      return true;
    },
    [storageLocations, db, business, notify]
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
      ubicacion?: string;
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

              const nextLocMap =
                lossQty > 0
                  ? computeLocationDeductionMap(
                      params.product,
                      lossQty,
                      storageLocations,
                      params.ubicacion
                    )
                  : computeLocationRestoreMap(
                      params.product,
                      Math.abs(lossQty),
                      storageLocations,
                      params.ubicacion
                    );

              batch.update(doc(db, getColName('productos', business), params.product.id), {
                stockTotal: nextStock,
                ...(nextLocMap ? { stockByLocation: nextLocMap } : {}),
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
                ...(params.ubicacion ? { ubicacion: params.ubicacion } : {}),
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
    [requirePin, db, business, storageLocations, entradas, notify]
  );

  // Expenses CRUD (with Insumos + optional units & PIN guard)
  const handleSaveExpense = useCallback(
    async (data: {
      id?: string;
      concepto: string;
      categoria: ExpenseCategory;
      cantidad?: number;
      unidad?: string;
      monto: number;
    }): Promise<boolean> => {
      return new Promise<boolean>((resolve) => {
        requirePin(
          'expenses',
          async () => {
            try {
              const colName = getColName('gastos', business);
              const hasQty = typeof data.cantidad === 'number' && data.cantidad > 0;
              const unitValue = hasQty ? data.unidad || 'pz' : null;
              if (data.id) {
                await updateDoc(doc(db, colName, data.id), {
                  concepto: data.concepto,
                  categoria: data.categoria,
                  monto: data.monto,
                  cantidad: hasQty ? data.cantidad : deleteField(),
                  unidad: hasQty && unitValue ? unitValue : deleteField(),
                });
                notify('Gasto actualizado', data.concepto, 'success');
              } else {
                const payload: Record<string, unknown> = {
                  concepto: data.concepto,
                  categoria: data.categoria,
                  monto: data.monto,
                  fecha: new Date().toISOString(),
                };
                if (hasQty && unitValue) {
                  payload.cantidad = data.cantidad;
                  payload.unidad = unitValue;
                }
                await addDoc(collection(db, colName), payload);
                const qtyLabel =
                  hasQty && unitValue ? ` (${data.cantidad} ${unitValue.toUpperCase()})` : '';
                notify(
                  'Gasto registrado',
                  `${data.categoria}${qtyLabel} · ${formatCurrency(data.monto)}`,
                  'success'
                );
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

  const handleSaveCustomerPhone = useCallback(
    async (customerId: string, rawPhone: string) => {
      const clean = rawPhone.replace(/\D/g, '');
      if (!customerId || customerId === 'General' || clean.length < 10) return;
      await updateDoc(doc(db, getColName('clientes', business), customerId), {
        telefono: clean,
      });
      notify('Teléfono guardado', 'Número agregado al cliente.', 'success');
    },
    [db, business, notify]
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

  const handleOpenAbono = useCallback((customerId: string) => {
    setAbonoCustomerId(customerId);
  }, []);

  const handleConfirmAbono = useCallback(
    async (params: {
      amount: number;
      paymentMethod: AbonoPaymentMethod;
    }): Promise<AbonoReceiptInfo | null> => {
      if (!abonoCustomerObj || abonoBusy) return null;
      const amount = params.amount;
      const currentDebt = Math.max(
        0,
        Number(abonoCustomerObj.deuda ?? abonoCustomerObj.deudaTotal ?? 0)
      );
      if (!amount || amount <= 0) return null;
      const effective = Math.min(amount, currentDebt > 0 ? currentDebt : amount);
      const nextDebt = Math.max(0, currentDebt - effective);
      const nowIso = new Date().toISOString();
      const methodLabel =
        params.paymentMethod === 'Transferencia' ? 'SPEI' : params.paymentMethod;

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
          deuda: nextDebt,
        });

        const movRef = doc(collection(db, getColName('movimientos_caja', business)));
        batch.set(movRef, {
          tipo: 'Ingreso',
          concepto: `Abono (${methodLabel}): ${abonoCustomerObj.nombre}`,
          monto: effective,
          metodo: params.paymentMethod,
          fecha: nowIso,
          esAbono: true,
          clienteId: abonoCustomerObj.id,
          clienteNombre: abonoCustomerObj.nombre,
          saldoAnterior: currentDebt,
          saldoRestante: nextDebt,
        });

        await commitBatchOfflineSafe(
          batch,
          `Abono de ${abonoCustomerObj.nombre} esperando conexión.`
        );
        notify(
          'Abono aplicado',
          `${abonoCustomerObj.nombre} · ${formatCurrency(effective)} (${methodLabel})`,
          'success'
        );
        return {
          customerId: abonoCustomerObj.id,
          customerName: abonoCustomerObj.nombre,
          customerPhone: abonoCustomerObj.telefono,
          paymentMethod: params.paymentMethod,
          amountPaid: effective,
          previousDebt: currentDebt,
          newDebt: nextDebt,
          fecha: nowIso,
        };
      } finally {
        setAbonoBusy(false);
      }
    },
    [abonoCustomerObj, abonoBusy, sales, db, business, commitBatchOfflineSafe, notify]
  );

  // Caja Chica Movement
  const handleAddCajaMovement = useCallback(
    async (tipo: 'Ingreso' | 'Retiro', concepto: string, monto: number) => {
      try {
        await addDoc(collection(db, getColName('movimientos_caja', business)), {
          tipo,
          concepto,
          monto,
          fecha: new Date().toISOString(),
        });
        notify(tipo, `${concepto} · ${formatCurrency(monto)}`, 'success');
      } catch (err) {
        notify(
          'No se pudo guardar en nube',
          err instanceof Error ? err.message : 'Revisa permisos de Firestore.',
          'error'
        );
      }
    },
    [db, business, notify]
  );

  // Security Config Save
  const handleSaveSecurityConfig = useCallback(
    async (next: SecurityConfig) => {
      setSecurityConfig(next);
      if (business === 'drinks') {
        setDrinksSecurity(next);
      }
      try {
        localStorage.setItem(`pos_security_${business}`, JSON.stringify(next));
      } catch {
        // ignore
      }
      try {
        await setDoc(doc(db, getColName('configuracion', business), 'security'), next, {
          merge: true,
        });
      } catch (err) {
        console.warn('Configuración guardada localmente (sin permiso remoto):', err);
      }
      notify('Seguridad actualizada', 'Configuración guardada.', 'success');
    },
    [db, business, notify]
  );

  const handleSaveDrinksSecurityConfig = useCallback(
    async (next: SecurityConfig) => {
      setDrinksSecurity(next);
      if (business === 'drinks') {
        setSecurityConfig(next);
      }
      try {
        localStorage.setItem('pos_security_drinks', JSON.stringify(next));
      } catch {
        // ignore
      }
      try {
        await setDoc(doc(db, getColName('configuracion', 'drinks'), 'security'), next, {
          merge: true,
        });
      } catch (err) {
        console.warn('Configuración de Bar guardada localmente (sin permiso remoto):', err);
      }
    },
    [db, business]
  );

  const handleChangeDeviceDefaultBusiness = useCallback(
    (target: BusinessId) => {
      const saveLocal = () => {
        try {
          localStorage.setItem(DEVICE_DEFAULT_BIZ_KEY, target);
        } catch {
          // ignore
        }
        setDeviceDefaultBusiness(target);
        notify(
          'Inicio actualizado',
          target === 'drinks'
            ? 'Este dispositivo abrirá directo en Nexus Bar.'
            : 'Este dispositivo abrirá en Nexus POS.',
          'success'
        );
      };

      if (
        target === 'drinks' &&
        drinksSecurity.lockBarAccess &&
        drinksSecurity.pinEnabled &&
        drinksSecurity.pinHash
      ) {
        pendingPinActionRef.current = saveLocal;
        setPinModalState({
          open: true,
          mode: 'verify',
          title: 'Autorización NIP',
          subtitle: 'Confirma tu NIP para fijar Nexus Bar al iniciar en este celular',
          expectedHash: drinksSecurity.pinHash,
        });
        return;
      }

      saveLocal();
    },
    [drinksSecurity, notify]
  );

  const handleToggleBarAccessLock = useCallback(() => {
    const activePinHash = drinksSecurity.pinHash || securityConfig.pinHash;
    const isCurrentlyLocked = Boolean(
      drinksSecurity.lockBarAccess && drinksSecurity.pinEnabled && drinksSecurity.pinHash
    );

    if (isCurrentlyLocked) {
      pendingPinActionRef.current = async () => {
        await handleSaveDrinksSecurityConfig({
          ...drinksSecurity,
          lockBarAccess: false,
        });
        notify('Bloqueo desactivado', 'Cualquier dispositivo podrá cambiar a Nexus Bar.', 'info');
      };
      setPinModalState({
        open: true,
        mode: 'verify',
        title: 'Desbloquear Nexus Bar',
        subtitle: 'Ingresa tu NIP actual para quitar el bloqueo del Bar',
        expectedHash: drinksSecurity.pinHash,
      });
      return;
    }

    if (!activePinHash) {
      pendingPinActionRef.current = async (newHash?: string) => {
        if (!newHash) return;
        lastBarActivityRef.current = Date.now();
        setBarSessionUnlocked(true);
        await handleSaveDrinksSecurityConfig({
          ...drinksSecurity,
          pinHash: newHash,
          pinEnabled: true,
          lockBarAccess: true,
        });
        notify(
          'Nexus Bar protegido',
          'Se pedirá NIP al abrir Nexus Bar y tras 20 min de inactividad.',
          'success'
        );
      };
      setPinModalState({
        open: true,
        mode: 'create',
        title: 'Crear NIP para Nexus Bar',
        subtitle: 'Elige 4 dígitos para proteger el acceso al Bar',
      });
      return;
    }

    lastBarActivityRef.current = Date.now();
    setBarSessionUnlocked(true);
    void handleSaveDrinksSecurityConfig({
      ...drinksSecurity,
      pinHash: activePinHash,
      pinEnabled: true,
      lockBarAccess: true,
    }).then(() => {
      notify(
        'Nexus Bar protegido',
        'Se pedirá NIP al abrir Nexus Bar y tras 20 min de inactividad.',
        'success'
      );
    });
  }, [drinksSecurity, securityConfig.pinHash, handleSaveDrinksSecurityConfig, notify]);

  const handleSaveLocations = useCallback(
    async (nextLocations: string[]) => {
      await handleSaveSecurityConfig({
        ...securityConfig,
        storageLocations: nextLocations,
      });
    },
    [securityConfig, handleSaveSecurityConfig]
  );

  const handleTransferStock = useCallback(
    async (params: {
      product: Product;
      fromLocation: string;
      toLocation: string;
      qty: number;
    }): Promise<boolean> => {
      if (params.qty <= 0 || params.fromLocation === params.toLocation) return false;

      const nextMap: Record<string, number> = {};
      Object.entries(params.product.stockByLocation || {}).forEach(([k, v]) => {
        const val = Math.max(0, Number(v || 0));
        if (val > 0) nextMap[k] = val;
      });

      if (params.fromLocation !== UNASSIGNED_LOC_KEY) {
        const avail = Math.max(0, Number(nextMap[params.fromLocation] || 0));
        if (params.qty > avail) {
          notify('Stock insuficiente', `Solo hay ${avail} pzs en ${params.fromLocation}.`, 'warning');
          return false;
        }
        const left = avail - params.qty;
        if (left > 0) nextMap[params.fromLocation] = left;
        else delete nextMap[params.fromLocation];
      }

      nextMap[params.toLocation] =
        Math.max(0, Number(nextMap[params.toLocation] || 0)) + params.qty;

      await updateDoc(doc(db, getColName('productos', business), params.product.id), {
        stockByLocation: nextMap,
      });

      const originLabel =
        params.fromLocation === UNASSIGNED_LOC_KEY ? 'Sin ubicar' : params.fromLocation;
      const newLog: StockTransferLog = {
        id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        productId: params.product.id,
        productName: params.product.nombre,
        fromLocation: originLabel,
        toLocation: params.toLocation,
        qty: params.qty,
        fecha: new Date().toISOString(),
      };
      setStockTransfers((prev) => {
        const next = [newLog, ...prev].slice(0, 300);
        try {
          localStorage.setItem(`nexus_transfers_${business}`, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      notify(
        'Traspaso aplicado',
        `${params.qty}x ${params.product.nombre}: ${originLabel} -> ${params.toLocation}`,
        'success'
      );
      return true;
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

  const handleSaveCustomLogo = useCallback(
    async (logoDataOrUrl: string) => {
      await handleSaveSecurityConfig({ ...securityConfig, customLogo: logoDataOrUrl });
      notify('Logo actualizado', 'Se aplicó el nuevo logo del negocio.', 'success');
    },
    [securityConfig, handleSaveSecurityConfig, notify]
  );

  const handleResetCustomLogo = useCallback(async () => {
    await handleSaveSecurityConfig({ ...securityConfig, customLogo: '' });
    notify('Logo restablecido', 'Se restauró el logo predeterminado.', 'info');
  }, [securityConfig, handleSaveSecurityConfig, notify]);

  const handleSaveTicketSettings = useCallback(
    async (params: {
      ticketSubtitle: string;
      ticketFooter: string;
      receiptWidth: '58mm' | '80mm';
    }) => {
      await handleSaveSecurityConfig({
        ...securityConfig,
        ticketSubtitle: params.ticketSubtitle,
        ticketFooter: params.ticketFooter,
        receiptWidth: params.receiptWidth,
      });
      notify('Ticket actualizado', `Formato ${params.receiptWidth} guardado.`, 'success');
    },
    [securityConfig, handleSaveSecurityConfig, notify]
  );

  const handleSaveBrandIdentity = useCallback(
    async (params: { brandDisplayName: string; brandTagline: string }) => {
      await handleSaveSecurityConfig({
        ...securityConfig,
        brandDisplayName: params.brandDisplayName,
        brandTagline: params.brandTagline,
      });
    },
    [securityConfig, handleSaveSecurityConfig]
  );

  const handleDeleteTable = useCallback(
    (tableName: string) => {
      if (['Barra', 'Mesa 1', 'Mesa 2', 'Mesa 3'].includes(tableName)) return;
      if ((tablesState[tableName] || []).length > 0) return;
      setTablesState((prev) => {
        const next = { ...prev };
        delete next[tableName];
        return next;
      });
      if (activeTable === tableName) {
        setActiveTable('Barra');
      }
      notify('Mesa eliminada', `${tableName} fue retirada.`, 'info');
    },
    [tablesState, activeTable, notify]
  );

  const handleExportBackupJson = useCallback(() => {
    const payload = {
      business,
      exportedAt: new Date().toISOString(),
      categories,
      products,
      customers,
      sales,
      entradas,
      mermas,
      expenses,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Nexus_Respaldo_${business}_${getLocalDateKey(new Date())}.json`;
    link.click();
    URL.revokeObjectURL(url);
    notify('Respaldo descargado', 'Archivo JSON generado correctamente.', 'success');
  }, [business, categories, products, customers, sales, entradas, mermas, expenses, notify]);

  const handlePrintSale = useCallback((saleToPrint: Sale) => {
    setPrintSale(saleToPrint);
    setTimeout(() => {
      window.print();
    }, 80);
  }, []);

  // Active detail sale
  const activeDetailSale = useMemo(
    () => sales.find((s) => s.id === detailSaleId) || null,
    [sales, detailSaleId]
  );

  const editingProduct = useMemo(
    () => products.find((p) => p.id === productModalState.productId) || null,
    [products, productModalState.productId]
  );

  const cartSubtotal = useMemo(
    () => cart.reduce((acc, it) => acc + it.price * it.qty, 0),
    [cart]
  );

  const cartDiscountAmount = useMemo(() => {
    const raw = parseFloat(activeTicketMeta.discountValue) || 0;
    if (raw <= 0 || cartSubtotal <= 0) return 0;
    if (activeTicketMeta.discountType === 'percent') {
      return Math.min(
        cartSubtotal,
        Math.round(cartSubtotal * (Math.min(100, raw) / 100) * 100) / 100
      );
    }
    return Math.min(cartSubtotal, raw);
  }, [activeTicketMeta.discountType, activeTicketMeta.discountValue, cartSubtotal]);

  const cartFinalTotal = Math.max(0, Math.round((cartSubtotal - cartDiscountAmount) * 100) / 100);

  const renderNavSections = () => (
    <>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3 text-sm">
        <button
          type="button"
          onClick={() => handleNavigate('home')}
          className={`flex min-h-[40px] w-full items-center gap-3 rounded-xl px-3.5 font-semibold transition-all ${
            activeTab === 'home'
              ? 'btn-premium-indigo text-white'
              : 'text-slate-300 hover:bg-slate-800/75 hover:text-white'
          }`}
        >
          <Home className={`h-4 w-4 ${activeTab === 'home' ? 'text-white' : 'text-indigo-400'}`} />
          <span>Inicio</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigate('venta')}
          className={`flex min-h-[40px] w-full items-center gap-3 rounded-xl px-3.5 font-semibold transition-all ${
            activeTab === 'venta'
              ? 'btn-premium-indigo text-white'
              : 'text-slate-300 hover:bg-slate-800/75 hover:text-white'
          }`}
        >
          <ShoppingCart
            className={`h-4 w-4 ${activeTab === 'venta' ? 'text-white' : 'text-emerald-400'}`}
          />
          <span>Venta</span>
        </button>

        {business === 'drinks' && (
          <button
            type="button"
            onClick={() => handleNavigate('kds')}
            className={`flex min-h-[40px] w-full items-center justify-between rounded-xl px-3.5 font-semibold transition-all ${
              activeTab === 'kds'
                ? 'btn-premium-indigo text-white'
                : 'text-slate-300 hover:bg-slate-800/75 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-3">
              <UtensilsCrossed
                className={`h-4 w-4 ${activeTab === 'kds' ? 'text-white' : 'text-emerald-400'}`}
              />
              <span>Mesas</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="max-w-[70px] truncate rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                {activeTable}
              </span>
              {kdsPendingCount > 0 && (
                <span className="rounded-full bg-rose-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                  {kdsPendingCount}
                </span>
              )}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => handleNavigate('historial')}
          className={`flex min-h-[40px] w-full items-center gap-3 rounded-xl px-3.5 font-semibold transition-all ${
            activeTab === 'historial'
              ? 'btn-premium-indigo text-white'
              : 'text-slate-300 hover:bg-slate-800/75 hover:text-white'
          }`}
        >
          <History
            className={`h-4 w-4 ${activeTab === 'historial' ? 'text-white' : 'text-indigo-400'}`}
          />
          <span>Historial</span>
        </button>

        {/* Inventarios (collapsed by default until tapped) */}
        <div>
          <button
            type="button"
            onClick={() => setInvMenuOpen((v) => !v)}
            className={`flex min-h-[40px] w-full items-center justify-between rounded-xl px-3.5 font-semibold transition-all ${
              activeTab === 'inventario'
                ? 'bg-indigo-500/15 text-indigo-400'
                : 'text-slate-300 hover:bg-slate-800/75 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-3">
              <Package className="h-4 w-4 text-indigo-400" />
              <span>Inventarios</span>
            </span>
            {invMenuOpen ? (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-400" />
            )}
          </button>
          {invMenuOpen && (
            <div className="ml-6 mt-1 space-y-0.5 border-l border-white/[0.08] pl-3 text-xs">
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
                  className={`block min-h-[34px] w-full rounded-lg px-2.5 text-left font-medium transition-colors ${
                    activeTab === 'inventario' && invSubTab === item.sub
                      ? 'bg-indigo-500/20 font-semibold text-indigo-300'
                      : 'text-slate-400 hover:bg-slate-800/75 hover:text-white'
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
          className={`flex min-h-[40px] w-full items-center gap-3 rounded-xl px-3.5 font-semibold transition-all ${
            activeTab === 'clientes'
              ? 'btn-premium-indigo text-white'
              : 'text-slate-300 hover:bg-slate-800/75 hover:text-white'
          }`}
        >
          <Users
            className={`h-4 w-4 ${activeTab === 'clientes' ? 'text-white' : 'text-amber-400'}`}
          />
          <span>Clientes</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigate('utilidades')}
          className={`flex min-h-[40px] w-full items-center gap-3 rounded-xl px-3.5 font-semibold transition-all ${
            activeTab === 'utilidades'
              ? 'btn-premium-indigo text-white'
              : 'text-slate-300 hover:bg-slate-800/75 hover:text-white'
          }`}
        >
          <BarChart3
            className={`h-4 w-4 ${activeTab === 'utilidades' ? 'text-white' : 'text-rose-400'}`}
          />
          <span>Finanzas</span>
        </button>

        <button
          type="button"
          onClick={() => {
            closeSidebar();
            setCajaOpen(true);
          }}
          className="flex min-h-[40px] w-full items-center justify-between rounded-xl px-3.5 font-semibold text-slate-300 transition-all hover:bg-slate-800/75 hover:text-white"
        >
          <span className="flex items-center gap-3">
            <Vault className="h-4 w-4 text-amber-400" />
            <span>Caja Chica</span>
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
        </button>

        {/* Configuración (collapsed by default; expands to Estilo, Negocio, JSON) */}
        <div className="my-2 border-t border-white/[0.07] pt-2">
          <button
            type="button"
            onClick={() => setConfigMenuOpen((v) => !v)}
            className={`flex min-h-[40px] w-full items-center justify-between rounded-xl px-3.5 font-semibold transition-all ${
              activeTab === 'config'
                ? 'bg-indigo-500/15 text-indigo-400'
                : 'text-slate-300 hover:bg-slate-800/75 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-3">
              <Sliders className="h-4 w-4 text-indigo-400" />
              <span>Configuración</span>
            </span>
            {configMenuOpen ? (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-400" />
            )}
          </button>
          {configMenuOpen && (
            <div className="ml-6 mt-1 space-y-0.5 border-l border-white/[0.08] pl-3 text-xs">
              <button
                type="button"
                onClick={() => handleNavigate('config', { configSubTab: 'apariencia' })}
                className={`block min-h-[34px] w-full rounded-lg px-2.5 text-left font-medium transition-colors ${
                  activeTab === 'config' && configSubTab === 'apariencia'
                    ? 'bg-indigo-500/20 font-semibold text-indigo-300'
                    : 'text-slate-400 hover:bg-slate-800/75 hover:text-white'
                }`}
              >
                Estilo y Tema
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('config', { configSubTab: 'negocio' })}
                className={`block min-h-[34px] w-full rounded-lg px-2.5 text-left font-medium transition-colors ${
                  activeTab === 'config' && configSubTab === 'negocio'
                    ? 'bg-indigo-500/20 font-semibold text-indigo-300'
                    : 'text-slate-400 hover:bg-slate-800/75 hover:text-white'
                }`}
              >
                Tickets, Logo, QR y NIP
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('config', { configSubTab: 'datos' })}
                className={`block min-h-[34px] w-full rounded-lg px-2.5 text-left font-medium transition-colors ${
                  activeTab === 'config' && configSubTab === 'datos'
                    ? 'bg-indigo-500/20 font-semibold text-indigo-300'
                    : 'text-slate-400 hover:bg-slate-800/75 hover:text-white'
                }`}
              >
                JSON y Respaldo
              </button>
            </div>
          )}
        </div>
      </nav>

      <div className="space-y-2 border-t border-white/[0.07] p-3">
        <button
          type="button"
          onClick={() => setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          className="nexus-header-chip flex min-h-[38px] w-full items-center justify-between rounded-xl border border-white/[0.08] bg-slate-950/70 px-3.5 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-800"
        >
          <span className="flex items-center gap-2">
            {themeMode === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-400" />
            )}
            <span>{themeMode === 'dark' ? 'Tema Claro' : 'Tema Oscuro'}</span>
          </span>
        </button>
        <PWAInstallButton variant="full" />
        {business === 'drinks' && isBarPinConfigured && barSessionUnlocked && (
          <button
            type="button"
            onClick={() => {
              closeSidebar();
              setBarSessionUnlocked(false);
            }}
            className="nexus-header-chip flex min-h-[38px] w-full items-center justify-between rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3.5 text-xs font-bold text-cyan-300 transition-colors hover:bg-cyan-500/20 sm:hidden"
          >
            <span className="flex items-center gap-2">
              <Lock className="h-4 w-4 shrink-0" />
              <span>Bloquear Nexus Bar</span>
            </span>
          </button>
        )}
      </div>
    </>
  );

  return (
    <div className="nexus-shell nexus-app-viewport flex w-screen flex-col overflow-hidden text-slate-100 select-none">
      {/* HEADER */}
      <header className="nexus-header z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/[0.06] bg-slate-900/80 px-2.5 backdrop-blur-xl shadow-[0_4px_24px_-8px_rgba(0,0,0,0.7)] sm:gap-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Abrir menú"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.06] bg-slate-800/80 text-slate-200 transition-colors hover:bg-slate-700 lg:hidden sm:h-10 sm:w-10"
          >
            <Menu className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>

          {/* Unified Brand Logo + Branch Switcher Dropdown */}
          <div ref={branchMenuRef} className="relative min-w-0">
            <button
              type="button"
              onClick={() => setBranchMenuOpen((v) => !v)}
              aria-expanded={branchMenuOpen}
              aria-haspopup="listbox"
              aria-label="Cambiar sucursal"
              className={`nexus-header-chip flex h-9 items-center gap-1.5 rounded-xl border px-2 text-xs font-bold transition-all sm:h-10 sm:gap-2 sm:px-2.5 sm:text-sm ${
                branchMenuOpen
                  ? 'border-indigo-400/60 bg-indigo-500/15 text-white'
                  : 'border-white/[0.08] bg-slate-950/90 text-slate-100 hover:border-indigo-400/45'
              }`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-900/90 p-0.5 sm:h-7 sm:w-7">
                <BrandLogo
                  business={business}
                  customLogoUrl={securityConfig.customLogo}
                  stylePreset={stylePreset}
                  themeMode={themeMode}
                  customAccentColor={customAccentColor}
                  alt={getBusinessLabel(business)}
                  className="h-full w-full object-contain"
                />
              </span>
              <span className="max-w-[78px] truncate font-display font-bold tracking-tight sm:max-w-[140px]">
                {business === 'drinks' ? 'Nexus Bar' : 'Nexus POS'}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-indigo-400 transition-transform duration-150 ${
                  branchMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {branchMenuOpen && (
              <div
                role="listbox"
                aria-label="Sucursales"
                className="nexus-popover nexus-pop-in absolute left-0 top-[calc(100%+8px)] z-50 w-64 rounded-2xl border p-1.5"
              >
                {(
                  [
                    {
                      id: 'comercial' as BusinessId,
                      title: 'Nexus POS',
                      subtitle: 'Mostrador · Ventas rápidas',
                      locked: false,
                    },
                    {
                      id: 'drinks' as BusinessId,
                      title: 'Nexus Bar',
                      subtitle: 'Barra · Mesas y comandas',
                      locked: isBarPinConfigured && !barSessionUnlocked,
                    },
                  ] as const
                ).map((item) => {
                  const selected = business === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        setBranchMenuOpen(false);
                        if (item.id !== business) {
                          handleChangeBusiness(item.id);
                        }
                      }}
                      className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                        selected
                          ? 'bg-indigo-600/15 text-indigo-300'
                          : 'text-slate-200 hover:bg-slate-800/80'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-slate-950/90 p-1">
                          <BrandLogo
                            business={item.id}
                            customLogoUrl={
                              item.id === business ? securityConfig.customLogo : undefined
                            }
                            stylePreset={stylePreset}
                            themeMode={themeMode}
                            customAccentColor={customAccentColor}
                            alt={item.title}
                            className="h-full w-full object-contain"
                          />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-display text-xs font-bold text-white">
                            {item.title}
                          </p>
                          <p className="truncate text-[11px] text-slate-400">{item.subtitle}</p>
                        </div>
                      </div>
                      {selected ? (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      ) : item.locked ? (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSyncQueueOpen(true)}
            aria-label={
              pendingSyncSales.length > 0
                ? `Cola de pendientes: ${pendingSyncSales.length}`
                : isOnline
                  ? 'Sincronización en línea'
                  : 'Modo sin conexión'
            }
            title={
              pendingSyncSales.length > 0
                ? `${pendingSyncSales.length} venta(s) en cola de sincronización`
                : isOnline
                  ? 'En línea · Ver estado de sincronización'
                  : 'Sin internet · Ver cola de pendientes'
            }
            className={`nexus-header-chip relative h-9 items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold transition-colors whitespace-nowrap sm:flex sm:h-10 sm:px-2.5 ${
              pendingSyncSales.length > 0 || !isOnline ? 'flex' : 'hidden'
            } ${
              pendingSyncSales.length > 0
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                : isOnline
                  ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20'
            }`}
          >
            {pendingSyncSales.length > 0 ? (
              <>
                <CloudUpload className="h-3.5 w-3.5 shrink-0 animate-pulse" />
                <span className="hidden sm:inline">Cola</span>
                <span className="rounded-full bg-amber-500 px-1.5 py-0.2 font-mono text-[10px] font-extrabold text-slate-950">
                  {pendingSyncSales.length}
                </span>
              </>
            ) : (
              <>
                {isOnline ? (
                  <Wifi className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="hidden lg:inline">{isOnline ? 'En línea' : 'Local'}</span>
              </>
            )}
          </button>

          {business === 'drinks' && isBarPinConfigured && barSessionUnlocked && (
            <button
              type="button"
              onClick={() => setBarSessionUnlocked(false)}
              aria-label="Bloquear Nexus Bar ahora"
              title="Bloquear Nexus Bar ahora"
              className="hidden h-9 w-9 items-center justify-center gap-1 rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-xs font-bold text-cyan-300 transition-colors hover:bg-cyan-500/20 sm:flex sm:h-10 sm:w-auto sm:px-2.5"
            >
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden md:inline">Bloquear</span>
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* STRICTLY ONLY IN NEXUS BAR ('drinks') — unified Mesas y Comandas (desktop/tablet header) */}
          {business === 'drinks' && (
            <button
              type="button"
              onClick={() => handleNavigate('kds')}
              aria-label={`Mesas y Comandas (${activeTable})`}
              title={`Mesas y Comandas · ${activeTable}`}
              className={`relative hidden h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap sm:flex sm:h-10 sm:w-auto sm:px-2.5 ${
                activeTab === 'kds'
                  ? 'border-emerald-400 bg-emerald-600 text-white'
                  : 'nexus-header-chip border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
              }`}
            >
              <UtensilsCrossed className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden max-w-[92px] truncate sm:inline">{activeTable}</span>
              {kdsPendingCount > 0 && (
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[10px] font-bold text-white">
                  {kdsPendingCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => handleNavigate('home')}
            aria-label="Inicio"
            title="Inicio"
            className={`flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-all lg:hidden sm:h-10 sm:w-auto sm:px-2.5 ${
              activeTab === 'home'
                ? 'btn-premium-indigo text-white'
                : 'border border-white/[0.08] bg-slate-800/75 text-slate-300 hover:bg-slate-700/80'
            }`}
          >
            <Home className="h-4 w-4" />
            <span className="hidden md:inline">Inicio</span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('clientes', { customerFilter: 'fiados' })}
            aria-label="Clientes y Fiados"
            title="Clientes y Fiados (cobrar cuentas)"
            className={`relative flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-all whitespace-nowrap sm:h-10 sm:w-auto sm:px-2.5 ${
              activeTab === 'clientes'
                ? 'border-amber-400 bg-amber-600 text-white'
                : 'nexus-header-chip border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
            }`}
          >
            <Users className="h-4 w-4" />
            <span className="hidden sm:inline">Clientes</span>
            {debtorsCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[9px] font-bold text-white sm:static sm:h-5 sm:min-w-[20px] sm:text-[10px]">
                {debtorsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('venta')}
            aria-label="Venta rápida"
            title="Venta rápida"
            className={`flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap sm:h-10 sm:w-auto sm:px-3 ${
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
            className="nexus-header-chip flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/10 text-xs font-bold text-cyan-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-all hover:border-cyan-400/55 hover:bg-cyan-500/20 whitespace-nowrap sm:h-10 sm:w-auto sm:px-3"
          >
            <Landmark className="h-4 w-4" />
            <span className="hidden sm:inline">SPEI</span>
          </button>
        </div>
      </header>

      {/* MOBILE SIDEBAR DRAWER */}
      {sidebarOpen && (
        <div
          onClick={closeSidebar}
          className="fixed inset-0 z-50 flex bg-black/75 backdrop-blur-sm lg:hidden"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="nexus-sidebar flex h-full w-72 flex-col border-r border-white/[0.07] bg-slate-900/95 backdrop-blur-xl shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-slate-950 p-1">
                  <BrandLogo
                    business={business}
                    customLogoUrl={securityConfig.customLogo}
                    stylePreset={stylePreset}
                    themeMode={themeMode}
                    customAccentColor={customAccentColor}
                    alt={getBusinessLabel(business)}
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-display text-sm font-extrabold text-white">
                    {securityConfig.brandDisplayName?.trim() || getBusinessLabel(business)}
                  </h2>
                  <p className="truncate text-[11px] font-medium text-indigo-400">
                    {isOnline ? 'Sincronización activa' : 'Modo sin internet'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeSidebar}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavSections()}
          </aside>
        </div>
      )}

      {/* WORKSPACE BODY (Persistent Desktop Rail + Main View) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside className="nexus-sidebar hidden w-60 shrink-0 flex-col border-r border-white/[0.06] bg-slate-900/75 backdrop-blur-xl lg:flex">
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="flex items-center gap-3 border-b border-slate-800/80 px-4 py-3.5 text-left transition-colors hover:bg-slate-800/40"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-slate-950/90 p-1.5 shadow-sm">
              <BrandLogo
                business={business}
                customLogoUrl={securityConfig.customLogo}
                stylePreset={stylePreset}
                themeMode={themeMode}
                customAccentColor={customAccentColor}
                alt={getBusinessLabel(business)}
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              {securityConfig.brandDisplayName?.trim() ? (
                <p className="truncate font-display text-sm font-extrabold tracking-tight text-white">
                  {securityConfig.brandDisplayName.trim()}
                </p>
              ) : (
                <p className="truncate font-display text-sm font-extrabold tracking-tight text-white">
                  NEXUS{' '}
                  <span className="text-indigo-400">
                    {business === 'drinks' ? 'BAR' : 'POS'}
                  </span>
                </p>
              )}
              <p className="truncate text-[11px] text-slate-400">
                {securityConfig.brandTagline?.trim() ||
                  (business === 'drinks' ? 'Barra y comandas' : 'Mostrador y ventas')}
              </p>
            </div>
          </button>
          {renderNavSections()}
        </aside>

        {/* MAIN VIEW AREA */}
        <main
          ref={mainContainerRef}
          className="relative flex min-w-0 flex-1 overflow-hidden"
        >
          <PullToRefreshIndicator
            pullDistance={pullToRefresh.pullDistance}
            refreshing={pullToRefresh.refreshing}
            ready={pullToRefresh.ready}
            progress={pullToRefresh.progress}
          />
          {activeTab === 'home' && (
            <HomeView
              business={business}
              isOnline={isOnline}
              pendingSyncCount={pendingSyncSales.length}
              customLogoUrl={securityConfig.customLogo}
              brandDisplayName={securityConfig.brandDisplayName}
              brandTagline={securityConfig.brandTagline}
              stylePreset={stylePreset}
              themeMode={themeMode}
              customAccentColor={customAccentColor}
              salesToday={homeMetrics.salesToday}
              lowStockCount={homeMetrics.lowStockCount}
              totalReceivable={homeMetrics.totalReceivable}
              debtorsCount={debtorsCount}
              onOpenSyncQueue={() => setSyncQueueOpen(true)}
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
              discountType={activeTicketMeta.discountType}
              discountValue={activeTicketMeta.discountValue}
              orderNote={activeTicketMeta.orderNote}
              onChangeDiscount={handleChangeDiscount}
              onChangeOrderNote={handleChangeOrderNote}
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
              onVoiceError={(msg) => notify('Búsqueda por voz', msg, 'warning')}
              onPayCustomerDebt={handleOpenAbono}
              onOpenCustomerAccount={(cid) => setConsolidatedCustomerId(cid)}
            />
          )}

          {activeTab === 'kds' && business === 'drinks' && (
            <KdsView
              sales={sales}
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
              onDeleteTable={handleDeleteTable}
              onGoToVenta={() => handleNavigate('venta')}
              onDispatch={handleDispatchKds}
            />
          )}

          {activeTab === 'historial' && (
            <HistorialView
              business={business}
              sales={sales}
              products={products}
              entradas={entradas}
              mermas={mermas}
              transfers={stockTransfers}
              cajaMovs={cajaMovs}
              expenses={expenses}
              customers={customers}
              onOpenSaleDetail={(id) => setDetailSaleId(id)}
              onPrintSale={handlePrintSale}
              onSaveCustomerPhone={handleSaveCustomerPhone}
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
              storageLocations={storageLocations}
              entradas={entradas}
              mermas={mermas}
              expenses={expenses}
              onOpenManageCategories={() => setManageCatsOpen(true)}
              onOpenManageLocations={() => setManageLocationsOpen(true)}
              onOpenTransferStock={(prod) =>
                setTransferStockModalState({ open: true, product: prod || null })
              }
              onOpenProductModal={(pid) => setProductModalState({ open: true, productId: pid })}
              onDeleteProduct={handleDeleteProduct}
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
              onDeleteCustomer={handleDeleteCustomer}
              onOpenConsolidated={(cid) => setConsolidatedCustomerId(cid)}
              onPayDebt={handleOpenAbono}
            />
          )}

          {activeTab === 'utilidades' && (
            <FinanzasView
              business={business}
              themeMode={themeMode}
              activeSubTab={finanzasSubTab}
              onChangeSubTab={setFinanzasSubTab}
              products={products}
              entradas={entradas}
              sales={sales}
              expenses={expenses}
              mermas={mermas}
              categories={categories}
              onAdjustBatch={handleQuickAdjustBatch}
            />
          )}

          {activeTab === 'config' && (
            <ConfigView
              business={business}
              activeSubTab={configSubTab}
              onChangeSubTab={setConfigSubTab}
              themeMode={themeMode}
              onChangeThemeMode={setThemeMode}
              stylePreset={stylePreset}
              onChangeStylePreset={setStylePreset}
              customAccentColor={customAccentColor}
              onChangeCustomAccentColor={setCustomAccentColor}
              haloEnabled={haloEnabled}
              onToggleHalo={setHaloEnabled}
              surfacePattern={surfacePattern}
              onChangeSurfacePattern={setSurfacePattern}
              customLogoUrl={securityConfig.customLogo}
              hasCustomLogo={Boolean(securityConfig.customLogo)}
              securityConfig={securityConfig}
              firebaseProjectId={getStoredFirebaseConfig().projectId || ''}
              deviceDefaultBusiness={deviceDefaultBusiness}
              barAccessLocked={Boolean(
                drinksSecurity.lockBarAccess && drinksSecurity.pinEnabled && drinksSecurity.pinHash
              )}
              onChangeDeviceDefaultBusiness={handleChangeDeviceDefaultBusiness}
              onToggleBarAccessLock={handleToggleBarAccessLock}
              onOpenLogoModal={() => setLogoModalOpen(true)}
              onOpenQrMenu={() => setQrMenuOpen(true)}
              onOpenPinSettings={() => setPinSettingsOpen(true)}
              onOpenDbConfig={() => requirePin('dbConfig', () => setConfigModalOpen(true))}
              onExportBackupJson={handleExportBackupJson}
              onSaveTicketSettings={handleSaveTicketSettings}
              onSaveBrandIdentity={handleSaveBrandIdentity}
            />
          )}
        </main>
      </div>

      {/* MODALS */}
      <CheckoutModal
        open={checkoutOpen}
        business={business}
        total={cartFinalTotal}
        subtotal={cartSubtotal}
        discount={cartDiscountAmount}
        note={activeTicketMeta.orderNote}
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
        ticketSubtitle={securityConfig.ticketSubtitle}
        ticketFooter={securityConfig.ticketFooter}
        onClose={() => setPostCheckoutSale(null)}
        onPrintSale={handlePrintSale}
        onSaveCustomerPhone={handleSaveCustomerPhone}
      />

      <CustomItemModal
        open={customItemOpen}
        onClose={() => setCustomItemOpen(false)}
        onAdd={handleAddCustomItem}
      />

      <ScannerModal
        open={scannerOpen}
        cartCount={cart.reduce((acc, it) => acc + it.qty, 0)}
        cartTotal={cartFinalTotal}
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
        ticketSubtitle={securityConfig.ticketSubtitle}
        ticketFooter={securityConfig.ticketFooter}
        onClose={() => setDetailSaleId(null)}
        onRefund={handleRefundSale}
        onPrintSale={handlePrintSale}
        onSaveCustomerPhone={handleSaveCustomerPhone}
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

      <ManageLocationsModal
        open={manageLocationsOpen}
        locations={storageLocations}
        onClose={() => setManageLocationsOpen(false)}
        onSaveLocations={handleSaveLocations}
      />

      <TransferStockModal
        open={transferStockModalState.open}
        initialProduct={transferStockModalState.product}
        products={products}
        locations={storageLocations}
        onClose={() => setTransferStockModalState({ open: false, product: null })}
        onTransfer={handleTransferStock}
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
        onSaveCustomerPhone={handleSaveCustomerPhone}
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

      <LogoModal
        open={logoModalOpen}
        currentUrl={securityConfig.customLogo || ''}
        onSave={(val) => void handleSaveCustomLogo(val)}
        onReset={() => void handleResetCustomLogo()}
        onClose={() => setLogoModalOpen(false)}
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

      <SyncQueueModal
        open={syncQueueOpen}
        business={business}
        isOnline={isOnline}
        pendingSales={pendingSyncSales}
        syncingNow={syncingNow}
        onClose={() => setSyncQueueOpen(false)}
        onRetrySync={handleRetrySync}
        onOpenSaleDetail={(id) => setDetailSaleId(id)}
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
        expectedHash={pinModalState.expectedHash || securityConfig.pinHash}
        onSuccess={(_code, hash) => {
          setPinModalState((prev) => ({ ...prev, open: false }));
          const fn = pendingPinActionRef.current;
          pendingPinActionRef.current = null;
          if (pinModalState.mode === 'create') {
            if (fn) {
              void fn(hash);
            } else {
              void handleSaveSecurityConfig({
                ...securityConfig,
                pinHash: hash,
                pinEnabled: true,
              });
            }
          } else if (fn) {
            void fn();
          }
        }}
        onCancel={() => {
          pendingPinActionRef.current = null;
          setPinModalState((prev) => ({ ...prev, open: false }));
        }}
      />

      <BarLockOverlay
        open={shouldShowBarLockGate}
        expectedHash={drinksSecurity.pinHash}
        sessionMinutes={20}
        onUnlock={() => {
          lastBarActivityRef.current = Date.now();
          setBarSessionUnlocked(true);
        }}
        onSwitchToPos={() => applyBusinessSwitch('comercial')}
      />

      {/* Abono / Debt Payment Modal with Method & WhatsApp Receipt */}
      <AbonoModal
        customer={abonoCustomerObj}
        business={business}
        busy={abonoBusy}
        onClose={() => setAbonoCustomerId(null)}
        onConfirm={handleConfirmAbono}
        onSaveCustomerPhone={handleSaveCustomerPhone}
      />

      {/* Custom In-App Confirmation Modal */}
      {confirmState.open && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="nexus-modal-card w-full max-w-xs space-y-4 rounded-3xl border p-5">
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

      {/* Toast Stack (placed at bottom so it never covers search bar or top controls) */}
      <div className="pointer-events-none fixed bottom-20 left-3 right-3 z-[100] mx-auto flex max-w-sm flex-col gap-1.5 sm:bottom-5 sm:left-auto sm:right-4 sm:mx-0 sm:max-w-xs">
        {toasts.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => dismissToast(t.id)}
            className={`pointer-events-auto flex w-full items-start gap-2.5 rounded-2xl border bg-slate-900/95 px-3 py-2.5 text-left shadow-2xl backdrop-blur-md transition-opacity hover:opacity-90 ${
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
            <div className="min-w-0 flex-1 text-xs">
              <p className="font-bold text-white">{t.title}</p>
              <p className="truncate text-slate-300">{t.message}</p>
            </div>
          </button>
        ))}
      </div>
      <PrintableReceipt
        sale={printSale}
        business={business}
        ticketSubtitle={securityConfig.ticketSubtitle}
        ticketFooter={securityConfig.ticketFooter}
        paperWidth={securityConfig.receiptWidth || '80mm'}
      />
    </div>
  );
}
