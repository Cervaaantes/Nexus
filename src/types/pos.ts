export type BusinessId = 'comercial' | 'drinks';

export type TabId =
  | 'home'
  | 'venta'
  | 'kds'
  | 'historial'
  | 'inventario'
  | 'clientes'
  | 'utilidades'
  | 'config';

export type InvSubTab = 'prodList' | 'lotes' | 'ajustes' | 'gastos';
export type FinanzasSubTab = 'resumen' | 'inversion';

export type ThemeMode = 'dark' | 'light';
export type StylePreset = 'nexus' | 'esmeralda' | 'ambar' | 'rubi';
export type ConfigSubTab = 'apariencia' | 'negocio' | 'datos';

export type PaymentMethod = 'Efectivo' | 'Tarjeta' | 'Transferencia' | 'Crédito' | 'Mixto';

export interface PaymentSplit {
  method: 'Efectivo' | 'Tarjeta' | 'Transferencia';
  amount: number;
}

export type ExpenseCategory =
  | 'Insumos'
  | 'Renta'
  | 'Servicios'
  | 'Nómina'
  | 'Mantenimiento'
  | 'Otros';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Insumos',
  'Renta',
  'Servicios',
  'Nómina',
  'Mantenimiento',
  'Otros',
];

export type ProtectedAction =
  | 'refunds'
  | 'mermas'
  | 'manualStock'
  | 'expenses'
  | 'editEntries'
  | 'dbConfig';

export interface SecurityConfig {
  pinHash: string;
  pinEnabled: boolean;
  lockBarAccess?: boolean;
  storageLocations?: string[];
  protectedActions: Record<ProtectedAction, boolean>;
  qrMenuUrl?: string;
  customLogo?: string;
  ticketSubtitle?: string;
  ticketFooter?: string;
  receiptWidth?: '58mm' | '80mm';
}

export interface ComboComponent {
  productId: string;
  nombre: string;
  qty: number;
}

export interface Product {
  id: string;
  nombre: string;
  codigo?: string;
  categoria?: string;
  precioVenta?: number;
  precio_venta?: number;
  precio?: number;
  precioCosto?: number;
  precio_costo?: number;
  costo?: number;
  stockTotal: number;
  stockMinimo?: number;
  stockByLocation?: Record<string, number>;
  isUnlimited?: boolean | string;
  isPrepared?: boolean | string;
  isCombo?: boolean;
  comboItems?: ComboComponent[];
  isRecipe?: boolean;
  allowedOptionIds?: string[];
}

export interface Customer {
  id: string;
  nombre: string;
  telefono?: string;
  deuda?: number;
  deudaTotal?: number;
}

export interface LoteDeduction {
  entradaId: string;
  qty: number;
  costoUnitario: number;
}

export interface ComboItemDeduction {
  productId: string;
  qtyPerCombo: number;
  loteDeductions?: LoteDeduction[];
}

export interface SaleItem {
  id: string;
  nombre: string;
  price: number;
  cost: number;
  qty: number;
  linkedOptionId?: string;
  prepId?: string;
  loteDeductions?: LoteDeduction[];
  comboDeductions?: ComboItemDeduction[];
}

export interface Sale {
  id: string;
  folio?: string;
  fecha: string;
  metodo: PaymentMethod | string;
  cliente: string;
  clienteId: string;
  mesa?: string;
  kdsStatus?: 'Pendiente' | 'Listo';
  subtotal?: number;
  descuento?: number;
  nota?: string;
  total: number;
  abonoInicial: number;
  pendiente: number;
  montoRecibido?: number;
  cambio?: number;
  paymentSplits?: PaymentSplit[];
  items: SaleItem[];
  syncPending?: boolean;
}

export interface Entrada {
  id: string;
  productoId?: string;
  productoNombre: string;
  cantidad: number;
  cantidadRestante?: number;
  costoUnitario: number;
  costo?: number;
  inversionTotal: number;
  ubicacion?: string;
  fecha: string;
}

export interface Merma {
  id: string;
  productoId?: string;
  productoNombre: string;
  motivo: string;
  tipoAjuste?: 'merma' | 'conteo';
  cantidadPerdida: number;
  costoTotalPerdida: number;
  ubicacion?: string;
  fecha: string;
  loteDeductions?: LoteDeduction[];
}

export interface Expense {
  id: string;
  concepto: string;
  categoria?: ExpenseCategory | string;
  monto: number;
  fecha: string;
}

export interface CajaMovimiento {
  id: string;
  tipo: 'Ingreso' | 'Retiro';
  concepto: string;
  monto: number;
  metodo?: 'Efectivo' | 'Tarjeta' | 'Transferencia';
  fecha: string;
  esAbono?: boolean;
  clienteId?: string;
  clienteNombre?: string;
  saldoAnterior?: number;
  saldoRestante?: number;
}

export interface AppToast {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
}
