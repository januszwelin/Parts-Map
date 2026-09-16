/* ——— the app's living emblem: a part settles onto the body ———
   A dot glides in and rests on the chest with a soft ring; static under
   reduced motion, gated by the .welcome-* rules in globals.css. Shared
   by the privacy note and the error/404 pages so every page outside the
   canvas wears the same face. (The welcome modal and the sign-in hero
   keep their own larger variants — same picture, different staging.)

   Pure presentational JSX with no client-only dependencies, so it is
   safe to import from both server and client components. */
export function BrandVignette({ width = 112, height = 86 }: { width?: number; height?: number }) {
  return (
    <svg aria-hidden width={width} height={height} viewBox="0 0 132 100" fill="none">
      <circle cx="66" cy="24" r="13" stroke="var(--line)" strokeWidth="2" />
      <path
        d="M32 94c2.5-23 16-36 34-36s31.5 13 34 36"
        stroke="var(--line)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle
        className="welcome-ripple"
        cx="66"
        cy="72"
        r="9"
        stroke="var(--accent)"
        strokeWidth="1.5"
        opacity="0"
      />
      <circle className="welcome-dot" cx="66" cy="72" r="6" fill="var(--accent)" />
    </svg>
  );
}
