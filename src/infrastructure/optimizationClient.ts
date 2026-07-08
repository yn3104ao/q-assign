import type { AppState } from '@/domain/types';
import type { SolverEngine, SolverRequest, SolverResponse, SolverScope } from './solver.worker';
import {
  deserializeOptimizationResult,
  serializeSolverInput,
  type OptimizationResult,
  type SolverStage,
} from './serializer';

let worker: Worker | null = null;
let activeReject: ((reason?: unknown) => void) | null = null;

export type { OptimizationResult, SolverStage } from './serializer';
export type { SolverEngine, SolverScope } from './solver.worker';

const getWorker = () => {
  if (!worker) {
    worker = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' });
  }
  return worker;
};

export const runOptimization = (
  input: AppState,
  onProgress?: (stage: SolverStage, message: string) => void,
  scope: SolverScope = 'full',
  engine: SolverEngine = 'wasm',
): Promise<OptimizationResult> => {
  return new Promise((resolve, reject) => {
    if (activeReject) {
      reject(new Error('別の最適化ジョブが実行中です。'));
      return;
    }

    const solverInput = serializeSolverInput(input);
    const solverWorker = getWorker();
    activeReject = reject;

    const cleanup = () => {
      solverWorker.removeEventListener('message', handleMessage);
      solverWorker.removeEventListener('error', handleError);
      activeReject = null;
    };

    function handleMessage(event: MessageEvent<SolverResponse>) {
      if (event.data.type === 'progress') {
        onProgress?.(event.data.stage, event.data.message);
        return;
      }

      cleanup();

      if (event.data.type === 'result') {
        resolve(deserializeOptimizationResult(input, event.data.payload, scope, engine));
        return;
      }

      reject(new Error(event.data.message));
    }

    function handleError(event: ErrorEvent) {
      cleanup();
      reject(new Error(event.message || '最適化ワーカーでエラーが発生しました。'));
    }

    solverWorker.addEventListener('message', handleMessage);
    solverWorker.addEventListener('error', handleError);

    const message: SolverRequest = { type: 'solve', payload: solverInput, scope, engine };
    solverWorker.postMessage(message);
  });
};
