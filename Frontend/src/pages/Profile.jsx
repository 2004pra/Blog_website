import { useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, Clapperboard, Feather, LogOut, Share2, Trash2, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../auth/context.js';
import {
  useDeleteVideo,
  useFollowView,
  useMyProfile,
  usePosts,
  useUserProfile,
  useVideos,
} from '../api/queries.js';
import { api } from '../api/endpoints.js';
import { uploadToCloudinary } from '../api/client.js';
import PageHeader from '../app/PageHeader.jsx';
import PostItem from '../components/feed/PostItem.jsx';
import VideoCard from '../components/video/VideoCard.jsx';
import FollowButton from '../components/FollowButton.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import Menu from '../components/ui/Menu.jsx';
import Modal from '../components/ui/Modal.jsx';
import { EmptyState, Page } from '../components/ui/bits.jsx';
import { cn, compact, paletteFor, timestamp } from '../lib/format.js';
import { shareLink } from '../lib/share.js';

function Banner({ name }) {
  const [a, b] = paletteFor(name);
  const [c] = paletteFor(`${name}!`);
  return (
    <div className="relative h-44 overflow-hidden rounded-[28px] border border-line sm:h-60">
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(60% 90% at 15% 20%, ${a}cc, transparent 60%),
                       radial-gradient(50% 80% at 85% 30%, ${b}bb, transparent 60%),
                       radial-gradient(60% 70% at 55% 110%, ${c}99, transparent 60%), #0e0f14`,
        }}
      />
      <motion.div
        className="absolute -inset-10 opacity-50 mix-blend-overlay"
        animate={{ rotate: [0, 8, 0], scale: [1, 1.1, 1] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        style={{ background: 'conic-gradient(from 90deg at 50% 50%, transparent, rgba(255,255,255,0.35), transparent 40%)' }}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-bg/70 via-transparent to-transparent" />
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
            className="flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-hover"
          >
            <Avatar name={p.username} size={40} />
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
  const { user, logout, updateProfilePic } = useAuth();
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
  const followers = follow.data?.followers || [];
  const following = follow.data?.following || [];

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

  const stats = [
    { label: 'Stories', value: posts.length, onClick: () => setTab('stories') },
    { label: 'Videos', value: videos.length, onClick: () => setTab('videos') },
    { label: 'Followers', value: followers.length, onClick: () => setPeopleModal('followers') },
    { label: 'Following', value: following.length, onClick: () => setPeopleModal('following') },
  ];

  const ringDeg = uploadProgress != null ? uploadProgress * 3.6 : 0;

  return (
    <Page size="medium">
      <PageHeader title={username || 'Profile'} subtitle={`${posts.length + videos.length} posts`} back={!isOwn} />

      <Banner name={username || 'koma'} />

      <div className="relative -mt-16 flex flex-col gap-4 px-2 sm:-mt-20 sm:flex-row sm:items-end sm:px-6">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.1 }}
          className="relative w-fit"
        >
          <span
            className="block rounded-full p-1.5"
            style={{
              background:
                uploadProgress != null
                  ? `conic-gradient(#3b8cff ${ringDeg}deg, var(--c-line-strong) ${ringDeg}deg)`
                  : 'var(--c-bg)',
            }}
          >
            {loading ? (
              <span className="skeleton block h-[120px] w-[120px] rounded-full sm:h-[144px] sm:w-[144px]" />
            ) : (
              <span className="block rounded-full bg-bg p-1">
                <Avatar name={username} src={avatar} size={window.innerWidth < 640 ? 112 : 136} />
              </span>
            )}
          </span>
          {isOwn && (
            <>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploadProgress != null}
                aria-label="Change profile photo"
                className="absolute bottom-2 right-2 flex h-10 w-10 items-center justify-center rounded-full border-4 border-bg bg-brand text-white shadow-lg transition-transform hover:scale-110"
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
              <h2 className="font-display text-3xl font-bold tracking-tight">{username}</h2>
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
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-line-strong text-muted hover:bg-hover hover:text-text"
                >
                  <Share2 size={17} />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="mt-6 grid grid-cols-4 gap-2 rounded-3xl border border-line bg-surface/60 p-2 backdrop-blur">
        {stats.map((s, i) => (
          <motion.button
            key={s.label}
            type="button"
            onClick={s.onClick}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + i * 0.05 }}
            className="rounded-2xl px-2 py-3 text-center transition-colors hover:bg-hover"
          >
            <span className="block font-display text-2xl font-semibold tabular-nums">{compact(s.value)}</span>
            <span className="block text-xs text-muted sm:text-[13px]">{s.label}</span>
          </motion.button>
        ))}
      </div>

      {/* Tabs */}
      <div className="mt-8 flex border-b border-line">
        {[
          { id: 'stories', label: 'Stories', icon: Feather, count: posts.length },
          { id: 'videos', label: 'Videos', icon: Clapperboard, count: videos.length },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              'relative flex flex-1 items-center justify-center gap-2 py-4 text-[15px] font-semibold transition-colors',
              tab === t.id ? 'text-text' : 'text-subtle hover:text-soft'
            )}
          >
            <t.icon size={17} /> {t.label}
            <span className="text-xs font-normal text-subtle">{t.count}</span>
            {tab === t.id && (
              <motion.span layoutId="profile-tab" className="absolute inset-x-6 bottom-0 h-[3px] rounded-full bg-brand" />
            )}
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
    </Page>
  );
}
