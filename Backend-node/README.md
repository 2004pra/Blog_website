# Koma API — Cloudflare Workers

The Node backend that replaces Flask in production. `Backend/` (Flask) stays in
the repo untouched for learning; both read the same MongoDB database (`blog_app`),
so no data moves.

## Why Workers, and why Google Sign-In

Workers' free plan allows **10 ms of CPU per request**. Waiting on MongoDB or
Cloudinary costs nothing, so every endpoint here fits easily — except password
hashing, which is deliberately slow (bcrypt burns ~250 ms of pure computation).

Google Sign-In removes that problem: Google authenticates the user, and this
Worker only *verifies a signature*, which takes a few milliseconds of native
crypto. No passwords are stored, so there are none to leak.

## Setup

```bash
npm install
cp .dev.vars.example .dev.vars   # fill in the real values
npm run dev                       # http://localhost:8787
```

### Secrets

| Name | Where it comes from |
|---|---|
| `MONGO_URI` | same value as `Backend/.env` |
| `SECRET_KEY` | same value as `Backend/.env` (signs session tokens) |
| `CLOUDINARY_CLOUD_NAME` | same value as `Backend/.env` |
| `CLOUDINARY_API_KEY` | same value as `Backend/.env` |
| `CLOUDINARY_API_SECRET` | same value as `Backend/.env` |
| `GOOGLE_CLIENT_ID` | new — Google Cloud Console, OAuth client for a web app |

Locally these live in `.dev.vars` (git-ignored). In production:

```bash
npx wrangler secret put MONGO_URI
npx wrangler secret put SECRET_KEY
npx wrangler secret put CLOUDINARY_CLOUD_NAME
npx wrangler secret put CLOUDINARY_API_KEY
npx wrangler secret put CLOUDINARY_API_SECRET
npx wrangler secret put GOOGLE_CLIENT_ID
```

`ALLOWED_ORIGINS` is not secret and lives in `wrangler.toml`.

### MongoDB Atlas

Atlas blocks unknown IPs, and Workers have no fixed IP. Under **Network Access**,
allow `0.0.0.0/0`. The connection is still protected by the username, password
and TLS in your connection string.

### Deploy

```bash
npm run deploy
```

Then point the frontend at the printed URL via `VITE_API_URL`.

## Routes

Paths match the Flask backend exactly, so the frontend needed no changes beyond
sign-in.

| Method | Path | Auth |
|---|---|---|
| POST | `/auth/google` | — |
| GET | `/posts/` | — |
| POST | `/posts/create_post` | yes |
| PUT | `/posts/update/:postId` | owner |
| DELETE | `/posts/delete/:postId` | owner |
| GET | `/api/videos/` | — |
| POST | `/api/videos/Upload_video` | yes |
| DELETE | `/api/videos/delete/:videoId` | owner |
| POST | `/api/videos/videos/views/:videoId` | yes |
| GET / POST | `/api/videos/comment/:videoId` | yes |
| POST | `/likes/likes/:videoId` | yes |
| GET | `/likes/like_count/:videoId` | — |
| GET | `/likes/status/:videoId` | yes |
| GET | `/profile` | yes |
| POST | `/profilepic` | yes |
| GET | `/users/:userId/profile` | yes |
| POST | `/follow/:targetId` | yes |
| GET | `/follow/view/:targetId` | yes |
| GET | `/get-signature` | yes |

## Notes

- Dates are returned in Python's `str(datetime)` format so the frontend parses
  them identically whichever backend is serving.
- Session tokens are HS256 with `{ user_id, exp }`, the same shape Flask issued,
  and now last 7 days instead of 1 hour.
- Deleting a video also deletes its likes and comments, which Flask did not do.
