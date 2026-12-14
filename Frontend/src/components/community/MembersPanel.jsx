import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, Gavel, Shield, ShieldOff, Trash2, UserMinus, Users } from 'lucide-react';
import {
  useBanMember,
  useCommunityMembers,
  useRemoveMember,
  useUnbanMember,
  useUpdateMember,
} from '../../api/queries.js';
import { useAuth } from '../../auth/context.js';
import Avatar from '../ui/Avatar.jsx';
import Button from '../ui/Button.jsx';
import Menu from '../ui/Menu.jsx';
import Modal from '../ui/Modal.jsx';
import { EmptyState } from '../ui/bits.jsx';
import { timeAgo } from '../../lib/format.js';
import TagChip from './TagChip.jsx';

const ROLE_BADGE = {
  owner: { label: 'Owner', icon: Crown, className: '!border-amber/40 !text-amber' },
  mod: { label: 'Mod', icon: Shield, className: '!border-brand/40 !text-[#9cc5ff]' },
};

function RoleBadge({ role }) {
  const badge = ROLE_BADGE[role];
  if (!badge) return null;
  const Icon = badge.icon;
  return (
    <span className={`chip shrink-0 ${badge.className}`}>
      <Icon size={12} /> {badge.label}
    </span>
  );
}

/* ── The owner's panel for one member ─────────────────────────────
 * Role, tags and the screening answers they gave, in one place, because they
 * are all the same decision: does this person belong here, and as what.
 */
