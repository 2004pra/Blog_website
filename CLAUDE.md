# Koma — project notes for Claude

Social app: written stories + video blogs, likes/comments (videos only), follows.
Live: https://koma-7.vercel.app (Vercel, auto-deploys on push to `main`) · API: https://blog-website-backend-tkt1.onrender.com (Render free tier, cold start ~15–60s).

## Working rules
- Run commands yourself (git, npm, dev server, build, lint) — this overrides `.agents/AGENTS.md`. Still ask before pushing or deploying.
- **Don't change `Backend/`** unless explicitly asked. The frontend must work with the API as it is.
- Keep checks cheap: `npx vite build` + `npx eslint src` from `Frontend/`. Take screenshots only when asked or for a final check.

## Run locally
- Frontend: `npm --prefix Frontend run dev` (port 5173). `Frontend/.env.development.local` points it at the Render API; delete it to use a local backend on :5000.
- Backend (optional): `cd Backend; .\venv\Scripts\Activate.ps1; python hello.py` (reads `Backend/.env`).

## Frontend stack
React 19 + Vite, Tailwind CSS v4 (tokens in `src/index.css`), Motion (`motion/react`), Lenis smooth scroll, TanStack Query, Sonner toasts, lucide-react icons. JavaScript, no TypeScript.

## Frontend map (`Frontend/src`)
- `api/client.js` — `request()` wrapper (base URL, JWT, errors, fires 401 event), `uploadToCloudinary()`
- `api/endpoints.js` — every backend route in one object `api.*`
- `api/queries.js` — all data hooks (`usePosts`, `useVideos`, `useToggleLike`, `useMyProfile`…). Components never call `fetch` directly.
- `auth/` — `AuthProvider` (localStorage keys `authToken`, `user`, `profilePicUrl`; JWT expires in 1h) and `useAuth()`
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
- Keep video stream transforms (`q_auto:best,f_auto` etc.); new Cloudinary transforms returned truncated videos.
