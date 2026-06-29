import { create } from 'zustand';
import type { AppState } from '@/domain/types';
import { generateMockData, generateOptimizedMockData } from './mockData';

interface StoreState {
  baselineData: AppState | null; // 確定前 (Scenario A)
  currentData: AppState | null;  // 現在 / 最適化後 (Scenario B)
  isSolving: boolean;             // 最適化実行中フラグ
  error: string | null;

  // アクション
  loadMockData: () => void;
  updateAssignment: (employeeId: string, projectId: string, hours: number) => void;
  commitToBaseline: () => void;
  restoreFromBaseline: () => void;
  solveOptimization: () => Promise<void>;
  resetStore: () => void;
}

export const useAssignmentStore = create<StoreState>((set, get) => ({
  baselineData: null,
  currentData: null,
  isSolving: false,
  error: null,

  // 初期モックデータの読み込み
  loadMockData: () => {
    const data = generateMockData();
    set({
      baselineData: JSON.parse(JSON.stringify(data)),
      currentData: JSON.parse(JSON.stringify(data)),
      error: null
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

  // 最適化の実行 (非同期シミュレーション、将来的に WebWorker/WASM 連携に移行)
  solveOptimization: async () => {
    const { currentData } = get();
    if (!currentData) return;

    set({ isSolving: true, error: null });

    // 確定前(Baseline)が未設定なら、実行時点の現在データで上書き保存しておく
    set((state) => {
      if (!state.baselineData) {
        return { baselineData: JSON.parse(JSON.stringify(state.currentData)) };
      }
      return {};
    });

    try {
      // 3秒間のアニーリング計算をシミュレート
      await new Promise((resolve) => setTimeout(resolve, 3000));

      const optimized = generateOptimizedMockData(currentData);
      set({
        currentData: optimized,
        isSolving: false,
      });
    } catch (e) {
      set({
        isSolving: false,
        error: e instanceof Error ? e.message : '最適化の実行中にエラーが発生しました。',
      });
    }
  },

  // ストアのリセット
  resetStore: () => {
    set({
      baselineData: null,
      currentData: null,
      isSolving: false,
      error: null,
    });
  },
}));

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
    
    const rate = emp.type === 'external' ? 1.5 : 1.0;
    const costPerHour = (emp.baseCost * rate) / 160;
    return sum + (a.hours * costPerHour);
  }, 0);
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
