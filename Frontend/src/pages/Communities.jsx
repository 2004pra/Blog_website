import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Crown, Film, HelpCircle, PenLine, Plus, Settings, ShieldAlert, Users } from 'lucide-react';
import { toast } from 'sonner';
import {
  useCommunities,
  useCommunity,
  useCreateCommunity,
  useJoinCommunity,
  useLeaveCommunity,
} from '../api/queries.js';
import { useAuth } from '../auth/context.js';
import PageHeader from '../app/PageHeader.jsx';
import PostItem from '../components/feed/PostItem.jsx';
import VideoPostItem from '../components/feed/VideoPostItem.jsx';
import CommunitySettings from '../components/community/CommunitySettings.jsx';
import JoinScreening from '../components/community/JoinScreening.jsx';
import MembersPanel from '../components/community/MembersPanel.jsx';
import TagChip from '../components/community/TagChip.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import Modal from '../components/ui/Modal.jsx';
import PickButton from '../components/ui/ImagePick.jsx';
import { useImagePick } from '../lib/useImagePick.js';
import { EmptyState, Page } from '../components/ui/bits.jsx';
import { compact, plural, timestamp } from '../lib/format.js';

// One account may own this many communities.
const MAX_OWNED = 2;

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
            className="mt-1.5 h-11 w-full rounded-xl border border-line bg-elevated px-3.5 text-[0.9375rem] focus:border-ember focus:outline-none"
          />
          <span className="mt-1 block text-[0.75rem] text-subtle">
            The link becomes /communities/
            {name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || '…'}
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
            className="mt-1.5 w-full resize-none rounded-xl border border-line bg-elevated px-3.5 py-2.5 text-[0.9062rem] leading-relaxed focus:border-ember focus:outline-none"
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

        <p className="rounded-xl border border-line bg-elevated px-3.5 py-2.5 text-[0.8125rem] leading-relaxed text-muted">
          Rules, tags and the questions people answer on the way in are all set up in settings once
          it exists.
        </p>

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
  const [creating, setCreating] = useState(false);

  const owned = communities.filter((c) => c.owner_id === user?.id).length;
  const atLimit = owned >= MAX_OWNED;

  const startCreating = () => {
    if (atLimit) {
      return toast.error(`You already own ${MAX_OWNED} communities — that is the limit.`);
    }
    return setCreating(true);
  };

  return (
    <Page size="medium">
      <PageHeader title="Communities" subtitle={`${communities.length} on Koma`}>
        {isAuthed && (
          <Button size="sm" onClick={startCreating} variant={atLimit ? 'outline' : 'primary'}>
            <Plus size={16} /> New
          </Button>
        )}
      </PageHeader>

      {isAuthed && owned > 0 && (
        <p className="mb-4 px-1 text-[0.8125rem] text-subtle">
          You own {owned} of {MAX_OWNED} communities.
        </p>
      )}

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
          body="Start one. A community is a shelf where posts on one topic live together."
          action={
            isAuthed ? (
              <Button onClick={startCreating}>Create one</Button>
            ) : (
              <Button to="/login">Log in</Button>
            )
          }
        />
      ) : (
        <div className="space-y-3 max-md:-mx-4 max-md:space-y-0">
          {communities.map((c) => (
            <div
              key={c.id}
              className="card flex items-center gap-3.5 p-4 max-md:gap-3 max-md:rounded-none max-md:border-x-0 max-md:border-t-0 max-md:bg-transparent max-md:px-4 max-md:py-3"
            >
              <Link to={`/communities/${c.slug}`} className="shrink-0">
                <Avatar name={c.name} src={c.avatar_url} size={44} />
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  to={`/communities/${c.slug}`}
                  className="block truncate text-[1rem] font-bold hover:text-ember max-md:text-[0.9375rem]"
                >
                  <span className="md:hidden">c/{c.slug}</span>
                  <span className="max-md:hidden">{c.name}</span>
                </Link>
                <p className="truncate text-[0.8125rem] text-muted">
                  {c.description || plural(c.members, 'member')}
                </p>
                <p className="mt-0.5 flex items-center gap-2 text-[0.75rem] text-subtle">
                  <span>{compact(c.members)} members</span>
                  {c.questions_count > 0 && (
                    <span className="flex items-center gap-1">
                      <HelpCircle size={11} /> {c.questions_count} to answer
                    </span>
                  )}
                </p>
              </div>
              {c.owner_id === user?.id ? (
                <span className="chip !border-amber/40 !text-amber">
                  <Crown size={13} /> Owner
                </span>
              ) : c.is_banned ? (
                <span className="chip !border-love/35 !text-love">Banned</span>
              ) : (
                // Joining needs the question screen, so the list links across
                // rather than joining in place.
                <Button size="sm" variant={c.is_member ? 'outline' : 'primary'} to={`/communities/${c.slug}`}>
                  {c.is_member ? 'Open' : 'View'}
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      <CreateCommunity open={creating} onClose={() => setCreating(false)} />
    </Page>
  );
}

/* ── One community ────────────────────────────────────────────── */
const TABS = [
  ['feed', 'Posts'],
  ['members', 'Members'],
  ['about', 'About'],
];

export default function Community() {
  const { slug } = useParams();
  const { isAuthed, user } = useAuth();
  const { data: community, isLoading, error } = useCommunity(slug);
  const join = useJoinCommunity(slug);
  const leave = useLeaveCommunity(slug);
  const [tab, setTab] = useState('feed');
  const [screening, setScreening] = useState(false);
  const [editing, setEditing] = useState(false);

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
        <EmptyState
          icon={Users}
          title="Community not found"
          body={error?.message}
          action={<Button to="/communities">All communities</Button>}
        />
      </Page>
    );
  }

  const isOwner = community.owner_id === user?.id;
  const canPost = community.is_member;
  const hasScreening = Boolean(community.rules) || (community.questions || []).length > 0;
  const postTarget = { communityId: community.id, communityName: community.name };

  // With nothing to screen on, joining is a single request — no modal.
  const startJoin = () => {
    if (hasScreening) return setScreening(true);
    return join.mutate({ id: community.id, answers: [] });
  };

  // Posts and videos share one timeline, newest first.
  const feed = [
    ...(community.posts || []).map((p) => ({ kind: 'post', data: p })),
    ...(community.videos || []).map((v) => ({ kind: 'video', data: v })),
  ].sort((a, b) => timestamp(b.data.created_at) - timestamp(a.data.created_at));

  return (
    <Page size="medium">
      <PageHeader title={community.name} subtitle={`${compact(community.members)} members`} back />

      <div className="card overflow-hidden max-md:-mx-4 max-md:-mt-4 max-md:rounded-none max-md:border-x-0 max-md:border-t-0">
        <div
          className="h-24 bg-elevated sm:h-36"
          style={
            community.banner_url
              ? {
                  backgroundImage: `url(${community.banner_url})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }
              : { background: 'var(--color-ember-dim)' }
          }
        />
        <div className="flex flex-wrap items-end gap-3 p-4">
          <span className="-mt-12 rounded-full border-4 border-surface max-md:-mt-10">
            <Avatar name={community.name} src={community.avatar_url} size={64} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.375rem] max-md:text-[1.1875rem]">{community.name}</h2>
            <p className="text-[0.8125rem] text-muted md:hidden">
              c/{community.slug} · {plural(community.members, 'member')}
            </p>
            {community.description && (
              <p className="mt-1 text-[0.875rem] leading-relaxed text-muted">{community.description}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isOwner && (
              <>
                <span className="chip !border-amber/40 !text-amber">
                  <Crown size={13} /> Owner
                </span>
                <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                  <Settings size={15} /> Settings
                </Button>
              </>
            )}

            {isAuthed && !isOwner && community.is_banned && (
              <span className="chip !border-love/35 !text-love">
                <ShieldAlert size={13} /> Banned
              </span>
            )}

            {isAuthed && !isOwner && !community.is_banned && (
              <Button
                variant={community.is_member ? 'outline' : 'primary'}
                loading={join.isPending || leave.isPending}
                onClick={() =>
                  community.is_member ? leave.mutate(community.id) : startJoin()
                }
              >
                {community.is_member ? 'Leave' : hasScreening ? 'Join' : 'Join now'}
              </Button>
            )}

            {!isAuthed && <Button to="/login">Log in to join</Button>}

            {canPost && (
              <>
                <Button to="/create-post" state={postTarget}>
                  <PenLine size={15} /> Write
                </Button>
                <Button variant="outline" to="/upload-video" state={postTarget}>
                  <Film size={15} /> Video
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Your own tags in here, so the reward for the join screen is visible. */}
        {community.is_member && (community.my_tags || []).length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">
            <span className="text-[0.7812rem] text-subtle">Your tags:</span>
            {community.my_tags.map((id) => {
              const tag = (community.tags || []).find((t) => t.id === id);
              return tag ? <TagChip key={id} label={tag.label} /> : null;
            })}
          </div>
        )}
      </div>

      <div className="mt-5 flex gap-1 border-b border-line max-md:-mx-4 max-md:mt-0 max-md:px-2">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`-mb-px border-b-2 px-3.5 py-2.5 text-[0.875rem] font-semibold transition ${
              tab === key ? 'border-ember text-text' : 'border-transparent text-muted hover:text-text'
            }`}
          >
            {label}
            {key === 'members' && ` · ${compact(community.members)}`}
          </button>
        ))}
      </div>

      <div className="mt-5 max-md:mt-0">
        {tab === 'feed' &&
          (feed.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Nothing posted here yet"
              body={
                canPost
                  ? 'Write the first story, or upload a video. You can attach PDFs to a story too.'
                  : 'Join to start posting.'
              }
              action={
                canPost ? (
                  <Button to="/create-post" state={postTarget}>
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
          ))}

        {tab === 'members' && <MembersPanel community={community} />}

        {tab === 'about' && (
          <div className="space-y-5">
            <section className="card p-4">
              <h3 className="text-[1rem] font-bold">About</h3>
              <p className="mt-1.5 whitespace-pre-line text-[0.9062rem] leading-relaxed text-soft">
                {community.description || 'The owner has not written a description yet.'}
              </p>
            </section>

            {community.rules && (
              <section className="card p-4">
                <h3 className="text-[1rem] font-bold">Rules</h3>
                <p className="mt-1.5 whitespace-pre-line text-[0.9062rem] leading-relaxed text-soft">
                  {community.rules}
                </p>
              </section>
            )}

            {(community.questions || []).length > 0 && (
              <section className="card p-4">
                <h3 className="text-[1rem] font-bold">Questions on the way in</h3>
                <p className="mt-1 text-[0.8125rem] text-subtle">
                  Everyone answers the same set. Some answers hand out a tag.
                </p>
                <ol className="mt-3 space-y-3">
                  {community.questions.map((question) => (
                    <li key={question.id}>
                      <p className="text-[0.9062rem] font-semibold">{question.prompt}</p>
                      {question.type === 'choice' && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {question.options.map((option) => (
                            <span
                              key={option.id}
                              className="chip !border-line-strong !text-muted"
                            >
                              {option.label}
                            </span>
                          ))}
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </div>
        )}
      </div>

      {screening && (
        <JoinScreening
          community={community}
          open={screening}
          onClose={() => setScreening(false)}
        />
      )}
      {editing && (
        <CommunitySettings
          community={community}
          open={editing}
          onClose={() => setEditing(false)}
        />
      )}
    </Page>
  );
}
