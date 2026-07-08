import type {
  SolverAssignmentOutput,
  SolverCardAllocationOutput,
  SolverInput,
  SolverOutput,
} from './serializer';

/**
 * TypeScript 製の簡易ヒューリスティックソルバー。
 * WASM (Pyodide) ソルバーが利用できない環境で、ユーザーが明示的に選択した場合のみ実行される。
 * 月次は「貪欲法 + 局所探索」、年間は「需要超過月への優先カード割当」で解く。
 */

const SLOT_HOURS = 10;
const CARD_ANNUAL_LIMIT = 5;

// ペナルティ重み (QUBO と同じ制約優先度: 必要工数一致 > 稼働上限 > 予算上下限 > 総コスト)
const PENALTY_REQ = 1_000_000;
const PENALTY_LIMIT = 1_000_000;
const PENALTY_BUDGET = 10_000;

interface MonthlyContext {
  employeeCount: number;
  projectCount: number;
  costPerHour: number[];      // 外注1.5倍適用済みの時間単価 (円/h)
  isExternal: boolean[];      // 外部リソースかどうか
  effectiveLimits: number[];  // 実効稼働上限 (h)
  requiredHours: number[];
  minCosts: number[];
  maxCosts: number[];
  bufferProjects: boolean[];  // totalRequiredHours === 0 の R&D バッファ枠
}

const buildMonthlyContext = (input: SolverInput, effectiveLimits: number[]): MonthlyContext => ({
  employeeCount: input.employeeIds.length,
  projectCount: input.projectIds.length,
  costPerHour: input.baseCosts.map((baseCost, index) => {
    const rate = input.isExternal[index] === 1 ? 1.5 : 1.0;
    return (baseCost * rate) / 160;
  }),
  isExternal: input.isExternal.map((flag) => flag === 1),
  effectiveLimits,
  requiredHours: input.requiredHours,
  minCosts: input.minCosts,
  maxCosts: input.maxCosts,
  bufferProjects: input.requiredHours.map((hours) => hours === 0),
});

/**
 * 解の総合ペナルティを評価する。値が小さいほど良い解。
 * hours は [employeeIndex][projectIndex] の 2 次元配列 (h)。
 */
const evaluate = (context: MonthlyContext, hours: number[][]): number => {
  let penalty = 0;

  // 総コスト (最小化目標)
  for (let e = 0; e < context.employeeCount; e++) {
    for (let p = 0; p < context.projectCount; p++) {
      penalty += hours[e][p] * context.costPerHour[e];
    }
  }

  // 案件必要工数の一致 (バッファ枠除外)
  for (let p = 0; p < context.projectCount; p++) {
    if (context.bufferProjects[p]) continue;
    let total = 0;
    for (let e = 0; e < context.employeeCount; e++) total += hours[e][p];
    const gap = Math.abs(total - context.requiredHours[p]) / SLOT_HOURS;
    penalty += PENALTY_REQ * gap * gap;
  }

  // 個人稼働上限
  for (let e = 0; e < context.employeeCount; e++) {
    let total = 0;
    for (let p = 0; p < context.projectCount; p++) total += hours[e][p];
    const over = Math.max(0, total - context.effectiveLimits[e]) / SLOT_HOURS;
    penalty += PENALTY_LIMIT * over * over;
  }

  // 案件予算上下限 (バッファ枠除外、1万円単位で正規化)
  for (let p = 0; p < context.projectCount; p++) {
    if (context.bufferProjects[p]) continue;
    let cost = 0;
    for (let e = 0; e < context.employeeCount; e++) cost += hours[e][p] * context.costPerHour[e];
    const overBudget = Math.max(0, cost - context.maxCosts[p]) / 10000;
    const underBudget = Math.max(0, context.minCosts[p] - cost) / 10000;
    penalty += PENALTY_BUDGET * (overBudget * overBudget + underBudget * underBudget);
  }

  return penalty;
};

/**
 * 貪欲法による初期解の構築。
 * 単価の安いメンバーから優先して、必要工数が未達の案件へ 10h 単位で割り当てる。
 * 残った余力はバッファ枠 (R&D) へ集約する。
 */
