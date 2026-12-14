import { Link } from 'react-router-dom';
import { useFollowView, useVideos } from '../api/queries.js';
import { useAuth } from '../auth/context.js';
import { avatarMap } from '../lib/feed.js';
import Avatar from '../components/ui/Avatar.jsx';
import { useProfileLink } from '../profile/cardContext.js';

function Row({ person, avatars }) {
  const card = useProfileLink(person.user_id);
  return (
    <Link
      to={card.to}
      onClick={card.onClick}
      className="group flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-hover"
    >
      <span className="cut block shrink-0">
        <Avatar name={person.username} src={person.profile_pic_url || avatars[person.user_id]} size={38} className="!rounded-none" />
      </span>
      <span className="min-w-0 flex-1 truncate text-[16px] font-medium text-soft group-hover:text-text">
        {person.username}
      </span>
    </Link>
  );
}

function Group({ label, people, avatars }) {
  if (!people.length) return null;
  return (
    <div className="mb-3">
      <h3 className="mb-1 px-2 text-[12.5px] font-semibold text-muted">
        {label} <span className="text-subtle">· {people.length}</span>
      </h3>
      {people.map((p) => (
        <Row key={p.user_id} person={p} avatars={avatars} />
      ))}
    </div>
  );
}

// Only people you have a connection with: who you follow and who follows you.
export default function Connections() {
  const { user, isAuthed } = useAuth();
  const { data, isLoading } = useFollowView(isAuthed ? user?.id : undefined);
  const { data: videos = [] } = useVideos();
  const avatars = avatarMap(videos, user);

  if (!isAuthed) {
    return (
      <p className="px-2 py-2 text-[15px] leading-relaxed text-muted">
        <Link to="/login" className="font-semibold text-ember hover:underline">Log in</Link> to see the people you follow.
      </p>
    );
  }
  if (isLoading) {
    return (
      <div className="space-y-2 px-2 pt-1">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-8 w-full" />
        ))}
      </div>
    );
  }
  const following = data?.following || [];
  const followers = data?.followers || [];
  if (!following.length && !followers.length) {
    return (
      <p className="px-2 py-2 text-[15px] leading-relaxed text-muted">
        Nobody yet. Follow someone from their profile and they show up here.
      </p>
    );
  }
  return (
    <>
      <Group label="Following" people={following} avatars={avatars} />
      <Group label="Followers" people={followers} avatars={avatars} />
    </>
  );
}
