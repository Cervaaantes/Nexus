import React from 'react';
import { createPortal } from 'react-dom';
import type { BusinessId, Sale } from '../types/pos';
import { formatCurrency, getBusinessLabel, getFormattedTicketCode } from '../utils/posHelpers';

interface PrintableReceiptProps {
  sale: Sale | null;
  business: BusinessId;
  ticketSubtitle?: string;
  ticketFooter?: string;
  paperWidth?: '58mm' | '80mm';
}

export const PrintableReceipt: React.FC<PrintableReceiptProps> = ({
  sale,
  business,
  ticketSubtitle,
  ticketFooter,
  paperWidth = '80mm',
}) => {
  if (typeof document === 'undefined' || !sale) return null;

  const dt = new Date(sale.fecha);
  const dateStr = dt.toLocaleDateString('es-MX');
  const timeStr = dt.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  const hasDiscount = (sale.descuento || 0) > 0;
  const subtotal = sale.subtotal ?? sale.total + (sale.descuento || 0);

  return createPortal(
    <div id="nexus-print-root" data-paper={paperWidth} className="hidden print:block">
      <div className="text-center">
        <p className="text-sm font-bold uppercase tracking-wide">{getBusinessLabel(business)}</p>
        {ticketSubtitle && (
          <p className="mt-0.5 whitespace-pre-line text-[9px]">{ticketSubtitle}</p>
        )}
        <p className="mt-1 text-[10px]">Ticket de Venta</p>
        <p className="mt-0.5 text-[11px] font-bold">{getFormattedTicketCode(sale)}</p>
        <p className="text-[10px]">
          {dateStr} · {timeStr}
        </p>
      </div>

      <div className="my-2 space-y-0.5 border-b border-t border-dashed border-black py-1.5 text-[10px]">
        <div className="flex justify-between gap-2">
          <span>Cliente:</span>
          <span className="truncate font-bold">{sale.cliente || 'Cliente General'}</span>
        </div>
        {business === 'drinks' && sale.mesa && (
          <div className="flex justify-between gap-2">
            <span>Mesa:</span>
            <span className="font-bold">{sale.mesa}</span>
          </div>
        )}
        <div className="flex justify-between gap-2">
          <span>Pago:</span>
          <span className="font-bold">{sale.metodo}</span>
        </div>
        {sale.nota && (
          <div className="pt-0.5 text-[9px]">
            <span className="font-bold">Nota:</span> {sale.nota}
          </div>
        )}
      </div>

      <div className="space-y-1 text-[10px]">
        {(sale.items || []).map((it, idx) => (
          <div key={idx}>
            <div className="flex justify-between gap-2 font-semibold">
              <span className="flex-1">
                {it.qty}x {it.nombre}
              </span>
              <span>{formatCurrency(it.price * it.qty)}</span>
            </div>
            {it.qty > 1 && (
              <div className="pl-3 text-[9px] opacity-80">
                ({formatCurrency(it.price)} c/u)
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mt-2 space-y-0.5 border-t border-dashed border-black pt-1.5 text-[11px]">
        {hasDiscount && (
          <>
            <div className="flex justify-between text-[10px]">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span>Descuento</span>
              <span>-{formatCurrency(sale.descuento || 0)}</span>
            </div>
          </>
        )}
        <div className="flex justify-between text-xs font-bold">
          <span>TOTAL</span>
          <span>{formatCurrency(sale.total)}</span>
        </div>
        {sale.paymentSplits && sale.paymentSplits.length > 0 && (
          <div className="space-y-0.5 pt-0.5">
            {sale.paymentSplits.map((sp, i) => (
              <div key={i} className="flex justify-between text-[10px]">
                <span>{sp.method === 'Transferencia' ? 'SPEI' : sp.method}</span>
                <span>{formatCurrency(sp.amount)}</span>
              </div>
            ))}
          </div>
        )}
        {sale.metodo === 'Efectivo' && (sale.montoRecibido || 0) > 0 && (
          <>
            <div className="flex justify-between text-[10px]">
              <span>Recibido</span>
              <span>{formatCurrency(sale.montoRecibido || 0)}</span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span>Cambio</span>
              <span>{formatCurrency(sale.cambio || 0)}</span>
            </div>
          </>
        )}
        {(sale.pendiente || 0) > 0 && (
          <>
            <div className="flex justify-between text-[10px]">
              <span>Abono inicial</span>
              <span>{formatCurrency(sale.abonoInicial || 0)}</span>
            </div>
            <div className="flex justify-between text-[10px] font-bold">
              <span>Saldo pendiente</span>
              <span>{formatCurrency(sale.pendiente)}</span>
            </div>
          </>
        )}
      </div>

      <div className="mt-3 border-t border-dashed border-black pt-2 text-center text-[10px]">
        <p className="whitespace-pre-line font-semibold">
          {ticketFooter?.trim() || '¡Gracias por su preferencia!'}
        </p>
      </div>
    </div>,
    document.body
  );
};
