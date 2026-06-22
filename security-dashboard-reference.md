# Security Dashboard — Dark Theme: Referință tehnică

> Folosește acest fișier ca context pentru Claude Code când construiești un dashboard de cybersecurity cu temă dark, similar cu Fortexa / Cyscale.

---

## 1. Arhitectura generală

Dashboard-ul are 4 componente principale:

```
<App>
├── <Navbar>               — Logo + Tab navigation + Action icons
├── <TopSection>           — Grid 2 coloane
│   ├── <MetricsPanel>     — 4 metric cards cu mini-charts
│   └── <RiskGauge>        — Gauge chart segmentat semicircular
└── <DataTable>            — TanStack Table cu filtrare + progress bars
```

**Stack recomandat:**
- React + TypeScript
- Recharts sau D3.js (grafice complexe)
- TanStack Table v8 (tabel headless)
- Tailwind CSS + CSS custom properties
- React Query sau SWR (server state, polling)
- Vite (SPA) sau Next.js (SSR/auth)

---

## 2. Tema Dark — Variabile CSS

```css
:root {
  /* Suprafețe — 5 nivele de adâncime */
  --bg-root:     #070810;  /* cel mai întunecat, body */
  --bg-page:     #0f1117;  /* fundalul paginii */
  --bg-card:     #1a1b2e;  /* carduri principale */
  --bg-element:  #1e2035;  /* elemente secundare, rows hover off */
  --bg-hover:    #252842;  /* hover state, selected */

  /* Borduri */
  --border:      #2e3155;
  --border-subtle: #1e2035;

  /* Text */
  --text-primary:   #e2e8f0;
  --text-secondary: #9ca3af;
  --text-muted:     #4b5563;

  /* Accente principale */
  --accent-purple:   #7c3aed;
  --accent-purple-l: #a78bfa;  /* light variant — text pe fundal dark */
  --accent-pink:     #ec4899;

  /* Gradient principal (gauge, headings, CTAs) */
  --gradient-main: linear-gradient(135deg, #7c3aed, #ec4899);

  /* Culori semantice — Security Score */
  --score-critical: #ef4444;   /* < 40% */
  --score-warning:  #f59e0b;   /* 40–69% */
  --score-good:     #10b981;   /* ≥ 70% */

  /* Grafice */
  --chart-blue:   #38bdf8;
  --chart-orange: #f97316;
}
```

### Aplicare temă cu Tailwind

```js
// tailwind.config.js
export default {
  theme: {
    extend: {
      colors: {
        surface: {
          root:    '#070810',
          page:    '#0f1117',
          card:    '#1a1b2e',
          element: '#1e2035',
          hover:   '#252842',
        },
        accent: {
          purple:  '#7c3aed',
          'purple-l': '#a78bfa',
          pink:    '#ec4899',
        },
        score: {
          critical: '#ef4444',
          warning:  '#f59e0b',
          good:     '#10b981',
        }
      }
    }
  }
}
```

---

## 3. Layout CSS — Structura principală

```tsx
// Dashboard.tsx
export function Dashboard() {
  return (
    <div className="dashboard">
      <Navbar />
      <main className="main-content">
        <section className="top-section">
          <MetricsPanel />
          <RiskGauge value={70} />
        </section>
        <DataTable data={assets} />
      </main>
    </div>
  )
}
```

```css
.dashboard {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: var(--bg-page);
  color: var(--text-primary);
}

.main-content {
  flex: 1;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Zona de sus: metrici (3fr) + gauge (1fr fix) */
.top-section {
  display: grid;
  grid-template-columns: 1fr 320px;
  gap: 20px;
}

/* Grid 4 carduri cu metrici */
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

/* Responsive — tablet */
@media (max-width: 1024px) {
  .top-section {
    grid-template-columns: 1fr;
  }
  .metrics-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
```

---

## 4. Componenta Navbar

