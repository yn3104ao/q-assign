# Pull Request: QAS-6 年間ロードマップの実装

> push 禁止環境のためレビュー用 PR ドラフトとして残す。承認後は担当者が squash マージ（リニアヒストリー）する。
> - ブランチ: `feature/QAS-6-annual-roadmap` → `main`（GitHub Flow / squash）
> - チケット: QAS-6
> - この PR は `feature/QAS-5-diff-viewer` ベースの stacked PR として扱う。

## 概要
12ヶ月の需要予測と、メンバーごとの特別条項カード使用状況を確認できる年間ロードマップ画面を追加する。
現段階では実ソルバー未接続のため、モック年間データと「超大域最適化を実行」ボタンによる再生成で、将来の年間モデル連携のデータフローを可視化する。

## チケット
- QAS-6

## 変更内容
- `feat [QAS-6] :sparkles: add annual roadmap screen`
  - `src/domain/types.ts`: `MonthlyDemand` / `CardAllocation` / `AnnualRoadmap` の plain 型を追加。
  - `src/usecases/mockData.ts`: 12ヶ月の需要・供給見通しと特別条項カード割当を生成する `generateAnnualRoadmap` を追加。
  - `src/usecases/store.ts`: `annualRoadmap`、`runAnnualOptimization()`、年間需要/カード使用 selector を追加。
  - `src/presentation/AnnualRoadmap.tsx`: Recharts の需要チャート、カード使用サマリー、月別タイムラインを追加。
  - `src/App.tsx`: 年間計画タブのプレースホルダーを実画面へ差し替え。
  - `.ai/01_plan.md`: Step 6.5 を完了状態へ更新。

## 影響範囲
- domain: 年間モデル用の plain interface 追加のみ。既存の `Employee` / `Project` / `Assignment` 構造は変更しない。
- usecases: 年間ロードマップの生成・集計ロジックを追加。既存の月次マトリックス、KPI、Diff selector は維持。
- presentation: 年間計画タブが実表示へ変更される。ロードマップ未生成時は日本語の empty-state を表示。

## アーキテクチャ確認
- [x] 年間需要とカード使用の派生計算は usecases の generator / selector に配置
- [x] presentation は selector 結果の描画と render 時フォーマットに限定
- [x] domain 型は class / Map / Set / Date を含まない plain data
- [x] `any` / `React.FC` 不使用
- [x] Zustand action は `runAnnualOptimization()` として将来の WebWorker/WASM 接続点を明示

## 確認手順
- [x] `cmd /c npm run build`（成功）
- [ ] 動作確認: `cmd /c npm run dev` → 年間計画タブで需要チャート、カード使用サマリー、月別タイムラインが表示されることを確認
- [ ] 動作確認: 「超大域最適化を実行」ボタンで年間ロードマップがモック再生成されることを確認

## 申し送り
- この PR は QAS-5 Diff Viewer 実装に stacked しているため、レビュー時は QAS-5 差分を先に確認する。
- 年間ソルバーは未実装。今回追加した `runAnnualOptimization()` が将来の WebWorker/WASM 連携の差し替えポイント。
- 現在のカード割当は `specialClauseCards` を上限にしたモックで、月次マトリックスの稼働上限へ自動反映する処理は後続課題。
