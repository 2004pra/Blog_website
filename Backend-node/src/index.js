// Koma API on Cloudflare Workers.
// Paths mirror the Flask backend exactly so the frontend needs no changes,
// except that password login is replaced by POST /auth/google.

import { HttpError, corsHeaders, json, resolveOrigin } from './lib/respond.js';
import { dbProvider } from './lib/db.js';
import { googleSignIn, loginWithPassword, registerWithPassword } from './routes/auth.js';
import { createPost, deletePost, listPosts, updatePost } from './routes/posts.js';
import {
  addComment,
  addView,
  createVideo,
  deleteVideo,
  listComments,
  listVideos,
} from './routes/videos.js';
import {
  likeCount,
  likeCountOn,
  likeStatus,
  likeStatusOn,
  toggleLike,
  toggleLikeOn,
} from './routes/likes.js';
import { addCommentOn, deleteComment, listCommentsOn } from './routes/comments.js';
import {
  banMember,
  createCommunity,
  getCommunity,
  joinCommunity,
  leaveCommunity,
  listCommunities,
  listMembers,
  removeMember,
  unbanMember,
  updateCommunity,
  updateMember,
} from './routes/communities.js';
import {
  myProfile,
  setBanner,
  setProfilePic,
  updateProfile,
  uploadSignature,
  userProfile,
} from './routes/profile.js';
import { followView, toggleFollow } from './routes/follow.js';
import { serveMedia, uploadMedia } from './lib/media.js';
import { searchGifs } from './routes/gifs.js';
import { myProgress, removeProgress, saveProgress, userProgress } from './routes/progress.js';
import {
  continueChapter,
  createWork,
  deleteChapter,
  deleteWork,
  getChapter,
  getWork,
  listWorks,
  updateChapter,
  updateWork,
} from './routes/works.js';
import {
  deleteNotification,
  listNotifications,
  markNotificationsRead,
} from './routes/notifications.js';

const ROUTES = [
  ['GET', '/', () => ({ status: 'ok', service: 'koma-api' })],

  ['POST', '/auth/google', googleSignIn],
  ['POST', '/auth/register', registerWithPassword],
  ['POST', '/auth/login', loginWithPassword],

  ['GET', '/posts', listPosts],
  ['POST', '/posts/create_post', createPost],
  ['PUT', '/posts/update/:postId', updatePost],
  ['DELETE', '/posts/delete/:postId', deletePost],

  ['GET', '/api/videos', listVideos],
  ['POST', '/api/videos/Upload_video', createVideo],
  ['DELETE', '/api/videos/delete/:videoId', deleteVideo],
  ['POST', '/api/videos/videos/views/:videoId', addView],
  ['GET', '/api/videos/comment/:videoId', listComments],
  ['POST', '/api/videos/comment/:videoId', addComment],

  // Likes and comments work on posts and videos alike.
  ['POST', '/likes/:targetType/:targetId', toggleLikeOn],
  ['GET', '/likes/count/:targetType/:targetId', likeCountOn],
  ['GET', '/likes/state/:targetType/:targetId', likeStatusOn],

  ['GET', '/comments/:targetType/:targetId', listCommentsOn],
  ['POST', '/comments/:targetType/:targetId', addCommentOn],
  ['DELETE', '/comments/:commentId', deleteComment],

  // Older video-only shapes, kept so nothing breaks mid-deploy.
  ['POST', '/likes/likes/:videoId', toggleLike],
  ['GET', '/likes/like_count/:videoId', likeCount],
  ['GET', '/likes/status/:videoId', likeStatus],

  ['GET', '/communities', listCommunities],
  ['POST', '/communities', createCommunity],
  ['GET', '/communities/:slug', getCommunity],
  ['PATCH', '/communities/:communityId', updateCommunity],

  // Joining answers the screening questions; leaving is its own call so a
  // half-finished screen can never be read as "leave".
  ['POST', '/communities/:communityId/join', joinCommunity],
  ['POST', '/communities/:communityId/leave', leaveCommunity],

  // The roster is public; the moderation calls on it are not.
  ['GET', '/communities/:communityId/members', listMembers],
  ['PATCH', '/communities/:communityId/members/:userId', updateMember],
  ['DELETE', '/communities/:communityId/members/:userId', removeMember],
  ['POST', '/communities/:communityId/members/:userId/ban', banMember],
  ['POST', '/communities/:communityId/members/:userId/unban', unbanMember],

  ['GET', '/profile', myProfile],
  ['PATCH', '/profile', updateProfile],
  ['POST', '/profilepic', setProfilePic],
  ['POST', '/profile/banner', setBanner],
  ['GET', '/users/:userId/profile', userProfile],

  ['POST', '/follow/:targetId', toggleFollow],
  ['GET', '/follow/view/:targetId', followView],

  // The bell. One read answers both the badge count and the list.
  ['GET', '/notifications', listNotifications],
  ['POST', '/notifications/read', markNotificationsRead],
  ['DELETE', '/notifications/:notificationId', deleteNotification],

  ['GET', '/get-signature', uploadSignature],
  ['PUT', '/media/upload', uploadMedia],
  ['GET', '/gifs', searchGifs],

  // How far you are in a series: spoiler gates and the profile shelf.
  ['GET', '/progress', myProgress],
  ['PUT', '/progress', saveProgress],
  ['DELETE', '/progress/:type/:malId', removeProgress],
  ['GET', '/users/:userId/progress', userProgress],

  // Stories anyone can continue (PIVOT.md). A work is the story; chapters
  // hang off each other, and every extra child of a chapter is a new branch.
  ['GET', '/works', listWorks],
  ['POST', '/works', createWork],
  ['GET', '/works/:workId', getWork],
  ['PATCH', '/works/:workId', updateWork],
  ['DELETE', '/works/:workId', deleteWork],
  ['GET', '/chapters/:chapterId', getChapter],
  ['PUT', '/chapters/:chapterId', updateChapter],
  ['DELETE', '/chapters/:chapterId', deleteChapter],
  ['POST', '/chapters/:chapterId/continue', continueChapter],
];

