# Q-Assign: システム設計書 (Architecture Document)

## 1. アーキテクチャの基本思想
本プロジェクトは、フロントエンドにおける高いUI描画パフォーマンスと、WASM/WebGPUを用いた重厚な最適化計算を両立させるため、**「クリーンアーキテクチャ（Clean Architecture）」**と**「データ指向設計（Data-Oriented Design: DOD）」**を融合させたハイブリッド設計を採用する。

AIエージェントによるコード生成時において、本設計書に記載された依存関係のルールとデータ構造の制約を絶対に遵守すること。

## 2. ディレクトリ構成と依存関係のルール
依存の方向は常に「外側（Presentation/Infrastructure）から内側（Domain/Usecases）」へ向かわなければならない。

```text
src/
├── domain/         # [内側] ドメインモデル・型定義
├── usecases/       # [中間] ビジネスロジック・状態管理
├── infrastructure/ # [外側] 外部連携 (WebWorker, WASM, WebGPU)
└── presentation/   # [外側] UIコンポーネント (React, AG Grid)

```

### 2.1 Domain層 (`src/domain/`)

* **役割**: システムのコアとなる純粋なデータ型とドメインルール（定数など）を定義する。
* **ルール**: ReactやブラウザAPIへの依存は一切禁止。純粋なTypeScriptのみで構成すること。

### 2.2 Usecases層 (`src/usecases/`)

* **役割**: アプリケーションのユースケース（シナリオ比較、スコア算出など）と状態管理（Zustand Store）を定義する。
* **ルール**: UIの描画ロジック（Hooks等）を含めないこと。状態管理は、最適化前後の「シナリオ差分」を保持できるよう設計すること。

### 2.3 Infrastructure層 (`src/infrastructure/`)

* **役割**: Pyodide (WASM) の初期化、WebWorkerの管理、および将来的なWebGPU(WGSL)との通信を担当する。
* **ルール**: Domain層のデータを、計算エンジンが処理しやすい形式（SoAに基づくプレーンな配列等）へシリアライズ／デシリアライズする責務を持つ。

### 2.4 Presentation層 (`src/presentation/`)

* **役割**: React、Tailwind CSS、shadcn/ui、AG Gridを用いたUIの描画。
* **ルール**: この層にビジネスロジックや重いデータ変換処理を記述することを固く禁ずる。Usecases層（Store）からデータを受け取り、描画するだけの「Dumb（愚か）」な存在に徹すること。

## 3. データ指向設計 (DOD) の徹底

WASMやWebGPUへ数万件の変数を渡す際のオーバーヘッドを極限まで減らすため、以下の設計を強制する。

* **OOP（オブジェクト指向）の禁止**:
`class Employee { calculateCost() { ... } }` のような、データと振る舞いが結合したクラスインスタンスを作成してはならない。
* **プレーンなデータ構造の維持**:
ソルバー（インフラ層）へデータを渡す際は、JSONオブジェクトの配列（AoS: Array of Structs）をフラットな `TypedArray` (`Float64Array`, `Int32Array`) や、プリミティブな多次元配列（SoA: Struct of Arrays）に変換しやすい状態を保つこと。
* **UI用データの遅延構築**:
「¥120,000」のような表示用フォーマットデータは状態（Store）には持たず、Presentation層で描画する直前に生成（またはAG Gridのフォーマッターを利用）すること。

## 4. WebWorkerアーキテクチャ (非同期処理)

QUBO行列の生成およびアニーリング処理は、メインスレッド（UI）をフリーズさせないため、必ずWebWorker内で実行されなければならない。

* **通信プロトコル**:
UI層がUsecases層の `solve()` を呼び出すと、Infrastructure層がWebWorkerへ `postMessage` でプレーンなデータを送信する。
* **状態の分離**:
計算中の「Loading」状態や、計算の「進捗（Progress）」はZustandで管理し、ユーザーにフィードバックを返すこと。
* **フォールバック境界**:
WASM (Pyodide) ソルバーの失敗時にサイレントフォールバックしてはならない。失敗は明示エラーとしてUIに表示し、ユーザーが明示的に選択した場合のみ、同一Worker内の TypeScript 製簡易ヒューリスティックソルバー（貪欲法+局所探索）で続行する。簡易ソルバーの解は `engine: 'heuristic'` として区別し、UIにバッジで明示すること。

## 5. 状態管理戦略 (Zustand)

シナリオ比較（Diff Viewer）を実現するため、Store内には以下の構造を保持すること。

* `baselineData`: ユーザーが編集・確定した最適化前のスナップショットデータ。
* `currentData`: 現在UI上で表示・編集されているデータ（最適化ソルバーから返却された結果で上書きされる）。
* 差分ハイライトは、Presentation層がこの2つの状態を比較することで実現する。
