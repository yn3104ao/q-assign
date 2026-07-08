import { create } from 'zustand';
import type { AnnualRoadmap, AppState, Employee, Project } from '@/domain/types';
import {
  runOptimization,
  type SolverEngine,
  type SolverScope,
  type SolverStage,
} from '@/infrastructure/optimizationClient';
import { generateAnnualRoadmap, generateMockData } from './mockData';

interface StoreState {
  baselineData: AppState | null; // 確定前 (Scenario A)
  currentData: AppState | null;  // 現在 / 最適化後 (Scenario B)
  annualRoadmap: AnnualRoadmap | null; // 年間ロードマップ (超大域)
  isSolving: boolean;             // 最適化実行中フラグ
  solvingStage: SolverStage | null;   // 最適化の進行フェーズ
  solvingMessage: string | null;      // 進行フェーズの説明文
  error: string | null;
  /** 直近の解を生成したエンジン。heuristic の場合はUIで簡易ソルバー解であることを明示する。 */
  lastSolverEngine: SolverEngine | null;
  /** WASM ソルバーが失敗したスコープ。フォールバック実行の対象を保持する。null なら失敗なし。 */
  failedScope: SolverScope | null;

  // アクション
  loadMockData: () => void;
  updateAssignment: (employeeId: string, projectId: string, hours: number) => void;
  commitToBaseline: () => void;
  restoreFromBaseline: () => void;
  solveOptimization: () => Promise<void>;
  runAnnualOptimization: () => Promise<void>;
  /** WASM 失敗後にユーザーが明示的に選択したときだけ実行する簡易ソルバーフォールバック。 */
  solveWithHeuristicFallback: () => Promise<void>;
  resetStore: () => void;
}

export const useAssignmentStore = create<StoreState>((set, get) => {
  // 最適化実行の共通フロー。scope と engine の組み合わせで WASM / 簡易ソルバーを切り替える。
  const executeOptimization = async (scope: SolverScope, engine: SolverEngine) => {
    const { currentData } = get();
    if (!currentData) return;

    set({
      isSolving: true,
      solvingStage: 'initializing',
      solvingMessage: engine === 'heuristic' ? '簡易ソルバーで最適化を開始しています。' : '最適化ジョブを開始しています。',
      error: null,
      failedScope: null,
    });

    // 月次アサインを更新するスコープでは、確定前(Baseline)が未設定なら現在データで保存しておく
    if (scope === 'full') {
      set((state) => {
        if (!state.baselineData) {
          return { baselineData: JSON.parse(JSON.stringify(state.currentData)) };
        }
        return {};
      });
    }

    try {
      const optimized = await runOptimization(
        currentData,
        (stage, message) => {
          set({ solvingStage: stage, solvingMessage: message });
        },
        scope,
        engine,
      );
      set({
        ...(scope === 'full' ? { currentData: optimized.appState } : {}),
        annualRoadmap: optimized.annualRoadmap,
        isSolving: false,
        solvingStage: null,
        solvingMessage: null,
        lastSolverEngine: optimized.engine,
        failedScope: null,
      });
    } catch (e) {
      // サイレントフォールバックはせず、失敗を明示して停止する。
      // ユーザーが明示的に選択した場合のみ solveWithHeuristicFallback() で簡易ソルバーを実行できる。
      set({
        isSolving: false,
        solvingStage: null,
        solvingMessage: null,
        error: e instanceof Error ? e.message : '最適化の実行中にエラーが発生しました。',
        // 簡易ソルバー自体の失敗時は再フォールバック先がないため failedScope を残さない
        failedScope: engine === 'wasm' ? scope : null,
      });
    }
  };

  return {
    baselineData: null,
    currentData: null,
    annualRoadmap: null,
    isSolving: false,
    solvingStage: null,
    solvingMessage: null,
    error: null,
    lastSolverEngine: null,
    failedScope: null,

    // 初期モックデータの読み込み
    loadMockData: () => {
      const data = generateMockData();
      set({
        baselineData: JSON.parse(JSON.stringify(data)),
        currentData: JSON.parse(JSON.stringify(data)),
        annualRoadmap: generateAnnualRoadmap(data),
        error: null,
        lastSolverEngine: null,
        failedScope: null,
      });
    },

    // アサイン時間の更新
    updateAssignment: (employeeId: string, projectId: string, hours: number) => {
      const { currentData } = get();
      if (!currentData) return;

      // 10時間単位でスロット調整をするためのクランプ (0以上の10の倍数)
      const clampedHours = Math.max(0, Math.round(hours / 10) * 10);

      const updatedAssignments = currentData.assignments.map((assignment) => {
        if (assignment.employeeId === employeeId && assignment.projectId === projectId) {
          return { ...assignment, hours: clampedHours };
        }
        return assignment;
      });

      set({
        currentData: {
          ...currentData,
          assignments: updatedAssignments,
        },
      });
    },

    // 現在のデータを確定前として保存 (Scenario Aへ反映)
    commitToBaseline: () => {
      const { currentData } = get();
      if (!currentData) return;
      set({
        baselineData: JSON.parse(JSON.stringify(currentData)),
      });
    },

    // 確定前データから復元
    restoreFromBaseline: () => {
      const { baselineData } = get();
      if (!baselineData) return;
      set({
        currentData: JSON.parse(JSON.stringify(baselineData)),
      });
    },

    // 最適化の実行 (WebWorker + Pyodide による QUBO アニーリング)
    solveOptimization: async () => {
      await executeOptimization('full', 'wasm');
    },

    // 超大域（年間カード）最適化のみを WebWorker + Pyodide で実行する
    runAnnualOptimization: async () => {
      await executeOptimization('annual', 'wasm');
    },

    // WASM 失敗後にユーザーが明示的に選択したときだけ、TS 簡易ソルバーで同じスコープを再実行する
    solveWithHeuristicFallback: async () => {
      const { failedScope } = get();
      if (!failedScope) return;
      await executeOptimization(failedScope, 'heuristic');
    },

    // ストアのリセット
    resetStore: () => {
      set({
        baselineData: null,
        currentData: null,
        annualRoadmap: null,
        isSolving: false,
        solvingStage: null,
        solvingMessage: null,
        error: null,
        lastSolverEngine: null,
        failedScope: null,
      });
    },
  };
});

