# 交換「出す」が完了しない件の修正・すぐ取り下げへの対応

## 根本原因
- サーバー側（`claim_onboarding_reward` / `claim_completed_onboarding_rewards`、いずれも
  `EXISTS (SELECT 1 FROM user_items WHERE user_id = _uid AND for_trade)` で `trade-offer` を判定）は正しく、
  修正不要と確認した。
- クライアントの `useToggleForTrade`（グッズ詳細のスイッチなど）と `TradeOfferPicker`（出品ピッカー）は、
  出品成功後に `onboarding-checklist` などのクエリを invalidate するだけで、
  `OnboardingRewardWatcher` に直接「確認して」と頼む `requestOnboardingRewardCheck()` を呼んでいなかった。
  `invalidateQueries` はキャッシュに該当クエリが存在しないと何もトリガーしないため、他画面の
  キャッシュが無い状態で出品すると、画面遷移やタブ復帰まで報酬確認が走らず「完了しない」ように見えていた。
- `OnboardingChecklist.tsx` の `trade-offer` 完了判定が `hasTradeOffer`（現在 `for_trade=true` のものがあるか）
  だけだったため、達成後に取り下げるとチェックリストが再び未完了に戻っていた
  （`favorites`/`decorate` ステップで直前に修正済みだった抜け漏れと同じパターン）。

## 直した内容（クライアントのみ、SQL変更なし）
- `src/hooks/trade/useToggleForTrade.ts`: `for_trade: true` への更新成功時に `requestOnboardingRewardCheck()` を呼ぶ。
- `src/components/trade/TradeOfferPicker.tsx`: 同様に `requestOnboardingRewardCheck()` を呼ぶ
  （既存の `claim_onboarding_reward` 直呼びと合わせて二重に確実化）。
- `src/components/onboarding/OnboardingChecklist.tsx`: `trade-offer` の完了判定を
  `hasTradeOffer || claimedSteps.has('trade-offer')` に変更。一度報酬を受け取っていれば、
  後で取り下げてもガイドが未完了に戻らない。
- すぐ取り下げられる導線を追加:
  - `TradeMatchingSection` の「交換に出している」サムネイル（最大3件表示）に × を常時表示し、タップで
    `useToggleForTrade` を使って即取り下げ。
  - `TradeOfferPicker` 上部に「いま交換に出しているグッズ」帯を追加し、1タップで取り下げ。
  - 出品トースト（`offeredToast`）に「取り下げる」アクションボタンを追加（誤タップの取り消しをその場で）。
- `src/translations/modules/trade.ts`: 取り下げ関連の ja/en キーを追加
  （`picker.withdrawAria` / `picker.withdrawShort` / `picker.withdrawnToast`、既存の `picker.mineTitle` を再利用）。

## ファイル変更
- `src/components/onboarding/OnboardingChecklist.tsx`
- `src/hooks/trade/useToggleForTrade.ts`
- `src/components/trade/TradeOfferPicker.tsx`
- `src/components/trade/TradeMatchingSection.tsx`
- `src/translations/modules/trade.ts`

## 動作確認
- `npm run typecheck` — 成功
- `npm run test:tours` — 成功（`trade-offer` ステップの `data-tour="trade-offer-cta"` は維持）
- `npx eslint`（変更ファイルのみ） — warning/error なし
- 並行PR（#177/#178, decorate step3）が先に main へマージされていたため、main に rebase してから
  push。`OnboardingChecklist.tsx` は双方が触っていたが、変更箇所（favorites 判定 vs trade-offer 判定）が
  別行だったため衝突なく両方の修正が共存している。

## PR / マージ
- PR: https://github.com/koko1056-inv/collectify/pull/179
- マージ: 済み（main へ squash merge, 2026-10-23T11:58:40Z, merge commit `a4fa88d`）

## ライブノート
- 今回の修正はクライアントのみ（SQLなし）。Vercel が main への merge を検知して自動デプロイする
  ため、デプロイ側の追加作業は不要。
- サーバーの報酬判定ロジック（`claim_onboarding_reward` / `claim_completed_onboarding_rewards`）は
  今回調査のみで変更していない（prod 適用済みのロジックは正しいことを確認した）。
