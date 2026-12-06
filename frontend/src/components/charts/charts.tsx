/**
 * Charts follow the dataviz skill specs:
 * thin marks, 2px lines + ~10% area wash, ≤24px bars with 4px rounded data-ends,
 * hairline solid grid, crosshair tooltip on lines, values lead in tooltips,
 * text in ink tokens (never series color), table view for every chart.
 */
import { ArrowDownRightIcon, ArrowUpRightIcon, ChartBarIcon, RowsIcon } from '@phosphor-icons/react'
import { useId, useState, type ReactNode } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import { compactNumber, money, percent } from '@/lib/format'
import { cn } from '@/lib/utils'

const AXIS_TICK = { fill: 'var(--color-ink-3)', fontSize: 12, fontFamily: 'var(--font-sans)' }

// ---------------------------------------------------------------- tooltip
interface TooltipRow {
  name: string
  value: string
  color: string
}

function TooltipCard({ title, rows }: { title: string; rows: TooltipRow[] }) {
  return (
    <div className="min-w-40 rounded-xl border border-line bg-surface px-3.5 py-2.5 shadow-[var(--shadow-pop)]">
      <p className="mb-1.5 text-xs text-ink-3">{title}</p>
      <ul className="flex flex-col gap-1">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-2.5">
            <span className="h-0.5 w-3 rounded-full" style={{ background: r.color }} aria-hidden />
            <span className="tabular text-sm font-semibold text-ink">{r.value}</span>
            <span className="ml-auto pl-3 text-xs text-ink-3">{r.name}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------------------------------------------------------------- frame with chart/table toggle
export function ChartFrame({
  title,
  description,
  headline,
  legend,
  table,
  children,
  className,
  pending,
}: {
  title: ReactNode
  description?: ReactNode
  headline?: ReactNode
  legend?: ReactNode
  table: ReactNode
  children: ReactNode
  className?: string
  pending?: boolean
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart')
  return (
    <section className={cn('rounded-2xl border border-line bg-surface', className)}>
      <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] text-ink-3">{description}</p>}
        </div>
        <div className="flex shrink-0 rounded-full border border-line p-0.5" role="radiogroup" aria-label="รูปแบบการแสดง">
          {(
            [
              ['chart', 'กราฟ', ChartBarIcon],
              ['table', 'ตาราง', RowsIcon],
            ] as const
          ).map(([v, label, Ico]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              aria-label={label}
              title={label}
              onClick={() => setView(v)}
              className={cn(
                'grid size-7 place-items-center rounded-full transition-colors',
                view === v ? 'bg-ink text-surface' : 'text-ink-3 hover:text-ink',
              )}
            >
              <Ico size={14} weight={view === v ? 'fill' : 'regular'} />
            </button>
          ))}
        </div>
      </div>
      {headline && <div className="px-5 pt-4 sm:px-6">{headline}</div>}
      {legend && view === 'chart' && <div className="px-5 pt-3 sm:px-6">{legend}</div>}
      <div className={cn('px-2 pb-4 pt-3 transition-opacity sm:px-3', pending && 'opacity-50')}>
        {view === 'chart' ? children : <div className="px-3 sm:px-3">{table}</div>}
      </div>
    </section>
  )
}

export function Legend({ items }: { items: Array<{ label: string; color: string; kind?: 'rect' | 'line' }> }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-2 text-[13px] text-ink-2">
          <span
            aria-hidden
            className={it.kind === 'line' ? 'h-0.5 w-3.5 rounded-full' : 'size-2.5 rounded-[3px]'}
            style={{ background: it.color }}
          />
          {it.label}
        </li>
      ))}
    </ul>
  )
}

