# 引継ぎメモ: QAS-6 → 後続ブランチ

## QAS-6 で完了したこと
- `src/presentation/AnnualRoadmap.tsx` を追加し、年間計画タブを実ロードマップ表示へ差し替え。
- 年間ロードマップで以下を表示。
  - 12ヶ月の需要予測と通常供給上限の比較チャート
  - メンバー別の特別条項カード使用サマリー
  - 月別カード割当タイムライン
- `src/domain/types.ts` に年間モデル用の plain 型を追加。
  - `MonthlyDemand`
  - `CardAllocation`
  - `AnnualRoadmap`
- `src/usecases/mockData.ts` に `generateAnnualRoadmap()` を追加。
- `src/usecases/store.ts` に年間ロードマップ状態、超大域最適化モック action、年間表示用 selector を追加。
- `.ai/01_plan.md` の Step 6.5 を完了状態へ更新。

## 設計上の注意（後続で踏襲）
- 年間需要やカード使用の集計ロジックは presentation に置かず、引き続き usecases の generator / selector に集約する。
- 金額・時間・カード枚数の整形は render 時のみ行い、Store や domain には整形済み文字列を保持しない。
- `AnnualRoadmap` は WebWorker/WASM へ渡す前提で、plain array / object / number / string のみを維持する。
- `runAnnualOptimization()` は将来の超大域ソルバー接続点。現在はモック再生成のみ。

## 残課題
- 年間ロードマップのカード割当はモック。実ソルバー（Pyodide / PyQUBO / neal）との接続は未実装。
- 年間モデルで決めた月別拡張上限を、月次マトリックス（大域）の制約チェックへ反映する処理は未実装。
- 実ブラウザでのチャート表示、横スクロール、ボタン操作の目視確認は未実施。`cmd /c npm run dev` で後続レビュー時に確認する。

## Git / 運用
- GitHub Flow。`feature/QAS-<番号>-<slug>`、1ブランチ1チケット、squash マージでリニアヒストリー。
- このブランチは `feature/QAS-5-diff-viewer` に stacked している。QAS-5 の取り込み順序に注意する。
- push 禁止。レビューは同フォルダ `PR.md` で行う。承認後のマージは担当が実施可。
