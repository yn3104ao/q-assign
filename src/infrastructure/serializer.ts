import type { AnnualRoadmap, AppState, Assignment } from '@/domain/types';

export type SolverStage = 'initializing' | 'loading_packages' | 'annual_solving' | 'monthly_solving' | 'decoding';

export interface SolverInput {
  employeeIds: string[];
  baseCosts: number[];
  maxHours: number[];
  isExternal: number[];
  specialClauseCards: number[];
  extendedMaxHours: number[];
  projectIds: string[];
  requiredHours: number[];
  minCosts: number[];
  maxCosts: number[];
  monthlyDemandForecast: number[];
  monthlyCapacityHours: number[];
}

export interface SolverAssignmentOutput {
  employeeId: string;
  projectId: string;
  hours: number;
}

export interface SolverCardAllocationOutput {
  employeeId: string;
  month: number;
  cardsUsed: number;
}

export interface SolverAnnualDemandOutput {
  month: number;
  forecastHours: number;
  capacityHours: number;
}

export interface SolverOutput {
  assignments: SolverAssignmentOutput[];
  cardAllocations: SolverCardAllocationOutput[];
  annualDemands: SolverAnnualDemandOutput[];
}

export interface OptimizationResult {
  appState: AppState;
  annualRoadmap: AnnualRoadmap;
  /** 解を生成したエンジン。heuristic は簡易ソルバー (フォールバック) 解であることを示す。 */
  engine: 'wasm' | 'heuristic';
}

const monthlyShape = [0.92, 0.96, 1.08, 1.12, 1.02, 1.18, 1.24, 1.16, 1.3, 1.22, 1.1, 1.04];

export const serializeSolverInput = (state: AppState): SolverInput => {
  const annualCapacity = state.employees.reduce((sum, employee) => sum + employee.maxHours, 0);
  const monthlyDemandForecast = monthlyShape.map((ratio) => Math.round((annualCapacity * ratio) / 10) * 10);
  const monthlyCapacityHours = monthlyShape.map(() => annualCapacity);

  return {
    employeeIds: state.employees.map((employee) => employee.id),
    baseCosts: state.employees.map((employee) => employee.baseCost),
    maxHours: state.employees.map((employee) => employee.maxHours),
    isExternal: state.employees.map((employee) => (employee.type === 'external' ? 1 : 0)),
    specialClauseCards: state.employees.map((employee) => employee.specialClauseCards ?? 0),
    extendedMaxHours: state.employees.map((employee) => employee.extendedMaxHours ?? employee.maxHours),
    projectIds: state.projects.map((project) => project.id),
    requiredHours: state.projects.map((project) => project.totalRequiredHours),
    minCosts: state.projects.map((project) => project.minCost),
    maxCosts: state.projects.map((project) => project.maxCost),
    monthlyDemandForecast,
    monthlyCapacityHours,
  };
};

export const deserializeOptimizationResult = (
  state: AppState,
  output: SolverOutput,
  scope: 'full' | 'annual' = 'full',
  engine: 'wasm' | 'heuristic' = 'wasm',
): OptimizationResult => {
  const assignmentsByKey: Record<string, number> = {};
  output.assignments.forEach((assignment) => {
    assignmentsByKey[`${assignment.employeeId}::${assignment.projectId}`] = assignment.hours;
  });

  const currentHoursByKey: Record<string, number> = {};
  state.assignments.forEach((assignment) => {
    currentHoursByKey[`${assignment.employeeId}::${assignment.projectId}`] = assignment.hours;
  });

  const assignments: Assignment[] = [];
  state.employees.forEach((employee) => {
    state.projects.forEach((project) => {
      const key = `${employee.id}::${project.id}`;
      assignments.push({
        employeeId: employee.id,
        projectId: project.id,
        // 年間のみのスコープでは月次アサインを変更せず現状を維持する
        hours: scope === 'annual' ? (currentHoursByKey[key] ?? 0) : (assignmentsByKey[key] ?? 0),
      });
    });
  });

  return {
    appState: {
      employees: JSON.parse(JSON.stringify(state.employees)) as AppState['employees'],
      projects: JSON.parse(JSON.stringify(state.projects)) as AppState['projects'],
      assignments,
    },
    annualRoadmap: {
      demands: output.annualDemands.map((demand) => ({ ...demand })),
      allocations: output.cardAllocations.map((allocation) => ({ ...allocation })),
    },
    engine,
  };
};
