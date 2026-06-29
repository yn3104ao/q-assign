import { useMemo } from 'react'
import { AgGridReact } from 'ag-grid-react'
import {
  AllCommunityModule,
  ModuleRegistry,
  themeQuartz,
  type ColDef,
  type CellValueChangedEvent,
} from 'ag-grid-community'
import type { AppState } from '@/domain/types'
import { useAssignmentStore } from '@/usecases/store'

ModuleRegistry.registerModules([AllCommunityModule])

const empTotal = (d: AppState, empId: string) =>
  d.assignments.filter((a) => a.employeeId === empId).reduce((s, a) => s + a.hours, 0)

interface MatrixRow {
  employeeId: string
  name: string
  [projectId: string]: string | number
}

const hoursFormatter = (params: { value: number | null | undefined }) =>
  params.value ? `${params.value}h` : '-'

interface MatrixGridProps {
  data: AppState
  editable: boolean
}

export function MatrixGrid({ data, editable }: MatrixGridProps) {
  const updateAssignment = useAssignmentStore((s) => s.updateAssignment)

  const rowData = useMemo<MatrixRow[]>(() => {
    return data.employees.map((emp) => {
      const row: MatrixRow = { employeeId: emp.id, name: emp.name }
      for (const prj of data.projects) {
        const a = data.assignments.find(
          (x) => x.employeeId === emp.id && x.projectId === prj.id
        )
        row[prj.id] = a ? a.hours : 0
      }
      return row
    })
  }, [data])

  const columnDefs = useMemo<ColDef<MatrixRow>[]>(() => {
    const cols: ColDef<MatrixRow>[] = [
      {
        field: 'name',
        headerName: 'メンバー',
        pinned: 'left',
        width: 180,
        editable: false,
        cellClassRules: {
          'qa-over-cap': (p) => {
            const emp = data.employees.find((e) => e.id === p.data?.employeeId)
            return !!emp && empTotal(data, emp.id) > emp.maxHours
          },
        },
      },
    ]
    for (const prj of data.projects) {
      cols.push({
        field: prj.id,
        headerName: prj.name,
        editable,
        width: 160,
        valueFormatter: hoursFormatter,
        valueParser: (p) => Math.max(0, Math.round(Number(p.newValue) / 10) * 10),
      })
    }
    return cols
  }, [data, editable])

  const onCellValueChanged = (e: CellValueChangedEvent<MatrixRow>) => {
    const projectId = e.colDef.field
    if (!projectId || projectId === 'name') return
    updateAssignment(e.data.employeeId, projectId, Number(e.newValue))
  }

  return (
    <div className="h-full w-full">
      <AgGridReact<MatrixRow>
        theme={themeQuartz}
        rowData={rowData}
        columnDefs={columnDefs}
        onCellValueChanged={onCellValueChanged}
        defaultColDef={{ resizable: true, sortable: true }}
      />
    </div>
  )
}
