// TanStack Query hooks: cached, de-duplicated data for every screen.
// Components call these instead of fetch(), so the same data is shared everywhere.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from './endpoints.js';
import { useAuth } from '../auth/context.js';

const MINUTE = 60 * 1000;

// ── Feed data ───────────────────────────────────────────────────
// The lists already carry each item's like count and the viewer's own like.
// Copy those into the per-item caches the heart buttons read, so a feed of
// twenty items costs two requests instead of forty-plus. (Every API request
// opens a database connection, and those are what the Workers CPU limit
// kills.) A cache entry written after the fetch started — a tap that
// happened meanwhile — is newer, so it is left alone.
const LIKE_KEYS = {
  video: (id) => [['likeCount', id], ['likeStatus', id]],
  post: (id) => [['likeCountOn', 'post', id], ['likeStatusOn', 'post', id]],
};

function seedLikes(queryClient, type, items, startedAt, signedIn) {
  (items || []).forEach((item) => {
    if (typeof item?.liked !== 'boolean') return; // older server: counts not trustworthy
    const [countKey, statusKey] = LIKE_KEYS[type](item.id);
    const fresh = (key) => (queryClient.getQueryState(key)?.dataUpdatedAt || 0) <= startedAt;
    if (fresh(countKey)) queryClient.setQueryData(countKey, { likes: Number(item.likes || 0) });
    if (signedIn && fresh(statusKey)) queryClient.setQueryData(statusKey, { liked: item.liked });
  });
}

// Fetch a list, then seed the like caches from it.
function withSeed(queryClient, signedIn, fetcher, seed) {
  return async () => {
    const startedAt = Date.now();
    const data = await fetcher();
    seed(data, (type, items) => seedLikes(queryClient, type, items, startedAt, signedIn));
    return data;
  };
}

export function usePosts() {
  const queryClient = useQueryClient();
  const { isAuthed } = useAuth();
  return useQuery({
    queryKey: ['posts'],
    queryFn: withSeed(queryClient, isAuthed, api.posts, (data, seed) => seed('post', data)),
    staleTime: 30 * 1000,
    refetchInterval: MINUTE, // powers the "Show new posts" bar
  });
}

export function useVideos() {
  const queryClient = useQueryClient();
  const { isAuthed } = useAuth();
  return useQuery({
    queryKey: ['videos'],
    queryFn: withSeed(queryClient, isAuthed, api.videos, (data, seed) => seed('video', data)),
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
// A like can be saved by the server and still come back as a network error
// (the Worker ran out of CPU time after the write, or the phone changed
// networks). Resending blindly would undo it on older servers, so on a
// network failure ask what the server holds now, and only resend if the
// like really didn't land. `want` is the state the tap asked for.
async function sendLike({ send, readStatus, readCount }, want) {
  try {
    return await send(want);
  } catch (err) {
    if (err?.status !== 0) throw err;
    await new Promise((resolve) => setTimeout(resolve, 600));
    const status = await readStatus().catch(() => null);
    if (!status) throw err;
    if (Boolean(status.liked) === want) {
      const count = await readCount().catch(() => null);
      return { liked: want, likes: count?.likes };
    }
    return send(want);
  }
}

// Server answer → cache. The count is skipped if the recheck couldn't get it.
function applyLike(queryClient, statusKey, countKey, data) {
  queryClient.setQueryData(statusKey, { liked: Boolean(data?.liked) });
  if (typeof data?.likes === 'number') queryClient.setQueryData(countKey, { likes: data.likes });
}

// mutate(want): true to like, false to unlike.
export function useToggleLike(videoId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (want) =>
      sendLike(
        {
          send: (liked) => api.toggleLike(videoId, liked),
          readStatus: () => api.likeStatus(videoId),
          readCount: () => api.likeCount(videoId),
        },
        want
      ),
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
    onSuccess: (data) => applyLike(queryClient, ['likeStatus', videoId], ['likeCount', videoId], data),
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
    mutationFn: ({ title, content, images, communityId, files, spoiler }) =>
      api.createPost(title, content, images, communityId, files, spoiler),
    onSuccess: (_data, { communityId }) => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      // A community post only shows up in that community's feed.
      if (communityId) queryClient.invalidateQueries({ queryKey: ['community'] });
    },
  });
}

