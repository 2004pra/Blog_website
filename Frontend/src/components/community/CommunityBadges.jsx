import { Link } from 'react-router-dom';
import { Crown, Shield } from 'lucide-react';
import Avatar from '../ui/Avatar.jsx';
import TagChip from './TagChip.jsx';

// The communities someone belongs to, and the tags each one gave them. The
// tags are the community's own labels, so they only mean anything next to the
// community that issued them — hence one row per community rather than a
// single flat pile of chips.
export default function CommunityBadges({ communities = [] }) {
  if (!communities.length) return null;

  return (
    <section className="mt-6">
      <h3 className="eyebrow mb-2.5">Communities</h3>
      <ul className="flex flex-col gap-2">
        {communities.map((community) => (
          <li key={community.id} className="card flex items-center gap-3 p-3">
            <Link to={`/communities/${community.slug}`} className="shrink-0">
              <Avatar name={community.name} src={community.avatar_url} size={34} />
            </Link>
            <div className="min-w-0 flex-1">
              <Link
                to={`/communities/${community.slug}`}
                className="flex items-center gap-1.5 truncate text-[0.9062rem] font-bold hover:text-ember"
              >
                {community.name}
                {community.role === 'owner' && <Crown size={13} className="shrink-0 text-amber" />}
                {community.role === 'mod' && <Shield size={12} className="shrink-0 text-[#9cc5ff]" />}
              </Link>
              {community.tags.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {community.tags.map((tag) => (
                    <TagChip key={tag.id} label={tag.label} />
                  ))}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
