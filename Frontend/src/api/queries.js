// TanStack Query hooks: cached, de-duplicated data for every screen.
// Components call these instead of fetch(), so the same data is shared everywhere.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from './endpoints.js';
import { useAuth } from '../auth/context.js';

const MINUTE = 60 * 1000;

// ── Feed data ───────────────────────────────────────────────────
export function usePosts() {
  return useQuery({
    queryKey: ['posts'],
    queryFn: api.posts,
    staleTime: 30 * 1000,
    refetchInterval: MINUTE, // powers the "Show new posts" bar
  });
}

export function useVideos() {
  return useQuery({
    queryKey: ['videos'],
    queryFn: api.videos,
    staleTime: 30 * 1000,
    refetchInterval: MINUTE,
  });
}

// ── Likes (videos only) ─────────────────────────────────────────
export function useLikeCount(videoId) {
  return useQuery({
    queryKey: ['likeCount', videoId],
    queryFn: () => api.likeCount(videoId),
    select: (data) => Number(data?.likes || 0),
    enabled: Boolean(videoId),
    staleTime: MINUTE,
  });
}

export function useLikeStatus(videoId) {
  const { isAuthed } = useAuth();
  return useQuery({
    queryKey: ['likeStatus', videoId],
    queryFn: () => api.likeStatus(videoId),
    select: (data) => Boolean(data?.liked),
    enabled: Boolean(videoId) && isAuthed,
    staleTime: 5 * MINUTE,
  });
}

// Optimistic: the heart fills instantly, then syncs with the server's answer
export function useToggleLike(videoId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.toggleLike(videoId),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['likeStatus', videoId] });
      await queryClient.cancelQueries({ queryKey: ['likeCount', videoId] });
      const prevStatus = queryClient.getQueryData(['likeStatus', videoId]);
      const prevCount = queryClient.getQueryData(['likeCount', videoId]);
      const wasLiked = Boolean(prevStatus?.liked);
      queryClient.setQueryData(['likeStatus', videoId], { liked: !wasLiked });
      queryClient.setQueryData(['likeCount', videoId], {
        likes: Math.max(0, Number(prevCount?.likes || 0) + (wasLiked ? -1 : 1)),
      });
      return { prevStatus, prevCount };
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['likeStatus', videoId], { liked: Boolean(data?.liked) });
      queryClient.setQueryData(['likeCount', videoId], { likes: Number(data?.likes || 0) });
    },
    onError: (error, _vars, context) => {
      queryClient.setQueryData(['likeStatus', videoId], context?.prevStatus);
      queryClient.setQueryData(['likeCount', videoId], context?.prevCount);
      toast.error(error.message);
    },
  });
}

// ── Comments and views ──────────────────────────────────────────
export function useComments(videoId, { enabled = true } = {}) {
  const { isAuthed } = useAuth();
  return useQuery({
    queryKey: ['comments', videoId],
    queryFn: () => api.comments(videoId),
    enabled: Boolean(videoId) && isAuthed && enabled,
    staleTime: MINUTE,
  });
}

export function useAddComment(videoId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (text) => api.addComment(videoId, text),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['comments', videoId] }),
    onError: (error) => toast.error(error.message),
  });
}

export function useRecordView() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (videoId) => api.addView(videoId),
    onSuccess: (_data, videoId) => {
      queryClient.setQueryData(['videos'], (list) =>
        Array.isArray(list)
          ? list.map((v) => (v.id === videoId ? { ...v, views: Number(v.views || 0) + 1 } : v))
          : list
      );
    },
  });
}

// ── Posts: create / edit / delete ───────────────────────────────
export function useCreatePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ title, content }) => api.createPost(title, content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
    },
  });
}

export function useUpdatePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, title, content }) => api.updatePost(id, title, content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
    },
  });
}

export function useDeletePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.deletePost(id),
    onSuccess: (_data, id) => {
      queryClient.setQueryData(['posts'], (list) =>
        Array.isArray(list) ? list.filter((p) => p.id !== id) : list
      );
      queryClient.invalidateQueries({ queryKey: ['me'] });
      toast.success('Post deleted');
    },
    onError: (error) => toast.error(error.message),
  });
}

// ── Videos: create / delete ─────────────────────────────────────
export function useCreateVideo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ title, description, url }) => api.createVideo(title, description, url),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['videos'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
    },
  });
}

export function useDeleteVideo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.deleteVideo(id),
    onSuccess: (_data, id) => {
      queryClient.setQueryData(['videos'], (list) =>
        Array.isArray(list) ? list.filter((v) => v.id !== id) : list
      );
      queryClient.invalidateQueries({ queryKey: ['me'] });
      toast.success('Video deleted');
    },
    onError: (error) => toast.error(error.message),
  });
}

// ── Profiles and follows ────────────────────────────────────────
export function useMyProfile() {
  const { isAuthed } = useAuth();
  return useQuery({
    queryKey: ['me', 'profile'],
    queryFn: api.myProfile,
    enabled: isAuthed,
    staleTime: 30 * 1000,
  });
}

export function useUserProfile(userId) {
  const { isAuthed } = useAuth();
  return useQuery({
    queryKey: ['user', userId],
    queryFn: () => api.userProfile(userId),
    enabled: Boolean(userId) && isAuthed,
    staleTime: 30 * 1000,
  });
}

export function useFollowView(userId) {
  const { isAuthed } = useAuth();
  return useQuery({
    queryKey: ['follow', userId],
    queryFn: () => api.followView(userId),
    enabled: Boolean(userId) && isAuthed,
    staleTime: 30 * 1000,
  });
}

export function useToggleFollow(userId) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: () => api.toggleFollow(userId),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['user', userId] });
      const prev = queryClient.getQueryData(['user', userId]);
      if (prev) queryClient.setQueryData(['user', userId], { ...prev, is_following: !prev.is_following });
      return { prev };
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['user', userId], (prev) =>
        prev ? { ...prev, is_following: Boolean(data?.isFollowing) } : prev
      );
      queryClient.invalidateQueries({ queryKey: ['follow', userId] });
      if (user?.id) queryClient.invalidateQueries({ queryKey: ['follow', user.id] });
    },
    onError: (error, _vars, context) => {
      if (context?.prev) queryClient.setQueryData(['user', userId], context.prev);
      toast.error(error.message);
    },
  });
}