export function useUpdatePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, title, content, images, files, spoiler }) =>
      api.updatePost(id, title, content, images, files, spoiler),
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
    mutationFn: ({ title, description, url, communityId, spoiler }) =>
      api.createVideo(title, description, url, communityId, spoiler),
    onSuccess: (_data, { communityId }) => {
      queryClient.invalidateQueries({ queryKey: ['videos'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      if (communityId) queryClient.invalidateQueries({ queryKey: ['community'] });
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

/* ── Generalised likes and comments ──────────────────────────────
   The video-only hooks above still exist for the player. These take a
   target type ('post' | 'video') so stories get reactions too. */

export function useReaction(type, id) {
  const { isAuthed } = useAuth();
  const count = useQuery({
    queryKey: ['likeCountOn', type, id],
    queryFn: () => api.likeCountOn(type, id),
    select: (data) => Number(data?.likes || 0),
    enabled: Boolean(id),
    staleTime: MINUTE,
  });
  const status = useQuery({
    queryKey: ['likeStatusOn', type, id],
    queryFn: () => api.likeStatusOn(type, id),
    select: (data) => Boolean(data?.liked),
    enabled: Boolean(id) && isAuthed,
    staleTime: 5 * MINUTE,
  });
  return { count: count.data ?? 0, liked: status.data ?? false };
}

// Optimistic, like the video heart: flip now, reconcile after.
export function useToggleReaction(type, id) {
  const queryClient = useQueryClient();
  const countKey = ['likeCountOn', type, id];
  const statusKey = ['likeStatusOn', type, id];

  return useMutation({
    mutationFn: (want) =>
      sendLike(
        {
          send: (liked) => api.toggleLikeOn(type, id, liked),
          readStatus: () => api.likeStatusOn(type, id),
          readCount: () => api.likeCountOn(type, id),
        },
        want
      ),
    onMutate: async () => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: countKey }),
        queryClient.cancelQueries({ queryKey: statusKey }),
      ]);
      const prevCount = queryClient.getQueryData(countKey);
      const prevStatus = queryClient.getQueryData(statusKey);
      const liked = Boolean(prevStatus?.liked);
      queryClient.setQueryData(statusKey, { liked: !liked });
      queryClient.setQueryData(countKey, {
        likes: Math.max(0, Number(prevCount?.likes || 0) + (liked ? -1 : 1)),
      });
      return { prevCount, prevStatus };
    },
    onSuccess: (data) => applyLike(queryClient, statusKey, countKey, data),
    onError: (error, _vars, context) => {
      if (context?.prevCount !== undefined) queryClient.setQueryData(countKey, context.prevCount);
      if (context?.prevStatus !== undefined) queryClient.setQueryData(statusKey, context.prevStatus);
      toast.error(error.message);
    },
  });
}

export function useTargetComments(type, id, { enabled = true } = {}) {
  const { isAuthed } = useAuth();
  return useQuery({
    queryKey: ['commentsOn', type, id],
    queryFn: () => api.commentsOn(type, id),
    enabled: Boolean(id) && isAuthed && enabled,
    staleTime: 30 * 1000,
  });
}

export function useAddTargetComment(type, id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (comment) => api.addCommentOn(type, id, comment),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['commentsOn', type, id] });
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
    onError: (error) => toast.error(error.message),
  });
}

/* ── Communities ─────────────────────────────────────────────── */

export function useCommunities() {
  return useQuery({
    queryKey: ['communities'],
    queryFn: api.communities,
    staleTime: MINUTE,
  });
}

// The community a post or video was published into, or null. Shares the
// cached list above, so a feed full of tags costs one request, not one each.
export function useCommunityFor(id) {
  const { data } = useQuery({
    queryKey: ['communities'],
    queryFn: api.communities,
    staleTime: MINUTE,
    enabled: Boolean(id),
  });
  if (!id) return null;
  return (data || []).find((c) => c.id === id) || null;
}

export function useCommunity(slug) {
  const queryClient = useQueryClient();
  const { isAuthed } = useAuth();
  return useQuery({
    queryKey: ['community', slug],
    queryFn: withSeed(
      queryClient,
      isAuthed,
      () => api.community(slug),
      (data, seed) => {
        seed('post', data?.posts);
        seed('video', data?.videos);
      }
    ),
    enabled: Boolean(slug),
    staleTime: 30 * 1000,
  });
}

