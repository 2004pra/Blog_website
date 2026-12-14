import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera,
  Check,
  Clapperboard,
  Eye,
  Feather,
  ImagePlus,
  LayoutGrid,
  List,
  Loader2,
  LogOut,
  Palette,
  Pencil,
  Share2,
  Trash2,
  UserX,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/context.js';
import { useDeleteVideo, useFollowView, useMyProfile, usePosts, useSetBanner, useUpdateProfile, useUserProfile, useVideos } from '../api/queries.js';
import { api } from '../api/endpoints.js';
import { uploadToCloudinary } from '../api/client.js';
import PageHeader from '../app/PageHeader.jsx';
import PostItem from '../components/feed/PostItem.jsx';
import FollowButton from '../components/FollowButton.jsx';
import CommunityBadges from '../components/community/CommunityBadges.jsx';
import StoryPanel from '../components/profile/StoryPanel.jsx';
import ThemeSong from '../components/profile/ThemeSong.jsx';
import CustomizeModal from '../components/profile/CustomizeModal.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Lightbox from '../components/ui/Lightbox.jsx';
import Button from '../components/ui/Button.jsx';
import Menu from '../components/ui/Menu.jsx';
import Modal from '../components/ui/Modal.jsx';
import { EmptyState, Page } from '../components/ui/bits.jsx';
import { THUMB, cn, compact, timeAgo, timestamp, videoThumbnail } from '../lib/format.js';
import { shareLink } from '../lib/share.js';
import { useMusic } from '../music/context.js';
import { accentHex, readStyle } from '../profile/style.js';

/* ═══════════════════════════════════════════════════════════════
   A profile is the owner's own manga volume: a cover, a title and a
   tagline, then their stories laid out as a page of panels. The owner
   dresses it (colour, panel frame, layout, a pinned story and a theme
   song); everything else on the page follows from those choices.
   ═══════════════════════════════════════════════════════════════ */

const DAY = 24 * 60 * 60 * 1000;

function Cover({ name, src, panels }) {
  return (
    <div className="pf-panel relative h-44 overflow-hidden !rounded-md sm:h-60">
      {src ? (
        <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <>
          {/* No cover yet: a flat wash of the owner's colour with the name
              set huge across it, like a volume's spine art. */}
          <div className="absolute inset-0 bg-[var(--pa)]/12" />
          <span
            aria-hidden="true"
            className="absolute -bottom-6 right-4 select-none whitespace-nowrap font-display text-[120px] leading-none text-[var(--pa)]/15 sm:text-[180px]"
          >
            {name}
          </span>
        </>
      )}
      <span className="absolute inset-y-0 left-0 w-1.5 bg-[var(--pa)]" />
      <span className="absolute bottom-3 left-5 rounded-sm bg-[#0c0a09]/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--pa)]">
        Vol. 01 · {panels} {panels === 1 ? 'panel' : 'panels'}
      </span>
    </div>
  );
}

