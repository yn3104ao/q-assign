# 引継ぎメモ: QAS-4 → 後続ブランチ

## QAS-4 で完了したこと
- `src/presentation/KpiDashboard.tsx` を追加し、ダッシュボードタブを実グラフ表示へ差し替え。
- KPIカードで以下を表示。
  - 総アサインコスト
  - AI自信度スコア
  - アラート件数
  - リソース総工数
- Recharts で以下を可視化。
  - リソース比率（自社 vs 外注）のドーナツチャート
  - 案件別コストの棒グラフ
  - メンバー別稼働状況（アサイン工数 vs 通常上限）の棒グラフ
- `src/usecases/store.ts` に表示用集計 selector を追加。
  - `selectResourceRatio`
  - `selectTotalAssignedHours`
  - `selectProjectCosts`
  - `selectMemberUtilization`
- `.ai/01_plan.md` の Step 7 を完了状態へ更新。

## 設計上の注意（後続で踏襲）
- ダッシュボードの集計・派生ロジックは presentation に置かず、引き続き usecases の selector に集約する。
- 金額・時間の整形は render 時のみ行い、Store や selector の戻り値には整形済み文字列を保持しない。
- 外注コストは基本単価の1.5倍換算。案件別コストも `selectTotalCost` と同じ前提で揃える。
- `totalRequiredHours === 0` の R&D バッファ枠は、制約検知からは除外しつつ、表示する場合は「（バッファ）」と明示する。

## 残課題
- ダッシュボードは現在シナリオ単体の可視化まで。Scenario A/B の差分グラフや増減表示は Step 8 の Diff Viewer で検討する。
- メンバー別稼働状況は通常上限との比較のみ。特別条項カード適用後の拡張上限やカード残枚数の可視化は年間ロードマップ側で扱う予定。
- 実ブラウザでのレスポンシブ表示確認は未実施。`cmd /c npm run dev` での目視確認を後続レビュー時に行う。

## Git / 運用
- GitHub Flow。`feature/QAS-<番号>-<slug>`、1ブランチ1チケット、squash マージでリニアヒストリー。
- このブランチは `feature/QAS-3-detection-model` に stacked している。QAS-3 の取り込み順序に注意する。
- push 禁止。レビューは同フォルダ `PR.md` で行う。承認後のマージは担当が実施可。
