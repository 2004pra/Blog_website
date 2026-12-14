# Koma — to do

## Now
- [ ] Media move: Cloudinary → Cloudflare R2 (images, videos, PDFs, profile photos)
  - [ ] R2 bucket + public URL + CORS (dashboard)
  - [ ] Worker: presigned upload URLs, accept R2 URLs in posts/videos/profile
  - [ ] Frontend: upload to R2, shrink images in the browser, poster frame for videos
  - [ ] Copy old files from Cloudinary to R2 and rewrite the URLs in Mongo
  - [ ] Turn off Cloudinary once nothing points at it

## Features for anime / manga people
1. [ ] Spoiler-safe episode / chapter threads — tag a post "Ep 12" / "Ch 140"; blurred until you mark it watched
2. [ ] "Currently watching / reading" shelf on profiles with progress (Jikan / MyAnimeList API)
3. [ ] Manga page maker — drop 3–6 images, get a page layout with panel borders and speech bubbles
4. [ ] Relay manga — one person starts panel 1, others add the next panels, shown as one page
5. [ ] Season tab — anime airing this season (Jikan), each with its posts and reels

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
