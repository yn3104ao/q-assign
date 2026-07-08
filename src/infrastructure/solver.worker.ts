import { loadPyodide, type PyodideInterface } from 'pyodide';
import solverScript from './solver.py?raw';
import { solveHeuristic } from './heuristicSolver';
import type { SolverInput, SolverOutput, SolverStage } from './serializer';

export type SolverScope = 'full' | 'annual';

/** 最適化エンジン種別。heuristic は WASM 失敗時にユーザーが明示選択した場合のみ使用する。 */
export type SolverEngine = 'wasm' | 'heuristic';

export type SolverRequest = {
  type: 'solve';
  payload: SolverInput;
  scope: SolverScope;
  engine: SolverEngine;
};

export type SolverResponse =
  | { type: 'progress'; stage: SolverStage; message: string }
  | { type: 'result'; payload: SolverOutput }
  | { type: 'error'; message: string };

interface PackageStrategy {
  pyqubo: boolean;
  neal: boolean;
  errors: string[];
}

let pyodidePromise: Promise<PyodideInterface> | null = null;
let packageStrategyPromise: Promise<PackageStrategy> | null = null;
let solverScriptLoaded = false;

const postProgress = (stage: SolverStage, message: string) => {
  const response: SolverResponse = { type: 'progress', stage, message };
  self.postMessage(response);
};

const getPyodide = async () => {
  if (!pyodidePromise) {
    pyodidePromise = loadPyodide({
      // Vite の WASM 同梱は Zip 配布時に整理する。現段階では CDN から Pyodide 本体を読む。
      indexURL: 'https://cdn.jsdelivr.net/pyodide/v314.0.2/full/',
    });
  }
  return pyodidePromise;
};

const loadSolverPackages = async (pyodide: PyodideInterface): Promise<PackageStrategy> => {
  if (!packageStrategyPromise) {
    packageStrategyPromise = (async () => {
      await pyodide.loadPackage(['micropip', 'numpy']);
      const statusJson = await pyodide.runPythonAsync(`
import json
import micropip
status = {"pyqubo": False, "neal": False, "errors": []}
try:
    await micropip.install("pyqubo")
    import pyqubo  # noqa: F401
    status["pyqubo"] = True
except Exception as exc:
    status["errors"].append(f"pyqubo: {exc}")
try:
    await micropip.install("dwave-neal")
    import neal  # noqa: F401
    status["neal"] = True
except Exception as exc:
    status["errors"].append(f"dwave-neal: {exc}")
json.dumps(status)
`);
      return JSON.parse(String(statusJson)) as PackageStrategy;
    })();
  }
  return packageStrategyPromise;
};

const ensureSolverScript = (pyodide: PyodideInterface) => {
  if (solverScriptLoaded) return;
  pyodide.runPython(solverScript);
  solverScriptLoaded = true;
};

const runSolver = (
  pyodide: PyodideInterface,
  input: SolverInput,
  packageStrategy: PackageStrategy,
  scope: SolverScope,
): SolverOutput => {
  const inputJson = JSON.stringify(input);
  const packageStrategyJson = JSON.stringify(packageStrategy);
  pyodide.globals.set('SOLVER_INPUT_JSON', inputJson);
  pyodide.globals.set('PACKAGE_STRATEGY_JSON', packageStrategyJson);

  postProgress('annual_solving', '年間カード最適化QUBOを構築してアニーリングしています。');
  const annualJson = String(pyodide.runPython('solve_annual(SOLVER_INPUT_JSON, PACKAGE_STRATEGY_JSON)'));
  pyodide.globals.set('SOLVER_ANNUAL_JSON', annualJson);

  // 年間のみ実行するスコープでは月次QUBOをスキップし、アサインは呼び出し元の現状を維持させる
  if (scope === 'annual') {
    postProgress('decoding', 'ソルバー結果をアプリケーション用データへ復元しています。');
    const annual = JSON.parse(annualJson) as Pick<SolverOutput, 'cardAllocations' | 'annualDemands'>;
    return {
      assignments: [],
      cardAllocations: annual.cardAllocations,
      annualDemands: annual.annualDemands,
    };
  }

  postProgress('monthly_solving', '月次アサイン最適化QUBOを構築してアニーリングしています。');
  const monthlyJson = String(pyodide.runPython('solve_monthly(SOLVER_INPUT_JSON, SOLVER_ANNUAL_JSON, PACKAGE_STRATEGY_JSON)'));
  pyodide.globals.set('SOLVER_MONTHLY_JSON', monthlyJson);

  postProgress('decoding', 'ソルバー結果をアプリケーション用データへ復元しています。');
  const outputJson = String(pyodide.runPython('merge_output(SOLVER_ANNUAL_JSON, SOLVER_MONTHLY_JSON)'));
  return JSON.parse(outputJson) as SolverOutput;
};

self.addEventListener('message', async (event: MessageEvent<SolverRequest>) => {
  if (event.data.type !== 'solve') {
    const response: SolverResponse = {
      type: 'error',
      message: '未対応の最適化リクエストです。',
    };
    self.postMessage(response);
    return;
  }

  try {
    // 簡易ソルバー (TS ヒューリスティック): Pyodide を使わず Worker 内で直接解く
    if (event.data.engine === 'heuristic') {
      postProgress('annual_solving', '簡易ソルバーで年間カード割当を計算しています。');
      const payload = solveHeuristic(event.data.payload, event.data.scope);
      postProgress('decoding', 'ソルバー結果をアプリケーション用データへ復元しています。');
      const response: SolverResponse = { type: 'result', payload };
      self.postMessage(response);
      return;
    }

    postProgress('initializing', 'Pyodide ランタイムを初期化しています。');
    const pyodide = await getPyodide();

    postProgress('loading_packages', 'Python パッケージを読み込んでいます。');
    const packageStrategy = await loadSolverPackages(pyodide);
    ensureSolverScript(pyodide);

    const payload = runSolver(pyodide, event.data.payload, packageStrategy, event.data.scope);
    const response: SolverResponse = { type: 'result', payload };
    self.postMessage(response);
  } catch (error) {
    const response: SolverResponse = {
      type: 'error',
      message: error instanceof Error ? error.message : '最適化ワーカーでエラーが発生しました。',
    };
    self.postMessage(response);
  }
});
