import type { AppState } from '@/domain/types';
import { generateOptimizedMockData } from '@/usecases/mockData';

export type SolverRequest = {
  type: 'solve';
  payload: AppState;
};

export type SolverResponse =
  | { type: 'result'; payload: AppState }
  | { type: 'error'; message: string };

const simulateAnnealingDelay = () => {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, 2500);
  });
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
    await simulateAnnealingDelay();
    const optimized = generateOptimizedMockData(event.data.payload);
    const response: SolverResponse = { type: 'result', payload: optimized };
    self.postMessage(response);
  } catch (error) {
    const response: SolverResponse = {
      type: 'error',
      message: error instanceof Error ? error.message : '最適化ワーカーでエラーが発生しました。',
    };
    self.postMessage(response);
  }
});
