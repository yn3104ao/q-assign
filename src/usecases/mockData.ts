import type { Employee, Project, Assignment, AppState, AnnualRoadmap, CardAllocation } from '@/domain/types';

export const generateMockData = (): AppState => {
  const employees: Employee[] = [
    { id: 'emp-01', name: '田中 太郎 (自社)', type: 'internal', rank: 'S', baseCost: 1200000, maxHours: 160, specialClauseCards: 2, extendedMaxHours: 200 },
    { id: 'emp-02', name: '佐藤 次郎 (自社)', type: 'internal', rank: 'A', baseCost: 900000, maxHours: 160, specialClauseCards: 1, extendedMaxHours: 190 },
    { id: 'emp-03', name: '鈴木 花子 (自社)', type: 'internal', rank: 'B', baseCost: 700000, maxHours: 160, specialClauseCards: 0 },
    { id: 'emp-04', name: '高橋 健一 (自社)', type: 'internal', rank: 'C', baseCost: 500000, maxHours: 160, specialClauseCards: 5, extendedMaxHours: 180 },
    { id: 'emp-05', name: '渡辺 順子 (自社)', type: 'internal', rank: 'A', baseCost: 900000, maxHours: 160, specialClauseCards: 3, extendedMaxHours: 190 },
    { id: 'ext-01', name: '山田 協業 (外注)', type: 'external', rank: 'A', baseCost: 1000000, maxHours: 160 },
    { id: 'ext-02', name: '中村 協業 (外注)', type: 'external', rank: 'B', baseCost: 800000, maxHours: 160 },
  ];

  const projects: Project[] = [
    { id: 'prj-01', name: '基幹システム開発 (通常)', totalRequiredHours: 200, minCost: 1500000, maxCost: 3500000 },
    { id: 'prj-02', name: 'ECサイト構築 (通常)', totalRequiredHours: 150, minCost: 1000000, maxCost: 2500000 },
    { id: 'prj-03', name: 'スマホアプリ改修 (通常)', totalRequiredHours: 100, minCost: 800000, maxCost: 1800000 },
    { id: 'prj-04', name: 'バッファ調整枠 (R&D)', totalRequiredHours: 0, minCost: 0, maxCost: 99999999 },
  ];

  // 初期アサイン (合計時間が各個人160h以内になるようにアサイン)
  // 意図的に未達やバッファへの逃げを作成し、最適化の余地を残す
  const assignments: Assignment[] = [
    // 田中 太郎 (S): 計 160h
    { employeeId: 'emp-01', projectId: 'prj-01', hours: 80 },
    { employeeId: 'emp-01', projectId: 'prj-02', hours: 40 },
    { employeeId: 'emp-01', projectId: 'prj-04', hours: 40 },

    // 佐藤 次郎 (A): 計 150h
    { employeeId: 'emp-02', projectId: 'prj-01', hours: 60 },
    { employeeId: 'emp-02', projectId: 'prj-03', hours: 60 },
    { employeeId: 'emp-02', projectId: 'prj-04', hours: 30 },

    // 鈴木 花子 (B): 計 120h
    { employeeId: 'emp-03', projectId: 'prj-02', hours: 80 },
    { employeeId: 'emp-03', projectId: 'prj-04', hours: 40 },

    // 高橋 健一 (C): 計 140h
    { employeeId: 'emp-04', projectId: 'prj-03', hours: 40 },
    { employeeId: 'emp-04', projectId: 'prj-04', hours: 100 },

    // 渡辺 順子 (A): 計 150h
    { employeeId: 'emp-05', projectId: 'prj-01', hours: 40 },
    { employeeId: 'emp-05', projectId: 'prj-02', hours: 30 },
    { employeeId: 'emp-05', projectId: 'prj-04', hours: 80 },

    // 山田 協業 (外注A): 計 60h (外注は極力アサインを減らしておく)
    { employeeId: 'ext-01', projectId: 'prj-01', hours: 40 },
    { employeeId: 'ext-01', projectId: 'prj-04', hours: 20 },

    // 中村 協業 (外注B): 計 40h
    { employeeId: 'ext-02', projectId: 'prj-02', hours: 20 },
    { employeeId: 'ext-02', projectId: 'prj-04', hours: 20 },
  ];

  // すべてのメンバー×案件の組み合わせに対してアサインオブジェクトが存在しないとマトリックス表示や編集で不便なので、
  // 存在しない組み合わせは 0h で補填した全通りのアサインデータを返す。
  const allAssignments: Assignment[] = [];
  for (const emp of employees) {
    for (const prj of projects) {
      const existing = assignments.find(
        (a) => a.employeeId === emp.id && a.projectId === prj.id
      );
      allAssignments.push({
        employeeId: emp.id,
        projectId: prj.id,
        hours: existing ? existing.hours : 0,
      });
    }
  }

  return {
    employees,
    projects,
    assignments: allAssignments,
  };
};

/**
 * 超大域（年間）モデル用のモックロードマップを生成する。
 * 需要超過月に、特別条項カードを持つ自社メンバーへ年5枚以内で割り当てる。
 */