// ---------------------------------------------------------------- trend (single series area)
export function TrendChart({
  data,
  formatX,
  formatTooltipX,
  seriesName,
  height = 240,
}: {
  data: Array<{ key: string; x: string; value: number }>
  formatX: (x: string) => string
  formatTooltipX: (x: string) => string
  seriesName: string
  height?: number
}) {
  const gid = useId().replace(/:/g, '')
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 24, bottom: 0, left: 4 }}>
          <defs>
            <linearGradient id={`fill-${gid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-series-1)" stopOpacity={0.14} />
              <stop offset="100%" stopColor="var(--color-series-1)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--color-grid)" strokeWidth={1} />
          <XAxis
            dataKey="x"
            tickFormatter={formatX}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={{ stroke: 'var(--color-axis)' }}
            minTickGap={28}
            tickMargin={8}
          />
          <YAxis
            tickFormatter={(v: number) => compactNumber(v)}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            width={44}
            tickCount={5}
          />
          <Tooltip
            cursor={{ stroke: 'var(--color-ink-3)', strokeWidth: 1 }}
            content={(p: TooltipContentProps) =>
              p.active && p.payload?.length ? (
                <TooltipCard
                  title={formatTooltipX(String(p.label))}
                  rows={[{ name: seriesName, value: money(Number(p.payload[0]!.value)), color: 'var(--color-series-1)' }]}
                />
              ) : null
            }
          />
          <Area
            type="monotone"
            dataKey="value"
            name={seriesName}
            stroke="var(--color-series-1)"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill={`url(#fill-${gid})`}
            activeDot={{ r: 5, fill: 'var(--color-series-1)', stroke: 'var(--color-surface)', strokeWidth: 2 }}
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

// ---------------------------------------------------------------- stacked columns
export function StackedColumns<K extends string>({
  data,
  series,
  formatX,
  formatTooltipX,
  height = 280,
}: {
  data: Array<{ x: string } & Record<K, number>>
  series: Array<{ key: K; label: string; color: string }>
  formatX: (x: string) => string
  formatTooltipX: (x: string) => string
  height?: number
}) {
  const last = series[series.length - 1]!.key
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 4 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="var(--color-grid)" />
          <XAxis
            dataKey="x"
            tickFormatter={formatX}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={{ stroke: 'var(--color-axis)' }}
            interval="preserveStartEnd"
            minTickGap={12}
            tickMargin={8}
          />
          <YAxis
            tickFormatter={(v: number) => compactNumber(v)}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            width={44}
            tickCount={5}
          />
          <Tooltip
            cursor={{ fill: 'var(--color-ink)', fillOpacity: 0.04 }}
            content={(p: TooltipContentProps) => {
              if (!p.active || !p.payload?.length) return null
              const row = p.payload[0]!.payload as Record<string, number>
              const total = series.reduce((s, x) => s + (row[x.key] ?? 0), 0)
              return (
                <TooltipCard
                  title={`${formatTooltipX(String(p.label))} · รวม ${money(total)}`}
                  rows={[...series].reverse().map((s) => ({ name: s.label, value: money(row[s.key] ?? 0), color: s.color }))}
                />
              )
            }}
          />
          {series.map((s) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              stackId="a"
              fill={s.color}
              maxBarSize={24}
              stroke="var(--color-surface)"
              strokeWidth={1.5}
              radius={s.key === last ? [4, 4, 0, 0] : 0}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

// ---------------------------------------------------------------- ranked bars (HTML)
export function RankedBars({
  rows,
  color = 'var(--color-series-1)',
  format = money,
}: {
  rows: Array<{ key: string; label: ReactNode; value: number; share: number }>
  color?: string
  format?: (n: number) => string
}) {
  const max = Math.max(...rows.map((r) => r.value), 1)
  return (
    <ul className="flex flex-col gap-3.5">
      {rows.map((r) => (
        <li key={r.key} className="group grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1.5">
          <span className="truncate text-[13.5px] text-ink-2">{r.label}</span>
          <span className="tabular text-right text-[13.5px] font-medium text-ink">
            {format(r.value)}
            <span className="ml-2 inline-block w-10 text-xs font-normal text-ink-3">{percent(r.share)}</span>
          </span>
          <span className="col-span-2 h-2 overflow-hidden rounded-full bg-sunken">
            <span
              className="block h-full rounded-full transition-[width] duration-500 ease-[var(--ease-out-soft)] group-hover:brightness-110"
              style={{ width: `${Math.max((r.value / max) * 100, r.value > 0 ? 1.5 : 0)}%`, background: color }}
            />
          </span>
        </li>
      ))}
    </ul>
  )
}

// ---------------------------------------------------------------- tall segmented bar (HTML)
export function SegmentedBar({
  parts,
}: {
  parts: Array<{ key: string; label: string; value: number; share: number; color: string }>
}) {
  const visible = parts.filter((p) => p.value > 0)
  return (
    <div>
      <div
        className="flex h-7 w-full gap-0.5 overflow-hidden"
        role="img"
        aria-label={visible.map((p) => `${p.label} ${percent(p.share)}`).join(', ')}
      >
        {visible.map((p) => (
          <div
            key={p.key}
            className="flex h-full items-center rounded-[4px] px-2 text-[12px] font-medium text-white"
            style={{ width: `${p.share * 100}%`, background: p.color }}
            title={`${p.label} · ${money(p.value)} · ${percent(p.share)}`}
          >
            {p.share >= 0.12 && <span className="tabular">{percent(p.share)}</span>}
          </div>
        ))}
      </div>
      <ul className="mt-4 flex flex-col divide-y divide-line">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-3 py-2.5 text-sm">
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: p.color }} aria-hidden />
            <span className="text-ink-2">{p.label}</span>
            <span className="tabular ml-auto font-medium text-ink">{money(p.value)}</span>
            <span className="tabular w-11 text-right text-xs text-ink-3">{percent(p.share)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------------------------------------------------------------- stat tile
export function Delta({ value, goodWhenUp = true, suffix }: { value: number | null; goodWhenUp?: boolean; suffix?: string }) {
  if (value == null || !Number.isFinite(value)) return <span className="text-xs text-ink-3">ไม่มีข้อมูลเทียบ</span>
  const up = value >= 0
  const good = up === goodWhenUp
  const Ico = up ? ArrowUpRightIcon : ArrowDownRightIcon
  return (
    <span className="inline-flex items-center gap-1 text-[12.5px]">
      <span className={cn('inline-flex items-center gap-0.5 font-semibold', good ? 'text-good' : 'text-bad')}>
        <Ico size={13} weight="bold" aria-hidden />
        {up ? '+' : '−'}
        {percent(Math.abs(value), 1)}
      </span>
      {suffix && <span className="text-ink-3">{suffix}</span>}
    </span>
  )
}

export function StatTile({
  label,
  value,
  delta,
  hint,
  className,
}: {
  label: ReactNode
  value: ReactNode
  delta?: ReactNode
  hint?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <p className="text-[13px] text-ink-2">{label}</p>
      <p className="text-[21px] font-semibold leading-none tracking-[-0.01em] text-ink sm:text-[26px]">{value}</p>
      {(delta || hint) && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5">
          {delta}
          {hint && <span className="text-xs text-ink-3">{hint}</span>}
        </div>
      )}
    </div>
  )
}

/** Simple data table used as every chart's table view */
export function DataTable({
  columns,
  rows,
}: {
  columns: Array<{ key: string; label: string; align?: 'left' | 'right' }>
  rows: Array<Record<string, ReactNode>>
}) {
  return (
    <div className="max-h-80 overflow-auto rounded-xl border border-line">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-sunken text-left text-xs text-ink-2">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={cn('px-3 py-2 font-medium', c.align === 'right' && 'text-right')}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r, i) => (
            <tr key={i}>
              {columns.map((c) => (
                <td key={c.key} className={cn('tabular px-3 py-2 text-ink', c.align === 'right' && 'text-right')}>
                  {r[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
