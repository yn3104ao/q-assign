# Pull Request: QAS-5 Diff Viewer の実装

> push 禁止環境のためレビュー用 PR ドラフトとして残す。承認後は担当者が squash マージ（リニアヒストリー）する。
> - ブランチ: `feature/QAS-5-diff-viewer` → `main`（GitHub Flow / squash）
> - チケット: QAS-5
> - この PR は `feature/QAS-4-kpi-dashboard` ベースの stacked PR として扱う。

## 概要
Scenario A（確定前）と Scenario B（手調整/最適化後）のアサイン工数差分を AG Grid のマトリックスで確認できる Diff Viewer を追加する。
メンバー×案件ごとの増減、メンバー別合計差分、案件別合計差分、総コスト差分を同一画面で確認できるようにする。

## チケット
- QAS-5

## 変更内容
- `feat [QAS-5] :sparkles: add scenario diff viewer`
  - `src/usecases/store.ts`: Scenario A/B のアサイン差分マトリックス selector と総コスト差分 selector を追加。
  - `src/presentation/DiffGrid.tsx`: AG Grid を用いた差分表示、凡例、総コスト差分サマリーを追加。
  - `src/App.tsx`: シナリオ比較タブのプレースホルダーを `DiffGrid` に差し替え。
  - `src/index.css`: 工数増加（赤）/工数減少（緑）の差分ハイライトクラスを追加。
  - `.ai/01_plan.md`: Step 8 を完了状態へ更新。

## 影響範囲
- usecases: 既存 selector は維持し、差分表示用の派生 selector を追加。外注コストは既存の `selectTotalCost` と同じく基本単価の1.5倍で算出。
- presentation: シナリオ比較タブが実 Diff Viewer に変更される。baseline/current がない場合は日本語メッセージを表示。
- domain: 型追加なし。plain object / array 前提を維持。

## アーキテクチャ確認チェックリスト
- [x] 差分計算・集計ロジックは usecases の selector に配置
- [x] presentation は selector の結果を AG Grid props と表示フォーマットへ渡す責務に限定
- [x] `any` / `React.FC` 不使用
- [x] 表示用フォーマットは render 時に実施し、状態や selector 戻り値へ保持しない
- [x] `baselineData` / `currentData` の null を安全に扱う

## 確認手順
- [x] `cmd /c npm run build`（成功）
- [ ] 動作確認: `cmd /c npm run dev` → シナリオ比較タブで差分マトリックス、凡例、総コスト差分が表示されることを確認

## 申し送り
- この PR は QAS-4 KPI ダッシュボード実装に stacked しているため、レビュー時は QAS-4 差分を先に確認する。
- 工数増加は赤、工数減少は緑としている。コスト増減の直感に合わせ、追加投入を注意色で確認する方針。
- Vite ビルド時に既存の CSS / chunk size 警告が出る場合があるが、今回の修正範囲外。
