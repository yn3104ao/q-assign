# PR: 自動最適化機能の本実装 (Pyodide + QUBO アニーリング)

## 概要
これまでモック（3秒待って固定解を返す）だったオートアサイン機能を、WebWorker 上の Pyodide (WASM) で実際に QUBO を構築しアニーリングで解く本実装に置き換えた。年間カード最適化（超大域）と月次アサイン最適化（大域）の両方を `docs/4_Algorithm.md` の数式仕様に沿って実装している。失敗時はサイレントフォールバックせず、UI に明示エラーを表示して停止する。

## チケット
- QAS-8

## 変更内容
- `src/infrastructure/solver.py` (新規): 年間カード QUBO（年5回上限のスラック対数エンコード、需要不足最小化）と月次アサイン QUBO（必要工数一致 γ_req=1000、稼働上限 γ_limit=1000、予算上下限 γ_budget=10、SCALE=10000、R&D バッファ除外、外注1.5倍、10h スロット）を実装。dwave-neal 利用可否に応じて numpy 自前シミュレーテッドアニーリングへ切替（Python 内で完結、JS フォールバックなし）。
- `src/infrastructure/solver.worker.ts`: Pyodide 初期化（CDN ロード、モジュールスコープでキャッシュ）、micropip による pyqubo / dwave-neal 導入試行、進捗通知（initializing / loading_packages / annual_solving / monthly_solving / decoding）、scope（full / annual）対応。
- `src/infrastructure/serializer.ts` (新規): AppState → SoA プレーン配列への変換と、ソルバー出力 → AppState / AnnualRoadmap への復元（全メンバー×全案件 0h 補完維持）。annual スコープ時は月次アサインを現状維持。
- `src/infrastructure/optimizationClient.ts`: `runOptimization(input, onProgress?, scope?)` へ拡張。Worker を再利用し、進捗コールバック・型付きエラー伝播・多重実行ガードを実装。
- `src/usecases/store.ts`: `solveOptimization`（年間→月次一括）と `runAnnualOptimization`（年間のみ）を実ソルバー接続。`solvingStage` / `solvingMessage` を追加。
- `src/App.tsx`: サイドバーに進捗フェーズ表示と失敗時の明示エラー表示を追加。失敗時は Scenario B / Diff への自動遷移を抑止。
- `src/presentation/AnnualRoadmap.tsx`: 超大域最適化ボタンを実ソルバーへ接続し、実行中表示を追加。
- `src/vite-env.d.ts` (新規): `*.py?raw` インポートの型宣言。
- `package.json`: `pyodide` 依存追加。

## 影響範囲
- infrastructure（Worker / WASM 境界の本実装化）、usecases（最適化アクションと進捗状態）、presentation（進捗・エラー表示、年間計画ボタン）。
- Scenario A/B、Diff Viewer、KPI、selectAlerts の既存挙動はデータ形状互換のため変更なし。
- Pyodide 本体と Python パッケージは現状 CDN / PyPI から取得（初回実行時にネットワーク必要）。Zip 配布でのオフライン同梱は今後の課題（HANDOFF 参照）。

## アーキテクチャ確認 (該当チェック)
- [x] 依存方向を守った (presentation/infrastructure → usecases → domain)
- [x] コンポーネントに業務ロジックを書かず usecases に置いた
- [x] コア状態に class / Map / Set / Date を混ぜていない (プレーン & JSONシリアライズ可)
- [x] `any` / `React.FC` 不使用、Zustand はセレクタ参照
- [x] 制約検知 (工数/残業/予算上下限/カード回数) に影響する場合は確認済み

## 確認手順
- [x] `cmd /c npm run build`
- [x] `cmd /c npm run lint` (既知の button.tsx 1件のみ)
- [x] 動作確認:
  1. `cmd /c npm run dev` で起動し初期データをロード
  2. サイドバー「最適化を実行 (WASM)」を押下 → 進捗フェーズ（初期化→パッケージ→年間→月次→復元）が表示され、完了後 Scenario B / Diff 画面へ遷移
  3. 年間計画タブ「超大域最適化を実行」→ カード配分と需要グラフのみ更新され、月次アサインは変化しない
  4. オフライン状態で実行 → サイドバーに赤いエラー表示、モック解へのフォールバックが起きない
- [x] Python ロジックのローカル検証: 案件必要工数 200/150/100h をちょうど達成、カード配分が全員年5枚以内であることを確認

## スクリーンショット / 補足
- QUBO 変数規模: 月次で約 7人×4案件×20スロット ≈ 560 変数 + スラック。ブラウザで数秒〜十数秒で解ける規模。
- ハード制約を満たさない解が返った場合もエラーにせずそのまま返し、既存の `selectAlerts` が違反を検知・可視化する設計。
