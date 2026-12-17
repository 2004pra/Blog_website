import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Bell, CheckCheck, GitBranch, Heart, MessageCircle, Users, X } from 'lucide-react';
import {
  useDeleteNotification,
  useMarkNotificationsRead,
  useNotifications,
} from '../api/queries.js';
import { useAuth } from '../auth/context.js';
import PageHeader from '../app/PageHeader.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyState, Page } from '../components/ui/bits.jsx';
import { timeAgo } from '../lib/format.js';

// What each kind of notification says, and the icon that carries it.
const KINDS = {
  like: {
    icon: Heart,
    className: 'bg-love/12 text-love',
    sentence: (n) => `liked your ${n.target_type === 'video' ? 'video' : n.target_type === 'chapter' ? 'chapter' : 'story'}`,
  },
  comment: {
    icon: MessageCircle,
    className: 'bg-brand/15 text-[#9cc5ff]',
    sentence: (n) => `commented on your ${n.target_type === 'video' ? 'video' : n.target_type === 'chapter' ? 'chapter' : 'story'}`,
  },
  continue: {
    icon: GitBranch,
    className: 'bg-accent/12 text-accent',
    sentence: (n) => `continued your chapter in ${n.context || 'a story'}`,
  },
  community_post: {
    icon: Users,
    className: 'bg-ember/12 text-ember-hi',
    sentence: (n) =>
      `posted ${n.target_type === 'video' ? 'a video' : ''} in ${n.context || 'a community'}`.replace(
        /\s+/g,
        ' '
      ),
  },
};

function Row({ note, index, onDismiss }) {
  const kind = KINDS[note.type] || KINDS.like;
  const Icon = kind.icon;

  return (
    <motion.li
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: Math.min(index, 6) * 0.03 }}
      className={`group relative flex items-start gap-3 rounded-xl border p-3.5 transition-colors ${
        note.read ? 'border-line bg-surface' : 'border-ember/30 bg-ember/[0.06]'
      }`}
    >
      <Link to={note.link} className="shrink-0">
        <span className="relative block">
          <Avatar name={note.actor_username} src={note.actor_pic} size={42} />
          <span
            className={`absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-surface ${kind.className}`}
          >
            <Icon size={11} fill={note.type === 'like' ? 'currentColor' : 'none'} />
          </span>
        </span>
      </Link>

      <Link to={note.link} className="min-w-0 flex-1">
        <p className="text-[0.9062rem] leading-snug">
          <span className="font-bold">{note.actor_username}</span>{' '}
          <span className="text-muted">{kind.sentence(note)}</span>
        </p>
        {note.preview && (
          <p className="mt-0.5 truncate text-[0.8438rem] text-soft [overflow-wrap:anywhere]">
            {note.type === 'comment' ? `“${note.preview}”` : note.preview}
          </p>
        )}
        <p className="mt-1 text-[0.75rem] text-subtle">{timeAgo(note.created_at)}</p>
      </Link>

      {!note.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-ember" />}

      <button
        type="button"
        onClick={() => onDismiss(note.id)}
        aria-label="Remove notification"
        className="absolute right-2 top-2 text-subtle opacity-0 transition-opacity hover:text-love focus-visible:opacity-100 group-hover:opacity-100"
      >
        <X size={14} />
      </button>
    </motion.li>
  );
}

export default function Notifications() {
  const { isAuthed } = useAuth();
  const { data, isLoading } = useNotifications();
  const markRead = useMarkNotificationsRead();
  const remove = useDeleteNotification();

  const items = data?.items || [];
  const unread = Number(data?.unread || 0);

  // Opening the page is reading them. Fire once, after they have loaded.
  useEffect(() => {
    if (unread > 0) markRead.mutate(undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading]);

  if (!isAuthed) {
    return (
      <Page size="medium">
        <PageHeader title="Notifications" back />
        <EmptyState
          icon={Bell}
          title="Log in to see your notifications"
          action={<Button to="/login">Log in</Button>}
        />
      </Page>
    );
  }

  return (
    <Page size="medium">
      <PageHeader title="Notifications" subtitle={unread > 0 ? `${unread} new` : 'All caught up'} back>
        {items.some((n) => !n.read) && (
          <Button size="sm" variant="outline" onClick={() => markRead.mutate(undefined)}>
            <CheckCheck size={15} /> Mark all read
          </Button>
        )}
      </PageHeader>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-[4.5rem]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Nothing yet"
          body="Likes on your posts, replies to them, and anything new in your communities will show up here."
        />
      ) : (
        <ul className="space-y-2">
          {items.map((note, i) => (
            <Row key={note.id} note={note} index={i} onDismiss={remove.mutate} />
          ))}
        </ul>
      )}
    </Page>
  );
}
