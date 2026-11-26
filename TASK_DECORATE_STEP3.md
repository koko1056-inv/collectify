# Bugfix: はじめてガイド step3「推しグッズを飾る」が部屋編集→保存で完了しない

Repo: /workspace/collectify-onboarding-fix (already cloned, on main @ 4d044a88)
Branch to create: `fix/onboarding-decorate-step3-complete`
Prod Supabase: dmgrgzysrzzgsajwqyrh
gh: GH_TOKEN from ~/.secrets/github_token_collectify (already usable via `gh`)
Related prior: PR #173 (merged) + migration `favorites_step_oshi_room_decorate` **already applied to prod** (version 20261023071357). Server `onboarding_step_done('favorites')` already ORs:
- favorite_item_ids length ≥ threshold, OR
- oshi_rooms.layout->'goods' array length > 0

Do NOT recreate that migration. Client is the gap.

## Root cause (pre-diagnosed — verify then fix)

### Bug A (primary — UI never checks room goods)
`src/components/onboarding/OnboardingChecklist.tsx` queryFn computes:
```
hasFavorites5: favCount >= Math.max(1, Math.min(5, itemCount))
```
from `profiles.favorite_item_ids` only. It never reads `oshi_rooms.layout.goods`.
So even after decorate→save writes goods and `requestOnboardingRewardCheck()` / `claim_completed_onboarding_rewards` succeeds, the checklist checkmark stays incomplete.

Also `completed` uses `hasFavorites5`, NOT `claimedSteps.has('favorites')`. Claimed reward alone does not mark the row done.

### Bug B (flow — has items but 0 favorites → empty decorate)
Checklist routes `favorites` to `/oshi?guide=favorites&decorate=1` whenever `hasItem` (user_items≥1), even if `favorite_item_ids` is empty.
Oshi room goods come from `useCompanions()` → `get_my_oshi_goods` → favorite_item_ids. With 0 favorites, `goodsIds=[]`, user can only edit wallpaper/furniture; `layout.goods` stays `[]`; server still returns not-done. Tour copy says "置いて保存" but there is nothing to place.

Prod signal (approx): many oshi_rooms have goods but favorites incomplete; few favorites claims — UI/flow mismatch confirmed by code review.

## Required fix

1. **Align client detection with server** in `OnboardingChecklist.tsx`:
   - favorites done if ANY of:
     - existing favorite_item_ids threshold, OR
     - current user's `oshi_rooms.layout->goods` jsonb array length > 0 (select layout or a cheap exists), OR
     - `claimedSteps.has('favorites')` (already loaded from onboarding_rewards)
   - Keep Japanese comments style of the file.
   - Invalidate / refetch still works via existing OnboardingRewardWatcher + queryKey `onboarding-checklist`.

2. **Fix routing when hasItem but no favorites**:
   - If user has ≥1 user_item AND favorite_item_ids length > 0 (or companions available): keep decorate path `/oshi?guide=favorites&decorate=1`.
   - If user has items but **0** favorites: send to pick path `/me?guide=favorites` (me-oshi-goods), NOT empty decorate.
   - Update `guideTasks.ts` comments if needed; keep variants for /oshi when decorate is appropriate.

3. **Save path sanity** (light touch only if needed):
   - `useSaveOshiRoom` already calls `requestOnboardingRewardCheck()` — keep it.
   - Ensure after successful save, checklist query is invalidated (watcher already invalidates on claim; also consider invalidating `onboarding-checklist` on save success so checkmark updates even before claim toast). Prefer minimal change: if detection includes layout.goods, invalidate `["onboarding-checklist", userId]` in `useSaveOshiRoom` onSuccess (and similarly `useUpdateFavoriteItems` if not already).

4. **Tests**: extend `scripts/test-onboarding-tours.mjs` if it asserts guide paths; add/adjust any unit coverage for done detection if easy. Run `npm run test:tours` and `npm run typecheck` (or existing scripts).

5. **No new SQL required** unless you discover server still wrong (it is not). Do not apply duplicate migrations.

6. **Docs**: write `/workspace/collectify-onboarding-fix/DECORATE_STEP3.md` (brief): root cause, files changed, PR URL, live status (client deploy via Vercel on merge; no new prod SQL).

7. Open PR to main, merge if safe (same pattern as recent onboard PRs: typecheck/tours green, focused diff). Use Japanese PR title/body consistent with #173.

## Constraints
- Claude Code only (you). Do not use Cursor cloud agents.
- Do not print secrets/service_role.
- Do not change unrelated onboarding copy, invite, trade, etc.
- Do not fight with branch `feat/content-icons-and-starter-chips` in another workspace — stay in this clone and your branch.
- Prefer small focused PR.

## Final stdout
Print: root cause (1-2 sentences), PR URL, merged Y/N, live Y/N (Vercel will pick up main; note no new SQL), path to DECORATE_STEP3.md.
