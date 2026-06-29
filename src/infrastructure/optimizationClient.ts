import type { AppState } from '@/domain/types';
import type { SolverRequest, SolverResponse } from './solver.worker';

export const runOptimization = (input: AppState): Promise<AppState> => {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' });

    const finish = () => {
      worker.terminate();
    };

    worker.addEventListener('message', (event: MessageEvent<SolverResponse>) => {
      finish();

      if (event.data.type === 'result') {
        resolve(event.data.payload);
        return;
      }

      reject(new Error(event.data.message));
    });

    worker.addEventListener('error', (event) => {
      finish();
      reject(new Error(event.message || '最適化ワーカーでエラーが発生しました。'));
    });

    // 将来の Pyodide / WASM ソルバーは、このクライアントと Worker の境界に差し込む。
    const message: SolverRequest = { type: 'solve', payload: input };
    worker.postMessage(message);
  });
};