const buildGreedyInitial = (context: MonthlyContext): number[][] => {
  const hours: number[][] = Array.from({ length: context.employeeCount }, () =>
    Array.from({ length: context.projectCount }, () => 0),
  );
  const remainingCapacity = context.effectiveLimits.map((limit) => Math.floor(limit / SLOT_HOURS) * SLOT_HOURS);
  const remainingRequired = [...context.requiredHours];
  const projectCosts = Array.from({ length: context.projectCount }, () => 0);

  // 単価の安い順にメンバーを並べる (内製化・コスト最小化の促進)
  const employeeOrder = Array.from({ length: context.employeeCount }, (_, index) => index).sort(
    (a, b) => context.costPerHour[a] - context.costPerHour[b],
  );

  // 必要工数の大きい案件から埋める
  const projectOrder = Array.from({ length: context.projectCount }, (_, index) => index)
    .filter((p) => !context.bufferProjects[p])
    .sort((a, b) => context.requiredHours[b] - context.requiredHours[a]);

  for (const p of projectOrder) {
    for (const e of employeeOrder) {
      while (
        remainingRequired[p] >= SLOT_HOURS &&
        remainingCapacity[e] >= SLOT_HOURS &&
        projectCosts[p] + SLOT_HOURS * context.costPerHour[e] <= context.maxCosts[p]
      ) {
        hours[e][p] += SLOT_HOURS;
        remainingCapacity[e] -= SLOT_HOURS;
        remainingRequired[p] -= SLOT_HOURS;
        projectCosts[p] += SLOT_HOURS * context.costPerHour[e];
      }
    }
  }

  // 予算上限でブロックされて未達が残った場合は、上限を無視してでも工数一致を優先する
  // (工数一致はハード制約、予算はソフト制約のため)
  for (const p of projectOrder) {
    for (const e of employeeOrder) {
      while (remainingRequired[p] >= SLOT_HOURS && remainingCapacity[e] >= SLOT_HOURS) {
        hours[e][p] += SLOT_HOURS;
        remainingCapacity[e] -= SLOT_HOURS;
        remainingRequired[p] -= SLOT_HOURS;
      }
    }
  }

  // 余った稼働はバッファ枠へ集約 (自社メンバーのみ。外注の余力はコスト増を避けるため空けたままにする)
  const bufferIndex = context.bufferProjects.findIndex((isBuffer) => isBuffer);
  if (bufferIndex >= 0) {
    for (let e = 0; e < context.employeeCount; e++) {
      if (context.isExternal[e]) continue;
      if (remainingCapacity[e] > 0) {
        hours[e][bufferIndex] += remainingCapacity[e];
        remainingCapacity[e] = 0;
      }
    }
  }

  return hours;
};

/**
 * 局所探索による解の改善。
 * 「あるメンバーのスロットを別メンバーへ移す」近傍操作を反復し、ペナルティが下がる移動のみ受理する。
 */
const improveByLocalSearch = (context: MonthlyContext, initial: number[][]): number[][] => {
  const hours = initial.map((row) => [...row]);
  let bestPenalty = evaluate(context, hours);
  const maxIterations = 2000;

  for (let iteration = 0; iteration < maxIterations; iteration++) {
    let improved = false;

    for (let p = 0; p < context.projectCount; p++) {
      for (let from = 0; from < context.employeeCount; from++) {
        if (hours[from][p] < SLOT_HOURS) continue;

        for (let to = 0; to < context.employeeCount; to++) {
          if (to === from) continue;

          // 10h スロットを from → to へ移す
          hours[from][p] -= SLOT_HOURS;
          hours[to][p] += SLOT_HOURS;
          const penalty = evaluate(context, hours);

          if (penalty < bestPenalty) {
            bestPenalty = penalty;
            improved = true;
          } else {
            // 改善しなければ巻き戻す
            hours[from][p] += SLOT_HOURS;
            hours[to][p] -= SLOT_HOURS;
          }
        }
      }
    }

    if (!improved) break; // 改善が止まったら終了
  }

  return hours;
};

