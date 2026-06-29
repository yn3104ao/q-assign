# 引継ぎメモ: QAS-7 → 後続ブランチ

## QAS-7 で完了したこと
- `src/infrastructure/` を新設し、最適化処理の WebWorker 境界を追加。
- `src/infrastructure/solver.worker.ts` を追加し、`{ type: 'solve', payload: AppState }` を受けて Worker 内でモック最適化を実行するようにした。
- `src/infrastructure/optimizationClient.ts` を追加し、Vite の module Worker 起動、メッセージ送受信、成功/失敗時の `terminate()` を一元化した。
- `src/usecases/store.ts` の `solveOptimization()` を Worker クライアント呼び出しへ差し替えた。
- 既存の `generateOptimizedMockData()` を再利用し、モック最適化ロジックの単一ソースを維持した。

## 設計上の注意（後続で踏襲）
- `optimizationClient.ts` と `solver.worker.ts` が、将来の実ソルバー接続点。
- Worker へ渡す `AppState` は plain array / object / number / string のみを維持する。`class` / `Map` / `Set` / `Date` は混ぜない。
- Store からは `runOptimization(currentData)` を呼ぶだけにし、Worker のライフサイクルや WASM 初期化詳細を usecases / presentation へ漏らさない。
- モック最適化を差し替える場合も、UI から見える `isSolving`、`baselineData`、`currentData`、`error` の挙動は維持する。

## 次の作業
- Steps 10-12 は実 Pyodide / PyQUBO / D-Wave neal WASM ソルバー連携。
- 実ソルバーは `src/infrastructure/optimizationClient.ts` と `src/infrastructure/solver.worker.ts` の境界に差し込む。
- 具体的には Worker 内で Pyodide / WASM 初期化、入力 `AppState` の solver 向け形式への変換、解の `AppState` への復元、エラー通知を実装する。
- 初回ロードや WASM 初期化が重くなる場合は、Worker の再利用・初期化進捗通知・キャンセル設計を検討する。

## 残課題
- 現在の Worker は 2.5 秒の遅延と `generateOptimizedMockData()` の実行のみで、実アニーリング計算は未実装。
- Worker 失敗時の UI は Store の `error` に日本語メッセージを保持するのみ。必要なら後続で toast / inline alert 表示を強化する。
- 実ブラウザでのボタン操作とメインスレッド非ブロッキングの目視確認は未実施。後続レビュー時に `cmd /c npm run dev` で確認する。

## Git / 運用
- GitHub Flow。`feature/QAS-<番号>-<slug>`、1ブランチ1チケット、squash マージでリニアヒストリー。
- このブランチは `feature/QAS-6-annual-roadmap` に stacked している。QAS-6 の取り込み順序に注意する。
- push 禁止。レビューは同フォルダ `PR.md` で行う。承認後のマージは担当が実施可。
