import { useMemo, useState } from 'react';
import { BarChart3, PieChart as PieIcon, TrendingUp } from 'lucide-react';
import { SavingsGoal, Transaction } from '../types';
import { formatINR } from '../utils/format';
import { ModalSheet } from './ModalSheet';

export type DetailReportMode = 'income' | 'expense' | 'savings';

interface DetailReportModalProps {
  open: boolean;
  mode: DetailReportMode;
  onChangeMode: (mode: DetailReportMode) => void;
  onClose: () => void;
  transactions: Transaction[];
  savings: SavingsGoal[];
  hideNumbers: boolean;
}

interface SliceItem {
  label: string;
  value: number;
  target?: number;
  color: string;
  pct: number;
}

const PALETTE = [
  '#10b981',
  '#3b82f6',
  '#8b5cf6',
  '#f59e0b',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#6366f1',
];

function formatCompactINR(value: number): string {
  if (value === 0) return '₹0';
  if (value >= 100000) return `₹${(value / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return `₹${Math.round(value)}`;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const clampedEnd = endAngle - startAngle >= 359.99 ? startAngle + 359.99 : endAngle;
  const start = polarToCartesian(cx, cy, r, clampedEnd);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = clampedEnd - startAngle <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function DetailReportModal({
  open,
  mode,
  onChangeMode,
  onClose,
  transactions,
  savings,
  hideNumbers,
}: DetailReportModalProps) {
  const [chartView, setChartView] = useState<'pie' | 'bar' | 'line'>('pie');
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const { items, totalValue, totalTarget } = useMemo(() => {
    if (mode === 'savings') {
      const sumSaved = savings.reduce((s, g) => s + g.savedAmount, 0);
      const sumTarget = savings.reduce((s, g) => s + g.targetAmount, 0);
      const list: SliceItem[] = savings.map((g, i) => ({
        label: g.title,
        value: g.savedAmount,
        target: g.targetAmount,
        color: PALETTE[i % PALETTE.length],
        pct: sumSaved > 0 ? Math.round((g.savedAmount / sumSaved) * 100) : 0,
      }));
      return { items: list, totalValue: sumSaved, totalTarget: sumTarget };
    }

    const txType = mode === 'income' ? 'credit' : 'debit';
    const map = new Map<string, number>();
    let sum = 0;

    for (const tx of transactions) {
      if (tx.type === txType) {
        sum += tx.amount;
        map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
      }
    }

    const list: SliceItem[] = Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([label, value], i) => ({
        label,
        value,
        color: PALETTE[i % PALETTE.length],
        pct: sum > 0 ? Math.round((value / sum) * 100) : 0,
      }));

    return { items: list, totalValue: sum, totalTarget: 0 };
  }, [mode, transactions, savings]);

  const effectiveChart =
    mode !== 'savings' && chartView === 'line' ? 'bar' : chartView;

  const activeItem = activeIdx !== null && items[activeIdx] ? items[activeIdx] : null;

  const title =
    mode === 'income'
      ? 'Income Sources Report'
      : mode === 'expense'
        ? 'Expense Category Report'
        : 'Savings Plan Report';

  // Pie / Donut geometry
  const pieSize = 188;
  const cx = pieSize / 2;
  const cy = pieSize / 2;
  const radius = 68;
  const strokeW = 24;

  const arcs = useMemo(() => {
    let cursor = 0;
    return items.map((item) => {
      const share = totalValue > 0 ? (item.value / totalValue) * 360 : 0;
      const start = cursor;
      const end = cursor + share;
      cursor = end;
      return { ...item, start, end };
    });
  }, [items, totalValue]);

  // Bar / Line chart geometry
  const svgW = 420;
  const svgH = 190;
  const padL = 44;
  const padR = 14;
  const padT = 16;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const maxBarVal = useMemo(() => {
    let m = 0;
    for (const item of items) {
      m = Math.max(m, item.value, item.target ?? 0);
    }
    return m || 1000;
  }, [items]);

  const stepX = items.length > 0 ? plotW / items.length : plotW;
  const getLineX = (i: number) =>
    items.length <= 1
      ? padL + plotW / 2
      : padL + (i / (items.length - 1)) * plotW;
  const getY = (val: number) => padT + plotH - (val / maxBarVal) * plotH;

  return (
    <ModalSheet open={open} title={title} onClose={onClose}>
      <div className="stack-md">
        {/* Report Category Switcher: Income / Expense / Savings */}
        <div className="segmented-bar" style={{ marginBottom: 0 }}>
          {(
            [
              { id: 'income', label: 'Income' },
              { id: 'expense', label: 'Expense' },
              { id: 'savings', label: 'Savings' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`segmented-btn ${mode === tab.id ? 'active' : ''}`}
              onClick={() => {
                onChangeMode(tab.id);
                setActiveIdx(null);
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Chart Type Toggle: Pie Chart / Bar Chart (+ Line Graph for Savings) */}
        <div className="segmented-bar" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`segmented-btn ${effectiveChart === 'pie' ? 'active' : ''}`}
            onClick={() => setChartView('pie')}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
          >
            <PieIcon size={13} />
            Pie Chart
          </button>
          <button
            type="button"
            className={`segmented-btn ${effectiveChart === 'bar' ? 'active' : ''}`}
            onClick={() => setChartView('bar')}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
          >
            <BarChart3 size={13} />
            Bar Chart
          </button>
          {mode === 'savings' && (
            <button
              type="button"
              className={`segmented-btn ${effectiveChart === 'line' ? 'active' : ''}`}
              onClick={() => setChartView('line')}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
            >
              <TrendingUp size={13} />
              Graph
            </button>
          )}
        </div>

        {items.length === 0 || totalValue === 0 ? (
          <div className="graph-canvas-box empty-state">
            No {mode} data available yet.
          </div>
        ) : effectiveChart === 'pie' ? (
          /* ===== PIE / DONUT CHART ===== */
          <div
            className="graph-canvas-box"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '14px 12px',
            }}
          >
            <div style={{ position: 'relative', width: pieSize, height: pieSize }}>
              <svg
                viewBox={`0 0 ${pieSize} ${pieSize}`}
                width={pieSize}
                height={pieSize}
                role="img"
                aria-label={`${title} pie chart`}
                onMouseLeave={() => setActiveIdx(null)}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.14)"
                  strokeWidth={strokeW}
                />
                {arcs.map((arc, i) => {
                  if (arc.end - arc.start <= 0.1) return null;
                  const isActive = activeIdx === i;
                  return (
                    <path
                      key={arc.label}
                      d={describeArc(cx, cy, radius, arc.start, arc.end)}
                      fill="none"
                      stroke={arc.color}
                      strokeWidth={isActive ? strokeW + 5 : strokeW}
                      strokeLinecap="butt"
                      style={{
                        cursor: 'pointer',
                        transition: 'stroke-width 0.16s ease, opacity 0.16s ease',
                        opacity: activeIdx !== null && !isActive ? 0.5 : 1,
                      }}
                      onMouseEnter={() => setActiveIdx(i)}
                      onClick={() => setActiveIdx(isActive ? null : i)}
                    />
                  );
                })}
              </svg>

              {/* Center Callout */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'none',
                  textAlign: 'center',
                  padding: 26,
                }}
              >
                <span
                  style={{
                    fontSize: '0.66rem',
                    fontWeight: 600,
                    color: 'var(--ink-muted)',
                    maxWidth: '100%',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {activeItem
                    ? activeItem.label
                    : mode === 'income'
                      ? 'Total Income'
                      : mode === 'expense'
                        ? 'Total Expense'
                        : 'Total Saved'}
                </span>
                <span
                  className="tabular-nums font-display"
                  style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--ink-primary)' }}
                >
                  {formatINR(activeItem ? activeItem.value : totalValue, hideNumbers)}
                </span>
                {activeItem && (
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, color: activeItem.color }}>
                    {activeItem.pct}%
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : effectiveChart === 'bar' ? (
          /* ===== BAR CHART ===== */
          <div className="graph-canvas-box">
            {activeItem && (
              <div className="graph-tooltip tabular-nums">
                <span style={{ fontWeight: 700 }}>{activeItem.label}</span>
                <span style={{ color: activeItem.color }}>
                  {mode === 'savings' ? 'Saved: ' : ''}
                  {formatINR(activeItem.value, hideNumbers)}
                </span>
                {mode === 'savings' && activeItem.target !== undefined && (
                  <span style={{ color: 'var(--ink-muted)' }}>
                    Goal: {formatINR(activeItem.target, hideNumbers)}
                  </span>
                )}
              </div>
            )}

            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              width="100%"
              style={{ display: 'block', overflow: 'visible' }}
              role="img"
              aria-label={`${title} bar chart`}
              onMouseLeave={() => setActiveIdx(null)}
            >
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = padT + plotH * (1 - t);
                return (
                  <g key={t}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={svgW - padR}
                      y2={y}
                      stroke="rgba(15, 23, 42, 0.07)"
                      strokeDasharray={t === 0 ? undefined : '3 3'}
                    />
                    <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9.5" fill="#94a3b8">
                      {hideNumbers ? '••' : formatCompactINR(maxBarVal * t)}
                    </text>
                  </g>
                );
              })}

              {items.map((item, i) => {
                const centerX = padL + i * stepX + stepX / 2;
                const isSavings = mode === 'savings' && item.target !== undefined;
                const barW = Math.min(isSavings ? 16 : 28, Math.max(10, stepX * (isSavings ? 0.34 : 0.48)));
                const valH = (item.value / maxBarVal) * plotH;
                const tgtH = isSavings ? ((item.target ?? 0) / maxBarVal) * plotH : 0;
                const shortLabel =
                  item.label.length > 10 ? `${item.label.slice(0, 9)}…` : item.label;

                return (
                  <g
                    key={item.label}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setActiveIdx(i)}
                    onClick={() => setActiveIdx(activeIdx === i ? null : i)}
                  >
                    {isSavings ? (
                      <>
                        <rect
                          x={centerX - barW - 2}
                          y={padT + plotH - valH}
                          width={barW}
                          height={Math.max(valH, 2)}
                          rx={5}
                          fill="#10b981"
                        />
                        <rect
                          x={centerX + 2}
                          y={padT + plotH - tgtH}
                          width={barW}
                          height={Math.max(tgtH, 2)}
                          rx={5}
                          fill="rgba(99, 102, 241, 0.35)"
                        />
                      </>
                    ) : (
                      <rect
                        x={centerX - barW / 2}
                        y={padT + plotH - valH}
                        width={barW}
                        height={Math.max(valH, 2)}
                        rx={6}
                        fill={item.color}
                        opacity={activeIdx !== null && activeIdx !== i ? 0.55 : 1}
                      />
                    )}
                    <text
                      x={centerX}
                      y={svgH - 8}
                      textAnchor="middle"
                      fontSize="9.5"
                      fill={activeIdx === i ? '#0f172a' : '#64748b'}
                      fontWeight={activeIdx === i ? 700 : 500}
                    >
                      {shortLabel}
                    </text>
                  </g>
                );
              })}
            </svg>

            {mode === 'savings' && (
              <div className="graph-summary-strip" style={{ marginTop: 4 }}>
                <span className="section-meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span className="legend-dot income" /> Saved
                </span>
                <span className="section-meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span className="legend-dot" style={{ background: 'rgba(99, 102, 241, 0.55)' }} /> Target
                </span>
              </div>
            )}
          </div>
        ) : (
          /* ===== SAVINGS LINE GRAPH (Saved vs Target) ===== */
          <div className="graph-canvas-box">
            {activeItem && (
              <div className="graph-tooltip tabular-nums">
                <span style={{ fontWeight: 700 }}>{activeItem.label}</span>
                <span className="text-credit">Saved: {formatINR(activeItem.value, hideNumbers)}</span>
                {activeItem.target !== undefined && (
                  <span style={{ color: '#4f46e5' }}>
                    Goal: {formatINR(activeItem.target, hideNumbers)}
                  </span>
                )}
              </div>
            )}

            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              width="100%"
              style={{ display: 'block', overflow: 'visible' }}
              role="img"
              aria-label="Savings saved vs target graph"
              onMouseLeave={() => setActiveIdx(null)}
            >
              <defs>
                <linearGradient id="savAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = padT + plotH * (1 - t);
                return (
                  <g key={t}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={svgW - padR}
                      y2={y}
                      stroke="rgba(15, 23, 42, 0.07)"
                      strokeDasharray={t === 0 ? undefined : '3 3'}
                    />
                    <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9.5" fill="#94a3b8">
                      {hideNumbers ? '••' : formatCompactINR(maxBarVal * t)}
                    </text>
                  </g>
                );
              })}

              {items.length > 1 && (
                <>
                  <polyline
                    fill="none"
                    stroke="#6366f1"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                    points={items
                      .map((item, i) => `${getLineX(i).toFixed(1)},${getY(item.target ?? 0).toFixed(1)}`)
                      .join(' ')}
                  />
                  <path
                    d={
                      `M ${getLineX(0).toFixed(1)},${(padT + plotH).toFixed(1)} ` +
                      items
                        .map((item, i) => `L ${getLineX(i).toFixed(1)},${getY(item.value).toFixed(1)}`)
                        .join(' ') +
                      ` L ${getLineX(items.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} Z`
                    }
                    fill="url(#savAreaGrad)"
                  />
                  <polyline
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={items
                      .map((item, i) => `${getLineX(i).toFixed(1)},${getY(item.value).toFixed(1)}`)
                      .join(' ')}
                  />
                </>
              )}

              {items.map((item, i) => {
                const x = getLineX(i);
                const shortLabel =
                  item.label.length > 11 ? `${item.label.slice(0, 10)}…` : item.label;
                return (
                  <g
                    key={item.label}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setActiveIdx(i)}
                    onClick={() => setActiveIdx(activeIdx === i ? null : i)}
                  >
                    <circle
                      cx={x}
                      cy={getY(item.target ?? 0)}
                      r={activeIdx === i ? 4.5 : 3}
                      fill="#ffffff"
                      stroke="#6366f1"
                      strokeWidth="2"
                    />
                    <circle
                      cx={x}
                      cy={getY(item.value)}
                      r={activeIdx === i ? 5 : 3.4}
                      fill="#ffffff"
                      stroke="#10b981"
                      strokeWidth="2.2"
                    />
                    <text
                      x={x}
                      y={svgH - 8}
                      textAnchor="middle"
                      fontSize="9.5"
                      fill={activeIdx === i ? '#0f172a' : '#64748b'}
                      fontWeight={activeIdx === i ? 700 : 500}
                    >
                      {shortLabel}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="graph-summary-strip" style={{ marginTop: 4 }}>
              <span className="section-meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span className="legend-dot income" /> Saved ({formatINR(totalValue, hideNumbers)})
              </span>
              <span className="section-meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span className="legend-dot" style={{ background: '#6366f1' }} /> Target ({formatINR(totalTarget, hideNumbers)})
              </span>
            </div>
          </div>
        )}

        {/* Breakdown Legend List */}
        {items.length > 0 && (
          <div className="tx-list">
            {items.map((item, i) => {
              const goalPct =
                mode === 'savings' && item.target && item.target > 0
                  ? Math.min(100, Math.round((item.value / item.target) * 100))
                  : item.pct;
              return (
                <div
                  key={item.label}
                  className="tx-row"
                  style={{
                    cursor: 'pointer',
                    background:
                      activeIdx === i ? 'rgba(37, 99, 235, 0.05)' : 'transparent',
                    borderRadius: 10,
                    padding: '7px 6px',
                  }}
                  onMouseEnter={() => setActiveIdx(i)}
                  onMouseLeave={() => setActiveIdx(null)}
                  onClick={() => setActiveIdx(activeIdx === i ? null : i)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <span
                      className="legend-dot"
                      style={{ background: item.color, width: 9, height: 9, flexShrink: 0 }}
                    />
                    <span className="tx-title">{item.label}</span>
                  </div>
                  <div className="tabular-nums" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                    {formatINR(item.value, hideNumbers)}{' '}
                    <span style={{ color: 'var(--ink-muted)', fontWeight: 500 }}>
                      {mode === 'savings' && item.target !== undefined
                        ? `(${goalPct}%)`
                        : `(${item.pct}%)`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ModalSheet>
  );
}
