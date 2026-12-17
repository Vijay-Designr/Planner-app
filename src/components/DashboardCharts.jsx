import { useState } from 'react'

const TONE_COLORS = {
  accent: 'var(--color-accent)',
  success: 'var(--color-success)',
  warn: 'var(--color-warn)',
  danger: 'var(--color-danger)',
  muted: 'var(--color-text-muted)',
}

const PALETTE = [
  'var(--color-accent)',
  'var(--color-success)',
  '#6366f1',
  'var(--color-warn)',
  '#0ea5e9',
  'var(--color-danger)',
]

function resolveColor(item, idx) {
  if (item.tone && TONE_COLORS[item.tone]) return TONE_COLORS[item.tone]
  return PALETTE[idx % PALETTE.length]
}

export function ChartEmpty({ text = 'No data recorded for this period yet.' }) {
  return (
    <div
      className="card nested"
      style={{
        minHeight: 140,
        display: 'grid',
        placeItems: 'center',
        textAlign: 'center',
        color: 'var(--color-text-muted)',
        fontSize: 'var(--font-size-sm)',
      }}
    >
      {text}
    </div>
  )
}

export function CircularProgress({ value = 0, size = 72, strokeWidth = 7, label = '', sublabel = '', tone = 'accent' }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)))
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (clamped / 100) * circumference
  const color = TONE_COLORS[tone] || TONE_COLORS.accent

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label || 'Progress'}: ${clamped}%`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--color-surface-hover)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <text
          x="50%"
          y="50%"
          dominantBaseline="central"
          textAnchor="middle"
          fill="var(--color-text-primary)"
          fontSize={size >= 70 ? 15 : 12}
          fontWeight="700"
        >
          {clamped}%
        </text>
      </svg>
      {(label || sublabel) && (
        <div>
          {label && <div style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)' }}>{label}</div>}
          {sublabel && <div className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>{sublabel}</div>}
        </div>
      )}
    </div>
  )
}

export function DonutChart({
  data = [],
  donut = true,
  centerValue = '',
  centerLabel = '',
  valueFormatter = v => String(v),
  emptyText,
}) {
  const [hoverIdx, setHoverIdx] = useState(null)
  const valid = data.filter(d => Number(d.value) > 0)
  const total = valid.reduce((s, d) => s + Number(d.value), 0)

  if (!valid.length || total <= 0) return <ChartEmpty text={emptyText} />

  const size = 160
  const cx = size / 2
  const cy = size / 2
  const outerR = 66
  const innerR = donut ? 42 : 0

  let angle = -Math.PI / 2
  const slices = valid.map((d, idx) => {
    const share = Number(d.value) / total
    const sweep = share * Math.PI * 2
    const startAngle = angle
    const endAngle = angle + sweep
    angle = endAngle

    if (valid.length === 1) {
      return { ...d, idx, share, full: true, color: resolveColor(d, idx) }
    }

    const x1 = cx + outerR * Math.cos(startAngle)
    const y1 = cy + outerR * Math.sin(startAngle)
    const x2 = cx + outerR * Math.cos(endAngle)
    const y2 = cy + outerR * Math.sin(endAngle)
    const largeArc = sweep > Math.PI ? 1 : 0

    let path = ''
    if (innerR > 0) {
      const ix1 = cx + innerR * Math.cos(endAngle)
      const iy1 = cy + innerR * Math.sin(endAngle)
      const ix2 = cx + innerR * Math.cos(startAngle)
      const iy2 = cy + innerR * Math.sin(startAngle)
      path = `M ${x1} ${y1} A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${innerR} ${innerR} 0 ${largeArc} 0 ${ix2} ${iy2} Z`
    } else {
      path = `M ${cx} ${cy} L ${x1} ${y1} A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2} ${y2} Z`
    }

    return { ...d, idx, share, path, color: resolveColor(d, idx) }
  })

  const hovered = hoverIdx !== null ? slices[hoverIdx] : null

  return (
    <div className="chart-wrap">
      {hovered && (
        <div className="chart-tooltip" role="status">
          {hovered.label}: {valueFormatter(hovered.value)} ({Math.round(hovered.share * 100)}%)
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }} role="img" aria-label="Distribution chart">
          {slices.map(s => (
            s.full ? (
              <g
                key={s.label}
                tabIndex={0}
                onMouseEnter={() => setHoverIdx(s.idx)}
                onMouseLeave={() => setHoverIdx(null)}
                onFocus={() => setHoverIdx(s.idx)}
                onBlur={() => setHoverIdx(null)}
              >
                <circle cx={cx} cy={cy} r={outerR} fill={s.color} />
                {innerR > 0 && <circle cx={cx} cy={cy} r={innerR} fill="var(--color-surface)" />}
              </g>
            ) : (
              <path
                key={s.label}
                d={s.path}
                fill={s.color}
                stroke="var(--color-surface)"
                strokeWidth="2"
                opacity={hoverIdx === null || hoverIdx === s.idx ? 1 : 0.45}
                tabIndex={0}
                onMouseEnter={() => setHoverIdx(s.idx)}
                onMouseLeave={() => setHoverIdx(null)}
                onFocus={() => setHoverIdx(s.idx)}
                onBlur={() => setHoverIdx(null)}
              />
            )
          ))}
          {donut && centerValue && (
            <>
              <text x={cx} y={cy - 4} textAnchor="middle" fill="var(--color-text-primary)" fontSize="18" fontWeight="700">
                {centerValue}
              </text>
              {centerLabel && (
                <text x={cx} y={cy + 14} textAnchor="middle" fill="var(--color-text-muted)" fontSize="11" fontWeight="600">
                  {centerLabel}
                </text>
              )}
            </>
          )}
        </svg>

        <div className="donut-legend-list" style={{ flex: 1, minWidth: 130 }}>
          {slices.map(s => (
            <div
              key={s.label}
              className="donut-legend-row row-between"
              style={{ fontSize: 'var(--font-size-xs)', cursor: 'default' }}
              onMouseEnter={() => setHoverIdx(s.idx)}
              onMouseLeave={() => setHoverIdx(null)}
            >
              <span className="chart-legend-item">
                <span className="chart-legend-dot" style={{ background: s.color }} />
                <span>{s.label}</span>
              </span>
              <b>{valueFormatter(s.value)}</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function VerticalBarChart({
  data = [],
  series = [{ key: 'value', label: 'Value', color: 'var(--color-accent)' }],
  valueFormatter = v => String(v),
  height = 160,
  viewBoxWidth = 460,
  emptyText,
}) {
  const [hoverIdx, setHoverIdx] = useState(null)
  if (!data.length) return <ChartEmpty text={emptyText} />

  const maxVal = Math.max(
    1,
    ...data.flatMap(row => series.map(s => Number(row[s.key] || 0))),
  )
  const w = viewBoxWidth
  const padX = 18
  const padTop = 14
  const padBottom = 26
  const plotH = height - padTop - padBottom
  const groupW = (w - padX * 2) / data.length
  const barW = Math.min(20, Math.max(8, (groupW - 14) / series.length))

  const hovered = hoverIdx !== null ? data[hoverIdx] : null

  return (
    <div className="chart-wrap">
      {hovered && (
        <div className="chart-tooltip" role="status">
          {hovered.label}: {series.map(s => `${s.label} ${valueFormatter(hovered[s.key] || 0)}`).join(' · ')}
        </div>
      )}
      <svg className="chart-svg" viewBox={`0 0 ${w} ${height}`} role="img" aria-label="Bar chart">
        {[0.25, 0.5, 0.75, 1].map(f => {
          const y = padTop + plotH * (1 - f)
          return <line key={f} x1={padX} x2={w - padX} y1={y} y2={y} stroke="var(--color-border)" strokeDasharray="3 3" />
        })}
        {data.map((row, idx) => {
          const cx = padX + idx * groupW + groupW / 2
          const totalGroupBarW = series.length * barW + (series.length - 1) * 3
          return (
            <g
              key={row.label + idx}
              tabIndex={0}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              onFocus={() => setHoverIdx(idx)}
              onBlur={() => setHoverIdx(null)}
            >
              <rect
                x={cx - groupW / 2 + 2}
                y={padTop}
                width={Math.max(12, groupW - 4)}
                height={plotH}
                rx="6"
                fill="transparent"
              />
              {series.map((s, sIdx) => {
                const val = Number(row[s.key] || 0)
                const barH = Math.max(val > 0 ? 3 : 0, (val / maxVal) * plotH)
                const x = cx - totalGroupBarW / 2 + sIdx * (barW + 3)
                const y = padTop + plotH - barH
                return (
                  <rect
                    key={s.key}
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx="4"
                    fill={s.color}
                    opacity={hoverIdx === null || hoverIdx === idx ? 1 : 0.55}
                  />
                )
              })}
              <text
                x={cx}
                y={height - 7}
                textAnchor="middle"
                fill="var(--color-text-muted)"
                fontSize="10"
                fontWeight="600"
              >
                {row.label}
              </text>
            </g>
          )
        })}
      </svg>
      {series.length > 1 && (
        <div className="chart-legend" style={{ marginTop: 6 }}>
          {series.map(s => (
            <span className="chart-legend-item" key={s.key}>
              <span className="chart-legend-dot" style={{ background: s.color }} />
              <span>{s.label}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export function HorizontalBarChart({ data = [], maxValue, valueFormatter = v => String(v), emptyText }) {
  const [hoverIdx, setHoverIdx] = useState(null)
  if (!data.length) return <ChartEmpty text={emptyText} />

  const max = maxValue || Math.max(1, ...data.map(d => Number(d.value || 0)))

  return (
    <div className="stack-sm">
      {data.map((item, idx) => {
        const val = Number(item.value || 0)
        const pct = Math.max(0, Math.min(100, (val / max) * 100))
        const tone = item.tone || (val > 100 ? 'danger' : 'accent')
        const color = TONE_COLORS[tone] || resolveColor(item, idx)
        return (
          <div
            key={item.label + idx}
            style={{ opacity: hoverIdx === null || hoverIdx === idx ? 1 : 0.7 }}
            onMouseEnter={() => setHoverIdx(idx)}
            onMouseLeave={() => setHoverIdx(null)}
          >
            <div className="row-between" style={{ fontSize: 'var(--font-size-xs)', marginBottom: 4 }}>
              <span style={{ fontWeight: 600 }}>{item.label}</span>
              <span className="muted">{valueFormatter(val, item)}</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${pct}%`, background: color, transition: 'none' }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function LineAreaChart({
  data = [],
  valueFormatter = v => String(v),
  height = 155,
  viewBoxWidth = 440,
  color = 'var(--color-accent)',
  maxY,
  emptyText,
}) {
  const [hoverIdx, setHoverIdx] = useState(null)
  if (!data.length) return <ChartEmpty text={emptyText} />

  const w = viewBoxWidth
  const padX = 20
  const padTop = 14
  const padBottom = 24
  const plotW = w - padX * 2
  const plotH = height - padTop - padBottom
  const maxVal = maxY || Math.max(1, ...data.map(d => Number(d.value || 0)))

  const points = data.map((d, idx) => {
    const x = data.length === 1 ? padX + plotW / 2 : padX + (idx / (data.length - 1)) * plotW
    const y = padTop + plotH - (Number(d.value || 0) / maxVal) * plotH
    return { ...d, x, y, idx }
  })

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
  const areaPath = points.length > 1
    ? `${linePath} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`
    : ''

  const hovered = hoverIdx !== null ? points[hoverIdx] : null

  return (
    <div className="chart-wrap">
      {hovered && (
        <div className="chart-tooltip" role="status">
          {hovered.label}: {valueFormatter(hovered.value, hovered)}
        </div>
      )}
      <svg className="chart-svg" viewBox={`0 0 ${w} ${height}`} role="img" aria-label="Trend line chart">
        {[0.25, 0.5, 0.75, 1].map(f => {
          const y = padTop + plotH * (1 - f)
          return <line key={f} x1={padX} x2={w - padX} y1={y} y2={y} stroke="var(--color-border)" strokeDasharray="3 3" />
        })}
        {areaPath && <path d={areaPath} fill={color} opacity="0.12" />}
        {points.length > 1 && <path d={linePath} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
        {points.map(p => (
          <g
            key={p.label + p.idx}
            tabIndex={0}
            onMouseEnter={() => setHoverIdx(p.idx)}
            onMouseLeave={() => setHoverIdx(null)}
            onFocus={() => setHoverIdx(p.idx)}
            onBlur={() => setHoverIdx(null)}
          >
            <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
            <circle cx={p.x} cy={p.y} r={hoverIdx === p.idx ? 5.5 : 3.8} fill="var(--color-surface)" stroke={color} strokeWidth="2.4" />
            {(data.length <= 8 || p.idx % 2 === 0 || p.idx === data.length - 1) && (
              <text x={p.x} y={height - 6} textAnchor="middle" fill="var(--color-text-muted)" fontSize="10" fontWeight="600">
                {p.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  )
}

export function HistogramChart({ data = [], emptyText }) {
  return (
    <VerticalBarChart
      data={data}
      series={[{ key: 'value', label: 'Tasks', color: 'var(--color-accent)' }]}
      valueFormatter={v => `${v} ${v === 1 ? 'task' : 'tasks'}`}
      height={140}
      emptyText={emptyText}
    />
  )
}

export function HeatmapGridChart({ days = [], emptyText }) {
  const [hovered, setHovered] = useState(null)
  if (!days.length) return <ChartEmpty text={emptyText} />

  return (
    <div className="stack-sm">
      {hovered && (
        <div className="muted" style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600 }}>
          {hovered.date}: {hovered.count} habit(s) completed ({hovered.pct}%)
        </div>
      )}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(14, minmax(0, 1fr))',
          gap: 5,
        }}
        role="group"
        aria-label="28-day habit completion heatmap"
      >
        {days.map(d => {
          const opacity = d.pct === 0 ? 1 : d.pct < 40 ? 0.35 : d.pct < 75 ? 0.68 : 1
          const bg = d.pct === 0 ? 'var(--color-surface-raised)' : 'var(--color-accent)'
          return (
            <button
              key={d.date}
              type="button"
              aria-label={`${d.date}: ${d.pct}% habits done`}
              onMouseEnter={() => setHovered(d)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(d)}
              onBlur={() => setHovered(null)}
              style={{
                height: 22,
                borderRadius: 6,
                border: '1px solid var(--color-border)',
                background: bg,
                opacity,
                padding: 0,
              }}
            />
          )
        })}
      </div>
      <div className="chart-legend">
        <span>Last 28 days</span>
        <span className="chart-legend-item">
          <span className="chart-legend-dot" style={{ background: 'var(--color-surface-raised)', border: '1px solid var(--color-border)' }} />
          <span>0%</span>
        </span>
        <span className="chart-legend-item">
          <span className="chart-legend-dot" style={{ background: 'var(--color-accent)', opacity: 0.45 }} />
          <span>Partial</span>
        </span>
        <span className="chart-legend-item">
          <span className="chart-legend-dot" style={{ background: 'var(--color-accent)' }} />
          <span>100%</span>
        </span>
      </div>
    </div>
  )
}
