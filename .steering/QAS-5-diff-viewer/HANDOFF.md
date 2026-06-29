# 引継ぎメモ: QAS-5 → 後続ブランチ

## QAS-5 で完了したこと
- `src/presentation/DiffGrid.tsx` を追加し、シナリオ比較タブを実差分表示へ差し替え。
- Diff Viewer で以下を表示。
  - メンバー×案件ごとのアサイン工数差分
  - メンバー別の合計工数差分（右固定列）
  - 案件別の合計工数差分（下固定行）
  - Baseline / Current の総コストと差分
- `src/usecases/store.ts` に差分 selector を追加。
  - `selectAssignmentDiffMatrix`
  - `selectDiffSummary`
- 差分ハイライト色を `src/index.css` に追加。
  - 工数増加: 赤（追加投入・コスト増の確認対象）
  - 工数減少: 緑（削減・バッファ化の確認対象）
- `.ai/01_plan.md` の Step 8 を完了状態へ更新。

## 設計上の注意（後続で踏襲）
- シナリオ差分の計算は presentation に置かず、引き続き usecases の selector に集約する。
- 金額・時間・符号付き差分の整形は render 時のみ行い、Store や selector の戻り値には整形済み文字列を保持しない。
- 外注コストは基本単価の1.5倍換算。差分コストも `getCostPerHour` を通じて既存計算と揃える。
- `baselineData` / `currentData` は null の可能性があるため、表示コンポーネント側でもメッセージ表示で安全に扱う。

## 残課題
- 現在は工数差分のマトリックス表示まで。セル単位のコスト差分ツールチップや、差分だけを抽出するフィルタは未実装。
- 実ブラウザでの横スクロール、固定列、固定下部行の目視確認は未実施。`cmd /c npm run dev` で後続レビュー時に確認する。
- 年間ロードマップや WebWorker 実装後は、Scenario B 更新フローとの連携表示を再確認する。

## Git / 運用
- GitHub Flow。`feature/QAS-<番号>-<slug>`、1ブランチ1チケット、squash マージでリニアヒストリー。
- このブランチは `feature/QAS-4-kpi-dashboard` に stacked している。QAS-4 の取り込み順序に注意する。
- push 禁止。レビューは同フォルダ `PR.md` で行う。承認後のマージは担当が実施可。
