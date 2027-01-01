import { useMemo, useState } from 'react';
import { BarChart3, TrendingUp } from 'lucide-react';
import { Transaction } from '../types';
import { formatINR } from '../utils/format';
import { ModalSheet } from './ModalSheet';

interface ReportGraphModalProps {
  open: boolean;
  onClose: () => void;
  transactions: Transaction[];
  hideNumbers: boolean;
}

type ChartKind = 'line' | 'bar';
type MetricFilter = 'both' | 'income' | 'expense';
type RangePreset = 'today' | 'week' | 'month' | 'year' | 'custom';

interface ChartBucket {
  key: string;
  label: string;
  fullLabel: string;
  income: number;
  expense: number;
}

function formatCompactINR(value: number): string {
  if (value === 0) return '₹0';
  if (value >= 100000) return `₹${(value / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return `₹${Math.round(value)}`;
}

function toLocalDateInput(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

function buildBuckets(
  transactions: Transaction[],
  range: RangePreset,
  customStart: string,
  customEnd: string
): ChartBucket[] {
  const now = new Date();
  const buckets: ChartBucket[] = [];

  if (range === 'today') {
    const dayStart = startOfDay(now);
    const dayEnd = endOfDay(now);
    const slots = [
      { label: '12a', full: '12 AM – 4 AM', startH: 0, endH: 4 },
      { label: '4a', full: '4 AM – 8 AM', startH: 4, endH: 8 },
      { label: '8a', full: '8 AM – 12 PM', startH: 8, endH: 12 },
      { label: '12p', full: '12 PM – 4 PM', startH: 12, endH: 16 },
      { label: '4p', full: '4 PM – 8 PM', startH: 16, endH: 20 },
      { label: '8p', full: '8 PM – 12 AM', startH: 20, endH: 24 },
    ];
    for (const s of slots) {
      buckets.push({
        key: s.label,
        label: s.label,
        fullLabel: `Today · ${s.full}`,
        income: 0,
        expense: 0,
      });
    }
    for (const tx of transactions) {
      const d = new Date(tx.date);
      if (d >= dayStart && d <= dayEnd) {
        const idx = Math.min(5, Math.floor(d.getHours() / 4));
        if (tx.type === 'credit') buckets[idx].income += tx.amount;
        else if (tx.type === 'debit') buckets[idx].expense += tx.amount;
      }
    }
    return buckets;
  }

  if (range === 'week') {
    const map = new Map<string, ChartBucket>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = toLocalDateInput(d);
      const bucket: ChartBucket = {
        key,
        label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        fullLabel: d.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        }),
        income: 0,
        expense: 0,
      };
      buckets.push(bucket);
      map.set(key, bucket);
    }
    for (const tx of transactions) {
      const d = new Date(tx.date);
      const b = map.get(toLocalDateInput(d));
      if (b) {
        if (tx.type === 'credit') b.income += tx.amount;
        else if (tx.type === 'debit') b.expense += tx.amount;
      }
    }
    return buckets;
  }

  if (range === 'month') {
    const year = now.getFullYear();
    const month = now.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const ranges = [
      { label: '1–7', start: 1, end: 7 },
      { label: '8–14', start: 8, end: 14 },
      { label: '15–21', start: 15, end: 21 },
      { label: '22–28', start: 22, end: 28 },
      ...(daysInMonth > 28 ? [{ label: `29–${daysInMonth}`, start: 29, end: daysInMonth }] : []),
    ];
    const monthShort = now.toLocaleDateString('en-IN', { month: 'short' });
    for (const r of ranges) {
      buckets.push({
        key: r.label,
        label: r.label,
        fullLabel: `${monthShort} ${r.label}, ${year}`,
        income: 0,
        expense: 0,
      });
    }
    for (const tx of transactions) {
      const d = new Date(tx.date);
      if (d.getFullYear() === year && d.getMonth() === month) {
        const day = d.getDate();
        const idx = Math.min(buckets.length - 1, Math.floor((day - 1) / 7));
        if (tx.type === 'credit') buckets[idx].income += tx.amount;
        else if (tx.type === 'debit') buckets[idx].expense += tx.amount;
      }
    }
    return buckets;
  }

  if (range === 'year') {
    const year = now.getFullYear();
    const monthNames = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    for (let m = 0; m < 12; m++) {
      buckets.push({
        key: `${year}-${m}`,
        label: monthNames[m],
        fullLabel: `${monthNames[m]} ${year}`,
        income: 0,
        expense: 0,
      });
    }
    for (const tx of transactions) {
      const d = new Date(tx.date);
      if (d.getFullYear() === year) {
        const idx = d.getMonth();
        if (tx.type === 'credit') buckets[idx].income += tx.amount;
        else if (tx.type === 'debit') buckets[idx].expense += tx.amount;
      }
    }
    return buckets;
  }

  // Custom date range
  const parsedStart = customStart ? new Date(`${customStart}T00:00:00`) : new Date(now.getTime() - 6 * 86400000);
  const parsedEnd = customEnd ? new Date(`${customEnd}T23:59:59`) : endOfDay(now);
  const from = parsedStart <= parsedEnd ? startOfDay(parsedStart) : startOfDay(parsedEnd);
  const to = parsedStart <= parsedEnd ? endOfDay(parsedEnd) : endOfDay(parsedStart);

  const totalDays = Math.max(1, Math.round((to.getTime() - from.getTime()) / 86400000));

  if (totalDays <= 14) {
    const map = new Map<string, ChartBucket>();
    for (let i = 0; i < totalDays; i++) {
      const d = new Date(from);
      d.setDate(from.getDate() + i);
      const key = toLocalDateInput(d);
      const b: ChartBucket = {
        key,
        label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        fullLabel: d.toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        income: 0,
        expense: 0,
      };
      buckets.push(b);
      map.set(key, b);
    }
    for (const tx of transactions) {
      const d = new Date(tx.date);
      if (d >= from && d <= to) {
        const b = map.get(toLocalDateInput(d));
        if (b) {
          if (tx.type === 'credit') b.income += tx.amount;
          else if (tx.type === 'debit') b.expense += tx.amount;
        }
      }
    }
    return buckets;
  }

  // Group longer custom ranges into 6 equal spans
  const spanCount = 6;
  const spanMs = (to.getTime() - from.getTime() + 1) / spanCount;
  for (let i = 0; i < spanCount; i++) {
    const sDate = new Date(from.getTime() + i * spanMs);
    const eDate = new Date(from.getTime() + (i + 1) * spanMs - 1);
    buckets.push({
      key: `span-${i}`,
      label: sDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      fullLabel: `${sDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${eDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`,
      income: 0,
      expense: 0,
    });
  }
  for (const tx of transactions) {
    const d = new Date(tx.date);
    if (d >= from && d <= to) {
      const idx = Math.min(
        spanCount - 1,
        Math.floor((d.getTime() - from.getTime()) / spanMs)
      );
      if (tx.type === 'credit') buckets[idx].income += tx.amount;
      else if (tx.type === 'debit') buckets[idx].expense += tx.amount;
    }
  }
  return buckets;
}

export function ReportGraphModal({
  open,
  onClose,
  transactions,
  hideNumbers,
}: ReportGraphModalProps) {
  const [chartKind, setChartKind] = useState<ChartKind>('bar');
  const [metric, setMetric] = useState<MetricFilter>('both');
  const [range, setRange] = useState<RangePreset>('week');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 13);
    return toLocalDateInput(d);
  });
  const [customEnd, setCustomEnd] = useState(() => toLocalDateInput(new Date()));
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const buckets = useMemo(
    () => buildBuckets(transactions, range, customStart, customEnd),
    [transactions, range, customStart, customEnd]
  );

  const { periodIncome, periodExpense, maxVal } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    let max = 0;
    for (const b of buckets) {
      inc += b.income;
      exp += b.expense;
      if (metric !== 'expense') max = Math.max(max, b.income);
      if (metric !== 'income') max = Math.max(max, b.expense);
    }
    return { periodIncome: inc, periodExpense: exp, maxVal: max || 1000 };
  }, [buckets, metric]);

  const showIncome = metric === 'both' || metric === 'income';
  const showExpense = metric === 'both' || metric === 'expense';

  // SVG dimensions
  const width = 440;
  const height = 195;
  const padL = 44;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const stepX = buckets.length > 0 ? plotW / buckets.length : plotW;

  const getX = (i: number) =>
    buckets.length === 1
      ? padL + plotW / 2
      : chartKind === 'line'
        ? padL + (i / (buckets.length - 1)) * plotW
        : padL + i * stepX + stepX / 2;

  const getY = (val: number) => padT + plotH - (val / maxVal) * plotH;

  const incomePoints = buckets
    .map((b, i) => `${getX(i).toFixed(1)},${getY(b.income).toFixed(1)}`)
    .join(' ');
  const expensePoints = buckets
    .map((b, i) => `${getX(i).toFixed(1)},${getY(b.expense).toFixed(1)}`)
    .join(' ');

  const incomeArea =
    buckets.length > 0
      ? `M ${getX(0).toFixed(1)},${(padT + plotH).toFixed(1)} ` +
        buckets.map((b, i) => `L ${getX(i).toFixed(1)},${getY(b.income).toFixed(1)}`).join(' ') +
        ` L ${getX(buckets.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : '';

  const expenseArea =
    buckets.length > 0
      ? `M ${getX(0).toFixed(1)},${(padT + plotH).toFixed(1)} ` +
        buckets.map((b, i) => `L ${getX(i).toFixed(1)},${getY(b.expense).toFixed(1)}`).join(' ') +
        ` L ${getX(buckets.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : '';

  const hoveredBucket =
    activeIdx !== null && buckets[activeIdx] ? buckets[activeIdx] : null;

  return (
    <ModalSheet open={open} title="Cashflow Graph" onClose={onClose}>
      <div className="stack-md">
        {/* Top Controls: Chart Type + Income/Expense */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <div className="segmented-bar" style={{ marginBottom: 0, flex: '1 1 155px' }}>
            <button
              type="button"
              className={`segmented-btn ${chartKind === 'line' ? 'active' : ''}`}
              onClick={() => setChartKind('line')}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
            >
              <TrendingUp size={13} />
              Line
            </button>
            <button
              type="button"
              className={`segmented-btn ${chartKind === 'bar' ? 'active' : ''}`}
              onClick={() => setChartKind('bar')}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
            >
              <BarChart3 size={13} />
              Bar
            </button>
          </div>

          <div className="segmented-bar" style={{ marginBottom: 0, flex: '1.35 1 180px' }}>
            {(
              [
                { id: 'both', label: 'Both' },
                { id: 'income', label: 'Income' },
                { id: 'expense', label: 'Expense' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                className={`segmented-btn ${metric === m.id ? 'active' : ''}`}
                onClick={() => setMetric(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Range Selector: Today · Week · Month · Year · Custom */}
        <div className="segmented-bar" style={{ marginBottom: 0 }}>
          {(
            [
              { id: 'today', label: 'Today' },
              { id: 'week', label: 'Week' },
              { id: 'month', label: 'Month' },
              { id: 'year', label: 'Year' },
              { id: 'custom', label: 'Custom' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              className={`segmented-btn ${range === r.id ? 'active' : ''}`}
              onClick={() => {
                setRange(r.id);
                setActiveIdx(null);
              }}
            >
              {r.label}
            </button>
          ))}
        </div>

        {/* Custom Date Pickers */}
        {range === 'custom' && (
          <div className="form-row-2">
            <div className="field-group">
              <label className="field-label" htmlFor="graph-from">
                From
              </label>
              <input
                id="graph-from"
                type="date"
                className="glass-input"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="graph-to">
                To
              </label>
              <input
                id="graph-to"
                type="date"
                className="glass-input"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
              />
            </div>
          </div>
        )}

        {/* Period Totals Mini Strip */}
        <div className="graph-summary-strip tabular-nums">
          {showIncome && (
            <div className="graph-stat-pill">
              <span className="legend-dot income" />
              <span className="section-meta">Income</span>
              <strong className="text-credit">{formatINR(periodIncome, hideNumbers)}</strong>
            </div>
          )}
          {showExpense && (
            <div className="graph-stat-pill">
              <span className="legend-dot expense" />
              <span className="section-meta">Expense</span>
              <strong className="text-debit">{formatINR(periodExpense, hideNumbers)}</strong>
            </div>
          )}
        </div>

        {/* Interactive SVG Chart Canvas */}
        <div className="graph-canvas-box">
          {hoveredBucket && (
            <div className="graph-tooltip tabular-nums">
              <span style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>
                {hoveredBucket.fullLabel}
              </span>
              {showIncome && (
                <span className="text-credit">
                  In: {formatINR(hoveredBucket.income, hideNumbers)}
                </span>
              )}
              {showExpense && (
                <span className="text-debit">
                  Out: {formatINR(hoveredBucket.expense, hideNumbers)}
                </span>
              )}
            </div>
          )}

          <svg
            viewBox={`0 0 ${width} ${height}`}
            width="100%"
            style={{ display: 'block', overflow: 'visible' }}
            role="img"
            aria-label={`${chartKind} chart showing ${metric} for ${range}`}
            onMouseLeave={() => setActiveIdx(null)}
          >
            <defs>
              <linearGradient id="incAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.01" />
              </linearGradient>
              <linearGradient id="expAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#e11d48" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#e11d48" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal Grid Lines & Y Labels */}
            {yTicks.map((t) => {
              const y = padT + plotH * (1 - t);
              const val = maxVal * t;
              return (
                <g key={t}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={width - padR}
                    y2={y}
                    stroke="rgba(15, 23, 42, 0.07)"
                    strokeDasharray={t === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={padL - 6}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="9.5"
                    fill="#94a3b8"
                  >
                    {hideNumbers ? '••' : formatCompactINR(val)}
                  </text>
                </g>
              );
            })}

            {/* Bar Chart Mode */}
            {chartKind === 'bar' &&
              buckets.map((b, i) => {
                const centerX = padL + i * stepX + stepX / 2;
                const pairMode = showIncome && showExpense;
                const barW = Math.min(
                  pairMode ? 12 : 20,
                  Math.max(5, stepX * (pairMode ? 0.32 : 0.48))
                );
                const incH = (b.income / maxVal) * plotH;
                const expH = (b.expense / maxVal) * plotH;

                return (
                  <g
                    key={b.key}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setActiveIdx(i)}
                    onClick={() => setActiveIdx(activeIdx === i ? null : i)}
                  >
                    {activeIdx === i && (
                      <rect
                        x={padL + i * stepX + 2}
                        y={padT}
                        width={Math.max(0, stepX - 4)}
                        height={plotH}
                        rx={6}
                        fill="rgba(37, 99, 235, 0.06)"
                      />
                    )}
                    {showIncome && (
                      <rect
                        x={pairMode ? centerX - barW - 1.5 : centerX - barW / 2}
                        y={padT + plotH - incH}
                        width={barW}
                        height={Math.max(incH, b.income > 0 ? 2 : 0)}
                        rx={4}
                        fill="#10b981"
                      />
                    )}
                    {showExpense && (
                      <rect
                        x={pairMode ? centerX + 1.5 : centerX - barW / 2}
                        y={padT + plotH - expH}
                        width={barW}
                        height={Math.max(expH, b.expense > 0 ? 2 : 0)}
                        rx={4}
                        fill="#e11d48"
                      />
                    )}
                  </g>
                );
              })}

            {/* Line Chart Mode */}
            {chartKind === 'line' && (
              <g>
                {showIncome && buckets.length > 1 && (
                  <>
                    <path d={incomeArea} fill="url(#incAreaGrad)" />
                    <polyline
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={incomePoints}
                    />
                  </>
                )}
                {showExpense && buckets.length > 1 && (
                  <>
                    <path d={expenseArea} fill="url(#expAreaGrad)" />
                    <polyline
                      fill="none"
                      stroke="#e11d48"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={expensePoints}
                    />
                  </>
                )}

                {buckets.map((b, i) => {
                  const x = getX(i);
                  const isHovered = activeIdx === i;
                  return (
                    <g
                      key={b.key}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setActiveIdx(i)}
                      onClick={() => setActiveIdx(isHovered ? null : i)}
                    >
                      <rect
                        x={x - Math.max(10, stepX / 2)}
                        y={padT}
                        width={Math.max(20, stepX)}
                        height={plotH}
                        fill="transparent"
                      />
                      {isHovered && (
                        <line
                          x1={x}
                          y1={padT}
                          x2={x}
                          y2={padT + plotH}
                          stroke="rgba(37, 99, 235, 0.25)"
                          strokeDasharray="3 3"
                        />
                      )}
                      {showIncome && (
                        <circle
                          cx={x}
                          cy={getY(b.income)}
                          r={isHovered ? 5 : 3.2}
                          fill="#ffffff"
                          stroke="#10b981"
                          strokeWidth="2.2"
                        />
                      )}
                      {showExpense && (
                        <circle
                          cx={x}
                          cy={getY(b.expense)}
                          r={isHovered ? 5 : 3.2}
                          fill="#ffffff"
                          stroke="#e11d48"
                          strokeWidth="2.2"
                        />
                      )}
                    </g>
                  );
                })}
              </g>
            )}

            {/* X-Axis Labels */}
            {buckets.map((b, i) => {
              const skipEvery = buckets.length > 10 ? 3 : buckets.length > 7 ? 2 : 1;
              if (i % skipEvery !== 0) return null;
              return (
                <text
                  key={`lbl-${b.key}`}
                  x={getX(i)}
                  y={height - 6}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill={activeIdx === i ? '#0f172a' : '#64748b'}
                  fontWeight={activeIdx === i ? 700 : 500}
                >
                  {b.label}
                </text>
              );
            })}
          </svg>
        </div>

        <p className="section-meta" style={{ margin: 0, textAlign: 'center' }}>
          Tap or hover any point on the chart to inspect exact values.
        </p>
      </div>
    </ModalSheet>
  );
}