// ==========================================
// ビジネスロジック・セレクタ (Zustand Selector)
// ==========================================

/**
 * 特定のデータ状態における総アサインコストを算出する (単位: 円)
 * 外注は基本単価の1.5倍で計算される。
 */
export const selectTotalCost = (data: AppState | null): number => {
  if (!data) return 0;

  return data.assignments.reduce((sum, a) => {
    const emp = data.employees.find(e => e.id === a.employeeId);
    if (!emp) return sum;

    const costPerHour = getCostPerHour(emp);
    return sum + (a.hours * costPerHour);
  }, 0);
};

const getCostPerHour = (employee: Employee): number => {
  const rate = employee.type === 'external' ? 1.5 : 1.0;
  return (employee.baseCost * rate) / 160;
};


export interface AssignmentDiffCell {
  projectId: string;
  baselineHours: number;
  currentHours: number;
  deltaHours: number;
  deltaCost: number;
}

export interface AssignmentDiffRow {
  employeeId: string;
  name: string;
  cells: AssignmentDiffCell[];
  totalBaselineHours: number;
  totalCurrentHours: number;
  totalDeltaHours: number;
  totalDeltaCost: number;
}

export interface AssignmentDiffProjectTotal {
  projectId: string;
  name: string;
  baselineHours: number;
  currentHours: number;
  deltaHours: number;
  deltaCost: number;
}

export interface AssignmentDiffMatrix {
  employees: Employee[];
  projects: Project[];
  rows: AssignmentDiffRow[];
  projectTotals: AssignmentDiffProjectTotal[];
  grandTotalBaselineHours: number;
  grandTotalCurrentHours: number;
  grandTotalDeltaHours: number;
  grandTotalDeltaCost: number;
}

export interface DiffSummary {
  baselineTotalCost: number;
  currentTotalCost: number;
  deltaCost: number;
}

const emptyAssignmentDiffMatrix = (): AssignmentDiffMatrix => ({
  employees: [],
  projects: [],
  rows: [],
  projectTotals: [],
  grandTotalBaselineHours: 0,
  grandTotalCurrentHours: 0,
  grandTotalDeltaHours: 0,
  grandTotalDeltaCost: 0,
});

const getAssignmentHours = (data: AppState, employeeId: string, projectId: string) => {
  const assignment = data.assignments.find(a => a.employeeId === employeeId && a.projectId === projectId);
  return assignment ? assignment.hours : 0;
};

const mergeById = <T extends { id: string }>(primary: T[], secondary: T[]) => {
  const merged = [...primary];
  const knownIds = new Set(primary.map(item => item.id));
  secondary.forEach(item => {
    if (!knownIds.has(item.id)) {
      merged.push(item);
      knownIds.add(item.id);
    }
  });
  return merged;
};