export function useCreateCommunity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.createCommunity(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['communities'] });
      toast.success('Community created');
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useUpdateCommunity(slug) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }) => api.updateCommunity(id, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['communities'] });
      if (slug) queryClient.invalidateQueries({ queryKey: ['community', slug] });
      toast.success('Community updated');
    },
    onError: (error) => toast.error(error.message),
  });
}

// The roster: member count, who is in, their tags, and — for moderators —
// screening answers and the ban list, all in one request.
export function useCommunityMembers(communityId, enabled = true) {
  return useQuery({
    queryKey: ['community-members', communityId],
    queryFn: () => api.communityMembers(communityId),
    enabled: Boolean(communityId) && enabled,
    staleTime: 30 * 1000,
  });
}

// Anything that changes a community or its roster invalidates the same three
// caches, so they are refreshed from one place.
function useCommunityRefresh(slug, communityId) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['communities'] });
    queryClient.invalidateQueries({ queryKey: ['community', slug] });
    queryClient.invalidateQueries({ queryKey: ['community-members', communityId] });
  };
}

export function useJoinCommunity(slug) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, answers }) => api.joinCommunity(id, answers),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['communities'] });
      queryClient.invalidateQueries({ queryKey: ['community', slug] });
      queryClient.invalidateQueries({ queryKey: ['community-members', id] });
      // Tags earned on joining show up on your profile.
      queryClient.invalidateQueries({ queryKey: ['me'] });
      toast.success('Welcome in');
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useLeaveCommunity(slug) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.leaveCommunity(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ['communities'] });
      queryClient.invalidateQueries({ queryKey: ['community', slug] });
      queryClient.invalidateQueries({ queryKey: ['community-members', id] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      toast.success('Left the community');
    },
    onError: (error) => toast.error(error.message),
  });
}

/* ── Moderation ──────────────────────────────────────────────────
 * One hook per action, each taking { userId, ... }, so a member row can call
 * them without knowing which community it is in.
 */
function useMemberAction(slug, communityId, run, done) {
  const refresh = useCommunityRefresh(slug, communityId);
  return useMutation({
    mutationFn: (vars) => run(communityId, vars),
    onSuccess: () => {
      refresh();
      toast.success(done);
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useUpdateMember(slug, communityId) {
  return useMemberAction(
    slug,
    communityId,
    (id, { userId, ...patch }) => api.updateMember(id, userId, patch),
    'Member updated'
  );
}

export function useRemoveMember(slug, communityId) {
  return useMemberAction(
    slug,
    communityId,
    (id, { userId }) => api.removeMember(id, userId),
    'Removed from the community'
  );
}

export function useBanMember(slug, communityId) {
  return useMemberAction(
    slug,
    communityId,
    (id, { userId, reason }) => api.banMember(id, userId, reason),
    'Banned'
  );
}

export function useUnbanMember(slug, communityId) {
  return useMemberAction(
    slug,
    communityId,
    (id, { userId }) => api.unbanMember(id, userId),
    'Ban lifted'
  );
}

/* ── Notifications ───────────────────────────────────────────────
 * One query feeds both the bell badge and the page, so the badge costs no
 * request of its own. It polls while a tab is open, but only in the
 * foreground — React Query pauses refetchInterval on a hidden tab.
 */
export function useNotifications() {
  const { isAuthed } = useAuth();
  return useQuery({
    queryKey: ['notifications'],
    queryFn: api.notifications,
    enabled: isAuthed,
    staleTime: 30 * 1000,
    refetchInterval: 2 * MINUTE,
  });
}

export function useUnreadCount() {
  const { data } = useNotifications();
  return Number(data?.unread || 0);
}

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    // No ids = mark the lot.
    mutationFn: (ids) => api.markNotificationsRead(ids),
    onMutate: (ids) => {
      const prev = queryClient.getQueryData(['notifications']);
      if (!prev) return { prev };
      // Flip them locally so the badge clears the instant you open the page.
      const touched = (row) => !ids || ids.includes(row.id);
      queryClient.setQueryData(['notifications'], {
        items: prev.items.map((row) => (touched(row) ? { ...row, read: true } : row)),
        unread: ids ? Math.max(0, prev.unread - ids.length) : 0,
      });
      return { prev };
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['notifications'], (current) =>
        current ? { ...current, unread: Number(data?.unread || 0) } : current
      );
    },
    onError: (_error, _ids, context) => {
      if (context?.prev) queryClient.setQueryData(['notifications'], context.prev);
    },
  });
}

