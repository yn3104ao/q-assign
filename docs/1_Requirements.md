# Project Overview
あなたはシニア・フロントエンドエンジニアおよびアーキテクトです。
これから、社内のリソース最適化（アサイン計画）をシミュレーションするための、ブラウザ完結型SPA「Workforce Optimizer (仮)」のプロトタイプを構築します。
最終的にはWASM(Pyodide)およびWebGPUを用いた数理最適化ソルバーと結合しますが、今回のフェーズでは「UIシェル」「状態管理」「モックデータでの画面描画」を完成させることが目標です。

# Tech Stack
- Framework: React (Vite環境)
- Language: TypeScript
- Styling: Tailwind CSS
- UI Components: shadcn/ui (Radix UI)
- Data Grid: AG Grid (Community版で可、エクセルライクな操作感を実現)
- Charts: Recharts
- State Management: Zustand (複雑なシナリオ比較・履歴管理を行うため)

# Design System & UI/UX Guidelines
- **Theme**: データ密度の高いモダンなエンタープライズSaaS風（例: Vercel, Linear）。
- **Colors**: 信頼感のあるSlate/Blueを基調とし、アラート（残業超過、外注利用など）には視認性の高いRed/Orangeを使用。
- **Layout**: 左側にナビゲーションバー、メインエリアに巨大なデータグリッドとダッシュボードを配置するフルスクリーンレイアウト。

# Core Entities (Business Terms)
システム内で使用する文言は、以下の一般的なビジネス用語を使用すること。
- Internal Investment / Idle -> "バッファ調整枠 (R&D)"
- Mid-Manager Fixed Cost -> "裁量労働枠 (固定コスト)"
- Overtime Limit Exceeded -> "特別条項適用 (スポット拡張)"
- External Dummy Worker -> "外部リソース (調達ベンダー)"

# Core Features to Implement

## 1. Data Input & Matrix View (AG Grid)
- 縦軸に「メンバー（自社＋外部リソース）」、横軸に「案件（月ごとのスロット）」を配置したマトリックス表。
- 交差するセルに「アサイン時間（h）」を入力・表示できる。
- セルの編集、行の追加・削除が可能。

## 2. Dashboard & Visualization (Recharts)
以下のメトリクスを可視化するダッシュボード。
- 全体の利益率の変化（棒グラフ/折れ線）
- 自社リソース vs 外部リソースの利用比率（円グラフ/積み上げ棒グラフ）
- 制約違反（残業上限オーバーなど）のペナルティスコア推移

## 3. Scenario Comparison & Diff Viewer
- Zustandを用いて、再計算前の状態（Scenario A）と計算後の状態（Scenario B）を保持する。
- 状態をトグルで切り替え可能にし、アサイン時間が変化したセル、またはアラートが発生したセルを背景色（薄い緑/赤）でハイライトする。

## 4. UI/UX Refinements (QoE Improvements)
- 金額データは生数字ではなく、必ず「¥120,960,000」のように人間が読みやすいフォーマット（カンマ区切り等）で表示すること。
- ダッシュボードに「AI自信度スコア（ルール遵守率とコスト削減率から算出）」を円グラフ等のグラフィカルなUIで表示し、ユーザーが提案を受け入れやすい工夫を凝らすこと。

# Execution Plan (for Parallel Agents)
以下のステップで段階的に実装を進めてください。

- [ ] Step 1: Vite + Tailwind + shadcn/ui の初期セットアップとルーティング/レイアウトシェルの作成。
- [ ] Step 2: Zustandによる状態管理の構築と、Faker等を用いたダミーデータ（メンバー、案件）の生成ロジック作成。
- [ ] Step 3: AG Gridを用いた「マトリックスアサイン表」のコンポーネント実装（Step 2のモックデータを流し込む）。
- [ ] Step 4: Rechartsを用いたダッシュボードコンポーネントの実装。
- [ ] Step 5: Scenario Diff（差分ハイライト）ロジックの実装とUIへの反映。
- [ ] Step 6: 将来のWASM/WebGPUソルバー連携に向けた、非同期の `calculateOptimization(data)` インターフェース（現在はモックの `setTimeout` で結果を返すだけ）の用意。
