# Koma — to do

## Now
- [x] Media move: Cloudinary → Backblaze B2 (all 21 old files copied, URLs rewritten)
- [ ] After a few days of it working: remove the Cloudinary keys and /get-signature
- [ ] Later, with a card: B2 → Cloudflare R2 (change src/lib/media.js, copy the bucket)

## Features for anime / manga people
1. [x] Spoiler-safe episode / chapter threads — tag a post "Ep 12" / "Ch 140"; blurred until you mark it watched (series pages at /series/:type/:malId)
2. [ ] "Currently watching / reading" shelf on profiles — progress API already exists (GET /users/:id/progress); needs the profile UI
3. [ ] Manga page maker — drop 3–6 images, get a page layout with panel borders and speech bubbles
4. [ ] Relay manga — one person starts panel 1, others add the next panels, shown as one page
5. [ ] Season tab — anime airing this season (AniList), each with its posts and reels

## Effects (proposed, not built)
- [ ] Ink stamp on like
- [ ] New posts burn in
- [ ] Speed lines on reel hover
- [ ] Sparks / ink drops / sakura on the profile card (per accent)

## Redesign left
- [ ] Watch page, Create modal / editor, Communities, Notifications
- [ ] Mobile pass (tab bar, drawer, profile card on phones)
- [ ] Edit profile screen with live card preview

## Older
- [ ] TryIt text carries into the editor
- [ ] Reattach old password-account content (batman, kunal022) to their Google accounts
