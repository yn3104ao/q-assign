# HANDOFF: QAS-8 自動最適化機能の本実装

## このブランチでやったこと
- モックだったオートアサインを Pyodide + QUBO アニーリングの本実装へ置換（詳細は PR.md）。
- 年間（超大域）と月次（大域）の 2 層モデルを 1 つの Worker 内で連続実行するフローを確立。

## 前提・設計判断
- **Pyodide 本体は CDN ロード** (`https://cdn.jsdelivr.net/pyodide/v314.0.2/full/`)。npm の `pyodide` パッケージは `loadPyodide` の型と API のためだけに使用。
- **pyqubo / dwave-neal は micropip で実行時に導入を試行**し、失敗しても Python 内 numpy 自前SAで解く（`solver.py` の `_sample_qubo`）。JS へのフォールバックは仕様として禁止。
- 年間需要予測は AppState に無いため、`serializer.ts` が mockData と同じ月次形状 (`monthlyShape`) から生成して渡している。
- 「今月」= 年間モデルの month=1 と仮定し、month=1 のカード使用から月次の実効稼働上限 L_i を算出。
- annual スコープ実行時は月次アサインを変更しない（`deserializeOptimizationResult` の scope 分岐）。

## 残課題・申し送り
1. **オフライン化 (Zip 配布対応)**: Pyodide の WASM アセットと Python wheel をリポジトリ同梱 or Vite アセット化する必要がある。初回実行はネットワーク必須。
2. **年間需要予測の入力化**: 現状はモック形状から自動生成。将来は UI から需要予測を入力し AppState (または別スライス) に持たせるべき。
3. **アニーリングのパラメータ調整**: num_reads / sweeps は控えめ（20〜24 reads）。実データ規模（30人）ではチューニング余地あり。解品質が不安定な場合は γ 係数と温度スケジュールを見直す。
4. **キャンセル機能**: 長時間実行時の中断 (worker.terminate + 状態リセット) は未実装。
5. **generateOptimizedMockData / generateAnnualRoadmap(optimized=true)**: mockData 内に残置。テスト・デモ用に温存したが、不要になれば削除可。
6. **月次モデルの変数規模**: 30人×案件数×スロットで数千変数になると自前SAは遅くなる可能性。その際は dwave-neal 前提化か WebGPU 化を検討。

## 検証方法
- Python ロジック単体: `solver.py` を CPython + numpy で import し、`solve_annual` → `solve_monthly` → `merge_output` を JSON で流すスモークテストが可能（strategy は `{"pyqubo": false, "neal": false}` で自前SAパスを通す）。
- ブラウザ: dev サーバー起動 → 最適化実行 → 進捗表示 → Diff 画面で差分確認。オフラインでエラー表示を確認。
