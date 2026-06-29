# Pull Request: QAS-7 WebWorker モック最適化基盤

> push 禁止環境のためレビュー用 PR ドラフトとして残す。承認後は担当者が squash マージ（リニアヒストリー）する。
> - ブランチ: `feature/QAS-7-worker-mock` → `main`（GitHub Flow / squash）
> - チケット: QAS-7
> - この PR は `feature/QAS-6-annual-roadmap` ベースの stacked PR として扱う。

## 概要
月次アサインの「最適化を実行」ボタンで呼ばれるモック最適化を、メインスレッドの `setTimeout` + 同期計算から Vite の module WebWorker へ移す。
現段階では計算内容は既存の `generateOptimizedMockData()` を再利用したモックのまま維持し、将来の Pyodide / PyQUBO / neal WASM ソルバーを差し込む infrastructure 境界を用意する。

## チケット
- QAS-7

## 変更内容
- `feat [QAS-7] :construction_worker: run mock optimization in a web worker`
  - `src/infrastructure/solver.worker.ts`: `solve` メッセージを受け、Worker 内で遅延シミュレーションとモック最適化を実行。
  - `src/infrastructure/optimizationClient.ts`: Vite の `new Worker(new URL(...), { type: 'module' })` で Worker を起動し、成功/失敗時に terminate する薄いクライアントを追加。
  - `src/usecases/store.ts`: `solveOptimization()` から Worker クライアントを呼び出すよう変更し、UI から見える `isSolving` / `baselineData` / `currentData` / `error` の挙動は維持。
  - `.steering/QAS-7-worker-mock/PR.md`: レビュー用 PR ドラフトを追加。
  - `.steering/QAS-7-worker-mock/HANDOFF.md`: 後続作業への引継ぎを追加。

## 影響範囲
- infrastructure: 最適化 Worker とクライアント境界を新設。
- usecases: `solveOptimization()` の実行先を Worker に差し替え。既存 selector、更新ロジック、年間ロードマップ処理は変更しない。
- domain: `AppState` は plain data のまま Worker に送受信する。型追加や構造変更はなし。
- presentation: UI コンポーネントの変更なし。ボタン押下後の見え方は従来どおり。

## アーキテクチャ確認
- [x] 最適化の非同期実行境界を `src/infrastructure` に配置
- [x] Worker へ渡すデータは `AppState` の plain object / array / number / string のみ
- [x] モック最適化ロジックは既存の pure function `generateOptimizedMockData()` を再利用
- [x] presentation へ業務ロジックや Worker ライフサイクルを漏らさない
- [x] `any` / `React.FC` 不使用

## 確認手順
- [x] `cmd /c npm run build`（成功）
- [ ] 動作確認: `cmd /c npm run dev` → 月次アサイン画面で「最適化を実行」ボタンを押し、約2.5秒後に Scenario B が更新されることを確認
- [ ] 動作確認: 最適化実行中のローディング表示と、完了後のアラート/KPI/Diff 表示が従来どおり更新されることを確認

## 申し送り
- この PR は `feature/QAS-6-annual-roadmap` ベースの stacked PR。レビュー時は QAS-6 差分を先に確認する。
- 今回は WebWorker 境界の追加が目的で、最適化アルゴリズム自体は従来のモックを維持している。
- Steps 10-12 で予定している実 Pyodide / PyQUBO / neal WASM ソルバーは、`optimizationClient.ts` と `solver.worker.ts` の境界へ差し込む。
