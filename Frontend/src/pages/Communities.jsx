import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Crown, ImagePlus, Loader2, PenLine, Plus, Users } from 'lucide-react';
import { toast } from 'sonner';
import {
  useCommunities,
  useCommunity,
  useCreateCommunity,
  useToggleMembership,
  useUpdateCommunity,
} from '../api/queries.js';
import { uploadToCloudinary } from '../api/client.js';
import { useAuth } from '../auth/context.js';
import PageHeader from '../app/PageHeader.jsx';
import PostItem from '../components/feed/PostItem.jsx';
import VideoPostItem from '../components/feed/VideoPostItem.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import { EmptyState, Page } from '../components/ui/bits.jsx';
import { compact, plural, timestamp } from '../lib/format.js';

// Upload one image to Cloudinary and hand back the URL. The hook owns the
// upload state; PickButton owns the hidden input and its ref, so no ref is
// ever read while rendering.
function useImagePick(onDone) {
  const [busy, setBusy] = useState(false);

  const run = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Pick an image file');
    if (file.size > 8 * 1024 * 1024) return toast.error('Images must be under 8 MB');
    try {
      setBusy(true);
      onDone(await uploadToCloudinary(file, 'image'));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return { busy, run };
}

function PickButton({ picker, label }) {
  const inputRef = useRef(null);

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={picker.busy}
        className="pill disabled:opacity-50"
      >
        {picker.busy ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
        {label}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          picker.run(file);
        }}
      />
    </>
  );
}

/* ── Create ───────────────────────────────────────────────────── */
function CreateCommunity({ open, onClose }) {
  const create = useCreateCommunity();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [avatar, setAvatar] = useState(null);
  const [banner, setBanner] = useState(null);
  const avatarPick = useImagePick(setAvatar);
  const bannerPick = useImagePick(setBanner);

  const submit = (e) => {
    e.preventDefault();
    if (name.trim().length < 3) return;
    create.mutate(
      {
        name: name.trim(),
        description: description.trim(),
        avatar_url: avatar,
        banner_url: banner,
      },
      {
        onSuccess: () => {
          setName('');
          setDescription('');
          onClose();
        },
      }
    );
  };

  return (
    <Modal open={open} onClose={onClose} title="New community">
      <form onSubmit={submit} className="space-y-4 p-5">
        <label className="block">
          <span className="eyebrow">Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            autoFocus
            placeholder="Late night writers"
            className="mt-1.5 h-11 w-full rounded-xl border border-line bg-elevated px-3.5 text-[15px] focus:border-ember focus:outline-none"
          />
          <span className="mt-1 block text-[12px] text-subtle">
            The link becomes /communities/{name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || '…'}
          </span>
        </label>

        <label className="block">
          <span className="eyebrow">What is it for?</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={240}
            rows={3}
            placeholder="Who should join, and what gets posted here."
            className="mt-1.5 w-full resize-none rounded-xl border border-line bg-elevated px-3.5 py-2.5 text-[14.5px] leading-relaxed focus:border-ember focus:outline-none"
          />
        </label>

        <div>
          <span className="eyebrow">Artwork</span>
          <div className="mt-1.5 flex items-center gap-3">
            <Avatar name={name || 'Community'} src={avatar} size={48} />
            <div className="flex flex-wrap gap-2">
              <PickButton picker={avatarPick} label={avatar ? 'Change icon' : 'Icon'} />
              <PickButton picker={bannerPick} label={banner ? 'Change cover' : 'Cover'} />
            </div>
          </div>
          {banner && (
            <img src={banner} alt="" className="mt-2 h-20 w-full rounded-xl border border-line object-cover" />
          )}
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={name.trim().length < 3} loading={create.isPending}>
            Create
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* ── List ─────────────────────────────────────────────────────── */
export function CommunityList() {
  const { isAuthed, user } = useAuth();
  const { data: communities = [], isLoading } = useCommunities();
  const join = useToggleMembership();
  const [creating, setCreating] = useState(false);

  return (
    <Page size="medium">
      <PageHeader title="Communities" subtitle={`${communities.length} on Koma`}>
        {isAuthed && (
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus size={16} /> New
          </Button>
        )}
      </PageHeader>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-24" />
          ))}
        </div>
      ) : communities.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No communities yet"
          body="Make the first one. It is a place inside Koma where posts get grouped together."
          action={isAuthed ? <Button onClick={() => setCreating(true)}>Create one</Button> : <Button to="/login">Log in</Button>}
        />
      ) : (
        <div className="space-y-3">
          {communities.map((c) => (
            <div key={c.id} className="card flex items-center gap-3.5 p-4">
              <Link to={`/communities/${c.slug}`} className="shrink-0">
                <Avatar name={c.name} src={c.avatar_url} size={48} />
              </Link>
              <div className="min-w-0 flex-1">
                <Link to={`/communities/${c.slug}`} className="block truncate text-[16px] font-bold hover:text-ember">
                  {c.name}
                </Link>
                <p className="truncate text-[13px] text-muted">
                  {c.description || `${plural(c.members, 'member')}`}
                </p>
                <p className="mt-0.5 text-[12px] text-subtle">{compact(c.members)} members</p>
              </div>
              {isAuthed &&
                (c.owner_id === user?.id ? (
                  <span className="chip !border-amber/40 !text-amber">
                    <Crown size={13} /> Owner
                  </span>
                ) : (
                  <Button
                    size="sm"
                    variant={c.is_member ? 'outline' : 'primary'}
                    onClick={() => join.mutate(c.id)}
                    loading={join.isPending}
                  >
                    {c.is_member ? 'Leave' : 'Join'}
                  </Button>
                ))}
            </div>
          ))}
        </div>
      )}

      <CreateCommunity open={creating} onClose={() => setCreating(false)} />
    </Page>
  );
}