export interface ResourceRatioItem {
  name: '自社' | '外注';
  type: 'internal' | 'external';
  hours: number;
}

export interface ProjectCostItem {
  projectId: string;
  name: string;
  cost: number;
  assignedHours: number;
  isBuffer: boolean;
}

export interface MemberUtilizationItem {
  employeeId: string;
  name: string;
  assignedHours: number;
  maxHours: number;
  overHours: number;
  utilizationRate: number;
}

export interface AnnualDemandSeriesItem {
  month: number;
  monthLabel: string;
  forecastHours: number;
  capacityHours: number;
  shortageHours: number;
}

export interface MonthlyCardUsageItem {
  month: number;
  cardsUsed: number;
}

export interface CardUsageByMemberItem {
  employeeId: string;
  name: string;
  type: Employee['type'];
  totalCards: number;
  annualLimit: number;
  personalLimit: number;
  isAtAnnualLimit: boolean;
  isOverAnnualLimit: boolean;
  monthlyUsage: MonthlyCardUsageItem[];
}

/**
 * リソース種別ごとのアサイン工数を集計する。
 */
export const selectResourceRatio = (data: AppState | null): ResourceRatioItem[] => {
  const initial: ResourceRatioItem[] = [
    { name: '自社', type: 'internal', hours: 0 },
    { name: '外注', type: 'external', hours: 0 },
  ];
  if (!data) return initial;

  return data.assignments.reduce<ResourceRatioItem[]>((items, assignment) => {
    const employee = data.employees.find(e => e.id === assignment.employeeId);
    if (!employee) return items;

    const target = items.find(item => item.type === employee.type);
    if (target) target.hours += assignment.hours;
    return items;
  }, initial.map(item => ({ ...item })));
};

/**
 * 全リソースの総アサイン工数を算出する。
 */
export const selectTotalAssignedHours = (data: AppState | null): number => {
  if (!data) return 0;
  return data.assignments.reduce((sum, assignment) => sum + assignment.hours, 0);
};

/**
 * 案件別にコストとアサイン工数を集計する。
 */
export const selectProjectCosts = (data: AppState | null): ProjectCostItem[] => {
  if (!data) return [];

  return data.projects.map(project => {
    const projectAssignments = data.assignments.filter(assignment => assignment.projectId === project.id);
    const cost = projectAssignments.reduce((sum, assignment) => {
      const employee = data.employees.find(e => e.id === assignment.employeeId);
      if (!employee) return sum;
      return sum + assignment.hours * getCostPerHour(employee);
    }, 0);
    const assignedHours = projectAssignments.reduce((sum, assignment) => sum + assignment.hours, 0);

    return {
      projectId: project.id,
      name: project.totalRequiredHours === 0 ? `${project.name}（バッファ）` : project.name,
      cost,
      assignedHours,
      isBuffer: project.totalRequiredHours === 0,
    };
  });
};

/**
 * メンバー別に稼働上限と実アサイン工数を集計する。
 */
export const selectMemberUtilization = (data: AppState | null): MemberUtilizationItem[] => {
  if (!data) return [];

  return data.employees.map(employee => {
    const assignedHours = data.assignments
      .filter(assignment => assignment.employeeId === employee.id)
      .reduce((sum, assignment) => sum + assignment.hours, 0);
    const overHours = Math.max(0, assignedHours - employee.maxHours);
    const utilizationRate = employee.maxHours > 0 ? Math.round((assignedHours / employee.maxHours) * 100) : 0;

    return {
      employeeId: employee.id,
      name: employee.name,
      assignedHours,
      maxHours: employee.maxHours,
      overHours,
      utilizationRate,
    };
  });
};

/**
 * 年間ロードマップの需要系列をチャート表示用に整形する。
 */
export const selectAnnualDemandSeries = (roadmap: AnnualRoadmap | null): AnnualDemandSeriesItem[] => {
  if (!roadmap) return [];

  return roadmap.demands.map(demand => ({
    month: demand.month,
    monthLabel: `${demand.month}月`,
    forecastHours: demand.forecastHours,
    capacityHours: demand.capacityHours,
    shortageHours: Math.max(0, demand.forecastHours - demand.capacityHours),
  }));
};

/**
 * メンバー別の特別条項カード使用状況を集計する。
 */