export function useDeleteNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.deleteNotification(id),
    onSuccess: (data, id) => {
      queryClient.setQueryData(['notifications'], (current) =>
        current
          ? { items: current.items.filter((row) => row.id !== id), unread: Number(data?.unread || 0) }
          : current
      );
    },
    onError: (error) => toast.error(error.message),
  });
}

/* ── Profile editing ─────────────────────────────────────────── */

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch) => api.updateProfile(patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      queryClient.invalidateQueries({ queryKey: ['videos'] });
      toast.success('Profile updated');
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useSetBanner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (url) => api.setBanner(url),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] });
      toast.success('Banner updated');
    },
    onError: (error) => toast.error(error.message),
  });
}

// ── Series progress ──────────────────────────────────────────────────
// One read per session; every spoiler gate on screen checks against it.
export function useMyProgress() {
  const { isAuthed } = useAuth();
  return useQuery({
    queryKey: ['progress', 'me'],
    queryFn: api.myProgress,
    enabled: isAuthed,
    staleTime: 10 * 60 * 1000,
    select: (data) => data?.progress || [],
  });
}

export function useUserProgress(userId) {
  const { isAuthed } = useAuth();
  return useQuery({
    queryKey: ['progress', userId],
    queryFn: () => api.userProgress(userId),
    enabled: isAuthed && Boolean(userId),
    staleTime: 60 * 1000,
    select: (data) => data?.progress || [],
  });
}

const sameSeries = (a, b) => a.type === b.type && Number(a.mal_id) === Number(b.mal_id);

// Saves at once on screen (gates open straight away), then on the server.
export function useSaveProgress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (row) => api.saveProgress(row),
    onMutate: async (row) => {
      await queryClient.cancelQueries({ queryKey: ['progress', 'me'] });
      const before = queryClient.getQueryData(['progress', 'me']);
      queryClient.setQueryData(['progress', 'me'], (old) => {
        const list = old?.progress || [];
        const current = list.find((p) => sameSeries(p, row));
        const next = { status: 'current', n: 0, ...current, ...row, updated_at: new Date().toISOString() };
        return { progress: [next, ...list.filter((p) => !sameSeries(p, row))] };
      });
      return { before };
    },
    onError: (error, _row, context) => {
      queryClient.setQueryData(['progress', 'me'], context?.before);
      toast.error(error.message);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['progress'] }),
  });
}

export function useRemoveProgress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ type, mal_id }) => api.removeProgress(type, mal_id),
    onMutate: ({ type, mal_id }) => {
      queryClient.setQueryData(['progress', 'me'], (old) => ({
        progress: (old?.progress || []).filter((p) => !sameSeries(p, { type, mal_id })),
      }));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['progress'] }),
  });
}

/* ── Stories (works and chapters) ────────────────────────────── */

export function useWorks(filter = {}) {
  return useQuery({
    queryKey: ['works', filter],
    queryFn: () => api.works(filter),
    staleTime: MINUTE,
  });
}

export function useWork(id) {
  return useQuery({
    queryKey: ['work', id],
    queryFn: () => api.work(id),
    enabled: Boolean(id),
    staleTime: MINUTE,
  });
}

export function useChapter(id) {
  return useQuery({
    queryKey: ['chapter', id],
    queryFn: () => api.chapter(id),
    enabled: Boolean(id),
    staleTime: MINUTE,
  });
}

// Anything that changes a story refreshes every story read.
function useStoryMutation(fn, success) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data, vars) => {
      ['works', 'work', 'chapter'].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
      success?.(data, vars);
    },
    onError: (error) => toast.error(error.message),
  });
}

export const useCreateWork = () => useStoryMutation((body) => api.createWork(body));
export const useUpdateWork = () => useStoryMutation(({ id, patch }) => api.updateWork(id, patch));
export const useDeleteWork = () => useStoryMutation((id) => api.deleteWork(id));
export const useContinueChapter = () => useStoryMutation(({ id, body }) => api.continueChapter(id, body));
export const useUpdateChapter = () => useStoryMutation(({ id, body }) => api.updateChapter(id, body));
export const useDeleteChapter = () => useStoryMutation((id) => api.deleteChapter(id));