```tsx
// Navbar.tsx
const TABS = ['Dashboard', 'Findings', 'Attack Surface', 'Threats'] as const
type Tab = typeof TABS[number]

interface NavbarProps {
  activeTab: Tab
  onTabChange: (tab: Tab) => void
}

export function Navbar({ activeTab, onTabChange }: NavbarProps) {
  return (
    <nav style={{
      background: 'var(--bg-card)',
      borderBottom: '1px solid var(--border)',
      padding: '0 20px',
      height: '64px',
      display: 'flex',
      alignItems: 'center',
      gap: '16px',
    }}>
      <Logo />

      {/* Tab-uri centrale */}
      <div style={{ flex: 1, display: 'flex', justifyContent: 'center', gap: '4px' }}>
        {TABS.map(tab => (
          <button
            key={tab}
            onClick={() => onTabChange(tab)}
            style={{
              background: tab === activeTab
                ? 'rgba(124, 58, 237, 0.15)'
                : 'transparent',
              border: tab === activeTab
                ? '1px solid rgba(124, 58, 237, 0.35)'
                : '1px solid transparent',
              color: tab === activeTab
                ? 'var(--accent-purple-l)'
                : 'var(--text-muted)',
              padding: '7px 16px',
              borderRadius: '20px',
              fontSize: '13px',
              fontWeight: tab === activeTab ? 600 : 500,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <TabIcon name={tab} />
            {tab}
          </button>
        ))}
      </div>

      {/* Acțiuni dreapta */}
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <IconButton icon="search" />
        <IconButton icon="bell" />
        <UserAvatar />
      </div>
    </nav>
  )
}
```

---

## 5. Metric Card + Mini Charts

### Structura unui card

```tsx
// MetricCard.tsx
interface MetricCardProps {
  icon: React.ReactNode
  iconColor: string        // ex: '#7c3aed'
  value: string            // ex: '125%'
  label: string            // ex: 'Total Threats'
  chartData: number[]
  chartType: 'bar' | 'line' | 'sparkline'
  chartColor: string
}

export function MetricCard({
  icon, iconColor, value, label,
  chartData, chartType, chartColor
}: MetricCardProps) {
  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border)',
      borderRadius: '12px',
      padding: '16px',
      display: 'flex',
      flexDirection: 'column',
      gap: '12px',
    }}>
      {/* Header: icon + valoare */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div style={{
          width: '36px', height: '36px',
          borderRadius: '9px',
          background: `${iconColor}20`,   // 12% opacity
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {icon}
        </div>
        <div>
          <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)' }}>
            {value}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
            {label}
          </div>
        </div>
      </div>

      {/* Mini-chart */}
      {chartType === 'bar'      && <MiniBarChart data={chartData} color={chartColor} />}
      {chartType === 'line'     && <MiniLineChart data={chartData} color={chartColor} />}
      {chartType === 'sparkline' && <MiniSparkline data={chartData} color={chartColor} />}
    </div>
  )
}
```

### Mini Bar Chart — SVG pur

```tsx
// MiniBarChart.tsx
interface MiniBarChartProps {
  data: number[]
  color?: string
  highlightLast?: boolean
  height?: number
}

export function MiniBarChart({
  data,
  color = '#7c3aed',
  highlightLast = false,
  height = 55,
}: MiniBarChartProps) {
  const max = Math.max(...data)
  const barW = 10
  const gap = 13
  const width = data.length * gap

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%' }}>
      {data.map((v, i) => {
        const barH = (v / max) * (height - 5)
        const isHighlight = highlightLast && i === data.length - 1
        return (
          <rect
            key={i}
            x={i * gap} y={height - barH}
            width={barW} height={barH}
            rx={2}
            fill={color}
            opacity={isHighlight ? 1 : 0.55}
          />
        )
      })}
    </svg>
  )
}
```

### Mini Line Chart — SVG pur

```tsx
// MiniLineChart.tsx
export function MiniLineChart({
  data,
  color = '#38bdf8',
  height = 55,
}: { data: number[], color?: string, height?: number }) {
  const max = Math.max(...data)
  const min = Math.min(...data)
  const width = 130
  const stepX = width / (data.length - 1)

  const normalize = (v: number) =>
    height - 4 - ((v - min) / (max - min)) * (height - 8)

  const points = data
    .map((v, i) => `${i * stepX},${normalize(v)}`)
    .join(' ')

  const fillPath = `M 0,${normalize(data[0])} ` +
    data.map((v, i) => `L ${i * stepX},${normalize(v)}`).join(' ') +
    ` L ${width},${height} L 0,${height} Z`

  const gradId = `lg-${color.replace('#', '')}`

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%' }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.4} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={fillPath} fill={`url(#${gradId})`} />
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Dot la ultimul punct */}
      <circle
        cx={(data.length - 1) * stepX}
        cy={normalize(data[data.length - 1])}
        r={3.5}
        fill={color}
      />
    </svg>
  )
}
```

---

## 6. Gauge Chart Segmentat

Gauge-ul este compus din **N dreptunghiuri SVG** poziționate pe un arc de 180°.
Fiecare dreptunghi este rotit radial față de centrul arcului.

```tsx
// GaugeChart.tsx
interface GaugeProps {
  value: number          // 0–100
  numSegments?: number   // default 22
}

