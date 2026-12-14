import { Link, useLocation } from 'react-router-dom';
import Avatar from '../ui/Avatar.jsx';
import { useCommunityFor } from '../../api/queries.js';
import { fullDate, timeAgo } from '../../lib/format.js';

// Which community an item belongs to, unless we are already standing in it.
function useShownCommunity(communityId) {
  const community = useCommunityFor(communityId);
  const { pathname } = useLocation();
  if (!community || pathname === `/communities/${community.slug}`) return null;
  return community;
}

// Small "c/name" chip for the desktop header and video cards.
export function CommunityTag({ communityId, className = '' }) {
  const community = useShownCommunity(communityId);
  if (!community) return null;
  return (
    <Link
      to={`/communities/${community.slug}`}
      onClick={(e) => e.stopPropagation()}
      className={`inline-flex max-w-full items-center gap-1.5 rounded-full bg-elevated py-0.5 pl-0.5 pr-2.5 text-[0.7812rem] font-semibold text-soft hover:text-text ${className}`}
    >
      <Avatar name={community.name} src={community.avatar_url} size={18} />
      <span className="truncate">c/{community.slug}</span>
    </Link>
  );
}

// Phone header, Reddit-style: a community post leads with the community
// ("c/name · 3h", poster underneath); everything else leads with the person.
export function MobileByline({ communityId, name, avatar, profileLink, createdAt, menu }) {
  const community = useShownCommunity(communityId);
  const time = (
    <time title={fullDate(createdAt)} className="shrink-0 text-subtle">
      · {timeAgo(createdAt)}
    </time>
  );

  return (
    <header className="flex items-center gap-2.5 md:hidden">
      <Link to={community ? `/communities/${community.slug}` : profileLink} className="shrink-0">
        {community ? (
          <Avatar name={community.name} src={community.avatar_url} size={32} />
        ) : (
          <Avatar name={name} src={avatar} size={32} />
        )}
      </Link>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="flex min-w-0 items-center gap-1 text-[0.8125rem]">
          {community ? (
            <Link to={`/communities/${community.slug}`} className="truncate font-semibold">
              c/{community.slug}
            </Link>
          ) : (
            <Link to={profileLink} className="truncate font-semibold">
              {name}
            </Link>
          )}
          {time}
        </p>
        {community && (
          <Link to={profileLink} className="mt-0.5 block truncate text-[0.75rem] text-muted">
            {name}
          </Link>
        )}
      </div>
      {menu}
    </header>
  );
}
