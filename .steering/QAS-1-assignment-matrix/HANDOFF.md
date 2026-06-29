# 引継ぎメモ: QAS-1 → 後続ブランチ

このファイルはブランチ間の引継ぎ用。QAS-1 で着手したが完了していない作業と、
後続ブランチで前提となる設計上の注意点を残す。

## QAS-1 で完了したこと
- プロジェクト雛形・ドメイン型・Zustand ストア・モックデータ。
- AG Grid マトリックス（Scenario B 編集、`valueFormatter`、稼働上限超過セルのハイライト）。
- `selectAlerts` の検知: (1) 稼働上限超過、(2) 必要工数未達、(3) 予算上限超過、(4) 予算下限割れ。
- copilot-instructions / PR テンプレ / 検知優先の計画。

## 未完了・後続で対応すること
1. **カード年5回上限・拡張枠 L_i の検知**（最優先・要ドメイン型拡張）
   - 現状 `src/domain/types.ts` の `Employee` に残業カード枚数・拡張上限のフィールドが無いため検知不能。
   - 超大域（年間）モデルの実装と合わせて型拡張 →`selectAlerts` に検知ルール追加。
   - 数式は `docs/4_Algorithm.md`（年間カード→月次の2層、スラック変数の対数エンコード、SCALE=10000）参照。
2. **検知UIの拡張（Step 6.3 続き）**
   - グリッドに予算逸脱・工数未達の「行合計/列合計」を表示。
   - 余剰工数（バッファ枠 `totalRequiredHours===0`）への振り分け提案の可視化。
3. **KPI ダッシュボード（Step 7 / Recharts）**、**Diff Viewer（Step 8）**、**年間計画ロードマップ（Step 6.5）**。
4. **オートアサイン（Step 9-12）**: WebWorker → Pyodide/PyQUBO/neal。`solveOptimization()` は現状モック。
   - 位置づけはボタン起動のオプション機能。常時自動配置・全置換は前提にしない。

## 設計上の注意（後続で踏襲）
- 検知はソルバー不要（reduce/compare の評価）。`docs/4_Algorithm.md` のペナルティ項が検知ルールに1:1対応。
- コア状態/ドメイン型はプレーンのみ（class/Map/Set/Date 禁止）。Worker/WASM へ渡すため。
- 外注コストは基本単価1.5倍。`totalRequiredHours===0` はバッファ枠でアラート対象外。
- 編集値は `updateAssignment` で 10h 丸め・0未満禁止に一元化。
- AG Grid は Community + 新 Theming API。`valueFormatter` を優先（`cellRenderer` より）。

## Git / 運用
- GitHub Flow。`feature/QAS-<番号>-<slug>`、1ブランチ1チケット。
- squash マージでリニアヒストリー。承認後のマージは担当が実施可。
- push 禁止。レビューは同フォルダ `PR.md` で行う。
- 後続作業は**着手前に**ブランチを切ること。