export const selectCardUsageByMember = (
  roadmap: AnnualRoadmap | null,
  employees: Employee[],
): CardUsageByMemberItem[] => {
  if (!roadmap) return [];

  return employees.map(employee => {
    const monthlyUsage = Array.from({ length: 12 }, (_, index) => {
      const month = index + 1;
      const cardsUsed = roadmap.allocations
        .filter(allocation => allocation.employeeId === employee.id && allocation.month === month)
        .reduce((sum, allocation) => sum + allocation.cardsUsed, 0);

      return { month, cardsUsed };
    });
    const totalCards = monthlyUsage.reduce((sum, item) => sum + item.cardsUsed, 0);

    return {
      employeeId: employee.id,
      name: employee.name,
      type: employee.type,
      totalCards,
      annualLimit: 5,
      personalLimit: Math.min(5, employee.specialClauseCards ?? 0),
      isAtAnnualLimit: totalCards === 5,
      isOverAnnualLimit: totalCards > 5,
      monthlyUsage,
    };
  });
};

/**
 * 特定のデータ状態におけるアラート件数を算出する
 * 1. メンバーの稼働上限(160h)超過
 * 2. 案件の必要工数未達 (R&Dバッファ枠除く)
 * 3. 案件予算上限オーバー (R&Dバッファ枠除く)
 * 4. 案件予算下限割れ (R&Dバッファ枠除く)
 * 5. 特別条項カード適用後の拡張稼働上限超過
 */
export const selectAlerts = (data: AppState | null): string[] => {
  if (!data) return [];
  const alerts: string[] = [];

  // 1. 稼働上限超過のチェック
  data.employees.forEach(emp => {
    const totalHours = data.assignments
      .filter(a => a.employeeId === emp.id)
      .reduce((sum, a) => sum + a.hours, 0);

    if (totalHours > emp.maxHours) {
      const availableCards = emp.specialClauseCards ?? 0;
      if (availableCards <= 0) {
        alerts.push(`${emp.name} の合計稼働時間が通常上限(${emp.maxHours}h)を超えています。特別条項カードがないためハード違反です: ${totalHours}h`);
      } else {
        alerts.push(`${emp.name} の合計稼働時間が通常上限(${emp.maxHours}h)を超えています。特別条項カード残り${availableCards}枚で確認が必要です: ${totalHours}h`);
      }
    }
  });

  // 2. 案件工数未達のチェック
  data.projects.forEach(prj => {
    if (prj.totalRequiredHours === 0) return; // バッファ調整枠は除外

    const totalHours = data.assignments
      .filter(a => a.projectId === prj.id)
      .reduce((sum, a) => sum + a.hours, 0);

    if (totalHours < prj.totalRequiredHours) {
      alerts.push(`${prj.name} の必要工数(${prj.totalRequiredHours}h)が未達です: 現在 ${totalHours}h`);
    }
  });

  // 3. 案件予算上限オーバーのチェック
  data.projects.forEach(prj => {
    if (prj.totalRequiredHours === 0) return; // バッファ調整枠は除外

    const prjAssignments = data.assignments.filter(a => a.projectId === prj.id);
    const prjCost = prjAssignments.reduce((sum, a) => {
      const emp = data.employees.find(e => e.id === a.employeeId);
      if (!emp) return sum;
      const rate = emp.type === 'external' ? 1.5 : 1.0;
      return sum + (a.hours * (emp.baseCost * rate) / 160);
    }, 0);

    if (prjCost > prj.maxCost) {
      alerts.push(`${prj.name} のコストが許容上限(¥${prj.maxCost.toLocaleString()})を超えています: ¥${prjCost.toLocaleString()}`);
    }
  });

  // 4. 案件予算下限割れのチェック
  data.projects.forEach(prj => {
    if (prj.totalRequiredHours === 0) return; // バッファ調整枠は除外

    const prjCost = data.assignments
      .filter(a => a.projectId === prj.id)
      .reduce((sum, a) => {
        const emp = data.employees.find(e => e.id === a.employeeId);
        if (!emp) return sum;
        const rate = emp.type === 'external' ? 1.5 : 1.0;
        return sum + (a.hours * (emp.baseCost * rate) / 160);
      }, 0);

    if (prjCost < prj.minCost) {
      alerts.push(`${prj.name} のコストが許容下限(¥${prj.minCost.toLocaleString()})を下回っています: ¥${prjCost.toLocaleString()}`);
    }
  });

  // 5. 特別条項カード適用後の拡張稼働上限超過のチェック
  data.employees.forEach(emp => {
    if (emp.extendedMaxHours === undefined) return;

    const totalHours = data.assignments
      .filter(a => a.employeeId === emp.id)
      .reduce((sum, a) => sum + a.hours, 0);

    if (totalHours > emp.extendedMaxHours) {
      alerts.push(`${emp.name} の合計稼働時間が特別条項の拡張上限(${emp.extendedMaxHours}h)を超えています: ${totalHours}h`);
    }
  });

  return alerts;
};