function PeopleList({ people, onPick }) {
  const { user } = useAuth();
  if (!people.length) {
    return <p className="px-5 py-10 text-center text-sm text-muted">Nobody here yet.</p>;
  }
  return (
    <ul className="p-2">
      {people.map((p) => (
        <li key={p.user_id}>
          <Link
            to={p.user_id === user?.id ? '/profile' : `/users/${p.user_id}`}
            onClick={onPick}
            className="flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors hover:bg-hover"
          >
            <Avatar name={p.username} src={p.profile_pic_url} size={40} />
            <span className="flex-1 font-semibold">{p.username}</span>
            <span className="text-xs text-subtle">View</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Profile() {
  const { userId } = useParams();
  const { user, logout, updateProfilePic, updateUser } = useAuth();
  const isOwn = !userId;
  const profileId = isOwn ? user.id : userId;

  const me = useMyProfile();
  const other = useUserProfile(isOwn ? null : userId);
  const follow = useFollowView(profileId);
  const { data: allPosts = [] } = usePosts();
  const { data: allVideos = [] } = useVideos();
  const deleteVideo = useDeleteVideo();
  const music = useMusic();

  const [tab, setTab] = useState('stories');
  const [layoutPick, setLayoutPick] = useState(null); // the viewer's own override
  const [peopleModal, setPeopleModal] = useState(null); // 'followers' | 'following' | null
  const [reading, setReading] = useState(null); // story opened from a panel
  const [uploadProgress, setUploadProgress] = useState(null);
  const fileRef = useRef(null);
  const bannerRef = useRef(null);
  const [bannerBusy, setBannerBusy] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [zoom, setZoom] = useState(null);
  const [nameDraft, setNameDraft] = useState('');
  // While the customize sheet is open, the page shows the draft.
  const [draft, setDraft] = useState(null);
  const [bioDraft, setBioDraft] = useState('');
  const updateProfile = useUpdateProfile();
  const setBannerMutation = useSetBanner();
  const queryClient = useQueryClient();

  // Posts and videos with full data (ids, views, photos) come from the shared lists
  const posts = useMemo(
    () =>
      allPosts
        .filter((p) => p.user_id === profileId)
        .sort((a, b) => timestamp(b.created_at) - timestamp(a.created_at)),
    [allPosts, profileId]
  );
  const videos = useMemo(
    () =>
      allVideos
        .filter((v) => v.user_id === profileId)
        .sort((a, b) => timestamp(b.created_at) - timestamp(a.created_at)),
    [allVideos, profileId]
  );

  const savedStyle = readStyle(isOwn ? me.data?.user?.style : other.data?.profile_style);
  const style = draft || savedStyle;

  // Someone else's theme song starts when their profile opens, unless the
  // reader shut the music off during this visit.
  const theirSong = !isOwn ? savedStyle.song : null;
  const playSong = music?.playSong;
  useEffect(() => {
    if (theirSong && playSong) playSong(theirSong, { quiet: true });
  }, [theirSong, playSong]);

  if (userId && userId === user.id) return <Navigate to="/profile" replace />;

  const loading = isOwn ? me.isLoading : other.isLoading;
  const error = isOwn ? null : other.error;
  const username = isOwn ? user.username : other.data?.profile_username || '';
  const avatar = isOwn
    ? user.profile_pic_url || me.data?.user?.profile_pic_url || ''
    : other.data?.profile_pic || '';
  const banner = isOwn ? me.data?.user?.banner_url || null : other.data?.profile_banner || null;
  const savedBio = (isOwn ? me.data?.user?.bio : other.data?.profile_bio) || '';
  const bio = draft ? bioDraft : savedBio;
  // Community memberships, with the tags each one handed this person.
  const communities = (isOwn ? me.data?.communities : other.data?.communities) || [];
  const followers = follow.data?.followers || [];
  const following = follow.data?.following || [];

  const pinned = style.pinned ? posts.find((p) => p.id === style.pinned) : null;
  const rest = pinned ? posts.filter((p) => p.id !== pinned.id) : posts;
  const layout = layoutPick || style.layout;

  const latest = Math.max(0, ...posts.map((p) => timestamp(p.created_at)), ...videos.map((v) => timestamp(v.created_at)));
  const activeToday = latest > 0 && Date.now() - latest < DAY;

  const openCustomize = () => {
    setDraft(savedStyle);
    setBioDraft(savedBio);
  };
  const closeCustomize = () => setDraft(null);
  const saveCustomize = () =>
    updateProfile.mutate({ bio: bioDraft, style: draft }, { onSuccess: () => setDraft(null) });

  const saveName = (e) => {
    e.preventDefault();
    const clean = nameDraft.trim();
    if (!clean || clean === username) return setEditingName(false);
    return updateProfile.mutate(
      { username: clean },
      {
        onSuccess: (data) => {
          if (data?.user?.username) updateUser({ username: data.user.username });
          setEditingName(false);
        },
      }
    );
  };

  const onPickBanner = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Pick an image file');
    if (file.size > 8 * 1024 * 1024) return toast.error('Images must be under 8 MB');
    try {
      setBannerBusy(true);
      const url = await uploadToCloudinary(file, 'image');
      setBannerMutation.mutate(url);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBannerBusy(false);
    }
  };

  const onPickPhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Pick an image file');
    if (file.size > 8 * 1024 * 1024) return toast.error('Images must be under 8 MB');
    try {
      setUploadProgress(0);
      const url = await uploadToCloudinary(file, 'image', setUploadProgress);
      await api.setProfilePic(url);
      updateProfilePic(url);
      ['videos', 'posts', 'communities', 'me', 'user'].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
      toast.success('Profile photo updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadProgress(null);
    }
  };

  if (!isOwn && error) {
    return (
      <Page>
        <PageHeader title="Profile" back />
        <EmptyState icon={UserX} title="Profile not found" body={error.message} action={<Button to="/">Back home</Button>} />
      </Page>
    );
  }

  const totalViews = videos.reduce((n, v) => n + Number(v.views || 0), 0);
  const stats = [
    { label: posts.length === 1 ? 'story' : 'stories', value: posts.length, onClick: () => setTab('stories') },
    { label: videos.length === 1 ? 'video' : 'videos', value: videos.length, onClick: () => setTab('videos') },
    { label: 'views', value: totalViews, onClick: () => setTab('videos') },
    { label: followers.length === 1 ? 'follower' : 'followers', value: followers.length, onClick: () => setPeopleModal('followers') },
    { label: 'following', value: following.length, onClick: () => setPeopleModal('following') },
  ];

  const ringDeg = uploadProgress != null ? uploadProgress * 3.6 : 0;

  return (
    <Page className={`!max-w-[980px] pf-frame-${style.frame}`}>
      <div style={{ '--pa': accentHex(style) }}>
        <PageHeader title={username || 'Profile'} subtitle={`${posts.length + videos.length} posts`} back={!isOwn} />

        {/* ── Cover ───────────────────────────────────────────── */}
        <div className="relative">
          <Cover name={username || 'koma'} src={banner} panels={posts.length + videos.length} />
          {isOwn && (
            <>
              <button
                type="button"
                onClick={() => bannerRef.current?.click()}
                disabled={bannerBusy}
                className="absolute right-3 top-3 flex items-center gap-1.5 rounded-md bg-[#0c0a09]/85 px-3 py-1.5 text-[12.5px] font-semibold text-soft transition-colors hover:text-text disabled:opacity-50"
              >
                {bannerBusy ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
                {banner ? 'Change cover' : 'Add cover'}
              </button>
              <input ref={bannerRef} type="file" accept="image/*" hidden onChange={onPickBanner} />
            </>
          )}
        </div>

        {/* ── Title page: photo, name, tagline ───────────────── */}
        <div className="relative -mt-14 flex flex-col gap-5 px-2 sm:-mt-16 sm:flex-row sm:px-6">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.1 }}
            className="relative w-fit shrink-0"
          >
            {/* Koma's cut-corner photo. The frame fills with green as a
                new photo uploads. Your own: hover shows "Change". */}
            <span
              className="cut group/photo relative block p-[3px]"
              style={{
                background:
                  uploadProgress != null
                    ? `conic-gradient(var(--color-online) ${ringDeg}deg, var(--c-line-strong) ${ringDeg}deg)`
                    : 'var(--pa)',
              }}
            >
              <span className="cut block bg-bg p-[3px]">
                {loading ? (
                  <span className="skeleton block h-[118px] w-[118px] sm:h-[132px] sm:w-[132px]" />
                ) : (
                  <button
                    type="button"
                    onClick={() => avatar && setZoom(avatar)}
                    disabled={!avatar}
                    aria-label={avatar ? 'View profile photo full size' : undefined}
                    className="cut block overflow-hidden disabled:cursor-default"
                  >
                    <Avatar name={username} src={avatar} size={132} className="!rounded-none" />
                  </button>
                )}
              </span>
              {isOwn && !loading && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploadProgress != null}
                  aria-label="Change profile photo"
                  className="absolute inset-x-[6px] bottom-[6px] flex h-9 items-center justify-center gap-1.5 bg-black/70 text-[12.5px] font-semibold text-white opacity-0 transition-opacity focus-visible:opacity-100 group-hover/photo:opacity-100"
                >
                  <Camera size={14} /> Change
                </button>
              )}
            </span>
            {isOwn && <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPickPhoto} />}
          </motion.div>

          <div className="min-w-0 flex-1 sm:pt-[4.5rem]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                {loading ? (
                  <div className="skeleton h-10 w-48" />
                ) : editingName ? (
                  <form onSubmit={saveName} className="flex items-center gap-2">
                    <input
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      autoFocus
                      maxLength={20}
                      aria-label="Username"
                      className="h-11 w-[12ch] min-w-0 rounded-md border border-line bg-elevated px-3 font-display text-[26px] focus:border-[var(--pa)] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={updateProfile.isPending}
                      className="flex h-9 w-9 items-center justify-center rounded-md bg-[var(--pa)] text-[#140b06] disabled:opacity-50"
                      aria-label="Save username"
                    >
                      <Check size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingName(false)}
                      className="flex h-9 w-9 items-center justify-center rounded-md text-muted hover:text-text"
                      aria-label="Cancel"
                    >
                      <X size={16} />
                    </button>
                  </form>
                ) : (
                  <h2 className="group flex items-center gap-2 font-display text-[34px] leading-[1.05] tracking-[-0.03em] sm:text-[42px]">
                    <span className="[overflow-wrap:anywhere]">{username}</span>
                    {isOwn && (
                      <button
                        type="button"
                        onClick={() => {
                          setNameDraft(username);
                          setEditingName(true);
                        }}
                        aria-label="Edit username"
                        className="text-subtle opacity-0 transition-opacity hover:text-text group-hover:opacity-100"
                      >
                        <Pencil size={16} />
                      </button>
                    )}
                  </h2>
                )}
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[14px] text-subtle">
                  <span>@{username.toLowerCase()}</span>
                  {latest > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="flex items-center gap-1.5">
                        {activeToday && <span className="pf-coal" aria-hidden="true" />}
                        {activeToday ? 'posted today' : `last panel ${timeAgo(new Date(latest))}`}
                      </span>
                    </>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {isOwn ? (
                  <>
                    <button
                      type="button"
                      onClick={openCustomize}
                      className="flex h-9 items-center gap-1.5 rounded-md bg-[var(--pa)] px-3.5 text-[13.5px] font-semibold text-[#140b06] transition-opacity hover:opacity-90"
                    >
                      <Palette size={15} /> Customize
                    </button>
                    <Button to="/create-post" size="sm" variant="ghost">
                      <Feather size={15} /> Write
                    </Button>
                    <Menu
                      items={[
                        { label: 'Change photo', icon: Camera, onSelect: () => fileRef.current?.click() },
                        { label: 'Share profile', icon: Share2, onSelect: () => shareLink(`/users/${user.id}`, username) },
                        { label: 'Log out', icon: LogOut, danger: true, onSelect: logout },
                      ]}
                      triggerClassName="border border-line-strong"
                    />
                  </>
                ) : (
                  <>
                    <FollowButton userId={userId} />
                    <button
                      type="button"
                      onClick={() => shareLink(`/users/${userId}`, username)}
                      aria-label="Share profile"
                      className="flex h-10 w-10 items-center justify-center rounded-md border border-line-strong text-muted hover:bg-hover hover:text-text"
                    >
                      <Share2 size={17} />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* The tagline, set like a volume's subtitle */}
            {bio ? (
              <p className="mt-4 max-w-[52ch] font-display text-[18px] font-medium leading-snug text-soft [overflow-wrap:anywhere]">
                “{bio}”
              </p>
            ) : (
              isOwn && (
                <button
                  type="button"
                  onClick={openCustomize}
                  className="mt-4 font-display text-[16px] text-subtle transition-colors hover:text-[var(--pa)]"
                >
                  + Add a tagline
                </button>
              )
            )}

            {/* Numbers as one line of text, each one a way in */}
            <p className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-1 text-[14px]">
              {stats.map((s, i) => (
                <span key={s.label} className="flex items-center gap-x-1">
                  {i > 0 && <span className="px-1 text-subtle" aria-hidden="true">·</span>}
                  <button type="button" onClick={s.onClick} className="group/stat rounded-sm">
                    <span className="font-semibold tabular-nums text-text group-hover/stat:text-[var(--pa)]">{compact(s.value)}</span>{' '}
                    <span className="text-subtle">{s.label}</span>
                  </button>
                </span>
              ))}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <ThemeSong song={style.song} />
            </div>
          </div>
        </div>

        <CommunityBadges communities={communities} />

        {/* ── Pinned ─────────────────────────────────────────── */}
        {pinned && (
          <div className="mt-9 sm:h-[300px]">
            <StoryPanel post={pinned} n={posts.indexOf(pinned) + 1} pinned onOpen={setReading} />
          </div>
        )}

        {/* ── Tabs ───────────────────────────────────────────── */}
        <div className="mt-10 flex items-end gap-6 border-b border-line">
          {[
            { id: 'stories', label: 'Stories', icon: Feather, count: posts.length },
            { id: 'videos', label: 'Videos', icon: Clapperboard, count: videos.length },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'relative flex items-center gap-2 pb-3 text-[15px] font-semibold transition-colors',
                tab === t.id ? 'text-text' : 'text-subtle hover:text-soft'
              )}
            >
              <t.icon size={16} /> {t.label}
              <span className="text-xs font-normal opacity-60">{t.count}</span>
              {tab === t.id && (
                <motion.span layoutId="profile-tab" className="absolute inset-x-0 -bottom-px h-0.5 bg-[var(--pa)]" />
              )}
            </button>
          ))}
          {tab === 'stories' && rest.length > 0 && (
            <div className="mb-2 ml-auto flex gap-1">
              {[
                { id: 'panels', icon: LayoutGrid, label: 'Show as a manga page' },
                { id: 'list', icon: List, label: 'Show as a list' },
              ].map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLayoutPick(l.id)}
                  aria-label={l.label}
                  aria-pressed={layout === l.id}
                  title={l.label}
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-md transition-colors',
                    layout === l.id ? 'bg-[var(--pa)]/15 text-[var(--pa)]' : 'text-subtle hover:text-soft'
                  )}
                >
                  <l.icon size={16} />
                </button>
              ))}
            </div>
          )}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={`${tab}-${layout}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="mt-6"
          >
            {tab === 'stories' ? (
              posts.length === 0 ? (
                <EmptyState
                  icon={Feather}
                  title={isOwn ? 'Your first panel goes here' : 'No stories yet'}
                  body={isOwn ? 'A thought, a lesson, something that happened today.' : `${username} hasn’t written anything yet.`}
                  action={isOwn ? <Button to="/create-post">Write a story</Button> : null}
                />
              ) : rest.length === 0 ? null : layout === 'panels' ? (
                <div className="pf-page">
                  {rest.map((post, i) => (
                    <StoryPanel
                      key={post.id}
                      post={post}
                      n={posts.indexOf(post) + 1}
                      big={i % 5 === 0}
                      onOpen={setReading}
                    />
                  ))}
                </div>
              ) : (
                rest.map((post, i) => <PostItem key={post.id} post={post} avatar={avatar} index={i} />)
              )
            ) : videos.length === 0 ? (
              <EmptyState
                icon={Clapperboard}
                title={isOwn ? 'Upload your first video' : 'No videos yet'}
                body={isOwn ? 'Upload one straight from your phone.' : `${username} hasn’t uploaded a video yet.`}
                action={isOwn ? <Button to="/upload-video">Upload a video</Button> : null}
              />
            ) : (
              /* Reels grid: upright tiles three across, and every seventh
                 one a big splash panel, the way a manga page opens big. */
              <div className="grid grid-flow-dense grid-cols-3 gap-1.5 sm:gap-2.5">
                {videos.map((video, i) => (
                  <div
                    key={video.id}
                    className={`group relative overflow-hidden bg-elevated ${i % 7 === 0 ? 'col-span-2 row-span-2' : ''} ${
                      i % 7 === 0 ? 'cut' : ''
                    }`}
                  >
                    <Link to={`/videos?v=${video.id}`} className="block aspect-[9/16]">
                      <img
                        src={videoThumbnail(video.video_url, i % 7 === 0 ? THUMB.card : THUMB.small)}
                        alt={video.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <span className="absolute left-2 top-2 rounded-sm bg-black/60 px-1.5 py-0.5 text-[9px] font-semibold tracking-[0.2em] text-[var(--pa)]">
                        #{String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="absolute inset-x-0 bottom-0 bg-black/60 px-2.5 py-2 text-white">
                        {i % 7 === 0 && <span className="mb-1 line-clamp-2 block text-[15px] font-semibold leading-snug">{video.title}</span>}
                        <span className="flex items-center gap-1 text-[12px] font-semibold">
                          <Eye size={13} /> {compact(video.views)}
                        </span>
                      </span>
                    </Link>
                    {isOwn && (
                      <div className="absolute right-1.5 top-1.5 z-10 opacity-0 transition-opacity group-hover:opacity-100">
                        <Menu
                          triggerClassName="bg-black/70 text-white hover:bg-black/85 hover:text-white !h-8 !w-8"
                          items={[
                            {
                              label: 'Delete video',
                              icon: Trash2,
                              danger: true,
                              onSelect: () => {
                                if (window.confirm('Delete this video for good?')) deleteVideo.mutate(video.id);
                              },
                            },
                          ]}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <Modal open={reading != null} onClose={() => setReading(null)} title={username} className="sm:!max-w-2xl">
        {reading && (
          <div className="p-2 sm:p-4">
            <PostItem post={reading} avatar={avatar} />
          </div>
        )}
      </Modal>

      <Modal
        open={peopleModal != null}
        onClose={() => setPeopleModal(null)}
        title={peopleModal === 'followers' ? 'Followers' : 'Following'}
      >
        <PeopleList
          people={peopleModal === 'followers' ? followers : following}
          onPick={() => setPeopleModal(null)}
        />
      </Modal>

      {isOwn && draft && (
        <CustomizeModal
          open
          onClose={closeCustomize}
          draft={draft}
          onChange={setDraft}
          bio={bioDraft}
          onBio={setBioDraft}
          posts={posts}
          onSave={saveCustomize}
          saving={updateProfile.isPending}
        />
      )}

      <Lightbox src={zoom} alt={username} onClose={() => setZoom(null)} />
    </Page>
  );
}
