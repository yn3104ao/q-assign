# PR: 明示オプトイン式フォールバックソルバー (TS ヒューリスティック)

## 概要
QAS-8 で WASM (Pyodide) ソルバー失敗時は明示エラーで停止する設計としたが、オフライン環境等では最適化機能が一切使えなかった。本 PR では「サイレントフォールバック禁止」の方針を維持したまま、**ユーザーがエラー表示内の「簡易ソルバーで続行」ボタンを明示的に押したときだけ**、TypeScript 製ヒューリスティックソルバー（貪欲法 + 局所探索）で同じスコープを再実行できるようにする。

## チケット
- QAS-9

## 変更内容
- `src/infrastructure/heuristicSolver.ts` (新規): SolverInput/SolverOutput 互換の純粋関数として実装。
  - 月次: 単価の安い順に必要工数未達案件へ 10h スロットを貪欲割当（予算上限を尊重、工数一致を優先）→ スロット移動の局所探索でペナルティ（工数一致 > 稼働上限 > 予算上下限 > 総コスト、QUBO と同じ優先度）を改善。余剰の自社工数はバッファ枠へ集約。
  - 年間: 需要超過月へ不足量の大きい順に、拡張枠の大きいメンバーからカードを割当（年5枚・1ヶ月1枚を遵守）。
- `src/infrastructure/solver.worker.ts`: `SolverRequest` に `engine: 'wasm' | 'heuristic'` を追加。heuristic 時は Pyodide を初期化せず Worker 内で TS ソルバーを直接実行。
- `src/infrastructure/optimizationClient.ts` / `serializer.ts`: `runOptimization(..., engine)` へ拡張し、`OptimizationResult.engine` でどちらの解かを返す。
- `src/usecases/store.ts`: 最適化フローを `executeOptimization(scope, engine)` に共通化。`lastSolverEngine`（解の出所）と `failedScope`（WASM 失敗したスコープ）を追加し、`solveWithHeuristicFallback()` は failedScope があるときのみ実行可能。簡易ソルバー自体の失敗時は再フォールバック先を提示しない。
- `src/App.tsx`: エラー表示に「簡易ソルバーで続行 (WASM不使用)」ボタンを追加。フォールバック解のときはサイドバーに「簡易ソルバー解」バッジを常時表示。
- `docs/3_Architecture.md` / `.github/copilot-instructions.md`: フォールバック境界の方針を追記。

## 影響範囲
- infrastructure（Worker プロトコル・簡易ソルバー追加）、usecases（フォールバック状態管理）、presentation（ボタン・バッジ）。
- WASM 成功時の挙動は不変（ボタンもバッジも表示されない）。
- 簡易ソルバーの解も既存の `selectAlerts` で通常どおり制約検証される。

## アーキテクチャ確認 (該当チェック)
- [x] 依存方向を守った (presentation/infrastructure → usecases → domain)
- [x] コンポーネントに業務ロジックを書かず usecases に置いた
- [x] コア状態に class / Map / Set / Date を混ぜていない (プレーン & JSONシリアライズ可)
- [x] `any` / `React.FC` 不使用、Zustand はセレクタ参照
- [x] 制約検知 (工数/残業/予算上下限/カード回数) に影響する場合は確認済み

## 確認手順
- [x] `cmd /c npm run build`
- [x] `cmd /c npm run lint` (既知の button.tsx 1件のみ)
- [x] TS ソルバー単体スモークテスト (node --experimental-strip-types):
  - 案件必要工数 200/150/100h をちょうど達成
  - 全メンバーが実効稼働上限以内、カード配分は全員年5枚以内
  - annual スコープでは assignments を返さない（月次アサイン現状維持）
- [ ] ブラウザ動作確認:
  1. オフライン状態で「最適化を実行 (WASM)」→ エラー表示と「簡易ソルバーで続行」ボタンが出る
  2. ボタン押下 → 簡易解が反映され「簡易ソルバー解」バッジが表示される
  3. オンラインで WASM 実行成功 → バッジが消える

## スクリーンショット / 補足
- フォールバックは常にユーザーのボタン操作を起点とし、自動実行の設定は意図的に用意していない（解の品質差を暗黙に混入させないため）。
