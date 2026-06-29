# Pull Request: QAS-4 KPIダッシュボードの実装

> push 禁止環境のためレビュー用 PR ドラフトとして残す。承認後は担当者が squash マージ（リニアヒストリー）する。
> - ブランチ: `feature/QAS-4-kpi-dashboard` → `main`（GitHub Flow / squash）
> - チケット: QAS-4
> - この PR は `feature/QAS-3-detection-model` ベースの stacked PR として扱う。

## 概要
Recharts を用いた KPI ダッシュボードを追加し、現在シナリオの総コスト、AI自信度、アラート件数、総工数をカードで確認できるようにする。
あわせてリソース比率、案件別コスト、メンバー別稼働状況をグラフ化し、制約検知・手調整の判断材料を増やす。

## チケット
- QAS-4

## 変更内容
- `feat [QAS-4] :bar_chart: add Recharts KPI dashboard`
  - `src/usecases/store.ts`: ダッシュボード用の集計セレクタ（リソース比率、案件別コスト、メンバー別稼働状況、総工数）を追加。
  - `src/presentation/KpiDashboard.tsx`: KPIカードと Recharts の PieChart / BarChart を組み合わせた表示コンポーネントを追加。
  - `src/App.tsx`: ダッシュボードタブのプレースホルダーを `KpiDashboard` に差し替え。
  - `.ai/01_plan.md`: Step 7 を完了状態へ更新。

## 影響範囲
- usecases: 既存 selector は維持し、表示向けの集計 selector を追加。外注コストは既存同様に基本単価の1.5倍で算出。
- presentation: ダッシュボードタブの表示が実グラフへ変更される。データ未ロード時のガードは既存のまま維持。
- domain: 型追加なし。plain object / array 前提を維持。

## アーキテクチャ確認チェックリスト
- [x] 集計・派生ロジックは usecases の selector に配置
- [x] presentation は selector の結果をチャート props へ渡す表示責務に限定
- [x] `any` / `React.FC` 不使用
- [x] 表示用フォーマットは render 時に実施し、状態や selector 戻り値へ保持しない
- [x] R&D バッファ枠は案件別コスト表示で「（バッファ）」と明示

## 確認手順
- [x] `cmd /c npm run build`（成功）
- [ ] 動作確認: `cmd /c npm run dev` → KPIダッシュボードタブでカード、リソース比率、案件別コスト、メンバー別稼働状況が表示されることを確認

## 申し送り
- この PR は QAS-3 の制約検知モデル拡張に stacked しているため、レビュー時は QAS-3 差分を先に確認する。
- Vite ビルド時に lightningcss の `@theme` / `@utility` 警告と chunk size 警告が出るが、ビルド自体は成功している。既存 Tailwind / shadcn 由来の警告として今回の修正範囲外。
