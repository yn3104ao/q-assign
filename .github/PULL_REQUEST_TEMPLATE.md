## 概要
<!-- 何を・なぜ変更したかを簡潔に。背景や課題も記載。 -->

## チケット
<!-- 例: QAS-1 -->
- QAS-

## 変更内容
<!-- 主要な変更を意味単位で箇条書き。 -->
-

## 影響範囲
<!-- 触れた層 (domain / usecases / infrastructure / presentation)、影響する画面・制約検知など。 -->
-

## アーキテクチャ確認 (該当チェック)
- [ ] 依存方向を守った (presentation/infrastructure → usecases → domain)
- [ ] コンポーネントに業務ロジックを書かず usecases に置いた
- [ ] コア状態に class / Map / Set / Date を混ぜていない (プレーン & JSONシリアライズ可)
- [ ] `any` / `React.FC` 不使用、Zustand はセレクタ参照
- [ ] 制約検知 (工数/残業/予算上下限/カード回数) に影響する場合は確認済み

## 確認手順
- [ ] `cmd /c npm run build`
- [ ] `cmd /c npm run lint`
- [ ] 動作確認: <!-- 手順を記載 -->

## スクリーンショット / 補足
<!-- 任意 -->
