/**
 * メンバー (Employee)
 * クリーンアーキテクチャおよびDOD(データ指向設計)に基づき、
 * 振る舞いを持たない純粋なデータ型として定義します。
 */
export interface Employee {
  id: string;
  name: string;
  type: 'internal' | 'external'; // 自社リソース / 外部リソース
  rank: 'S' | 'A' | 'B' | 'C';     // メンバーランク
  baseCost: number;               // 基本単価（円）
  maxHours: number;               // 稼働上限時間（デフォルト 160h）
  /** 年間に使用できる残業上限突破カードの枚数（上限5枚）。 */
  specialClauseCards?: number;
  /** カード適用時に許容される拡張稼働上限(h)。maxHours を超える値。 */
  extendedMaxHours?: number;
}

/**
 * 案件 (Project)
 */
export interface Project {
  id: string;
  name: string;
  totalRequiredHours: number; // 必要総工数 (バッファ調整枠の場合は 0)
  minCost: number;            // 許容最小コスト (円)
  maxCost: number;            // 許容最大コスト (円)
}

/**
 * アサイン (Assignment)
 * メンバーと案件が交差する最小単位。10時間単位でアサインされます。
 */
export interface Assignment {
  employeeId: string;
  projectId: string;
  hours: number; // アサイン時間（h）
}

/**
 * 月次需要予測 (MonthlyDemand)
 * 超大域の年間モデルで扱う、各月の需要工数と供給上限の見通しです。
 */
export interface MonthlyDemand {
  month: number; // 1..12
  forecastHours: number; // 需要予測工数（h）
  capacityHours: number; // 通常稼働上限ベースの供給工数（h）
}

/**
 * 特別条項カード割当 (CardAllocation)
 * メンバーが各月に使用する残業上限突破カード枚数を表します。
 */
export interface CardAllocation {
  employeeId: string;
  month: number; // 1..12
  cardsUsed: number; // 当月に使用するカード枚数
}

/**
 * 年間ロードマップ (AnnualRoadmap)
 * 12ヶ月の需要予測と、メンバー別の特別条項カード割当を保持します。
 */
export interface AnnualRoadmap {
  demands: MonthlyDemand[];
  allocations: CardAllocation[];
}

/**
 * アプリケーションのデータ状態 (AppState)
 * シナリオ（確定前、最適化後）の比較ができるよう、この状態の構造を丸ごと保持します。
 */
export interface AppState {
  employees: Employee[];
  projects: Project[];
  assignments: Assignment[];
}
