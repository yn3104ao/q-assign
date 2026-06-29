# Pull Request: QAS-3 制約検知モデルと合計表示の拡張

> push 禁止環境のためレビュー用 PR ドラフトとして残す。承認後は担当者が squash マージ（リニアヒストリー）する。
> - ブランチ: `feature/QAS-3-detection-model` → `main`（GitHub Flow / squash）
> - チケット: QAS-3
> - この PR は `main` ベースの stacked PR として扱う。

## 概要
特別条項適用カードを Employee の任意フィールドとして追加し、通常稼働上限・拡張稼働上限の検知を強化する。
あわせて AG Grid のマトリックスにメンバー別合計列と案件別合計フッターを追加し、手調整時の過不足を確認しやすくする。

## チケット
- QAS-3

## 変更内容
- `feat [QAS-3] :sparkles: add special-clause card detection and grid totals`
  - `src/domain/types.ts`: `Employee` に `specialClauseCards` / `extendedMaxHours` を任意フィールドとして追加。
  - `src/usecases/mockData.ts`: 自社メンバーへ特別条項カード枚数と拡張稼働上限のモック値を設定。
  - `src/usecases/store.ts`: 通常上限超過時のカード有無メッセージと、拡張稼働上限超過アラートを追加。
  - `src/presentation/MatrixGrid.tsx`: 右固定の「合計」列と、下固定の「案件合計」行を追加。
  - `src/index.css`: 合計行の視認性を高めるスタイルを追加。
  - `.ai/01_plan.md`: Step 6.2 / 6.3 の完了状態を更新。

## 影響範囲
- domain: `Employee` の任意フィールド追加のみ。既存データはそのまま有効。
- usecases: `selectAlerts` の検知結果が増える可能性あり。R&D バッファ枠の除外ルールは維持。
- presentation: MatrixGrid の表示列・固定フッター行が増える。編集対象は案件セルのみで、合計行・合計列は編集不可。

## アーキテクチャ確認チェックリスト
- [x] domain はプレーンな任意フィールド追加のみ（class / Map / Set / Date 不使用）
- [x] 制約検知ロジックは usecases の selector に配置
- [x] presentation は表示用合計の計算を `useMemo` に閉じ、Store 更新は既存 action を使用
- [x] `any` / `React.FC` 不使用
- [x] AG Grid の表示整形は `valueFormatter` を使用

## 確認手順
- [x] `cmd /c npm run build`（成功）
- [ ] 動作確認: `cmd /c npm run dev` → 合計列・案件合計行が表示され、上限超過時に合計列も赤系で強調されることを確認

## 申し送り
- `specialClauseCards` は現時点では「残枚数」として扱い、月別・年間消費履歴の管理は未実装。
- 拡張上限超過時は通常上限超過アラートも同時に出る。UI 側で重要度順に並べ替える場合は後続で検討する。
