export type BusinessId = 'comercial' | 'drinks';

export type TabId =
  | 'home'
  | 'venta'
  | 'kds'
  | 'historial'
  | 'inventario'
  | 'clientes'
  | 'utilidades'
  | 'reinversion';

export type InvSubTab = 'prodList' | 'lotes' | 'ajustes' | 'gastos';

export type PaymentMethod = 'Efectivo' | 'Tarjeta' | 'Transferencia' | 'Crédito';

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
  protectedActions: Record<ProtectedAction, boolean>;
  qrMenuUrl?: string;
  customLogo?: string;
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
  isUnlimited?: boolean | string;
  isPrepared?: boolean | string;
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

export interface SaleItem {
  id: string;
  nombre: string;
  price: number;
  cost: number;
  qty: number;
  linkedOptionId?: string;
  prepId?: string;
  loteDeductions?: LoteDeduction[];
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
  total: number;
  abonoInicial: number;
  pendiente: number;
  montoRecibido?: number;
  cambio?: number;
  items: SaleItem[];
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
  fecha: string;
}

export interface AppToast {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
}