function ManageMember({ community, member, open, onClose }) {
  const updateMember = useUpdateMember(community.slug, community.id);
  const [tags, setTags] = useState(member.tags.map((t) => t.id));

  const toggle = (id) =>
    setTags((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));

  const save = () =>
    updateMember.mutate({ userId: member.user_id, tags }, { onSuccess: onClose });

  const setRole = (role) =>
    updateMember.mutate({ userId: member.user_id, role }, { onSuccess: onClose });

  return (
    <Modal open={open} onClose={onClose} title={member.username}>
      <div className="space-y-5 p-5">
        <div className="flex items-center gap-3">
          <Avatar name={member.username} src={member.profile_pic_url} size={48} />
          <div className="min-w-0">
            <p className="truncate text-[1rem] font-bold">{member.username}</p>
            <p className="text-[0.8125rem] text-subtle">Joined {timeAgo(member.joined_at)}</p>
          </div>
          <span className="ml-auto">
            <RoleBadge role={member.role} />
          </span>
        </div>

        <div>
          <span className="eyebrow">Tags</span>
          {(community.tags || []).length === 0 ? (
            <p className="mt-1.5 text-[0.8125rem] text-subtle">
              This community has no tags yet — add some in settings.
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2">
              {community.tags.map((tag) => {
                const on = tags.includes(tag.id);
                return (
                  <button key={tag.id} type="button" onClick={() => toggle(tag.id)}>
                    <TagChip
                      label={tag.label}
                      muted={!on}
                      className={on ? 'ring-1 ring-ember/40' : 'opacity-70'}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {member.answers?.length > 0 && (
          <div>
            <span className="eyebrow">What they answered</span>
            <dl className="mt-2 space-y-2.5">
              {member.answers.map((answer) => (
                <div key={answer.question_id} className="rounded-xl border border-line bg-elevated p-3">
                  <dt className="text-[0.7812rem] font-semibold text-subtle">{answer.prompt}</dt>
                  <dd className="mt-0.5 text-[0.875rem] text-soft">{answer.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
          {member.role === 'mod' ? (
            <Button variant="outline" size="sm" onClick={() => setRole('member')}>
              <ShieldOff size={15} /> Remove mod
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setRole('mod')}>
              <Shield size={15} /> Make mod
            </Button>
          )}
          <Button className="ml-auto" onClick={save} loading={updateMember.isPending}>
            Save tags
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/* ── The roster ───────────────────────────────────────────────── */
export default function MembersPanel({ community }) {
  const { user } = useAuth();
  const { data, isLoading } = useCommunityMembers(community.id);
  const removeMember = useRemoveMember(community.slug, community.id);
  const banMember = useBanMember(community.slug, community.id);
  const unbanMember = useUnbanMember(community.slug, community.id);
  const [managing, setManaging] = useState(null);

  const isOwner = community.owner_id === user?.id;
  const canModerate = Boolean(data?.can_moderate);
  const members = data?.members || [];
  const banned = data?.banned || [];

  const actionsFor = (member) => {
    // Nobody moderates the owner, or themselves, from this list.
    if (!canModerate || member.role === 'owner' || member.user_id === user?.id) return [];
    // Mods are peers: only the owner outranks them.
    if (member.role === 'mod' && !isOwner) return [];

    return [
      ...(isOwner ? [{ label: 'Manage member', icon: Shield, onSelect: () => setManaging(member) }] : []),
      {
        label: 'Remove from community',
        icon: UserMinus,
        onSelect: () => {
          if (window.confirm(`Remove ${member.username}? They can join again.`)) {
            removeMember.mutate({ userId: member.user_id });
          }
        },
      },
      {
        label: 'Ban',
        icon: Gavel,
        danger: true,
        onSelect: () => {
          const reason = window.prompt(
            `Ban ${member.username}? Only the owner can let them back in.\n\nReason (optional):`
          );
          // A blank reason is fine; cancelling is not a ban.
          if (reason !== null) banMember.mutate({ userId: member.user_id, reason });
        },
      },
    ];
  };

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-16" />
        ))}
      </div>
    );
  }

  return (
    <div>
      <p className="mb-3 px-1 text-[0.8125rem] text-subtle">
        {members.length} {members.length === 1 ? 'member' : 'members'}
      </p>

      {members.length === 0 ? (
        <EmptyState icon={Users} title="No members yet" />
      ) : (
        <ul className="space-y-2">
          {members.map((member) => {
            const actions = actionsFor(member);
            const self = member.user_id === user?.id;
            return (
              <li key={member.user_id} className="card flex items-center gap-3 p-3.5">
                <Link to={self ? '/profile' : `/users/${member.user_id}`} className="shrink-0">
                  <Avatar name={member.username} src={member.profile_pic_url} size={42} />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={self ? '/profile' : `/users/${member.user_id}`}
                      className="truncate text-[0.9375rem] font-bold hover:text-ember"
                    >
                      {member.username}
                    </Link>
                    <RoleBadge role={member.role} />
                  </div>
                  {member.tags.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {member.tags.map((tag) => (
                        <TagChip key={tag.id} label={tag.label} />
                      ))}
                    </div>
                  )}
                </div>
                {actions.length > 0 && <Menu items={actions} label={`Manage ${member.username}`} />}
              </li>
            );
          })}
        </ul>
      )}

      {canModerate && banned.length > 0 && (
        <div className="mt-7">
          <h3 className="mb-1 flex items-center gap-2 text-[0.9375rem] font-bold">
            <Gavel size={15} className="text-love" /> Banned
          </h3>
          <p className="mb-3 text-[0.8125rem] text-subtle">
            {isOwner
              ? 'Lifting a ban sends them back through the join questions.'
              : 'Only the owner can lift a ban.'}
          </p>
          <ul className="space-y-2">
            {banned.map((member) => (
              <li
                key={member.user_id}
                className="flex items-center gap-3 rounded-xl border border-love/25 bg-love/[0.06] p-3.5"
              >
                <Avatar name={member.username} src={member.profile_pic_url} size={38} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.9062rem] font-semibold">{member.username}</p>
                  {member.reason && (
                    <p className="truncate text-[0.7812rem] text-subtle">{member.reason}</p>
                  )}
                </div>
                {isOwner && (
                  <Button
                    variant="outline"
                    size="sm"
                    loading={unbanMember.isPending}
                    onClick={() => unbanMember.mutate({ userId: member.user_id })}
                  >
                    <Trash2 size={14} /> Lift ban
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {managing && (
        <ManageMember
          community={community}
          member={managing}
          open={Boolean(managing)}
          onClose={() => setManaging(null)}
        />
      )}
    </div>
  );
}
