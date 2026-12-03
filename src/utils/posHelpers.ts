import type {
  BusinessId,
  Customer,
  Entrada,
  LoteDeduction,
  Product,
  ProtectedAction,
  Sale,
  SecurityConfig,
} from '../types/pos';

export const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export const BANK_DATA: Record<
  BusinessId,
  { bank: string; owner: string; clabe: string; account?: string }
> = {
  comercial: {
    bank: 'Mercado Pago W',
    owner: 'Jesus Isai Cervantes Patricio',
    clabe: '722969011331130879',
  },
  drinks: {
    bank: 'Banco Azteca',
    owner: 'Jesus Isai Cervantes Patricio',
    clabe: '127180016575332692',
    account: '9546 1657 5332 69',
  },
};

export function getBusinessLabel(business: BusinessId): string {
  return business === 'drinks' ? 'Nexus Bar' : 'Nexus POS';
}

export function normalizeTxt(str: unknown): string {
  if (!str) return '';
  return str
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function parseFlexibleDate(input: unknown): Date | null {
  if (!input) return null;
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }
  if (typeof input === 'number') {
    const ms = input < 1e12 ? input * 1000 : input;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof input === 'string') {
    const d = new Date(input);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof input === 'object') {
    const obj = input as { toDate?: () => Date; seconds?: number; nanoseconds?: number };
    if (typeof obj.toDate === 'function') {
      const d = obj.toDate();
      return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
    }
    if (typeof obj.seconds === 'number') {
      const ms = obj.seconds * 1000 + Math.floor((obj.nanoseconds || 0) / 1e6);
      const d = new Date(ms);
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }
  return null;
}

export function getLocalDateKey(input: Date | string | unknown): string {
  const d = parseFlexibleDate(input);
  if (!d) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getEarliestDate(dates: unknown[]): Date | null {
  let minTs = Infinity;
  for (const raw of dates) {
    const d = parseFlexibleDate(raw);
    if (!d) continue;
    const t = d.getTime();
    if (t < minTs) {
      minTs = t;
    }
  }
  return Number.isFinite(minTs) ? new Date(minTs) : null;
}

export function formatCurrency(amount: number): string {
  const num = Number.isFinite(amount) ? amount : 0;
  const sign = num < 0 ? '-' : '';
  const absFormatted = Math.abs(num).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}$${absFormatted}`;
}

export function formatQtyLabel(qty: number): string {
  if (!Number.isFinite(qty) || qty <= 0) return '0';
  if (Number.isInteger(qty)) return String(qty);
  return parseFloat(qty.toFixed(3)).toString();
}

export function getSalePrice(p: Partial<Product> | undefined): number {
  if (!p) return 0;
  return parseFloat(String(p.precioVenta ?? p.precio_venta ?? p.precio ?? 0)) || 0;
}

export function getCostPrice(p: Partial<Product> | undefined): number {
  if (!p) return 0;
  return parseFloat(String(p.precioCosto ?? p.precio_costo ?? p.costo ?? 0)) || 0;
}

export function isItemCombo(p: Partial<Product> | undefined): boolean {
  if (!p) return false;
  return Boolean(p.isCombo && Array.isArray(p.comboItems) && p.comboItems.length > 0);
}

export function isItemUnlimited(p: Partial<Product> | undefined): boolean {
  if (!p) return false;
  if (isItemCombo(p)) return false;
  return Boolean(
    p.isUnlimited === true ||
      p.isUnlimited === 'true' ||
      p.isPrepared === true ||
      p.isPrepared === 'true' ||
      (p.stockTotal ?? 0) >= 999999
  );
}

export function isItemPrepared(p: Partial<Product> | undefined): boolean {
  if (!p) return false;
  return p.isPrepared === true || p.isPrepared === 'true';
}

function getComboAvailableStock(combo: Partial<Product>, allProducts: Product[]): number {
  if (!combo.comboItems || combo.comboItems.length === 0) return 0;
  let minAvailable = Infinity;
  for (const comp of combo.comboItems) {
    const reqQty = Math.max(1, Number(comp.qty || 1));
    const target = allProducts.find((pr) => pr.id === comp.productId);
    if (!target) return 0;
    if (target.isRecipe || isItemUnlimited(target)) continue;
    const avail = Math.floor(Math.max(0, Number(target.stockTotal || 0)) / reqQty);
    if (avail < minAvailable) minAvailable = avail;
  }
  return minAvailable === Infinity ? 999999 : minAvailable;
}

export function getEffectiveStock(p: Product, allProducts: Product[]): number {
  if (isItemCombo(p)) return getComboAvailableStock(p, allProducts);
  return Number(p.stockTotal || 0);
}

const FOLIO_SEQ_STORAGE_PREFIX = 'nexus_last_folio_seq_';

export function getNextConsecutiveTicketFolio(
  business: BusinessId,
  existingSales: Partial<Sale>[]
): { folio: string; folioSeq: number } {
  const existingFolios = new Set<string>();
  let maxSeq = 0;

  for (const s of existingSales) {
    if (typeof s.folioSeq === 'number' && Number.isFinite(s.folioSeq) && s.folioSeq > maxSeq) {
      maxSeq = Math.floor(s.folioSeq);
    }
    const rawFolio = (s.folio || '').trim().toUpperCase();
    if (rawFolio) {
      existingFolios.add(rawFolio);
      const m = /^T-(\d{1,4})$/.exec(rawFolio);
      if (m) {
        const n = parseInt(m[1], 10);
        if (Number.isFinite(n) && n > maxSeq) {
          maxSeq = n;
        }
      }
    }
  }

  let storedSeq = 0;
  try {
    const raw = localStorage.getItem(`${FOLIO_SEQ_STORAGE_PREFIX}${business}`);
    const parsed = raw ? parseInt(raw, 10) : 0;
    if (Number.isFinite(parsed) && parsed > 0) storedSeq = parsed;
  } catch {
    // ignore storage errors
  }

  let nextSeq = Math.max(maxSeq, storedSeq) + 1;
  const formatFolio = (n: number) => `T-${String(n).padStart(4, '0')}`;
  while (existingFolios.has(formatFolio(nextSeq))) {
    nextSeq += 1;
  }

  try {
    localStorage.setItem(`${FOLIO_SEQ_STORAGE_PREFIX}${business}`, String(nextSeq));
  } catch {
    // ignore storage errors
  }

  return { folio: formatFolio(nextSeq), folioSeq: nextSeq };
}

export function getFormattedTicketCode(sale: Partial<Sale> | undefined): string {
  if (!sale) return 'T-0001';
  if (sale.folio) return sale.folio;
  let hash = 0;
  const str = sale.id || '1';
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
  }
  return `T-${((Math.abs(hash) % 99999) + 1).toString().padStart(5, '0')}`;
}

export async function sha256Hex(value: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(value);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash if SubtleCrypto is unavailable in non-secure context
  let h1 = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h1 ^= value.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return `fb_${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function getDefaultStorageLocations(business: BusinessId): string[] {
  return business === 'drinks'
    ? ['Refri / Barra', 'Mi Casa', 'Casa de mi Papá']
    : ['Mostrador / Tienda', 'Mi Casa', 'Bodega'];
}

export function getStorageLocations(
  business: BusinessId,
  securityConfig?: Partial<SecurityConfig> | null
): string[] {
  const custom = securityConfig?.storageLocations;
  if (Array.isArray(custom) && custom.length > 0) {
    const cleaned = custom.map((s) => s.trim()).filter(Boolean);
    if (cleaned.length > 0) return Array.from(new Set(cleaned));
  }
  return getDefaultStorageLocations(business);
}

export function getProductLocationBreakdown(
  product: Partial<Product> | undefined,
  locations: string[]
): {
  byLocation: Record<string, number>;
  assignedTotal: number;
  unassigned: number;
  hasAnyLocationData: boolean;
} {
  const stockTotal = Math.max(0, Number(product?.stockTotal || 0));
  const rawMap = product?.stockByLocation || {};
  const byLocation: Record<string, number> = {};
  let assignedTotal = 0;

  locations.forEach((loc) => {
    const qty = Math.max(0, Number(rawMap[loc] || 0));
    byLocation[loc] = qty;
    assignedTotal += qty;
  });

  // Preserve any extra location key stored on product that might have been renamed/removed
  Object.entries(rawMap).forEach(([k, val]) => {
    if (!(k in byLocation)) {
      const qty = Math.max(0, Number(val || 0));
      if (qty > 0) {
        byLocation[k] = qty;
        assignedTotal += qty;
      }
    }
  });

  const hasAnyLocationData = Object.keys(rawMap).length > 0;
  const unassigned = Math.max(0, stockTotal - assignedTotal);
  return { byLocation, assignedTotal, unassigned, hasAnyLocationData };
}

export function computeLocationDeductionMap(
  product: Partial<Product> | undefined,
  qtyToDeduct: number,
  locations: string[],
  preferredLocation?: string
): Record<string, number> | null {
  if (!product?.stockByLocation || Object.keys(product.stockByLocation).length === 0) {
    return null;
  }
  const next: Record<string, number> = {};
  Object.entries(product.stockByLocation).forEach(([k, v]) => {
    const val = Math.max(0, Number(v || 0));
    if (val > 0) next[k] = val;
  });

  const orderedKeys = Array.from(
    new Set([
      ...(preferredLocation ? [preferredLocation] : []),
      ...locations,
      ...Object.keys(next),
    ])
  );

  let remaining = Math.max(0, qtyToDeduct);
  for (const loc of orderedKeys) {
    if (remaining <= 0) break;
    const avail = Math.max(0, Number(next[loc] || 0));
    if (avail <= 0) continue;
    const take = Math.min(avail, remaining);
    const left = avail - take;
    if (left > 0) next[loc] = left;
    else delete next[loc];
    remaining -= take;
  }

  return next;
}

export function computeLocationRestoreMap(
  product: Partial<Product> | undefined,
  qtyToRestore: number,
  locations: string[],
  preferredLocation?: string
): Record<string, number> | null {
  if (!product?.stockByLocation || Object.keys(product.stockByLocation).length === 0) {
    return null;
  }
  const targetLoc = preferredLocation || locations[0] || 'Principal';
  const next: Record<string, number> = {};
  Object.entries(product.stockByLocation).forEach(([k, v]) => {
    const val = Math.max(0, Number(v || 0));
    if (val > 0) next[k] = val;
  });
  next[targetLoc] = Math.max(0, Number(next[targetLoc] || 0)) + Math.max(0, qtyToRestore);
  return next;
}

export function getDefaultSecurityConfig(business: BusinessId): SecurityConfig {
  const defaultActions: Record<ProtectedAction, boolean> =
    business === 'drinks'
      ? {
          refunds: true,
          mermas: true,
          manualStock: true,
          expenses: true,
          editEntries: true,
          dbConfig: true,
        }
      : {
          refunds: true,
          mermas: true,
          manualStock: true,
          expenses: false,
          editEntries: true,
          dbConfig: true,
        };

  return {
    pinHash: '',
    pinEnabled: false,
    lockBarAccess: false,
    storageLocations: getDefaultStorageLocations(business),
    protectedActions: defaultActions,
  };
}

interface PepsDeductionResult {
  unitCost: number;
  totalCost: number;
  loteDeductions: LoteDeduction[];
  batchUpdates: Array<{ entradaId: string; newRemaining: number }>;
}

interface ReconciledBatch {
  entrada: Entrada;
  qtyRemaining: number;
  unitCost: number;
  needsLegacySync: boolean;
}

/**
 * Reconciles a product's batches chronologically (`fecha ASC`) against its physical `stockTotal`,
 * preventing exhausted legacy batches (`cantidadRestante === undefined`) from absorbing new PEPS deductions.
 */
function getReconciledProductBatches(
  product: Product,
  allEntradas: Entrada[]
): ReconciledBatch[] {
  const list = allEntradas
    .filter(
      (e) =>
        (e.productoId && e.productoId === product.id) ||
        normalizeTxt(e.productoNombre || (e as { nombre?: string }).nombre) ===
          normalizeTxt(product.nombre)
    )
    .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());

  if (list.length === 0) return [];

  const qtyInitials = list.map((e) => Math.max(0, Number(e.cantidad || 0)));
  const explicitRems = list.map((e, idx) =>
    e.cantidadRestante !== undefined && e.cantidadRestante !== null
      ? Math.max(0, Math.min(qtyInitials[idx], Number(e.cantidadRestante)))
      : null
  );

  const hasLegacyMissingRem = explicitRems.some((r) => r === null);
  const rems = explicitRems.map((r, idx) => (r !== null ? r : qtyInitials[idx]));
  const physicalStock = Math.max(0, Number(product.stockTotal || 0));

  if (hasLegacyMissingRem) {
    const explicitSum = explicitRems.reduce<number>(
      (acc, r) => acc + (r !== null ? r : 0),
      0
    );
    let legacyStockLeft = Math.max(0, physicalStock - explicitSum);

    for (let i = list.length - 1; i >= 0; i--) {
      if (explicitRems[i] === null) {
        const give = Math.min(qtyInitials[i], legacyStockLeft);
        rems[i] = give;
        legacyStockLeft -= give;
      }
    }
  }

  const remSum = rems.reduce((a, b) => a + b, 0);
  if (remSum > physicalStock) {
    let overflow = remSum - physicalStock;
    for (let i = 0; i < list.length && overflow > 0; i++) {
      const take = Math.min(rems[i], overflow);
      rems[i] -= take;
      overflow -= take;
    }
  }

  return list.map((e, idx) => {
    const rawInv = Number(e.inversionTotal || 0);
    const rawUnit = Number(e.costoUnitario ?? e.costo ?? 0);
    const qtyInit = qtyInitials[idx];
    const unitCost =
      rawUnit > 0
        ? rawUnit
        : qtyInit > 0 && rawInv > 0
          ? rawInv / qtyInit
          : getCostPrice(product);

    return {
      entrada: e,
      qtyRemaining: rems[idx],
      unitCost,
      needsLegacySync: explicitRems[idx] === null || rems[idx] !== explicitRems[idx],
    };
  });
}

/**
 * PEPS (FIFO) Engine:
 * Consumes reconciled active batches (`qtyRemaining > 0`) sorted oldest first (`fecha ASC`).
 * Gracefully accounts for legacy stock created prior to batch tracking using `product.precioCosto`.
 */
export function computePepsDeduction(
  product: Product,
  qty: number,
  allEntradas: Entrada[]
): PepsDeductionResult {
  if (qty <= 0) {
    return { unitCost: getCostPrice(product), totalCost: 0, loteDeductions: [], batchUpdates: [] };
  }

  const reconciled = getReconciledProductBatches(product, allEntradas);

  let remainingToDeduct = qty;
  let totalCost = 0;
  const loteDeductions: LoteDeduction[] = [];
  const batchUpdates: Array<{ entradaId: string; newRemaining: number }> = [];

  for (const item of reconciled) {
    if (item.qtyRemaining <= 0) {
      if (item.needsLegacySync) {
        batchUpdates.push({ entradaId: item.entrada.id, newRemaining: 0 });
      }
      continue;
    }
    if (remainingToDeduct <= 0) {
      if (item.needsLegacySync) {
        batchUpdates.push({ entradaId: item.entrada.id, newRemaining: item.qtyRemaining });
      }
      continue;
    }

    const take = Math.min(remainingToDeduct, item.qtyRemaining);
    totalCost += take * item.unitCost;
    remainingToDeduct -= take;

    loteDeductions.push({
      entradaId: item.entrada.id,
      qty: take,
      costoUnitario: item.unitCost,
    });
    batchUpdates.push({
      entradaId: item.entrada.id,
      newRemaining: Math.max(0, item.qtyRemaining - take),
    });
  }

  // Fallback for unbatched initial stock or oversold items
  if (remainingToDeduct > 0) {
    const fallbackCost = getCostPrice(product);
    totalCost += remainingToDeduct * fallbackCost;
  }

  return {
    unitCost: qty > 0 ? totalCost / qty : getCostPrice(product),
    totalCost,
    loteDeductions,
    batchUpdates,
  };
}

export function buildSaleWhatsAppMessage(
  sale: Sale,
  business: BusinessId,
  options?: { ticketSubtitle?: string; ticketFooter?: string }
): string {
  const bizName = getBusinessLabel(business);
  const dt = new Date(sale.fecha).toLocaleString('es-MX', {
    dateStyle: 'short',
    timeStyle: 'short',
  });

  let msg = `*TICKET DE COMPRA · ${bizName.toUpperCase()}*\n`;
  if (options?.ticketSubtitle) {
    msg += `${options.ticketSubtitle}\n`;
  }
  msg += `Folio: *${getFormattedTicketCode(sale)}*\n`;
  msg += `Fecha: ${dt}\n`;
  msg += `Cliente: ${sale.cliente || 'Cliente General'}\n`;
  if (business === 'drinks' && sale.mesa) {
    msg += `Mesa: ${sale.mesa}\n`;
  }
  if (sale.nota) {
    msg += `Nota: ${sale.nota}\n`;
  }
  msg += `------------------------\n`;

  (sale.items || []).forEach((it) => {
    msg += `${it.qty}x ${it.nombre} — ${formatCurrency(it.price * it.qty)}\n`;
  });

  msg += `------------------------\n`;
  if ((sale.descuento || 0) > 0) {
    const sub = sale.subtotal ?? sale.total + (sale.descuento || 0);
    msg += `Subtotal: ${formatCurrency(sub)}\n`;
    msg += `Descuento: -${formatCurrency(sale.descuento || 0)}\n`;
  }
  msg += `*Total:* ${formatCurrency(sale.total)}\n`;
  if (sale.paymentSplits && sale.paymentSplits.length > 0) {
    const splitSummary = sale.paymentSplits
      .map((sp) => `${sp.method === 'Transferencia' ? 'SPEI' : sp.method}: ${formatCurrency(sp.amount)}`)
      .join(' + ');
    msg += `Pago mixto: ${splitSummary}\n`;
  } else {
    msg += `Método: ${sale.metodo}\n`;
  }
  if (sale.metodo === 'Efectivo' && sale.montoRecibido && sale.montoRecibido > 0) {
    msg += `Pagó con: ${formatCurrency(sale.montoRecibido)}\n`;
    msg += `Cambio: ${formatCurrency(sale.cambio || 0)}\n`;
  }
  if ((sale.pendiente || 0) > 0) {
    msg += `Abono inicial: ${formatCurrency(sale.abonoInicial || 0)}\n`;
    msg += `*Saldo pendiente:* ${formatCurrency(sale.pendiente)}\n`;
  }
  msg += `\n${options?.ticketFooter?.trim() || '¡Gracias por tu preferencia!'}`;
  return msg;
}

export function buildAbonoWhatsAppMessage(params: {
  customerName: string;
  business: BusinessId;
  paymentMethod: 'Efectivo' | 'Tarjeta' | 'Transferencia';
  amountPaid: number;
  previousDebt: number;
  newDebt: number;
  fecha: string;
}): string {
  const bizName = getBusinessLabel(params.business);
  const dt = new Date(params.fecha).toLocaleString('es-MX', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
  const methodLabel =
    params.paymentMethod === 'Transferencia' ? 'SPEI / Transferencia' : params.paymentMethod;
  const divider = '------------------------';

  let msg = `*COMPROBANTE DE ABONO · ${bizName.toUpperCase()}*\n`;
  msg += `${divider}\n`;
  msg += `Fecha: ${dt}\n`;
  msg += `Cliente: *${params.customerName}*\n`;
  msg += `Método: ${methodLabel}\n`;
  msg += `${divider}\n`;
  msg += `Saldo anterior: ${formatCurrency(params.previousDebt)}\n`;
  msg += `*Abono recibido: ${formatCurrency(params.amountPaid)}*\n`;
  if (params.newDebt <= 0.009) {
    msg += `*Saldo restante: $0.00 (CUENTA LIQUIDADA)*\n`;
  } else {
    msg += `*Saldo pendiente actual: ${formatCurrency(params.newDebt)}*\n`;
  }
  msg += `\n¡Muchas gracias por tu pago!`;
  return msg;
}

export function buildDebtWhatsAppMessage(
  customer: Customer,
  pendingSales: Sale[],
  allCustomerSales: Sale[],
  business: BusinessId,
  isTopSummary = false
): string {
  const bizName = getBusinessLabel(business);
  const bankInfo = BANK_DATA[business];
  const divider = '━━━━━━━━━━━━━━━━━━━━';

  if (isTopSummary || pendingSales.length === 0) {
    let msg = `*RESUMEN DE COMPRAS · ${bizName.toUpperCase()}*\n`;
    msg += `${divider}\n`;
    msg += `Estimado(a) *${customer.nombre}*,\n`;
    msg += `Agradecemos tu preferencia. Este es el detalle de tus compras recientes:\n\n`;
    let total = 0;
    allCustomerSales
      .slice()
      .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime())
      .forEach((s) => {
        const dt = new Date(s.fecha).toLocaleDateString('es-MX', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
        msg += `*${getFormattedTicketCode(s)}* · ${dt}\n`;
        (s.items || []).forEach((it) => {
          const unitHint = it.qty > 1 ? ` (${formatCurrency(it.price)} c/u)` : '';
          msg += `  · ${it.qty}x ${it.nombre}${unitHint} — ${formatCurrency(it.price * it.qty)}\n`;
        });
        msg += `  Subtotal del ticket: *${formatCurrency(s.total)}*\n\n`;
        total += s.total || 0;
      });
    msg += `${divider}\n`;
    msg += `*Total acumulado: ${formatCurrency(total)}*\n\n`;
    msg += `Gracias por elegir *${bizName}*. ¡Será un gusto atenderte nuevamente!`;
    return msg;
  }

  let msg = `*ESTADO DE CUENTA · ${bizName.toUpperCase()}*\n`;
  msg += `${divider}\n`;
  msg += `Estimado(a) *${customer.nombre}*,\n`;
  msg += `Te compartimos el resumen actualizado de tu cuenta:\n\n`;

  let grandTotal = 0;
  pendingSales
    .slice()
    .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime())
    .forEach((s) => {
      const dt = new Date(s.fecha).toLocaleDateString('es-MX', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      const paid = Math.max(0, (s.total || 0) - (s.pendiente || 0));
      msg += `*${getFormattedTicketCode(s)}* · ${dt}\n`;
      (s.items || []).forEach((it) => {
        const unitHint = it.qty > 1 ? ` (${formatCurrency(it.price)} c/u)` : '';
        msg += `  · ${it.qty}x ${it.nombre}${unitHint} — ${formatCurrency(it.price * it.qty)}\n`;
      });
      if (paid > 0) {
        msg += `  Abonado: ${formatCurrency(paid)} · Saldo: *${formatCurrency(s.pendiente)}*\n\n`;
      } else {
        msg += `  Saldo del ticket: *${formatCurrency(s.pendiente)}*\n\n`;
      }
      grandTotal += s.pendiente || 0;
    });

  if (grandTotal === 0 && (customer.deuda || 0) > 0) {
    grandTotal = customer.deuda || 0;
  }

  msg += `${divider}\n`;
  msg += `*Saldo total pendiente: ${formatCurrency(grandTotal)}*\n\n`;
  msg += `*Datos para transferencia (SPEI)*\n`;
  msg += `· Institución: ${bankInfo.bank}\n`;
  msg += `· Titular: ${bankInfo.owner}\n`;
  msg += `· CLABE: \`${bankInfo.clabe}\`\n`;
  if (bankInfo.account) {
    msg += `· Cuenta: \`${bankInfo.account}\`\n`;
  }
  msg += `\nPuedes realizar tu pago en sucursal o mediante transferencia enviándonos tu comprobante.\n`;
  msg += `¡Muchas gracias por tu preferencia!`;
  return msg;
}

export function openWhatsAppUrl(message: string, phone?: string | null): void {
  const clean = phone ? phone.replace(/\D/g, '') : '';
  const targetPhone =
    clean.length === 12 && clean.startsWith('52') ? clean : `52${clean}`;
  const query =
    clean.length >= 10
      ? `phone=${targetPhone}&text=${encodeURIComponent(message)}`
      : `text=${encodeURIComponent(message)}`;
  const webUrl =
    clean.length >= 10
      ? `https://wa.me/${targetPhone}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isAndroid = /Android/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);

  if (isAndroid) {
    // Android intent launches WhatsApp / WhatsApp Business directly without opening an api.whatsapp.com Custom Tab
    const intentUrl = `intent://send?${query}#Intent;scheme=whatsapp;S.browser_fallback_url=${encodeURIComponent(webUrl)};end`;
    const anchor = document.createElement('a');
    anchor.href = intentUrl;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return;
  }

  if (isIOS) {
    let appOpened = false;
    const cleanup = () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', markOpened);
      window.removeEventListener('blur', markOpened);
    };
    const markOpened = () => {
      appOpened = true;
      cleanup();
    };
    const onVisibility = () => {
      if (document.hidden) markOpened();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', markOpened, { once: true });
    window.addEventListener('blur', markOpened, { once: true });

    const anchor = document.createElement('a');
    anchor.href = `whatsapp://send?${query}`;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    setTimeout(() => {
      cleanup();
      if (!appOpened && !document.hidden) {
        window.open(webUrl, '_blank', 'noopener,noreferrer');
      }
    }, 1100);
    return;
  }

  window.open(webUrl, '_blank', 'noopener,noreferrer');
}

export function exportInventoryCSV(products: Product[], business: BusinessId): void {
  if (!products.length) return;
  let csv = 'ID,Nombre,Categoría,Costo,Precio,Stock,Stock Mínimo,Ilimitado,Ubicaciones\n';
  products.forEach((p) => {
    const locSummary = p.stockByLocation
      ? Object.entries(p.stockByLocation)
          .filter(([, q]) => Number(q || 0) > 0)
          .map(([k, q]) => `${k}: ${q}`)
          .join(' | ')
      : '';
    csv += `"${p.id}","${(p.nombre || '').replace(/"/g, '""')}","${p.categoria || ''}",${getCostPrice(p)},${getSalePrice(p)},${p.stockTotal || 0},${p.stockMinimo || 5},${isItemUnlimited(p) ? 'Si' : 'No'},"${locSummary.replace(/"/g, '""')}"\n`;
  });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
  link.download = `Inventario_${business}_${getLocalDateKey(new Date())}.csv`;
  link.click();
}

export function exportSalesCSV(sales: Sale[], business: BusinessId): void {
  if (!sales.length) return;
  let csv = 'Folio,Fecha,Cliente,Método,Total,Pendiente\n';
  sales.forEach((s) => {
    csv += `"${getFormattedTicketCode(s)}","${s.fecha ? new Date(s.fecha).toLocaleString('es-MX') : ''}","${(s.cliente || '').replace(/"/g, '""')}","${s.metodo || ''}",${s.total || 0},${s.pendiente || 0}\n`;
  });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
  link.download = `Ventas_${business}_${getLocalDateKey(new Date())}.csv`;
  link.click();
}

export type DateRangePreset =
  | 'hoy'
  | 'ayer'
  | 'semana'
  | 'semana_pasada'
  | 'mes'
  | 'mes_pasado'
  | 'todos';

export function getDateRangeBounds(
  preset: DateRangePreset,
  reference = new Date()
): { start: Date; end: Date } | null {
  const y = reference.getFullYear();
  const m = reference.getMonth();
  const d = reference.getDate();

  if (preset === 'todos') return null;

  if (preset === 'hoy') {
    return {
      start: new Date(y, m, d, 0, 0, 0, 0),
      end: new Date(y, m, d, 23, 59, 59, 999),
    };
  }

  if (preset === 'ayer') {
    return {
      start: new Date(y, m, d - 1, 0, 0, 0, 0),
      end: new Date(y, m, d - 1, 23, 59, 59, 999),
    };
  }

  if (preset === 'semana') {
    const diffToMon = (reference.getDay() + 6) % 7;
    const start = new Date(y, m, d - diffToMon, 0, 0, 0, 0);
    const end = new Date(y, m, d + (6 - diffToMon), 23, 59, 59, 999);
    return { start, end };
  }

  if (preset === 'semana_pasada') {
    const diffToMon = (reference.getDay() + 6) % 7;
    const start = new Date(y, m, d - diffToMon - 7, 0, 0, 0, 0);
    const end = new Date(y, m, d - diffToMon - 1, 23, 59, 59, 999);
    return { start, end };
  }

  if (preset === 'mes') {
    return {
      start: new Date(y, m, 1, 0, 0, 0, 0),
      end: new Date(y, m + 1, 0, 23, 59, 59, 999),
    };
  }

  // mes_pasado
  return {
    start: new Date(y, m - 1, 1, 0, 0, 0, 0),
    end: new Date(y, m, 0, 23, 59, 59, 999),
  };
}

export function isAbonoMovimiento(m: { esAbono?: boolean; tipo?: string; concepto?: string }): boolean {
  if (m.esAbono) return true;
  return m.tipo === 'Ingreso' && normalizeTxt(m.concepto || '').startsWith('abono');
}

export function parseAbonoCustomerName(m: {
  clienteNombre?: string;
  concepto?: string;
}): string {
  if (m.clienteNombre && m.clienteNombre.trim()) return m.clienteNombre.trim();
  const raw = (m.concepto || '').trim();
  const idx = raw.indexOf(':');
  if (idx !== -1) {
    const after = raw.slice(idx + 1).trim();
    if (after) return after;
  }
  return raw || 'Cliente';
}
