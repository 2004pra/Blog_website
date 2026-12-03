// Every backend endpoint the app uses, in one list. Paths match the Flask routes exactly.
import { request } from './client.js';

export const api = {
  // Auth
  // Google Sign-In: the browser gets a signed token from Google, the backend
  // verifies it and returns our own session token. No passwords anywhere.
  googleSignIn: (credential) => request('/auth/google', { method: 'POST', body: { credential } }),

  // Posts
  posts: () => request('/posts/'),
  createPost: (title, content) =>
    request('/posts/create_post', { method: 'POST', body: { title, content }, auth: true }),
  updatePost: (id, title, content) =>
    request(`/posts/update/${id}`, { method: 'PUT', body: { title, content }, auth: true }),
  deletePost: (id) => request(`/posts/delete/${id}`, { method: 'DELETE', auth: true }),

  // Videos
  videos: () => request('/api/videos/'),
  createVideo: (title, description, video_url) =>
    request('/api/videos/Upload_video', {
      method: 'POST',
      body: { title, description, video_url },
      auth: true,
    }),
  deleteVideo: (id) => request(`/api/videos/delete/${id}`, { method: 'DELETE', auth: true }),
  addView: (id) => request(`/api/videos/videos/views/${id}`, { method: 'POST', auth: true }),
  comments: (id) => request(`/api/videos/comment/${id}`, { auth: true }),
  addComment: (id, comment) =>
    request(`/api/videos/comment/${id}`, { method: 'POST', body: { comment }, auth: true }),

  // Likes (videos only)
  likeCount: (id) => request(`/likes/like_count/${id}`),
  likeStatus: (id) => request(`/likes/status/${id}`, { auth: true }),
  toggleLike: (id) => request(`/likes/likes/${id}`, { method: 'POST', auth: true }),

  // Profiles and follows
  myProfile: () => request('/profile', { auth: true }),
  setProfilePic: (profile_pic_url) =>
    request('/profilepic', { method: 'POST', body: { profile_pic_url }, auth: true }),
  userProfile: (id) => request(`/users/${id}/profile`, { auth: true }),
  followView: (id) => request(`/follow/view/${id}`, { auth: true }),
  toggleFollow: (id) => request(`/follow/${id}`, { method: 'POST', auth: true }),
};
