# Koma — project notes for Claude

Social app: written stories + video blogs, likes/comments (videos only), follows.
Live: https://koma-7.vercel.app (Vercel, auto-deploys on push to `main`) · API: https://koma-api.prashant37364.workers.dev (Cloudflare Worker in `Backend-node/`, Google Sign-In only, ~1.3s per DB request). `Backend/` (Flask, Render) is kept for learning only.

## Working rules
- Run commands yourself (git, npm, dev server, build, lint) — this overrides `.agents/AGENTS.md`. Still ask before pushing or deploying.
- **Don't change `Backend/`** unless explicitly asked. The frontend must work with the API as it is.
- Keep checks cheap: `npx vite build` + `npx eslint src` from `Frontend/`. Take screenshots only when asked or for a final check.

## Run locally
- Frontend: `npm --prefix Frontend run dev` (port 5173). `Frontend/.env.development.local` sets `VITE_API_URL` + `VITE_GOOGLE_CLIENT_ID`. Worker: `cd Backend-node; npx wrangler dev` (secrets in git-ignored `.dev.vars`); deploy is `npx wrangler deploy` — ask first.
- Backend (optional): `cd Backend; .\venv\Scripts\Activate.ps1; python hello.py` (reads `Backend/.env`).

## Frontend stack
React 19 + Vite, Tailwind CSS v4 (tokens in `src/index.css`), Motion (`motion/react`), Lenis smooth scroll, TanStack Query, Sonner toasts, lucide-react icons. JavaScript, no TypeScript.

## Frontend map (`Frontend/src`)
- `api/client.js` — `request()` wrapper (base URL, JWT, errors, fires 401 event), `uploadToCloudinary()`
- `api/endpoints.js` — every backend route in one object `api.*`
- `api/queries.js` — all data hooks (`usePosts`, `useVideos`, `useToggleLike`, `useMyProfile`…). Components never call `fetch` directly.
- `auth/` — `AuthProvider` (localStorage keys `authToken`, `user`, `profilePicUrl`; session JWT from the Worker lasts 7 days) and `useAuth()`
- `app/` — `App.jsx` routes, `AppShell` layout (`Rail` icon sidebar, `SidePanel` trending, `TabBar` mobile, `PageHeader`, `CreateModal`)
- `pages/` — Landing (logged-out `/`), Home (`/`, `/explore`), Videos, Watch (`/watch/:id`), Profile (`/profile`, `/users/:id`), PostEditor (create + edit), UploadVideo, AuthPage, Search, About, Terms, NotFound
- `components/ui/` — Button, Avatar, Menu, Modal, Logo, `bits.jsx` (Page, Reveal, Tag, EmptyState, WakeNote)
- `components/feed/`, `components/video/` — feed items, VideoPlayer, LikeButton, Comments, VideoCard
- `lib/format.js` — `parseDate` (backend dates are UTC with no timezone), `timeAgo`, Cloudinary `videoThumbnail`/`videoStream`; `lib/feed.js` — merged feed, creators, trending

## Backend quirks to remember
- Posts have no likes/comments and no profile pics; video list carries `profile_pic_url` (reused for avatars).
- Video `likes` field is stale — real counts come from `/likes/like_count/:id`.
- Comments, views, profiles, follows all require a token.
- `/users/:id/profile` returns posts/videos without ids — match against the global lists instead.
- Videos play from the uploaded file as is (`videoStream` returns the URL unchanged). Derived Cloudinary versions were dropped: they answered 423, handed back half-finished files (a 1:44 video showing 0:01) and were bigger than small originals. New uploads are compressed on the way in (folder `koma/`).
- Sidebar "People" lists only who you follow and your followers (`app/Connections.jsx`). Top-level nav links use `replace` so Back doesn't walk through every tab. Pages are prefetched on idle and feed lists are cached in localStorage (`main.jsx`). No Lenis, no gradients: flat colour only.
- Worker CPU: every DB request costs 15–150 ms CPU (free limit 10 ms) because of the per-request Mongo connection. Keep requests per screen low — lists carry like/comment counts and `liked` so items don't fetch their own.

## Worker notes
- Workers free plan = 10 ms CPU/request, so no bcrypt; auth is Google ID-token verification (`Backend-node/src/lib/auth.js`).
- One MongoDB connection per request (Workers forbids reusing sockets across requests) — see `src/lib/db.js`.
- Pending: reattach old password-account content (batman, kunal022) to their new Google accounts; site redesign to look less AI-made and less oversized.
