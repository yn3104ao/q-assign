import { useMemo } from 'react'
import { AgGridReact } from 'ag-grid-react'
import {
  AllCommunityModule,
  ModuleRegistry,
  themeQuartz,
  type ColDef,
} from 'ag-grid-community'
import type { AppState } from '@/domain/types'
import { selectAssignmentDiffMatrix, selectDiffSummary } from '@/usecases/store'

ModuleRegistry.registerModules([AllCommunityModule])

const totalColumnId = 'totalDelta'

interface DiffGridRow {
  employeeId: string
  name: string
  [projectId: string]: string | number
}

const formatCurrency = (value: number) => `¥${Math.round(value).toLocaleString()}`

const formatSignedCurrency = (value: number) => {
  if (value > 0) return `+${formatCurrency(value)}`
  if (value < 0) return `-${formatCurrency(Math.abs(value))}`
  return '±¥0'
}

const formatSignedHours = (value: number) => {
  if (value > 0) return `+${value.toLocaleString()}h`
  if (value < 0) return `${value.toLocaleString()}h`
  return '-'
}

const deltaHoursFormatter = (params: { value: number | null | undefined }) => formatSignedHours(Number(params.value ?? 0))

const deltaToneClass = (value: number) => {
  if (value > 0) return 'text-red-500'
  if (value < 0) return 'text-green-500'
  return 'text-muted-foreground'
}

export function DiffGrid({ baseline, current }: { baseline: AppState | null; current: AppState | null }) {
  const diffMatrix = useMemo(() => selectAssignmentDiffMatrix(baseline, current), [baseline, current])
  const diffSummary = useMemo(() => selectDiffSummary(baseline, current), [baseline, current])

  const rowData = useMemo<DiffGridRow[]>(() => {
    return diffMatrix.rows.map(row => {
      const gridRow: DiffGridRow = { employeeId: row.employeeId, name: row.name }
      row.cells.forEach(cell => {
        gridRow[cell.projectId] = cell.deltaHours
      })
      gridRow[totalColumnId] = row.totalDeltaHours
      return gridRow
    })
  }, [diffMatrix])

  const pinnedBottomRowData = useMemo<DiffGridRow[]>(() => {
    const row: DiffGridRow = { employeeId: 'project-total', name: '案件差分合計' }
    diffMatrix.projectTotals.forEach(projectTotal => {
      row[projectTotal.projectId] = projectTotal.deltaHours
    })
    row[totalColumnId] = diffMatrix.grandTotalDeltaHours
    return [row]
  }, [diffMatrix])

  const columnDefs = useMemo<ColDef<DiffGridRow>[]>(() => {
    const cols: ColDef<DiffGridRow>[] = [
      {
        field: 'name',
        headerName: 'メンバー',
        pinned: 'left',
        width: 180,
        cellClass: 'font-medium',
      },
    ]

    diffMatrix.projects.forEach(project => {
      cols.push({
        field: project.id,
        headerName: project.name,
        width: 160,
        valueFormatter: deltaHoursFormatter,
        cellClassRules: {
          'qa-diff-up': params => Number(params.value ?? 0) > 0,
          'qa-diff-down': params => Number(params.value ?? 0) < 0,
        },
      })
    })

    cols.push({
      field: totalColumnId,
      headerName: 'メンバー差分',
      pinned: 'right',
      width: 130,
      valueFormatter: deltaHoursFormatter,
      cellClassRules: {
        'qa-diff-up': params => Number(params.value ?? 0) > 0,
        'qa-diff-down': params => Number(params.value ?? 0) < 0,
      },
    })

    return cols
  }, [diffMatrix])

  if (!baseline || !current) {
    return (
      <div className="rounded-lg border border-border bg-card p-6 text-center shadow-sm">
        <h3 className="text-lg font-medium text-foreground">比較元シナリオがありません</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Scenario A を確定するか、最適化を実行してからシナリオ比較を確認してください。
        </p>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col gap-4">
      <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">シナリオ差分サマリー</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              工数増加は赤、工数減少は緑で表示します。赤は追加投入、緑は削減・バッファ化の確認対象です。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span>Baseline総コスト: <strong>{formatCurrency(diffSummary.baselineTotalCost)}</strong></span>
            <span>Current総コスト: <strong>{formatCurrency(diffSummary.currentTotalCost)}</strong></span>
            <span>
              差分:{' '}
              <strong className={deltaToneClass(diffSummary.deltaCost)}>
                {formatSignedCurrency(diffSummary.deltaCost)}
              </strong>
            </span>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-red-500/40 bg-red-500/20" />
            工数増加（+Nh）
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-green-500/40 bg-green-500/20" />
            工数減少（-Nh）
          </span>
          <span>変更なしは「-」で表示</span>
        </div>
      </section>

      <div className="min-h-[400px] flex-1 overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <AgGridReact<DiffGridRow>
          theme={themeQuartz}
          rowData={rowData}
          columnDefs={columnDefs}
          pinnedBottomRowData={pinnedBottomRowData}
          defaultColDef={{ resizable: true, sortable: true }}
          getRowClass={params => (params.node.rowPinned ? 'qa-project-total-row' : undefined)}
        />
      </div>
    </div>
  )
}