/**
 * AI自信度スコア (0〜100%) の算出
 * ルール遵守スコア (60%) + コスト最適化スコア (40%)
 */
export const selectAIConfidenceScore = (data: AppState | null): number => {
  if (!data) return 0;

  // A. ルール遵守スコア (基本100点、制約違反1件ごとに -20点)
  const alertCount = selectAlerts(data).length;
  const complianceScore = Math.max(0, 100 - alertCount * 20);

  // B. コスト最適化スコア (最悪コスト = 全員Sランク単価120万でのアサイン に対する削減率)
  const actualCost = selectTotalCost(data);
  const totalHours = data.assignments.reduce((sum, a) => sum + a.hours, 0);

  // Sランク単価の時間単価: 1200000 / 160 = 7500円/h
  const worstCost = totalHours * (1200000 / 160);

  let costScore = 100;
  if (worstCost > 0) {
    // 削減割合をスコア化 (削減するほど高得点、0%〜100%)
    costScore = Math.max(0, Math.min(100, (1 - actualCost / worstCost) * 100));
  }

  // 加重平均
  const totalScore = (complianceScore * 0.6) + (costScore * 0.4);
  return Math.round(totalScore);
};


/**
 * Scenario A/B のアサイン時間差分をメンバー×案件のマトリックスに整形する。
 */
export const selectAssignmentDiffMatrix = (baseline: AppState | null, current: AppState | null): AssignmentDiffMatrix => {
  if (!baseline || !current) return emptyAssignmentDiffMatrix();

  const employees = mergeById(current.employees, baseline.employees);
  const projects = mergeById(current.projects, baseline.projects);
  const projectTotalsById = new Map<string, AssignmentDiffProjectTotal>();

  projects.forEach(project => {
    projectTotalsById.set(project.id, {
      projectId: project.id,
      name: project.name,
      baselineHours: 0,
      currentHours: 0,
      deltaHours: 0,
      deltaCost: 0,
    });
  });

  const rows = employees.map(employee => {
    const cells = projects.map(project => {
      const baselineHours = getAssignmentHours(baseline, employee.id, project.id);
      const currentHours = getAssignmentHours(current, employee.id, project.id);
      const deltaHours = currentHours - baselineHours;
      const deltaCost = deltaHours * getCostPerHour(employee);
      const projectTotal = projectTotalsById.get(project.id);

      if (projectTotal) {
        projectTotal.baselineHours += baselineHours;
        projectTotal.currentHours += currentHours;
        projectTotal.deltaHours += deltaHours;
        projectTotal.deltaCost += deltaCost;
      }

      return {
        projectId: project.id,
        baselineHours,
        currentHours,
        deltaHours,
        deltaCost,
      };
    });

    return {
      employeeId: employee.id,
      name: employee.name,
      cells,
      totalBaselineHours: cells.reduce((sum, cell) => sum + cell.baselineHours, 0),
      totalCurrentHours: cells.reduce((sum, cell) => sum + cell.currentHours, 0),
      totalDeltaHours: cells.reduce((sum, cell) => sum + cell.deltaHours, 0),
      totalDeltaCost: cells.reduce((sum, cell) => sum + cell.deltaCost, 0),
    };
  });

  const projectTotals = projects.map(project => projectTotalsById.get(project.id)).filter((item): item is AssignmentDiffProjectTotal => !!item);
  const grandTotalBaselineHours = projectTotals.reduce((sum, item) => sum + item.baselineHours, 0);
  const grandTotalCurrentHours = projectTotals.reduce((sum, item) => sum + item.currentHours, 0);
  const grandTotalDeltaHours = projectTotals.reduce((sum, item) => sum + item.deltaHours, 0);
  const grandTotalDeltaCost = projectTotals.reduce((sum, item) => sum + item.deltaCost, 0);

  return {
    employees,
    projects,
    rows,
    projectTotals,
    grandTotalBaselineHours,
    grandTotalCurrentHours,
    grandTotalDeltaHours,
    grandTotalDeltaCost,
  };
};

/**
 * Scenario A/B の総コスト差分を算出する。
 */
export const selectDiffSummary = (baseline: AppState | null, current: AppState | null): DiffSummary => {
  const baselineTotalCost = selectTotalCost(baseline);
  const currentTotalCost = selectTotalCost(current);

  return {
    baselineTotalCost,
    currentTotalCost,
    deltaCost: currentTotalCost - baselineTotalCost,
  };
};