export function GaugeChart({ value, numSegments = 22 }: GaugeProps) {
  const CX = 110, CY = 100, R = 72
  const SEG_W = 9, SEG_H = 24
  const filled = Math.round((value / 100) * numSegments)

  const segments = Array.from({ length: numSegments }, (_, i) => {
    // Unghi pentru segmentul i (de la stânga 180° la dreapta 0°)
    const deg = 180 - (i / numSegments) * 180 - (90 / numSegments)
    const rad = (deg * Math.PI) / 180

    // Poziția centrului segmentului pe arc
    const x = CX + R * Math.cos(rad)
    const y = CY - R * Math.sin(rad)

    // Rotim segmentul radial față de centru
    const rot = 90 - deg

    // Gradient de culoare purple → pink pe segmentele umplute
    const t = i / (numSegments - 1)
    const hue = Math.round(285 - t * 55)
    const lightness = Math.round(55 + t * 10)
    const fill = i < filled
      ? `hsl(${hue}, 78%, ${lightness}%)`
      : 'var(--bg-element)'

    return (
      <rect
        key={i}
        x={-SEG_W / 2} y={-SEG_H / 2}
        width={SEG_W} height={SEG_H}
        rx={2.5}
        fill={fill}
        transform={`translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${rot.toFixed(1)})`}
      />
    )
  })

  const scoreColor =
    value < 40 ? 'var(--score-critical)' :
    value < 70 ? 'var(--score-warning)'  :
                 'var(--score-good)'

  return (
    <svg viewBox="0 0 220 115" style={{ width: '100%' }}>
      {segments}

      <text x={CX} y={CY - 10}
        textAnchor="middle" fill="var(--text-secondary)" fontSize={10}>
        Score
      </text>
      <text x={CX} y={CY + 22}
        textAnchor="middle" fill={scoreColor}
        fontSize={30} fontWeight={700}>
        {value}%
      </text>

      <text x={14}   y={113} fill="var(--text-muted)" fontSize={9}>0</text>
      <text x={206}  y={113} fill="var(--text-muted)" fontSize={9}
        textAnchor="end">100</text>
    </svg>
  )
}
```

### Animație la mount (Framer Motion)

```tsx
import { animate, useMotionValue } from 'framer-motion'

function AnimatedGauge({ targetValue }: { targetValue: number }) {
  const [displayValue, setDisplayValue] = useState(0)

  useEffect(() => {
    const controls = animate(0, targetValue, {
      duration: 1.2,
      ease: 'easeOut',
      onUpdate: v => setDisplayValue(Math.round(v))
    })
    return controls.stop
  }, [targetValue])

  return <GaugeChart value={displayValue} />
}
```

---

## 7. Data Table cu TanStack Table v8

### Tipuri de date

```ts
// types.ts
export interface AssetRow {
  id: string
  name: string
  type: string          // 'Compute | VM', 'Compute | Function'
  connector: string
  connectorType: 'GCP' | 'AWS' | 'Azure' | 'Sandbox'
  workload: string
  workloadType: string
  securityScore: number // 0–100
  date: string          // 'Apr 12, 2025'
  permissions: string[] // ['aws', 'gcp', 'slack']
}
```

### Setup TanStack Table

```tsx
// DataTable.tsx
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  ColumnDef,
  flexRender,
} from '@tanstack/react-table'

const columns: ColumnDef<AssetRow>[] = [
  {
    id: 'select',
    header: ({ table }) => (
      <Checkbox
        checked={table.getIsAllRowsSelected()}
        onChange={table.getToggleAllRowsSelectedHandler()}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onChange={row.getToggleSelectedHandler()}
      />
    ),
  },
  {
    accessorKey: 'name',
    header: 'Name',
    cell: ({ row }) => (
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <AssetIcon name={row.original.name} />
        <div>
          <div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
            {row.original.name}
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
            {row.original.type}
          </div>
        </div>
      </div>
    ),
  },
  {
    accessorKey: 'connector',
    header: 'Connector',
  },
  {
    accessorKey: 'workload',
    header: 'Workload',
  },
  {
    accessorKey: 'securityScore',
    header: 'Security Score',
    cell: ({ getValue }) => {
      const score = getValue<number>()
      return <ScoreBar value={score} />
    },
    sortingFn: 'basic',
  },
  {
    accessorKey: 'date',
    header: 'Date',
  },
  {
    accessorKey: 'permissions',
    header: 'Permissions',
    cell: ({ getValue }) => (
      <PermissionBadges permissions={getValue<string[]>()} />
    ),
  },
  {
    id: 'actions',
    header: 'Action',
    cell: ({ row }) => (
      <RowActions onEdit={() => handleEdit(row.original)}
                  onDelete={() => handleDelete(row.original.id)} />
    ),
  },
]

