# Pull Request: QAS-1 アサイン調整マトリックスと制約検知の基盤

> push 禁止環境のためレビュー用 PR ドラフトとして残す。承認後は担当者が squash マージ（リニアヒストリー）する。
> - ブランチ: `feature/QAS-1-assignment-matrix` → `main`（GitHub Flow / squash）
> - チケット: QAS-1

## 概要
Q-Assign の主目的である「制約違反の検知・検証・手調整支援」の土台を実装する。
プロジェクト雛形・ドメイン/状態管理・AG Grid マトリックス・制約検知ロジックまでを通し、
人間が手で調整した結果をリアルタイムに検証できる最小構成を整えた。
オートアサインはボタン起動のオプション機能という位置づけを文書・計画に明記した。

## チケット
- QAS-1

## 変更内容（コミット単位）
- `chore [QAS-1] :wrench: project scaffold and tooling`
  - Vite + React + TS + Tailwind v3 + shadcn/ui + ESLint の雛形と設定一式。
- `feat [QAS-1] :sparkles: add domain types, store and base UI`
  - `src/domain/types.ts`（Employee/Project/Assignment/AppState、プレーン型）。
  - `src/usecases/store.ts`（Zustand。baseline/current の2系統、`updateAssignment` で10h丸め）。
    併せて `selectAlerts` に**予算下限割れ検知**を追加。
  - `src/usecases/mockData.ts`、UIシェル（`App.tsx` 等）、`index.css` に超過ハイライト用クラス。
- `feat [QAS-1] :sparkles: add AG Grid matrix with hours formatter and cap-overflow highlight`
  - `src/presentation/MatrixGrid.tsx`（縦メンバー×横案件、Scenario B でインライン編集→`updateAssignment`、
    `valueFormatter` で `h` 表示、稼働上限超過メンバーのセルを色分け）。
  - `App.tsx` のマトリックスタブを実グリッドに差し替え。
- `docs [QAS-1] :memo: add copilot instructions, PR template and detection-first plan`
  - `.github/copilot-instructions.md`、`.github/PULL_REQUEST_TEMPLATE.md`、検知優先に再構成した `.ai/01_plan.md` 他。
- `chore [QAS-1] :wrench: add default scaffold assets`
  - 雛形同梱アセット。

## 影響範囲
- `presentation`: AG Grid 導入とマトリックス描画（新規）。
- `usecases`: 制約検知（予算下限割れ追加）・状態更新（既存に追記）。
- `domain`: 型定義（新規）。
- ドキュメント/設定一式。

## アーキテクチャ確認
- [x] 依存方向を守った（presentation → usecases → domain）
- [x] コンポーネントに業務ロジックを書かず usecases に置いた（検知・丸めは Store/セレクタ）
- [x] コア状態に class / Map / Set / Date を混ぜていない（プレーン & JSONシリアライズ可）
- [x] `any` / `React.FC` 不使用、Zustand はセレクタ参照
- [x] 制約検知（工数/残業/予算上下限）に影響する変更を確認済み

## 確認手順
- [x] `cmd /c npm run build`（成功）
- [x] `cmd /c npm run lint`（既存 baseline の `button.tsx` の `react-refresh/only-export-components` のみ。新規ファイルは指摘なし）
- [ ] 動作確認: `cmd /c npm run dev` → アサイン調整タブで Scenario B に切替→セル編集→稼働上限超過時に赤ハイライト/アラート件数が増えることを確認

## レビュー観点・申し送り
- **カード年5回上限／拡張枠 L_i の検知は未実装**（詳細は同フォルダ `HANDOFF.md`）。
- 予算逸脱・工数未達の「行/列合計」表示は今後の検知UI拡張で追加予定。
- 既存 lint baseline（`button.tsx`）は本PRのスコープ外のため未修正。
