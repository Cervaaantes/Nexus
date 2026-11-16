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

export function getLocalDateKey(input: Date | string): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getEarliestDate(dates: (Date | string | undefined | null)[]): Date | null {
  let minTs = Infinity;
  for (const raw of dates) {
    if (!raw) continue;
    const d = typeof raw === 'string' ? new Date(raw) : raw;
    const t = d.getTime();
    if (!Number.isNaN(t) && t < minTs) {
      minTs = t;
    }
  }
  return Number.isFinite(minTs) ? new Date(minTs) : null;
}

export function formatCurrency(amount: number): string {
  const num = Number.isFinite(amount) ? amount : 0;
  return `$${num.toFixed(2)}`;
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

export function getComboAvailableStock(combo: Partial<Product>, allProducts: Product[]): number {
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

export function getFormattedTicketCode(sale: Partial<Sale> | undefined): string {
  if (!sale) return 'T-00000';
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
    protectedActions: defaultActions,
  };
}

export interface PepsDeductionResult {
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

export function getActivePepsValuation(
  product: Product,
  allEntradas: Entrada[]
): { stock: number; warehouseValue: number; oldestUnitCost: number } {
  const stock = Math.max(0, Number(product.stockTotal || 0));
  if (stock === 0 || isItemUnlimited(product)) {
    return { stock, warehouseValue: 0, oldestUnitCost: getCostPrice(product) };
  }

  const productBatches = getReconciledProductBatches(product, allEntradas).filter(
    (b) => b.qtyRemaining > 0
  );

  let countedStock = 0;
  let value = 0;
  let oldestCost = getCostPrice(product);

  productBatches.forEach((b, idx) => {
    if (idx === 0) oldestCost = b.unitCost;
    const usable = Math.min(b.qtyRemaining, Math.max(0, stock - countedStock));
    value += usable * b.unitCost;
    countedStock += usable;
  });

  if (countedStock < stock) {
    value += (stock - countedStock) * getCostPrice(product);
  }

  return {
    stock,
    warehouseValue: value,
    oldestUnitCost: oldestCost,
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

  let msg = `🧾 *TICKET DE COMPRA - ${bizName}*\n`;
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
  msg += `Método: ${sale.metodo}\n`;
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
    let msg = `*RESUMEN DE COMPRAS · ${bizName.toUpperCase()}* 🧾\n`;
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

  let msg = `*ESTADO DE CUENTA · ${bizName.toUpperCase()}* 🧾\n`;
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
  msg += `🏦 *Datos para transferencia (SPEI)*\n`;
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
  const url =
    clean.length >= 10
      ? `https://api.whatsapp.com/send?phone=52${clean}&text=${encodeURIComponent(message)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
  const win = window.open(url, '_blank', 'noopener,noreferrer');
  if (!win) {
    window.location.href = url;
  }
}

export function exportInventoryCSV(products: Product[], business: BusinessId): void {
  if (!products.length) return;
  let csv = 'ID,Nombre,Categoría,Costo,Precio,Stock,Stock Mínimo,Ilimitado\n';
  products.forEach((p) => {
    csv += `"${p.id}","${(p.nombre || '').replace(/"/g, '""')}","${p.categoria || ''}",${getCostPrice(p)},${getSalePrice(p)},${p.stockTotal || 0},${p.stockMinimo || 5},${isItemUnlimited(p) ? 'Si' : 'No'}\n`;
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
