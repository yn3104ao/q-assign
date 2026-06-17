# Technical Rules & Coding Standards (技術ルールとコーディング規約)

## 1. 開発スタック
* **Framework**: React 18+ (Vite)
* **Language**: TypeScript (Strict Mode)
* **Styling**: Tailwind CSS, shadcn/ui (Radix UI)
* **State Management**: Zustand
* **Data Grid**: AG Grid (Community Edition)
* **Charts**: Recharts

## 2. React / UIコンポーネント規約
* **関数型コンポーネント**: 全てのコンポーネントは関数型で記述し、`React.FC` 型は使用しないこと（引数に直接型を定義する）。
* **スタイリング**: インラインスタイルや生CSSの使用は禁止。原則としてTailwind CSSのユーティリティクラスを使用し、複雑な動的スタイルには `clsx` や `tailwind-merge`（shadcn/uiの `cn` ユーティリティ）を活用すること。
* **副作用の制限**: `useEffect` の乱用を固く禁ずる。データのフェッチや重い計算のトリガーは、可能な限りイベントハンドラまたはZustandのStore内アクションで処理すること。

## 3. 状態管理 (Zustand) 規約
* **ロジックの分離**: ビジネスロジック（アサイン計算の前処理、シナリオの差分抽出など）はReactコンポーネント内に書かず、ZustandのStore（またはUsecase関数）にカプセル化すること。
* **セレクタの活用**: コンポーネントからStoreの値を読み取る際は、必ず個別のセレクタ（`useStore(state => state.value)`）を使用し、不要な再レンダリングを防ぐこと。

## 4. AG Grid 実装規約
* **Community版の厳守**: エンタープライズ版（Enterprise）の機能（Row Grouping, Pivot 等）は使用せず、必ずCommunity版のAPIの範囲内で実装すること。
* **パフォーマンス最適化**: セルのフォーマット（金額のカンマ区切り、時間の「h」付与）には、重いReactカスタムセルレンダラー（`cellRenderer`）ではなく、可能な限り軽量な `valueFormatter` を使用して描画パフォーマンスを稼ぐこと。

## 5. DOD (データ指向設計) と型定義規約
* **オブジェクト指向の禁止**: データモデルに `class` は一切使用しない。すべて純粋な `type` または `interface` で定義し、振る舞い（メソッド）を持たせないこと。
* **シリアライズの最適化**: UI層で保持するコアデータ（`employees`, `projects`, `assignments`）は、常に JSON.stringify 可能なプレーンなオブジェクトや配列を維持すること。Map や Set、Date オブジェクトをコアドメインデータに混入させてはならない（WebWorkerへの転送時にオーバーヘッドになるため）。

## 6. WebWorker / 非同期処理規約
* **メインスレッドの保護**: 最適化ソルバーの実行モックや、数万件の配列を操作するような重い前処理は、必ず `infrastructure` 層で管理される WebWorker（または非同期関数）内で実行し、UIのフリーズを回避すること。
