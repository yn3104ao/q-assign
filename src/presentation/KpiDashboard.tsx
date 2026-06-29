import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { ReactNode } from 'react'
import type { Formatter, NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent'
import type { AppState } from '@/domain/types'
import {
  selectAIConfidenceScore,
  selectAlerts,
  selectMemberUtilization,
  selectProjectCosts,
  selectResourceRatio,
  selectTotalAssignedHours,
  selectTotalCost,
} from '@/usecases/store'

const resourceColors: Record<'internal' | 'external', string> = {
  internal: '#2563eb',
  external: '#f97316',
}

const chartTextColor = '#94a3b8'
const assignedColor = '#22c55e'
const maxHoursColor = '#64748b'
const costColor = '#8b5cf6'

const formatCurrency = (value: number) => `¥${Math.round(value).toLocaleString()}`
const formatShortCurrency = (value: number) => `¥${Math.round(value / 10000).toLocaleString()}万`
const formatHours = (value: number) => `${value.toLocaleString()}h`

const toNumericValue = (value: ValueType | undefined) => {
  if (Array.isArray(value)) return Number(value[0] ?? 0)
  return Number(value ?? 0)
}

const currencyTooltipFormatter: Formatter<ValueType, NameType> = (value, name) => [
  formatCurrency(toNumericValue(value)),
  String(name ?? ''),
]

const hoursTooltipFormatter: Formatter<ValueType, NameType> = (value, name) => [
  formatHours(toNumericValue(value)),
  String(name ?? ''),
]

const tooltipStyle = {
  backgroundColor: 'hsl(var(--card))',
  borderColor: 'hsl(var(--border))',
  color: 'hsl(var(--foreground))',
}

function KpiCard({ label, value, subLabel }: { label: string; value: string; subLabel: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-foreground">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{subLabel}</p>
    </div>
  )
}

function ChartCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  )
}

export function KpiDashboard({ data }: { data: AppState }) {
  const totalCost = selectTotalCost(data)
  const confidenceScore = selectAIConfidenceScore(data)
  const alerts = selectAlerts(data)
  const totalAssignedHours = selectTotalAssignedHours(data)
  const resourceRatio = selectResourceRatio(data)
  const projectCosts = selectProjectCosts(data)
  const memberUtilization = selectMemberUtilization(data)

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="総アサインコスト" value={formatCurrency(totalCost)} subLabel="外注は単価1.5倍で換算" />
        <KpiCard label="AI自信度スコア" value={`${confidenceScore}%`} subLabel="制約遵守とコスト効率の合成値" />
        <KpiCard label="アラート件数" value={`${alerts.length}件`} subLabel="制約違反・確認事項の合計" />
        <KpiCard label="リソース総工数" value={formatHours(totalAssignedHours)} subLabel="全案件への割当工数" />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="リソース比率（自社 vs 外注）" description="メンバー種別ごとの総アサイン工数を比較します。">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={resourceRatio}
                  dataKey="hours"
                  nameKey="name"
                  innerRadius={58}
                  outerRadius={88}
                  paddingAngle={3}
                  label={({ name, value }) => `${name}: ${formatHours(Number(value ?? 0))}`}
                >
                  {resourceRatio.map(item => (
                    <Cell key={item.type} fill={resourceColors[item.type]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={hoursTooltipFormatter} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="案件別コスト" description="各案件に割り当てられたメンバー工数からコストを集計します。">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projectCosts} margin={{ top: 8, right: 16, bottom: 42, left: 16 }}>
                <XAxis
                  dataKey="name"
                  angle={-20}
                  height={64}
                  interval={0}
                  textAnchor="end"
                  tick={{ fill: chartTextColor, fontSize: 11 }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: chartTextColor, fontSize: 11 }}
                  tickFormatter={(value: string | number) => formatShortCurrency(Number(value))}
                  tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} formatter={currencyTooltipFormatter} />
                <Legend />
                <Bar dataKey="cost" name="コスト" fill={costColor} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <ChartCard title="メンバー別稼働状況" description="実アサイン工数と通常稼働上限を並べて、上限超過を確認します。">
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={memberUtilization} margin={{ top: 8, right: 16, bottom: 42, left: 16 }}>
              <XAxis
                dataKey="name"
                angle={-20}
                height={64}
                interval={0}
                textAnchor="end"
                tick={{ fill: chartTextColor, fontSize: 11 }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: chartTextColor, fontSize: 11 }}
                tickFormatter={(value: string | number) => formatHours(Number(value))}
                tickLine={false}
              />
              <Tooltip contentStyle={tooltipStyle} formatter={hoursTooltipFormatter} />
              <Legend />
              <Bar dataKey="assignedHours" name="アサイン工数" fill={assignedColor} radius={[4, 4, 0, 0]} />
              <Bar dataKey="maxHours" name="通常上限" fill={maxHoursColor} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  )
}
