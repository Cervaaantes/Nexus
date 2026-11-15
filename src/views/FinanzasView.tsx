import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, Download, Star, TrendingUp, X } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { BusinessId, Expense, Merma, Product, Sale } from '../types/pos';
import {
  exportSalesCSV,
  formatCurrency,
  getBusinessLabel,
  getLocalDateKey,
  MONTH_NAMES,
  normalizeTxt,
} from '../utils/posHelpers';
import { SearchBar } from '../components/SearchBar';

interface FinanzasViewProps {
  business: BusinessId;
  products: Product[];
  sales: Sale[];
  expenses: Expense[];
  mermas: Merma[];
}

type PeriodType = 'hoy' | 'semana' | 'mes' | 'anio' | 'custom' | 'customDate' | 'todos';
type RankingMode = 'volume' | 'profit' | 'all';

interface DailyChartPoint {
  dateKey: string;
  label: string;
  fullDate: string;
  ventas: number;
  tickets: number;
}

const SHORT_DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export const FinanzasView: React.FC<FinanzasViewProps> = ({
  business,
  products,
  sales,
  expenses,
  mermas,
}) => {
  const [period, setPeriod] = useState<PeriodType>('hoy');
  const [monthDate, setMonthDate] = useState(() => new Date());
  const [exactDate, setExactDate] = useState('');
  const [rankingMode, setRankingMode] = useState<RankingMode>('volume');
  const [starSearch, setStarSearch] = useState('');
  const [copiedCorte, setCopiedCorte] = useState(false);

  const { start, end, periodLabel } = useMemo(() => {
    const now = new Date();
    if (period === 'todos') {
      return { start: null, end: null, periodLabel: 'Histórico' };
    }
    if (period === 'customDate' && exactDate) {
      const [y, m, d] = exactDate.split('-').map(Number);
      return {
        start: new Date(y, m - 1, d, 0, 0, 0, 0),
        end: new Date(y, m - 1, d, 23, 59, 59, 999),
        periodLabel: new Date(y, m - 1, d).toLocaleDateString('es-MX'),
      };
    }
    if (period === 'custom') {
      const y = monthDate.getFullYear();
      const m = monthDate.getMonth();
      return {
        start: new Date(y, m, 1, 0, 0, 0, 0),
        end: new Date(y, m + 1, 0, 23, 59, 59, 999),
        periodLabel: `${MONTH_NAMES[m]} ${y}`,
      };
    }
    if (period === 'hoy') {
      return {
        start: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0),
        end: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999),
        periodLabel: 'Hoy',
      };
    }
    if (period === 'semana') {
      const dw = now.getDay() === 0 ? 6 : now.getDay() - 1;
      return {
        start: new Date(now.getFullYear(), now.getMonth(), now.getDate() - dw, 0, 0, 0, 0),
        end: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999),
        periodLabel: 'Semana',
      };
    }
    if (period === 'mes') {
      return {
        start: new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0),
        end: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999),
        periodLabel: 'Mes',
      };
    }
    return {
      start: new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0),
      end: new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999),
      periodLabel: 'Año',
    };
  }, [period, exactDate, monthDate]);

  // Last 7 days sales trend for Recharts line chart
  const { last7DaysData, last7DaysTotal } = useMemo(() => {
    const byKey: Record<string, { ventas: number; tickets: number }> = {};
    sales.forEach((s) => {
      const key = getLocalDateKey(s.fecha);
      if (!key) return;
      if (!byKey[key]) byKey[key] = { ventas: 0, tickets: 0 };
      byKey[key].ventas += Number(s.total || 0);
      byKey[key].tickets += 1;
    });

    const today = new Date();
    const points: DailyChartPoint[] = [];
    let total7 = 0;

    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
      const key = getLocalDateKey(d);
      const entry = byKey[key] || { ventas: 0, tickets: 0 };
      const roundedVentas = Math.round(entry.ventas * 100) / 100;
      total7 += roundedVentas;
      points.push({
        dateKey: key,
        label: offset === 0 ? 'Hoy' : `${SHORT_DAYS[d.getDay()]} ${d.getDate()}`,
        fullDate: d.toLocaleDateString('es-MX', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        }),
        ventas: roundedVentas,
        tickets: entry.tickets,
      });
    }

    return { last7DaysData: points, last7DaysTotal: total7 };
  }, [sales]);

  const {
    totalVentas,
    totalCosto,
    totalGastosMermas,
    gananciaNeta,
    ticketCount,
    methodBreakdown,
    ranking,
  } = useMemo(() => {
    const inRange = (iso: string) => {
      const d = new Date(iso);
      return (!start || d >= start) && (!end || d <= end);
    };

    let tV = 0;
    let tC = 0;
    let tCount = 0;
    const byMethod: Record<string, number> = {
      Efectivo: 0,
      Transferencia: 0,
      Tarjeta: 0,
      Crédito: 0,
    };
    const stats: Record<string, { qty: number; rev: number; cst: number }> = {};
    products.forEach((p) => {
      stats[p.nombre] = { qty: 0, rev: 0, cst: 0 };
    });

    sales.forEach((s) => {
      if (!inRange(s.fecha)) return;
      tV += s.total || 0;
      tCount += 1;
      const mKey = String(s.metodo || 'Efectivo');
      byMethod[mKey] = (byMethod[mKey] || 0) + (s.total || 0);
      (s.items || []).forEach((it) => {
        const q = it.qty || 1;
        const pr = it.price || 0;
        const c = it.cost || 0;
        tC += c * q;
        if (!stats[it.nombre]) stats[it.nombre] = { qty: 0, rev: 0, cst: 0 };
        stats[it.nombre].qty += q;
        stats[it.nombre].rev += pr * q;
        stats[it.nombre].cst += c * q;
      });
    });

    const tG = expenses
      .filter((g) => inRange(g.fecha))
      .reduce((acc, g) => acc + (g.monto || 0), 0);
    const tM = mermas
      .filter((m) => inRange(m.fecha))
      .reduce((acc, m) => acc + (m.costoTotalPerdida || 0), 0);

    const q = normalizeTxt(starSearch.trim());
    let list = Object.entries(stats).filter(([name, st]) =>
      rankingMode === 'all' ? !q || normalizeTxt(name).includes(q) : st.qty > 0
    );

    if (rankingMode === 'volume') {
      list = list.sort((a, b) => b[1].qty - a[1].qty).slice(0, 6);
    } else if (rankingMode === 'profit') {
      list = list
        .sort((a, b) => b[1].rev - b[1].cst - (a[1].rev - a[1].cst))
        .slice(0, 6);
    } else {
      list = list.sort((a, b) => b[1].rev - b[1].cst - (a[1].rev - a[1].cst));
    }

    return {
      totalVentas: tV,
      totalCosto: tC,
      totalGastosMermas: tG + tM,
      gananciaNeta: tV - tC - (tG + tM),
      ticketCount: tCount,
      methodBreakdown: byMethod,
      ranking: list,
    };
  }, [sales, expenses, mermas, products, start, end, rankingMode, starSearch]);

  const handleCopyCorte = async () => {
    const lines = [
      `*Corte · ${getBusinessLabel(business)}*`,
      `Período: ${periodLabel}`,
      `Tickets: ${ticketCount}`,
      `Ventas totales: ${formatCurrency(totalVentas)}`,
      `  · Efectivo: ${formatCurrency(methodBreakdown.Efectivo || 0)}`,
      `  · Transferencia: ${formatCurrency(methodBreakdown.Transferencia || 0)}`,
      `  · Tarjeta: ${formatCurrency(methodBreakdown.Tarjeta || 0)}`,
      `  · Fiado/Crédito: ${formatCurrency(methodBreakdown['Crédito'] || 0)}`,
      `Separar (Costo PEPS): ${formatCurrency(totalCosto)}`,
      `Gastos + Mermas: ${formatCurrency(totalGastosMermas)}`,
      `*Ganancia Neta: ${formatCurrency(gananciaNeta)}*`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedCorte(true);
      setTimeout(() => setCopiedCorte(false), 2200);
    } catch {
      // ignore clipboard denial
    }
  };

  const stepMonth = (delta: number) => {
    setExactDate('');
    setMonthDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
    setPeriod('custom');
  };

  return (
    <section className="flex-1 space-y-4 overflow-y-auto p-3 sm:p-6">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-800 pb-3 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-lg font-bold text-white sm:text-xl">Finanzas</h2>
          <button
            type="button"
            onClick={() => exportSalesCSV(sales, business)}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3 text-xs font-bold text-emerald-300 hover:bg-emerald-900/60"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={handleCopyCorte}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-950/60 px-3 text-xs font-bold text-indigo-300 hover:bg-indigo-900/60"
          >
            {copiedCorte ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedCorte ? 'Copiado' : 'Corte'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => {
              const val = e.target.value as PeriodType;
              if (val !== 'customDate') setExactDate('');
              setPeriod(val);
            }}
            className="h-11 rounded-2xl border border-indigo-500/40 bg-indigo-600/15 px-3 text-xs font-bold text-indigo-300 focus:outline-none"
          >
            <option value="hoy">Hoy</option>
            <option value="semana">Semana</option>
            <option value="mes">Mes actual</option>
            <option value="anio">Año</option>
            <option value="custom">Por mes</option>
            <option value="customDate">Día exacto</option>
            <option value="todos">Histórico</option>
          </select>

          <div className="flex h-11 items-center gap-1 rounded-2xl border border-slate-800 bg-slate-900 px-2">
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-indigo-400 hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="w-20 text-center text-xs font-bold text-slate-200">
              {MONTH_NAMES[monthDate.getMonth()].slice(0, 3)} {monthDate.getFullYear()}
            </span>
            <button
              type="button"
              onClick={() => stepMonth(1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-indigo-400 hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <input
              type="date"
              value={exactDate || (period === 'customDate' ? getLocalDateKey(new Date()) : '')}
              onChange={(e) => {
                setExactDate(e.target.value);
                if (e.target.value) setPeriod('customDate');
              }}
              className="ml-1 h-8 rounded-lg border border-slate-800 bg-slate-950 px-2 text-xs text-slate-200"
            />
            {exactDate && (
              <button
                type="button"
                onClick={() => {
                  setExactDate('');
                  setPeriod('mes');
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-400 hover:bg-slate-800"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <div className="surface-card rounded-2xl border border-indigo-500/20 bg-slate-900/90 p-3.5">
          <span className="text-[11px] font-semibold text-slate-400">
            Ventas ({periodLabel})
          </span>
          <p className="mt-1 font-mono text-lg font-bold text-indigo-400 tabular-nums sm:text-xl">
            {formatCurrency(totalVentas)}
          </p>
        </div>

        <div className="surface-card rounded-2xl border border-amber-500/20 bg-slate-900/90 p-3.5">
          <span className="text-[11px] font-semibold text-amber-400">Costo PEPS</span>
          <p className="mt-1 font-mono text-lg font-bold text-amber-400 tabular-nums sm:text-xl">
            {formatCurrency(totalCosto)}
          </p>
        </div>

        <div className="surface-card rounded-2xl border border-rose-500/20 bg-slate-900/90 p-3.5">
          <span className="text-[11px] font-semibold text-rose-400">Gastos + Mermas</span>
          <p className="mt-1 font-mono text-lg font-bold text-rose-400 tabular-nums sm:text-xl">
            {formatCurrency(totalGastosMermas)}
          </p>
        </div>

        <div className="surface-card rounded-2xl border border-emerald-500/35 bg-emerald-950/25 p-3.5">
          <span className="text-[11px] font-bold text-emerald-400">Ganancia Neta</span>
          <p
            className={`mt-1 font-mono text-lg font-extrabold tabular-nums sm:text-xl ${
              gananciaNeta >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatCurrency(gananciaNeta)}
          </p>
        </div>
      </div>

      {/* Last 7 Days Sales Trend Chart */}
      <div className="surface-card space-y-3 rounded-2xl border border-white/[0.07] bg-slate-900/90 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-400" />
            <div>
              <h3 className="font-display text-sm font-bold text-white">Tendencia de Ventas</h3>
              <p className="text-[11px] text-slate-400">Últimos 7 días</p>
            </div>
          </div>
          <div className="text-right">
            <span className="block text-[10px] font-semibold text-slate-400">Total 7 días</span>
            <span className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
              {formatCurrency(last7DaysTotal)}
            </span>
          </div>
        </div>

        <div className="h-[220px] w-full pt-1">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={last7DaysData}
              margin={{ top: 10, right: 14, left: -8, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
              <XAxis
                dataKey="label"
                stroke="#64748b"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                dy={6}
              />
              <YAxis
                stroke="#64748b"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                width={52}
                tickFormatter={(val: number) =>
                  val >= 1000
                    ? `$${(val / 1000).toFixed(1).replace(/\.0$/, '')}k`
                    : `$${val}`
                }
              />
              <Tooltip
                cursor={{ stroke: '#334155', strokeDasharray: '4 4' }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0].payload as DailyChartPoint;
                  return (
                    <div className="rounded-xl border border-slate-700 bg-slate-950/95 px-3 py-2 shadow-xl backdrop-blur-md">
                      <p className="text-[11px] font-semibold capitalize text-slate-400">
                        {pt.fullDate}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-emerald-400 tabular-nums">
                        {formatCurrency(pt.ventas)}
                      </p>
                      <p className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {pt.tickets} {pt.tickets === 1 ? 'ticket' : 'tickets'}
                      </p>
                    </div>
                  );
                }}
              />
              <Line
                type="monotone"
                dataKey="ventas"
                stroke="#34d399"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: '#020617', stroke: '#34d399', strokeWidth: 2 }}
                activeDot={{ r: 5.5, fill: '#34d399', stroke: '#020617', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Product Performance Ranking */}
      <div className="surface-card space-y-3 rounded-2xl border border-white/[0.07] bg-slate-900/90 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Star className="h-4 w-4 text-amber-400" />
            <h3 className="font-display text-sm font-bold text-white">Rendimiento</h3>
          </div>

          <div className="flex gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1 text-xs">
            {[
              { id: 'volume', label: 'Más Vendidos' },
              { id: 'profit', label: 'Más Rentables' },
              { id: 'all', label: 'Todos' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRankingMode(tab.id as RankingMode)}
                className={`rounded-lg px-2.5 py-1 font-semibold transition-colors ${
                  rankingMode === tab.id
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {rankingMode === 'all' && (
          <SearchBar
            value={starSearch}
            onChange={setStarSearch}
            placeholder="Buscar producto..."
            className="max-w-xs"
          />
        )}

        {ranking.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            Sin movimientos en este período.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {ranking.map(([name, st], idx) => {
              const profit = st.rev - st.cst;
              const margin = st.rev > 0 ? Math.round((profit / st.rev) * 100) : 0;
              return (
                <div
                  key={name}
                  className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950 p-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border font-mono text-xs font-bold ${
                        idx < 3
                          ? 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                          : 'border-slate-700 bg-slate-800 text-slate-400'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">{name}</p>
                      <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {st.qty} pzs vendidas
                      </p>
                    </div>
                  </div>
                  <div className="ml-2 shrink-0 text-right">
                    <span
                      className={`block font-mono text-sm font-bold tabular-nums ${
                        profit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {formatCurrency(profit)}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                      {margin}% margen
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
