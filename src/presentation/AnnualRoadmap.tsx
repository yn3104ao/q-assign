import {
  Bar,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CalendarRange, Loader2, Play } from 'lucide-react'
import type { Formatter, NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent'
import type { AnnualRoadmap as AnnualRoadmapData, Employee } from '@/domain/types'
import { Button } from '@/components/ui/button'
import {
  selectAnnualDemandSeries,
  selectCardUsageByMember,
  useAssignmentStore,
} from '@/usecases/store'

const chartTextColor = '#94a3b8'
const demandColor = '#2563eb'
const capacityColor = '#f97316'

const formatHours = (value: number) => `${value.toLocaleString()}h`
const formatCards = (value: number) => `${value}/5枚`

const toNumericValue = (value: ValueType | undefined) => {
  if (Array.isArray(value)) return Number(value[0] ?? 0)
  return Number(value ?? 0)
}

const hoursTooltipFormatter: Formatter<ValueType, NameType> = (value, name) => [
  formatHours(toNumericValue(value)),
  String(name ?? ''),
]

const tooltipStyle = {
  backgroundColor: 'hsl(var(--card))',
  borderColor: 'hsl(var(--border))',
  color: 'hsl(var(--foreground))',
}

export function AnnualRoadmap({
  roadmap,
  employees,
}: {
  roadmap: AnnualRoadmapData | null
  employees: Employee[]
}) {
  const runAnnualOptimization = useAssignmentStore(state => state.runAnnualOptimization)
  const isSolving = useAssignmentStore(state => state.isSolving)
  const demandSeries = selectAnnualDemandSeries(roadmap)
  const cardUsageRows = selectCardUsageByMember(roadmap, employees)
  const overCapacityMonths = demandSeries.filter(item => item.shortageHours > 0).length

  if (!roadmap) {
    return (
      <div className="h-full rounded-lg border border-border bg-card p-6 shadow-sm">
        <div className="flex h-full min-h-[400px] flex-col items-center justify-center text-center">
          <CalendarRange className="mb-4 h-12 w-12 text-muted-foreground/60" />
          <h3 className="text-lg font-medium">年間ロードマップデータがありません</h3>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            初期データをロードすると、12ヶ月の需要予測と特別条項カード配分を確認できます。
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col gap-4">
      <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Annual / 超大域</p>
            <h2 className="mt-1 text-lg font-semibold text-foreground">年間ロードマップ</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              年間需要の山と特別条項カード配分を先に検証し、月次アサイン調整へ渡す稼働上限の前提を確認します。
            </p>
          </div>
          <div className="flex flex-col gap-2 md:items-end">
            <Button
              className="gap-2"
              disabled={isSolving}
              onClick={() => { void runAnnualOptimization() }}
            >
              {isSolving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4 fill-current" />
              )}
              超大域最適化を実行
            </Button>
            <p className="text-xs text-muted-foreground">
              WebWorker 上の Pyodide (WASM) で年間カード配分の QUBO を解きます。
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(360px,0.65fr)]">
        <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground">12ヶ月需要予測 vs 通常供給上限</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                青い棒が需要予測、オレンジの線が通常稼働上限です。
              </p>
            </div>
            <div className="rounded-md border border-border bg-muted/40 px-3 py-2 text-right">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">上限超過月</p>
              <p className="text-lg font-semibold text-red-500">{overCapacityMonths}ヶ月</p>
            </div>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={demandSeries} margin={{ top: 8, right: 16, bottom: 24, left: 16 }}>
                <XAxis dataKey="monthLabel" tick={{ fill: chartTextColor, fontSize: 11 }} tickLine={false} />
                <YAxis
                  tick={{ fill: chartTextColor, fontSize: 11 }}
                  tickFormatter={(value: string | number) => formatHours(Number(value))}
                  tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} formatter={hoursTooltipFormatter} />
                <Legend />
                <Bar dataKey="forecastHours" name="需要予測" fill={demandColor} radius={[4, 4, 0, 0]} />
                <Line
                  type="monotone"
                  dataKey="capacityHours"
                  name="通常供給上限"
                  stroke={capacityColor}
                  strokeWidth={3}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-foreground">特別条項カード使用サマリー</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            年間5枚までの使用状況をメンバー別に集計します。
          </p>
          <div className="mt-4 space-y-2">
            {cardUsageRows.map(row => (
              <div
                key={row.employeeId}
                className={`rounded-md border p-3 ${
                  row.isOverAnnualLimit
                    ? 'border-red-500/50 bg-red-500/10'
                    : row.isAtAnnualLimit
                      ? 'border-amber-500/50 bg-amber-500/10'
                      : row.totalCards >= row.personalLimit && row.personalLimit > 0
                        ? 'border-blue-500/40 bg-blue-500/10'
                        : 'border-border bg-muted/20'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{row.name}</p>
                    <p className="text-xs text-muted-foreground">
                      保有枠 {row.personalLimit}枚 / 法定上限5枚
                    </p>
                  </div>
                  <p className={`text-base font-semibold ${row.isAtAnnualLimit || row.isOverAnnualLimit ? 'text-amber-500' : 'text-foreground'}`}>
                    {formatCards(row.totalCards)}
                  </p>
                </div>
                <div className="mt-3 grid grid-cols-12 gap-1">
                  {row.monthlyUsage.map(item => (
                    <div
                      key={`${row.employeeId}-${item.month}`}
                      className={`rounded px-1 py-1 text-center text-[10px] ${
                        item.cardsUsed > 0 ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground'
                      }`}
                      title={`${item.month}月: ${item.cardsUsed}枚`}
                    >
                      {item.cardsUsed > 0 ? item.cardsUsed : '-'}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="border-b border-border px-4 py-3">
          <h3 className="text-sm font-semibold text-foreground">月別カード割当タイムライン</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            セル内の数値は、その月に使用するカード枚数です。空欄は未使用を表します。
          </p>
        </div>
        <div className="overflow-auto">
          <table className="w-full min-w-[920px] text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="sticky left-0 bg-muted/50 px-4 py-2 text-left font-medium">メンバー</th>
                {Array.from({ length: 12 }, (_, index) => (
                  <th key={index + 1} className="px-2 py-2 text-center font-medium">{index + 1}月</th>
                ))}
                <th className="px-4 py-2 text-right font-medium">年間合計</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {cardUsageRows.map(row => (
                <tr key={row.employeeId} className={row.isAtAnnualLimit || row.isOverAnnualLimit ? 'bg-amber-500/10' : undefined}>
                  <td className="sticky left-0 bg-card px-4 py-2 font-medium text-foreground">{row.name}</td>
                  {row.monthlyUsage.map(item => (
                    <td key={`${row.employeeId}-table-${item.month}`} className="px-2 py-2 text-center">
                      <span className={item.cardsUsed > 0 ? 'font-semibold text-primary' : 'text-muted-foreground'}>
                        {item.cardsUsed > 0 ? `${item.cardsUsed}枚` : '-'}
                      </span>
                    </td>
                  ))}
                  <td className="px-4 py-2 text-right font-semibold">{formatCards(row.totalCards)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