// Match "/posts/update/:postId" against "/posts/update/abc123".
function matchPath(pattern, path) {
  const want = pattern.split('/');
  const got = path.split('/');
  if (want.length !== got.length) return null;

  const params = {};
  for (let i = 0; i < want.length; i += 1) {
    if (want[i].startsWith(':')) {
      if (!got[i]) return null;
      params[want[i].slice(1)] = decodeURIComponent(got[i]);
    } else if (want[i] !== got[i]) {
      return null;
    }
  }
  return params;
}

// Literal segments beat parameters, whatever order the table is written in.
// Without this, "/likes/:targetType/:targetId" swallows "/likes/likes/:videoId"
// — the legacy route becomes unreachable and the generic handler is handed
// targetType "likes", which is not a target type at all.
const literalCount = (pattern) =>
  pattern.split('/').filter((segment) => segment && !segment.startsWith(':')).length;

const ROUTE_TABLE = [...ROUTES].sort((a, b) => literalCount(b[1]) - literalCount(a[1]));

export default {
  async fetch(request, env, ctx) {
    const origin = resolveOrigin(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    // Treat "/posts/" and "/posts" as the same route.
    const url = new URL(request.url);
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : '/';

    // Photos and videos: /media/<key>, any depth, straight from storage.
    if ((request.method === 'GET' || request.method === 'HEAD') && path.startsWith('/media/')) {
      try {
        return await serveMedia(request, env, decodeURIComponent(path.slice(7)), origin);
      } catch (err) {
        console.error('media failed:', err?.stack || err);
        return new Response('Media unavailable', { status: 502, headers: corsHeaders(origin) });
      }
    }

    let pathExists = false;
    for (const [method, pattern, handler] of ROUTE_TABLE) {
      const params = matchPath(pattern, path);
      if (!params) continue;
      pathExists = true;
      if (method !== request.method) continue;

      // One database connection per request, opened only if the handler asks
      // for it and always closed afterwards — see the note in lib/db.js.
      const state = {};
      try {
        const body = await handler(request, env, params, dbProvider(env, state));
        return json(body, 200, origin);
      } catch (err) {
        if (err instanceof HttpError) {
          return json({ error: err.message, message: err.message }, err.status, origin);
        }
        console.error(`${request.method} ${path} failed:`, err?.stack || err);
        return json({ error: 'Something went wrong on our side.' }, 500, origin);
      } finally {
        if (state.client) ctx.waitUntil(state.client.close().catch(() => {}));
      }
    }

    return json(
      { error: pathExists ? 'Method not allowed' : 'Not found' },
      pathExists ? 405 : 404,
      origin
    );
  },
};
