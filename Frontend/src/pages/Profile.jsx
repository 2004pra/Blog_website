import { useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, Check, Clapperboard, Feather, ImagePlus, Loader2, LogOut, Pencil, Share2, Trash2, UserX, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../auth/context.js';
import { useDeleteVideo, useFollowView, useMyProfile, usePosts, useSetBanner, useUpdateProfile, useUserProfile, useVideos } from '../api/queries.js';
import { api } from '../api/endpoints.js';
import { uploadToCloudinary } from '../api/client.js';
import PageHeader from '../app/PageHeader.jsx';
import PostItem from '../components/feed/PostItem.jsx';
import VideoCard from '../components/video/VideoCard.jsx';
import FollowButton from '../components/FollowButton.jsx';
import CommunityBadges from '../components/community/CommunityBadges.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Lightbox from '../components/ui/Lightbox.jsx';
import Button from '../components/ui/Button.jsx';
import Menu from '../components/ui/Menu.jsx';
import Modal from '../components/ui/Modal.jsx';
import { EmptyState, Page } from '../components/ui/bits.jsx';
import { cn, compact, paletteFor, timestamp } from '../lib/format.js';
import { shareLink } from '../lib/share.js';

// The hexagon the avatars and chips are cut to — the shape that makes the
// profile read as a game dashboard rather than a settings page.
const HEX = 'polygon(25% 2%, 75% 2%, 100% 50%, 75% 98%, 25% 98%, 0% 50%)';

function Banner({ name, src }) {
  const [a, b] = paletteFor(name);
  const [c] = paletteFor(`${name}!`);
  return (
    <div className="relative h-40 overflow-hidden rounded-2xl border border-line sm:h-52">
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(70% 110% at 18% 10%, ${a}55, transparent 62%),
                       radial-gradient(60% 90% at 86% 24%, ${b}44, transparent 62%),
                       radial-gradient(70% 80% at 55% 115%, ${c}33, transparent 62%), #14101f`,
        }}
      />
      <div className="halftone absolute inset-0 opacity-70" />
      {/* a few stars, placed not scattered */}
      <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
        {[[12, 28], [34, 16], [58, 40], [76, 22], [89, 54], [24, 62]].map(([x, y], i) => (
          <circle key={i} cx={`${x}%`} cy={`${y}%`} r={i % 2 ? 1.2 : 1.8} fill="#c9b6ff" opacity={0.5} />
        ))}
      </svg>
      {src && <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      <div className="absolute inset-0 bg-gradient-to-t from-bg via-transparent to-transparent" />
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

  const [tab, setTab] = useState('stories');
  const [peopleModal, setPeopleModal] = useState(null); // 'followers' | 'following' | null
  const [uploadProgress, setUploadProgress] = useState(null);
  const fileRef = useRef(null);
  const bannerRef = useRef(null);
  const [bannerBusy, setBannerBusy] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [zoom, setZoom] = useState(null);
  const [nameDraft, setNameDraft] = useState('');
  const updateProfile = useUpdateProfile();
  const setBannerMutation = useSetBanner();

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

  if (userId && userId === user.id) return <Navigate to="/profile" replace />;

  const loading = isOwn ? me.isLoading : other.isLoading;
  const error = isOwn ? null : other.error;
  const username = isOwn ? user.username : other.data?.profile_username || '';
  const avatar = isOwn
    ? user.profile_pic_url || me.data?.user?.profile_pic_url || ''
    : other.data?.profile_pic || '';
  const banner = isOwn ? me.data?.user?.banner_url || null : other.data?.profile_banner || null;
  // Community memberships, with the tags each one handed this person.
  const communities = (isOwn ? me.data?.communities : other.data?.communities) || [];
  const followers = follow.data?.followers || [];
  const following = follow.data?.following || [];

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
    { label: 'Stories', value: posts.length, onClick: () => setTab('stories') },
    { label: 'Videos', value: videos.length, onClick: () => setTab('videos') },
    { label: 'Views', value: totalViews, onClick: () => setTab('videos') },
    { label: 'Followers', value: followers.length, onClick: () => setPeopleModal('followers') },
    { label: 'Following', value: following.length, onClick: () => setPeopleModal('following') },
  ];

  const ringDeg = uploadProgress != null ? uploadProgress * 3.6 : 0;

  return (
    <Page size="medium">
      <PageHeader title={username || 'Profile'} subtitle={`${posts.length + videos.length} posts`} back={!isOwn} />

      <div className="relative">
        <Banner name={username || 'koma'} src={banner} />
        {isOwn && (
          <>
            <button
              type="button"
              onClick={() => bannerRef.current?.click()}
              disabled={bannerBusy}
              className="absolute right-3 top-3 flex items-center gap-1.5 rounded-xl border border-line-strong bg-bg/80 px-3 py-1.5 text-[12.5px] font-semibold text-soft backdrop-blur transition-colors hover:text-text disabled:opacity-50"
            >
              {bannerBusy ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
              {banner ? 'Change cover' : 'Add cover'}
            </button>
            <input ref={bannerRef} type="file" accept="image/*" hidden onChange={onPickBanner} />
          </>
        )}
      </div>

      <div className="relative -mt-16 flex flex-col gap-4 px-2 sm:-mt-20 sm:flex-row sm:items-end sm:px-6">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.1 }}
          className="relative w-fit"
        >
          {/* Hex-cut avatar. The ring doubles as the upload progress arc. */}
          <span
            className="block p-[3px]"
            style={{
              clipPath: HEX,
              background:
                uploadProgress != null
                  ? `conic-gradient(var(--color-online) ${ringDeg}deg, var(--c-line-strong) ${ringDeg}deg)`
                  : 'linear-gradient(145deg, var(--color-ember), var(--color-online))',
            }}
          >
            <span className="block bg-bg p-[3px]" style={{ clipPath: HEX }}>
              {loading ? (
                <span className="skeleton block h-[118px] w-[118px] sm:h-[138px] sm:w-[138px]" />
              ) : (
                <button
                  type="button"
                  onClick={() => avatar && setZoom(avatar)}
                  disabled={!avatar}
                  aria-label={avatar ? 'View profile photo full size' : undefined}
                  className="block overflow-hidden disabled:cursor-default"
                  style={{ clipPath: HEX }}
                >
                  <Avatar name={username} src={avatar} size={138} className="!rounded-none" />
                </button>
              )}
            </span>
          </span>
          {!loading && (
            <span
              className="absolute -bottom-1 right-0 flex h-8 w-8 items-center justify-center bg-ember text-[12px] font-bold text-white"
              style={{ clipPath: HEX }}
              title={`${posts.length + videos.length} posts`}
            >
              {compact(posts.length + videos.length)}
            </span>
          )}
          {isOwn && (
            <>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploadProgress != null}
                aria-label="Change profile photo"
                className="absolute -bottom-1 left-0 flex h-9 w-9 items-center justify-center rounded-full border-4 border-bg bg-elevated text-soft shadow-lg transition-transform hover:scale-110"
              >
                <Camera size={16} />
              </button>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPickPhoto} />
            </>
          )}
        </motion.div>

        <div className="flex flex-1 flex-wrap items-end justify-between gap-3 sm:pb-3">
          <div>
            {loading ? (
              <div className="skeleton h-8 w-40" />
            ) : (
              editingName ? (
                <form
                  onSubmit={saveName}
                  className="flex items-center gap-2"
                >
                  <input
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    autoFocus
                    maxLength={20}
                    aria-label="Username"
                    className="h-10 w-[11ch] min-w-0 rounded-xl border border-line bg-elevated px-3 font-display text-[22px] font-bold focus:border-ember focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={updateProfile.isPending}
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-ember text-white disabled:opacity-50"
                    aria-label="Save username"
                  >
                    <Check size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingName(false)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-muted hover:text-text"
                    aria-label="Cancel"
                  >
                    <X size={16} />
                  </button>
                </form>
              ) : (
                <h2 className="group flex items-center gap-2 font-display text-[32px] font-bold tracking-tight">
                  {username}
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
              )
            )}
            <p className="text-[15px] text-subtle">@{username}</p>
          </div>
          <div className="flex items-center gap-2">
            {isOwn ? (
              <>
                <Button to="/create-post" size="sm">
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
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-line-strong text-muted hover:bg-hover hover:text-text"
                >
                  <Share2 size={17} />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <CommunityBadges communities={communities} />

      {/* Stats */}
      <div className="mt-6 grid grid-cols-2 divide-x divide-line rounded-2xl border border-line bg-panel sm:grid-cols-5">
        {stats.map((s, i) => (
          <motion.button
            key={s.label}
            type="button"
            onClick={s.onClick}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + i * 0.05 }}
            className="px-2 py-4 text-center transition-colors first:rounded-l-2xl last:rounded-r-2xl hover:bg-hover"
          >
            <span className="block font-display text-[24px] font-bold tabular-nums">{compact(s.value)}</span>
            <span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-subtle">
              {s.label}
            </span>
          </motion.button>
        ))}
      </div>

      {/* Tabs */}
      <div className="mt-7 flex gap-1 rounded-2xl border border-line bg-panel p-1">
        {[
          { id: 'stories', label: 'Stories', icon: Feather, count: posts.length },
          { id: 'videos', label: 'Videos', icon: Clapperboard, count: videos.length },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              'relative flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-[14px] font-semibold transition-colors',
              tab === t.id ? 'text-white' : 'text-subtle hover:text-soft'
            )}
          >
            {tab === t.id && (
              <motion.span layoutId="profile-tab" className="nav-active absolute inset-0 rounded-xl" />
            )}
            <span className="relative flex items-center gap-2">
              <t.icon size={16} /> {t.label}
              <span className="text-xs font-normal opacity-70">{t.count}</span>
            </span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.25 }}
          className="mt-2"
        >
          {tab === 'stories' ? (
            posts.length === 0 ? (
              <EmptyState
                icon={Feather}
                title={isOwn ? 'Write your first story' : 'No stories yet'}
                body={isOwn ? 'Share a thought, a lesson, a late-night idea.' : `${username} hasn’t written anything yet.`}
                action={isOwn ? <Button to="/create-post">Write a story</Button> : null}
                className="mt-6"
              />
            ) : (
              posts.map((post, i) => <PostItem key={post.id} post={post} avatar={avatar} index={i} />)
            )
          ) : videos.length === 0 ? (
            <EmptyState
              icon={Clapperboard}
              title={isOwn ? 'Upload your first video' : 'No videos yet'}
              body={isOwn ? 'Video blogs get people talking.' : `${username} hasn’t uploaded a video yet.`}
              action={isOwn ? <Button to="/upload-video">Upload a video</Button> : null}
              className="mt-6"
            />
          ) : (
            <div className="mt-6 grid gap-x-5 gap-y-8 sm:grid-cols-2">
              {videos.map((video, i) => (
                <div key={video.id} className="relative">
                  <VideoCard video={video} index={i} />
                  {isOwn && (
                    <div className="absolute right-2 top-2 z-10">
                      <Menu
                        triggerClassName="bg-black/55 text-white backdrop-blur hover:bg-black/75 hover:text-white"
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

      <Lightbox src={zoom} alt={username} onClose={() => setZoom(null)} />
    </Page>
  );
}