/**
 * 年間カード割当 (超大域) の簡易解。
 * 需要超過月へ不足量の大きい順に、カード保有メンバーからカードを割り当てる。
 */
export const solveAnnualHeuristic = (
  input: SolverInput,
): { cardAllocations: SolverCardAllocationOutput[]; annualDemands: SolverOutput['annualDemands']; effectiveLimits: number[] } => {
  const baseCapacity = input.maxHours.reduce((sum, hours) => sum + hours, 0);

  const eligible = input.employeeIds
    .map((employeeId, index) => ({
      index,
      employeeId,
      remainingCards: Math.min(CARD_ANNUAL_LIMIT, input.specialClauseCards[index]),
      extension: input.extendedMaxHours[index] - input.maxHours[index],
    }))
    .filter((item) => item.remainingCards > 0 && item.extension > 0 && input.isExternal[item.index] === 0);

  const allocations: SolverCardAllocationOutput[] = [];
  const capacityBonus = Array.from({ length: 12 }, () => 0);

  const monthsByShortage = input.monthlyDemandForecast
    .map((demand, monthIndex) => ({ monthIndex, shortage: demand - baseCapacity }))
    .filter((item) => item.shortage > 0)
    .sort((a, b) => b.shortage - a.shortage);

  for (const { monthIndex, shortage } of monthsByShortage) {
    let remainingShortage = shortage;
    // 拡張枠の大きいメンバーから優先してカードを切る
    const candidates = [...eligible].sort((a, b) => b.extension - a.extension);
    for (const candidate of candidates) {
      if (remainingShortage <= 0) break;
      if (candidate.remainingCards <= 0) continue;
      // 同一メンバーが同一月に複数枚使うことはない (1ヶ月1枚)
      if (allocations.some((a) => a.employeeId === candidate.employeeId && a.month === monthIndex + 1)) continue;

      allocations.push({ employeeId: candidate.employeeId, month: monthIndex + 1, cardsUsed: 1 });
      candidate.remainingCards -= 1;
      capacityBonus[monthIndex] += candidate.extension;
      remainingShortage -= candidate.extension;
    }
  }

  const annualDemands = input.monthlyDemandForecast.map((forecastHours, monthIndex) => ({
    month: monthIndex + 1,
    forecastHours,
    capacityHours: baseCapacity + capacityBonus[monthIndex],
  }));

  // 「今月 = month 1」のカード使用状況から月次モデルの実効上限を算出する (WASM 側と同じ前提)
  const effectiveLimits = input.employeeIds.map((employeeId, index) => {
    const usesCard = allocations.some((a) => a.employeeId === employeeId && a.month === 1);
    return usesCard ? input.extendedMaxHours[index] : input.maxHours[index];
  });

  return { cardAllocations: allocations, annualDemands, effectiveLimits };
};

/**
 * 月次アサイン (大域) の簡易解。貪欲法で初期解を作り、局所探索で改善する。
 */
export const solveMonthlyHeuristic = (
  input: SolverInput,
  effectiveLimits: number[],
): SolverAssignmentOutput[] => {
  const context = buildMonthlyContext(input, effectiveLimits);
  const initial = buildGreedyInitial(context);
  const improved = improveByLocalSearch(context, initial);

  const assignments: SolverAssignmentOutput[] = [];
  input.employeeIds.forEach((employeeId, e) => {
    input.projectIds.forEach((projectId, p) => {
      assignments.push({ employeeId, projectId, hours: improved[e][p] });
    });
  });
  return assignments;
};

/**
 * 年間 → 月次を連続実行し、WASM ソルバーと同じ SolverOutput 形式で返す。
 */
export const solveHeuristic = (input: SolverInput, scope: 'full' | 'annual'): SolverOutput => {
  const annual = solveAnnualHeuristic(input);

  if (scope === 'annual') {
    return {
      assignments: [],
      cardAllocations: annual.cardAllocations,
      annualDemands: annual.annualDemands,
    };
  }

  return {
    assignments: solveMonthlyHeuristic(input, annual.effectiveLimits),
    cardAllocations: annual.cardAllocations,
    annualDemands: annual.annualDemands,
  };
};
