export function HeroAttributionBadge({ username }: { username?: string | null }) {
  if (!username) return null;
  return (
    <span className="hero-attribution-badge" aria-label={`Photo credit ${username}`}>
      Photo by @{username}
    </span>
  );
}
