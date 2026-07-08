# Q-Assign Copilot Instructions

## このプロジェクトが解くこと
Q-Assign は約30人規模の組織向けの、人員アサインの **検知・検証・調整支援** ツール。「この作業はこの人」という配置は概ね既に決まっている前提で、ゼロから最適配置を生成するのが目的ではない。主な用途は次の3つ:
1. **超過検知** — 決まった作業者の工数溢れや、予定時点での残業時間超過がないかを検知する。
2. **不足調整の提案** — 工数が余っている人に、どの案件へ入ってもらうかという数字上の調整を提案する。
3. **手修正の影響チェック** — 人間が手で調整した結果が、他の制約(残業時間・予算上下限など)を侵していないか検証する。
主役はあくまで人間の手作業による調整。アプリは制約違反の可視化と数値調整のサポートに徹し、ブラウザ完結(サーバ/AI不要、Zip展開→ブラウザで動く)を最優先する。オートアサイン(自動最適配置)はあくまでボタンから明示的に起動する**オプション機能**で、ユーザーが使いたい時のみ動く。常時の自動配置や全置換は前提としない。

## アルゴリズム/計算アーキテクチャ
- 中心は制約チェック。`selectAlerts`(稼働上限超過・必要工数未達・予算超過の検出)、`selectTotalCost`、`selectAIConfidenceScore` のように、Store のデータから制約違反とコストを評価するセレクタが本体機能。
- 最適化(QUBO/アニーリング)による**オートアサイン**は残すが、ボタン(`solveOptimization()`)から明示起動するオプション機能。`infrastructure` 層の WebWorker + Pyodide (WASM) で実装済みで、`solver.py` が QUBO を構築し dwave-neal（micropip 導入不可時は numpy 自前SA）でアニーリングする。Pyodide 本体は現状 CDN からロード（将来 Zip 配布時にオフライン同梱へ移行予定）。数式の詳細は `docs/4_Algorithm.md` 参照(年間カード→月次の2層、スラック変数の対数エンコード、`SCALE=10000`)。WASM 失敗時のサイレントフォールバックは禁止。エラー表示の「簡易ソルバーで続行」ボタンをユーザーが押したときだけ、TS 製ヒューリスティック(`heuristicSolver.ts`、貪欲法+局所探索)で解き、解には「簡易ソルバー解」バッジを明示する。
- 外注は基本単価1.5倍換算、案件は工数/予算上下限を持ち、`totalRequiredHours===0` の R&D バッファ枠は制約対象外で余剰の受け皿になる。手調整の影響は `baselineData` と `currentData` の差分で可視化する。

## 最初に読むファイル
- `.ai/00_persona.md`: 日本語での応答、フロントエンド中心の役割、禁止事項。
- `.ai/01_plan.md`: 現在どのフェーズ/Stepを進めているか。完了したStepは更新前提。
- `.ai/02_tech_rules.md`: React + TypeScript + Tailwind/shadcn + Zustand + AG Grid の実装規約。
- `docs/2_Specification.md`: 画面要件、KPI、Diff Viewer、年間計画の仕様。
- `docs/3_Architecture.md`: Clean Architecture と DOD、WebWorker 境界、依存方向。
- `docs/4_Algorithm.md`: ソルバーやスラック変数まわりを触るときだけ参照。

## 実行コマンド
PowerShell 実行ポリシーの影響を避けるため、npm コマンドは `cmd /c` 経由で実行する。

| 目的 | コマンド |
| --- | --- |
| 開発サーバー | `cmd /c npm run dev` |
| 本番ビルド | `cmd /c npm run build` |
| ESLint | `cmd /c npm run lint` |
| 単一ファイルの ESLint | `cmd /c npm exec eslint -- src\\App.tsx` |

`package.json` にテストスクリプトはまだ定義されていない。
現状の lint ベースラインでは `src/components/ui/button.tsx` の `buttonVariants` エクスポートが `react-refresh/only-export-components` に引っかかる。