export const generateAnnualRoadmap = (state: AppState, optimized = false): AnnualRoadmap => {
  const annualCapacity = state.employees.reduce((sum, employee) => sum + employee.maxHours, 0);
  const monthlyShape = [0.92, 0.96, 1.08, 1.12, 1.02, 1.18, 1.24, 1.16, 1.3, 1.22, 1.1, 1.04];
  const optimizedShape = [0.94, 0.98, 1.05, 1.08, 1.02, 1.12, 1.18, 1.12, 1.22, 1.16, 1.08, 1.03];
  const shape = optimized ? optimizedShape : monthlyShape;

  const demands = shape.map((ratio, index) => ({
    month: index + 1,
    forecastHours: Math.round((annualCapacity * ratio) / 10) * 10,
    capacityHours: annualCapacity,
  }));

  const eligibleEmployees = state.employees
    .filter(employee => employee.type === 'internal' && (employee.specialClauseCards ?? 0) > 0)
    .map(employee => ({
      employee,
      remainingCards: Math.min(5, employee.specialClauseCards ?? 0),
    }));

  const allocations: CardAllocation[] = [];
  const cardCapacityHours = optimized ? 50 : 40;

  demands
    .filter(demand => demand.forecastHours > demand.capacityHours)
    .sort((a, b) => (b.forecastHours - b.capacityHours) - (a.forecastHours - a.capacityHours))
    .forEach(demand => {
      let requiredCards = Math.ceil((demand.forecastHours - demand.capacityHours) / cardCapacityHours);

      eligibleEmployees
        .sort((a, b) => b.remainingCards - a.remainingCards)
        .forEach(item => {
          if (requiredCards <= 0 || item.remainingCards <= 0) return;

          const cardsUsed = Math.min(item.remainingCards, optimized ? 1 : 2, requiredCards);
          allocations.push({
            employeeId: item.employee.id,
            month: demand.month,
            cardsUsed,
          });
          item.remainingCards -= cardsUsed;
          requiredCards -= cardsUsed;
        });
    });

  return {
    demands: demands.sort((a, b) => a.month - b.month),
    allocations: allocations.sort((a, b) => a.month - b.month || a.employeeId.localeCompare(b.employeeId)),
  };
};

/**
 * モックの最適化結果（Scenario B）を生成するシミュレーション関数。
 * - 外注メンバーのアサインを削減（内製化の促進）
 * - 必要工数の過不足をゼロにする
 * - バッファ枠へのアサインを最小化する
 */
export const generateOptimizedMockData = (baseState: AppState): AppState => {
  const employees = JSON.parse(JSON.stringify(baseState.employees)) as Employee[];
  const projects = JSON.parse(JSON.stringify(baseState.projects)) as Project[];
  
  // 外注アサインを完全にゼロにし、自社リソースだけで必要工数を完全に満たすように再配分した「神アサイン」を定義
  const optimizedAssignments: Assignment[] = [
    // 田中 太郎 (S): 計 160h
    { employeeId: 'emp-01', projectId: 'prj-01', hours: 100 },
    { employeeId: 'emp-01', projectId: 'prj-02', hours: 60 },
    { employeeId: 'emp-01', projectId: 'prj-03', hours: 0 },
    { employeeId: 'emp-01', projectId: 'prj-04', hours: 0 },

    // 佐藤 次郎 (A): 計 160h
    { employeeId: 'emp-02', projectId: 'prj-01', hours: 40 },
    { employeeId: 'emp-02', projectId: 'prj-02', hours: 60 },
    { employeeId: 'emp-02', projectId: 'prj-03', hours: 60 },
    { employeeId: 'emp-02', projectId: 'prj-04', hours: 0 },

    // 鈴木 花子 (B): 計 160h
    { employeeId: 'emp-03', projectId: 'prj-01', hours: 60 },
    { employeeId: 'emp-03', projectId: 'prj-02', hours: 30 },
    { employeeId: 'emp-03', projectId: 'prj-03', hours: 40 },
    { employeeId: 'emp-03', projectId: 'prj-04', hours: 30 }, // 余りはバッファへ

    // 高橋 健一 (C): 計 160h
    { employeeId: 'emp-04', projectId: 'prj-01', hours: 0 },
    { employeeId: 'emp-04', projectId: 'prj-02', hours: 0 },
    { employeeId: 'emp-04', projectId: 'prj-03', hours: 0 },
    { employeeId: 'emp-04', projectId: 'prj-04', hours: 160 }, // スキルCはバッファ（R&D）へ集中

    // 渡辺 順子 (A): 計 160h
    { employeeId: 'emp-05', projectId: 'prj-01', hours: 0 },
    { employeeId: 'emp-05', projectId: 'prj-02', hours: 0 },
    { employeeId: 'emp-05', projectId: 'prj-03', hours: 0 },
    { employeeId: 'emp-05', projectId: 'prj-04', hours: 160 }, // R&D枠へ

    // 山田 協業 (外注A): 最適化によりアサインゼロ（内製化）
    { employeeId: 'ext-01', projectId: 'prj-01', hours: 0 },
    { employeeId: 'ext-01', projectId: 'prj-02', hours: 0 },
    { employeeId: 'ext-01', projectId: 'prj-03', hours: 0 },
    { employeeId: 'ext-01', projectId: 'prj-04', hours: 0 },

    // 中村 協業 (外注B): 最適化によりアサインゼロ（内製化）
    { employeeId: 'ext-02', projectId: 'prj-01', hours: 0 },
    { employeeId: 'ext-02', projectId: 'prj-02', hours: 0 },
    { employeeId: 'ext-02', projectId: 'prj-03', hours: 0 },
    { employeeId: 'ext-02', projectId: 'prj-04', hours: 0 },
  ];

  // 案件の必要工数合計検証：
  // prj-01 (目標 200h): 田中100 + 佐藤40 + 鈴木60 = 200 (達成)
  // prj-02 (目標 150h): 田中60 + 佐藤60 + 鈴木30 = 150 (達成)
  // prj-03 (目標 100h): 佐藤60 + 鈴木40 = 100 (達成)
  // prj-04 (R&D): 鈴木30 + 高橋160 + 渡辺160 = 350 (余剰受け入れ)

  return {
    employees,
    projects,
    assignments: optimizedAssignments,
  };
};