/* ── One community ────────────────────────────────────────────── */
export default function Community() {
  const { slug } = useParams();
  const { isAuthed, user } = useAuth();
  const { data: community, isLoading, error } = useCommunity(slug);
  const join = useToggleMembership(slug);
  const update = useUpdateCommunity(slug);
  const isOwner = Boolean(community && community.owner_id === user?.id);
  const avatarPick = useImagePick((url) => update.mutate({ id: community.id, avatar_url: url }));
  const bannerPick = useImagePick((url) => update.mutate({ id: community.id, banner_url: url }));

  if (isLoading) {
    return (
      <Page size="medium">
        <PageHeader title="Community" back />
        <div className="skeleton h-40" />
      </Page>
    );
  }

  if (error || !community) {
    return (
      <Page size="medium">
        <PageHeader title="Community" back />
        <EmptyState icon={Users} title="Community not found" body={error?.message} action={<Button to="/communities">All communities</Button>} />
      </Page>
    );
  }

  // Posts and videos share one timeline, newest first.
  const feed = [
    ...(community.posts || []).map((p) => ({ kind: 'post', data: p })),
    ...(community.videos || []).map((v) => ({ kind: 'video', data: v })),
  ].sort((a, b) => timestamp(b.data.created_at) - timestamp(a.data.created_at));

  return (
    <Page size="medium">
      <PageHeader title={community.name} subtitle={`${compact(community.members)} members`} back />

      <div className="card overflow-hidden">
        <div
          className="h-28 bg-elevated sm:h-36"
          style={
            community.banner_url
              ? { backgroundImage: `url(${community.banner_url})`, backgroundSize: 'cover', backgroundPosition: 'center' }
              : { background: 'linear-gradient(135deg, var(--color-ember-dim), var(--c-panel))' }
          }
        />
        <div className="flex flex-wrap items-end gap-3 p-4">
          <span className="-mt-12 rounded-full border-4 border-surface">
            <Avatar name={community.name} src={community.avatar_url} size={72} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[22px]">{community.name}</h2>
            {community.description && (
              <p className="mt-1 text-[14px] leading-relaxed text-muted">{community.description}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isOwner && (
              <>
                <span className="chip !border-amber/40 !text-amber">
                  <Crown size={13} /> Owner
                </span>
                <PickButton picker={avatarPick} label="Icon" />
                <PickButton picker={bannerPick} label="Cover" />
              </>
            )}
            {isAuthed && !isOwner && (
              <Button
                variant={community.is_member ? 'outline' : 'primary'}
                onClick={() => join.mutate(community.id)}
                loading={join.isPending}
              >
                {community.is_member ? 'Leave' : 'Join'}
              </Button>
            )}
            {isAuthed && (community.is_member || isOwner) && (
              <Button
                to="/create-post"
                state={{ communityId: community.id, communityName: community.name }}
              >
                <PenLine size={15} /> Write here
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="mt-5">
        {feed.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Nothing posted here yet"
            body={community.is_member ? 'Write the first story in this community.' : 'Join to start posting.'}
            action={
              community.is_member || isOwner ? (
                <Button
                  to="/create-post"
                  state={{ communityId: community.id, communityName: community.name }}
                >
                  Write a story
                </Button>
              ) : null
            }
          />
        ) : (
          feed.map((item, i) =>
            item.kind === 'post' ? (
              <PostItem key={item.data.id} post={item.data} index={i} />
            ) : (
              <VideoPostItem key={item.data.id} video={item.data} index={i} />
            )
          )
        )}
      </div>
    </Page>
  );
}