export function DataTable({ data }: { data: AssetRow[] }) {
  const [globalFilter, setGlobalFilter] = useState('')
  const [sorting, setSorting] = useState([])
  const [rowSelection, setRowSelection] = useState({})

  const table = useReactTable({
    data,
    columns,
    state: { globalFilter, sorting, rowSelection },
    onGlobalFilterChange: setGlobalFilter,
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border)',
      borderRadius: '12px',
      overflow: 'hidden',
    }}>
      {/* Header tabel cu search */}
      <div style={{
        padding: '16px 20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid var(--border)',
      }}>
        <h3 style={{ margin: 0, color: 'var(--text-primary)' }}>
          Attack Surface Overview
        </h3>
        <SearchInput value={globalFilter} onChange={setGlobalFilter} />
      </div>

      {/* Tabel */}
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          {table.getHeaderGroups().map(hg => (
            <tr key={hg.id} style={{ background: 'var(--bg-element)' }}>
              {hg.headers.map(header => (
                <th key={header.id}
                  onClick={header.column.getToggleSortingHandler()}
                  style={{
                    padding: '10px 12px',
                    textAlign: 'left',
                    fontSize: '11px',
                    fontWeight: 600,
                    color: 'var(--text-muted)',
                    cursor: header.column.getCanSort() ? 'pointer' : 'default',
                    whiteSpace: 'nowrap',
                    userSelect: 'none',
                  }}
                >
                  {flexRender(header.column.columnDef.header, header.getContext())}
                  {header.column.getIsSorted() === 'asc'  && ' ↑'}
                  {header.column.getIsSorted() === 'desc' && ' ↓'}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row, idx) => (
            <tr key={row.id}
              style={{
                borderTop: '1px solid var(--border-subtle)',
                background: idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)',
                transition: 'background 0.1s',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-hover)')}
              onMouseLeave={e => (e.currentTarget.style.background = '')}
            >
              {row.getVisibleCells().map(cell => (
                <td key={cell.id}
                  style={{
                    padding: '10px 12px',
                    fontSize: '13px',
                    color: 'var(--text-secondary)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
```

---

## 8. Progress Bar — Security Score

### Varianta simplă (smooth)

```tsx
// ScoreBar.tsx
function getScoreColor(value: number): string {
  if (value < 40) return 'var(--score-critical)'
  if (value < 70) return 'var(--score-warning)'
  return 'var(--score-good)'
}

export function ScoreBar({ value }: { value: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <div style={{
        flex: 1,
        height: '7px',
        borderRadius: '4px',
        background: 'var(--bg-element)',
        overflow: 'hidden',
      }}>
        <div style={{
          width: `${value}%`,
          height: '100%',
          borderRadius: '4px',
          background: getScoreColor(value),
          transition: 'width 0.4s ease',
        }} />
      </div>
      <span style={{
        fontSize: '11px',
        color: 'var(--text-secondary)',
        minWidth: '30px',
      }}>
        {value}%
      </span>
    </div>
  )
}
```

### Varianta segmentată (Fortexa style)

```tsx
export function SegmentedScoreBar({
  value,
  segments = 12,
}: { value: number, segments?: number }) {
  const filled = Math.round((value / 100) * segments)
  const color = getScoreColor(value)

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <svg
        viewBox={`0 0 ${segments * 10} 8`}
        style={{ flex: 1, height: '8px' }}
      >
        {Array.from({ length: segments }, (_, i) => (
          <rect
            key={i}
            x={i * 10} y={0}
            width={8} height={8}
            rx={2}
            fill={i < filled ? color : 'var(--bg-element)'}
          />
        ))}
      </svg>
      <span style={{ fontSize: '11px', color: 'var(--text-secondary)', minWidth: '30px' }}>
        {value}%
      </span>
    </div>
  )
}
```

### Varianta CSS pură (repeating-gradient)

```css
.score-fill--segmented {
  /* Creează efect de "dinți" cu gap-uri transparente */
  background: repeating-linear-gradient(
    90deg,
    var(--color)  0px,
    var(--color)  8px,
    transparent   8px,
    transparent  10px
  );
  height: 7px;
  border-radius: 4px;
}
```

---

## 9. Ambient Glow Effect (fundal)

Efectul de lumină colorată din fundal se face cu `radial-gradient` + `position: absolute`:

```tsx
// CardWithGlow.tsx
export function CardWithGlow({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      background: 'var(--bg-card)',
      borderRadius: '16px',
      padding: '40px',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Purple glow — colț dreapta sus */}
      <div style={{
        position: 'absolute',
        top: '-80px', right: '-60px',
        width: '400px', height: '400px',
        background: 'radial-gradient(ellipse, rgba(124,58,237,0.22) 0%, transparent 65%)',
        pointerEvents: 'none',
      }} />

      {/* Pink glow — centru jos */}
      <div style={{
        position: 'absolute',
        bottom: '-60px', left: '25%',
        width: '300px', height: '300px',
        background: 'radial-gradient(ellipse, rgba(236,72,153,0.14) 0%, transparent 65%)',
        pointerEvents: 'none',
      }} />

      {/* Conținut card, deasupra glow-urilor */}
      <div style={{ position: 'relative', zIndex: 1 }}>
        {children}
      </div>
    </div>
  )
}
```

---

## 10. Sfaturi importante

### Performance
- **Virtualizare tabel:** Dacă > 200 rânduri → `@tanstack/react-virtual`
- **Mini-charts:** SVG pur e mai rapid decât Recharts pentru charts mici. Recharts pentru charts mari/interactive.
- **Polling date:** React Query `{ refetchInterval: 30_000 }` pentru date securitate în timp real.

### Skeleton Loading
```tsx
function SkeletonCard() {
  return (
    <div style={{
      background: 'var(--bg-card)',
      borderRadius: '12px',
      padding: '16px',
      overflow: 'hidden',
      position: 'relative',
    }}>
      <div style={{
        background: 'linear-gradient(90deg, var(--bg-element) 25%, var(--bg-hover) 50%, var(--bg-element) 75%)',
        backgroundSize: '200% 100%',
        animation: 'shimmer 1.5s infinite',
        borderRadius: '8px',
        height: '20px',
        marginBottom: '8px',
      }} />
      {/* @keyframes shimmer { 0% { background-position: -200% 0 } 100% { background-position: 200% 0 } } */}
    </div>
  )
}
```

### Tab activ — pattern recomandat
```tsx
// Evită clasname-uri complexe, folosește style obiect condiționat
const tabStyle = (isActive: boolean) => ({
  background: isActive ? 'rgba(124, 58, 237, 0.15)' : 'transparent',
  border: `1px solid ${isActive ? 'rgba(124, 58, 237, 0.35)' : 'transparent'}`,
  color: isActive ? '#a78bfa' : '#4b5563',
  padding: '7px 16px',
  borderRadius: '20px',
  fontWeight: isActive ? 600 : 500,
  cursor: 'pointer',
  transition: 'all 0.15s ease',
})
```

### Gradient text (titluri)
```css
.gradient-text {
  background: linear-gradient(130deg, #a78bfa 0%, #f472b6 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}
```

### Card border hover
```tsx
// Bordura subtilă care se luminează la hover
const [hovered, setHovered] = useState(false)
<div
  onMouseEnter={() => setHovered(true)}
  onMouseLeave={() => setHovered(false)}
  style={{
    border: `1px solid ${hovered ? 'rgba(124,58,237,0.4)' : 'var(--border)'}`,
    transition: 'border-color 0.2s ease',
  }}
/>
```

---

## Structura de fișiere recomandată

```
src/
├── components/
│   ├── layout/
│   │   ├── Navbar.tsx
│   │   └── Dashboard.tsx
│   ├── charts/
│   │   ├── MiniBarChart.tsx
│   │   ├── MiniLineChart.tsx
│   │   ├── MiniSparkline.tsx
│   │   └── GaugeChart.tsx
│   ├── metrics/
│   │   ├── MetricCard.tsx
│   │   └── MetricsPanel.tsx
│   ├── table/
│   │   ├── DataTable.tsx
│   │   ├── ScoreBar.tsx
│   │   ├── SegmentedScoreBar.tsx
│   │   └── RowActions.tsx
│   └── ui/
│       ├── IconButton.tsx
│       ├── SearchInput.tsx
│       └── CardWithGlow.tsx
├── types/
│   └── index.ts
├── hooks/
│   ├── useAssets.ts      ← React Query fetch
│   └── useRiskScore.ts
└── styles/
    └── tokens.css        ← CSS custom properties
```
