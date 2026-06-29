# Pull Request: QAS-2 左側の余白と横スクロールバーの除去

> push 禁止環境のためレビュー用 PR ドラフトとして残す。承認後は担当者が squash マージ（リニアヒストリー）する。
> - ブランチ: `feature/QAS-2-fix-layout-gutter` → `main`（GitHub Flow / squash）
> - チケット: QAS-2

## 概要
ブラウザ表示時に左サイドバーのさらに左へ謎の余白が出て、横スクロールバーが表示される不具合を修正する。
原因はスキャフォールド（テンプレのヒーローページ用）の `#root` スタイルが残存していたこと。

## チケット
- QAS-2

## 変更内容
- `fix [QAS-2] :bug: remove stray left gutter and horizontal scrollbar`
  - `src/index.css`: `#root` をフルスクリーンSPA向けにリセット。
    固定幅 `width: 1126px` / 中央寄せ `margin: 0 auto` / `border-inline` / `text-align: center` を撤去し、
    `width: 100%; margin: 0; text-align: left` に変更。
  - `src/App.tsx`: アプリ最外層を `w-screen`(100vw) → `w-full` に変更し、
    縦スクロールバー幅分の横はみ出しを防止。

## 原因
スキャフォールド由来の `#root` が `width: 1126px; margin: 0 auto; ...` で固定幅・中央寄せになっており、
フルスクリーン（`w-screen`=100vw）のアプリ本体と噛み合わず、中央寄せの auto マージン分が左の余白として表示され、
100vw のはみ出しで横スクロールバーが出ていた。

## 影響範囲
- グローバルレイアウト（`#root`）とアプリシェルの幅指定のみ。業務ロジック・データには影響なし。

## アーキテクチャ確認
- [x] presentation 層の表示調整のみ（usecases/domain 不変）
- [x] `any` / `React.FC` 不使用
- [x] コア状態・ドメイン型に変更なし

## 確認手順
- [x] `cmd /c npm run build`（成功）
- [ ] 動作確認: `cmd /c npm run dev` → 左サイドバー左の余白が消え、横スクロールバーが出ないことを確認（ライト/ダーク両方）

## レビュー観点・申し送り
- `#root` のテンプレ残骸は他にも装飾系（`border-inline` 等）があったが、レイアウト不具合に直結する部分のみ最小修正した。
