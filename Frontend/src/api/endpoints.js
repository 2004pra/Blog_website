// Every backend endpoint the app uses, in one list. Paths match the Flask routes exactly.
import { MEDIA_API_URL, request } from './client.js';

export const api = {
  // Auth
  // Google Sign-In: the browser gets a signed token from Google, the backend
  // verifies it and returns our own session token. No passwords anywhere.
  googleSignIn: (credential) => request('/auth/google', { method: 'POST', body: { credential } }),
  passwordRegister: (username, email, password) =>
    request('/auth/register', { method: 'POST', body: { username, email, password } }),
  passwordLogin: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),

  // Posts
  posts: () => request('/posts/', { authOptional: true }),
  createPost: (title, content, images = [], communityId = null, files = [], spoiler = null) =>
    request('/posts/create_post', {
      method: 'POST',
      body: { title, content, images, files, spoiler, community_id: communityId },
      auth: true,
    }),
  // Leaving `images` or `files` out keeps whatever the post already has; an
  // empty array clears them.
  updatePost: (id, title, content, images, files, spoiler) =>
    request(`/posts/update/${id}`, {
      method: 'PUT',
      body: {
        title,
        content,
        ...(images === undefined ? {} : { images }),
        ...(files === undefined ? {} : { files }),
        ...(spoiler === undefined ? {} : { spoiler }),
      },
      auth: true,
    }),
  deletePost: (id) => request(`/posts/delete/${id}`, { method: 'DELETE', auth: true }),

  // Videos
  videos: () => request('/api/videos/', { authOptional: true }),
  createVideo: (title, description, video_url, communityId = null, spoiler = null) =>
    request('/api/videos/Upload_video', {
      method: 'POST',
      body: { title, description, video_url, spoiler, community_id: communityId },
      auth: true,
    }),
  deleteVideo: (id) => request(`/api/videos/delete/${id}`, { method: 'DELETE', auth: true }),
  addView: (id) => request(`/api/videos/videos/views/${id}`, { method: 'POST', auth: true }),
  comments: (id) => request(`/api/videos/comment/${id}`, { auth: true }),
  addComment: (id, comment) =>
    request(`/api/videos/comment/${id}`, { method: 'POST', body: { comment }, auth: true }),

  // Likes — work on both 'post' and 'video' targets
  likeCount: (id) => request(`/likes/like_count/${id}`),
  likeStatus: (id) => request(`/likes/status/${id}`, { auth: true }),
  toggleLike: (id, liked) =>
    request(`/likes/likes/${id}`, { method: 'POST', auth: true, body: { liked } }),
  likeCountOn: (type, id) => request(`/likes/count/${type}/${id}`),
  likeStatusOn: (type, id) => request(`/likes/state/${type}/${id}`, { auth: true }),
  toggleLikeOn: (type, id, liked) =>
    request(`/likes/${type}/${id}`, { method: 'POST', auth: true, body: { liked } }),

  // Comments — same two target types
  commentsOn: (type, id) => request(`/comments/${type}/${id}`, { auth: true }),
  addCommentOn: (type, id, comment) =>
    request(`/comments/${type}/${id}`, { method: 'POST', body: { comment }, auth: true }),
  deleteComment: (id) => request(`/comments/${id}`, { method: 'DELETE', auth: true }),

  // Communities
  // Both reads are public, but send the token when there is one: that is what
  // fills in is_member, role and the viewer's own tags.
  communities: () => request('/communities', { authOptional: true }),
  createCommunity: (body) => request('/communities', { method: 'POST', body, auth: true }),
  community: (slug) => request(`/communities/${slug}`, { authOptional: true }),
  updateCommunity: (id, patch) =>
    request(`/communities/${id}`, { method: 'PATCH', body: patch, auth: true }),

  // Joining carries the screening answers; the server turns them into tags.
  joinCommunity: (id, answers = []) =>
    request(`/communities/${id}/join`, { method: 'POST', body: { answers }, auth: true }),
  leaveCommunity: (id) => request(`/communities/${id}/leave`, { method: 'POST', auth: true }),

  // Roster and moderation
  // Anyone can read the roster; moderators also get answers and the ban list.
  communityMembers: (id) => request(`/communities/${id}/members`, { authOptional: true }),
  updateMember: (id, userId, patch) =>
    request(`/communities/${id}/members/${userId}`, { method: 'PATCH', body: patch, auth: true }),
  removeMember: (id, userId) =>
    request(`/communities/${id}/members/${userId}`, { method: 'DELETE', auth: true }),
  banMember: (id, userId, reason = '') =>
    request(`/communities/${id}/members/${userId}/ban`, {
      method: 'POST',
      body: { reason },
      auth: true,
    }),
  unbanMember: (id, userId) =>
    request(`/communities/${id}/members/${userId}/unban`, { method: 'POST', auth: true }),

  // Notifications — one read serves both the bell badge and the list
  notifications: () => request('/notifications', { auth: true }),
  markNotificationsRead: (ids) =>
    request('/notifications/read', { method: 'POST', body: { ids }, auth: true }),
  deleteNotification: (id) => request(`/notifications/${id}`, { method: 'DELETE', auth: true }),

  // Profiles and follows
  myProfile: () => request('/profile', { auth: true }),
  setProfilePic: (profile_pic_url) =>
    request('/profilepic', { method: 'POST', body: { profile_pic_url }, auth: true }),
  setBanner: (banner_url) =>
    request('/profile/banner', { method: 'POST', body: { banner_url }, auth: true }),
  updateProfile: (patch) => request('/profile', { method: 'PATCH', body: patch, auth: true }),
  userProfile: (id) => request(`/users/${id}/profile`, { auth: true }),
  followView: (id) => request(`/follow/view/${id}`, { auth: true }),
  toggleFollow: (id) => request(`/follow/${id}`, { method: 'POST', auth: true }),

  // GIF picker (Klipy, through the API)
  searchGifs: (q, page = 1) =>
    request(`/gifs?q=${encodeURIComponent(q)}&page=${page}`, { auth: true, base: MEDIA_API_URL }),
  // How far you are in a series (spoiler gates, profile shelf)
  myProgress: () => request('/progress', { auth: true }),
  userProgress: (id) => request(`/users/${id}/progress`, { auth: true }),
  saveProgress: (row) => request('/progress', { method: 'PUT', body: row, auth: true }),
  removeProgress: (type, malId) => request(`/progress/${type}/${malId}`, { method: 'DELETE', auth: true }),

  // Stories anyone can continue: a work, and chapters that branch
  works: ({ format, sort, user } = {}) => {
    const q = new URLSearchParams();
    if (format) q.set('format', format);
    if (sort) q.set('sort', sort);
    if (user) q.set('user', user);
    return request(`/works?${q}`, { authOptional: true });
  },
  work: (id) => request(`/works/${id}`, { authOptional: true }),
  createWork: (body) => request('/works', { method: 'POST', body, auth: true }),
  updateWork: (id, patch) => request(`/works/${id}`, { method: 'PATCH', body: patch, auth: true }),
  deleteWork: (id) => request(`/works/${id}`, { method: 'DELETE', auth: true }),
  chapter: (id) => request(`/chapters/${id}`, { authOptional: true }),
  continueChapter: (id, body) => request(`/chapters/${id}/continue`, { method: 'POST', body, auth: true }),
  updateChapter: (id, body) => request(`/chapters/${id}`, { method: 'PUT', body, auth: true }),
  deleteChapter: (id) => request(`/chapters/${id}`, { method: 'DELETE', auth: true }),
};
