# Koma — project notes for Claude

Stories anyone can continue (pivot in progress, see `PIVOT.md`): books, comics, webtoons, panel comics and picture books, read like real books; open stories branch at any chapter. The older social side (posts, video blogs, communities, follows) still runs.
Live: https://koma-7.vercel.app (Vercel, auto-deploys on push to `main`) · API: https://koma-api.prashant37364.workers.dev (Cloudflare Worker in `Backend-node/`, Google Sign-In or email + password, ~1.3s per DB request). `Backend/` (Flask, Render) is kept for learning only.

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
- `api/client.js` — `request()` wrapper (base URL, JWT, errors, fires 401 event), `uploadMedia()` (shrinks photos, adds a poster frame to videos)
- `api/endpoints.js` — every backend route in one object `api.*`
- `api/queries.js` — all data hooks (`usePosts`, `useVideos`, `useToggleLike`, `useMyProfile`…). Components never call `fetch` directly.
- `auth/` — `AuthProvider` (localStorage keys `authToken`, `user`, `profilePicUrl`; session JWT from the Worker lasts 7 days) and `useAuth()`
- `app/` — `App.jsx` routes, `AppShell` layout (`Rail` icon sidebar, `SidePanel` trending, `TabBar` mobile, `PageHeader`, `CreateModal`)
- Stories: `pages/Library.jsx` (`/library`), `Story.jsx` (`/story/:workId`, branch tree), `Read.jsx` (`/read/:chapterId`, book reader), `StoryEditor.jsx` (`/create`, `/create/:format`, `/read/:id/continue`, `/read/:id/edit`); `components/story/` (`Book` page-flip, `Faces` covers/end page, `TextEditor` Tiptap, `PageUploader`, `PanelComposer`/`PanelPage`, `StoryText` renders Tiptap JSON); `lib/story.js` formats, fonts, layouts. Worker: `routes/works.js`.
- `pages/` — Landing (logged-out `/`), Home (`/`, `/explore`), Videos, Watch (`/watch/:id`), Profile (`/profile`, `/users/:id`), PostEditor (create + edit), UploadVideo, AuthPage, Search, About, Terms, NotFound
- `components/ui/` — Button, Avatar, Menu, Modal, Logo, `bits.jsx` (Page, Reveal, Tag, EmptyState, WakeNote)
- `components/feed/`, `components/video/` — feed items, VideoPlayer, LikeButton, Comments, VideoCard
- `lib/format.js` — `parseDate` (backend dates are UTC with no timezone), `timeAgo`, `videoThumbnail` (our videos: `<url>.jpg`; old Cloudinary ones: URL transform)/`videoStream`; `lib/feed.js` — merged feed, creators, trending

## Backend quirks to remember
- Posts have no likes/comments and no profile pics; video list carries `profile_pic_url` (reused for avatars).
- Video `likes` field is stale — real counts come from `/likes/like_count/:id`.
- Comments, views, profiles, follows all require a token.
- `/users/:id/profile` returns posts/videos without ids — match against the global lists instead.
- Media lives in a private Backblaze B2 bucket (`koma-media-px7`, eu-central-003, 10 GB free). The browser uploads to the Worker (`PUT /media/upload`), which streams into B2; files are served from `GET /media/<key>` (`Backend-node/src/lib/media.js`). The DB stores `https://<worker>/media/<key>`, never a storage URL, so switching store (e.g. to R2) is that one file plus a copy. No compression on the way in: photos are shrunk in the browser, videos are capped at 40 MB on the site. Old files were copied across with `Backend-node/scripts/migrate-media.mjs`; the originals still sit on Cloudinary as a backup.
- Sidebar "People" lists only who you follow and your followers (`app/Connections.jsx`). Top-level nav links use `replace` so Back doesn't walk through every tab. Pages are prefetched on idle and feed lists are cached in localStorage (`main.jsx`). No Lenis, no gradients: flat colour only.
- Worker CPU: every DB request costs 15–150 ms CPU (free limit 10 ms) because of the per-request Mongo connection. Keep requests per screen low — lists carry like/comment counts and `liked` so items don't fetch their own.

## Worker notes
- Workers free plan = 10 ms CPU/request, so no bcrypt. Auth is Google ID-token verification (`Backend-node/src/lib/auth.js`) or email + password hashed with PBKDF2-SHA256 via WebCrypto, 100k iterations (`src/lib/password.js`; rules mirrored in `Frontend/src/lib/passwordRules.js`). Five wrong passwords lock an account for 15 minutes. Emails aren't verified, so a Google sign-in on the same email drops an unverified password.
- One MongoDB connection per request (Workers forbids reusing sockets across requests) — see `src/lib/db.js`.
- Pending: reattach old password-account content (batman, kunal022) to their new Google accounts; site redesign to look less AI-made and less oversized.