## アーキテクチャ概要
- 目標構成は `src/domain -> src/usecases -> src/infrastructure / src/presentation` の Clean Architecture。`domain` は純粋な型、`usecases` は Zustand と業務ロジック、`infrastructure` は WebWorker / WASM / WebGPU 境界、`presentation` は描画専用。
- 現在の実装は過渡期で、UI シェルと各タブのプレースホルダーは `src/App.tsx` に集約されている。一方で状態と計算ロジックは `src/usecases/store.ts`、モックデータと最適化シミュレーションは `src/usecases/mockData.ts` に分離されている。
- シナリオ比較は `baselineData` と `currentData` の 2 系統を保持して実現する。`loadMockData()` が両方を初期化し、`solveOptimization()` が必要なら baseline を確保したうえで `currentData` を更新する。Diff 表示や KPI はこの 2 状態を比較/切替して成立している。
- コアデータは `src/domain/types.ts` の `Employee` / `Project` / `Assignment` / `AppState`。ここは JSON シリアライズ可能なプレーンデータだけで構成し、将来 `infrastructure` で SoA や TypedArray に変換して Worker 側へ渡す前提。
- `src/usecases/mockData.ts` は「全メンバー × 全案件」の組み合わせを必ず `assignments` に展開して 0h を補完している。将来 AG Grid のセル編集を実装するときも、この全組み合わせ前提を崩さない。

## このリポジトリ固有の規約
- ユーザー向け文言、コードコメント、コミットメッセージは日本語で統一する。
- `React.FC` と `any` は使わない。関数コンポーネントは引数へ直接型を付け、TypeScript strict を維持する。
- React コンポーネントには業務ロジックや重い変換を書かない。計算、差分判定、スコア算出、更新ロジックは `usecases` 側へ置く。
- Zustand はストア丸ごと参照ではなくセレクタ前提。不要な再レンダリングを避けるため、`useStore(state => state.value)` 形式で読む。
- 編集値は UI で自由入力しても、保存値は `updateAssignment()` 側で 10h 単位に丸めて 0 未満を禁止する。アサイン時間の正規化は Store で一元化する。
- `Project.totalRequiredHours === 0` の案件は「バッファ調整枠 (R&D)」として扱う。必要工数未達や予算超過アラートの対象外で、余剰工数の受け皿になる。
- 外注メンバー (`Employee.type === 'external'`) のコストは常に基本単価の 1.5 倍換算。`selectTotalCost` と案件別コスト計算もこの前提でそろえる。
- 表示用フォーマットは状態に保持せず描画時に作る。金額は `¥...`、時間は `...h`、AG Grid を使う箇所では `cellRenderer` より `valueFormatter` を優先する。
- コア状態やドメイン型に `class` / `Map` / `Set` / `Date` を混ぜない。WebWorker と WASM へ渡すため、プレーンな配列・オブジェクトを維持する。
- shadcn/ui は初期化済みで、`components.json` は `radix-nova` + Tailwind v3 前提。`npx shadcn init` の再実行は既存設定を壊すので避ける。

## Git 運用ルール
- ブランチ戦略は **GitHub Flow**。`main` へ直接コミットせず、機能単位でブランチを切る。
  - ブランチ名: `feature/QAS-<番号>-<short-slug>`。**1ブランチ=1チケット**（コミットのチケット番号はブランチ内で1種類）。
  - マージは **squash** で、**リニアヒストリー**を維持する（マージコミットを作らない）。
  - PR 提出 = main へマージしたいタイミング。承認後のマージは担当者が実施してよい。
- コミットは意味単位で分割する。1コミット1目的。
- フォーマット: `<type> [QAS-<番号>] <gitmoji> <要約>` 例: `feat [QAS-1] :wrench: add AG Grid matrix`
  - `<type>`: Conventional Commits の種別 (feat / fix / refactor / docs / chore など)。
  - `[QAS-<番号>]`: チケット番号必須。
  - `<gitmoji>`: gitmoji を1つ (`:wrench:` 等) を入れる。
  - 要約は英語で書く。コミットメッセージ本文は英語で良い。
- PR はテンプレ `.github/PULL_REQUEST_TEMPLATE.md` に沿って記載し、説明・コメントは日本語、チケット番号と確認手順を埋める。
- **`.steering/` 運用**: ブランチごとに `.steering/QAS-<番号>-<slug>/` フォルダを作り、ブランチ単位の文書を残す。
  - `PR.md`: PR コメント（テンプレ準拠・日本語）。push 禁止環境ではこれをレビュー用 PR とみなす。
  - `HANDOFF.md`: 次ブランチ／後続作業への引継ぎ（残課題・前提・申し送り）。
  - フォルダはブランチに含めてコミットし、squash マージで main にも PR 履歴として残す。
