// A small coloured tile with the food's first letter. It gives long lists a
// visual rhythm and makes each food recognisable at a glance, without
// pretending to have photos we don't have. The colour comes from the name, so
// the same food always looks the same.
const TONES = ["--color-pine", "--color-ochre", "--color-slate", "--color-alert", "--color-ink-soft"] as const;

function toneFor(name: string) {
  let h = 0;
  for (const ch of name.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length];
}

export function FoodTile({ name, size = 36 }: { name: string; size?: number }) {
  const tone = toneFor(name);
  const letter = (name.trim().match(/\p{L}|\p{N}/u)?.[0] ?? "?").toUpperCase();
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-xl font-semibold"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        color: `var(${tone})`,
        background: `color-mix(in oklab, var(${tone}) 14%, var(--color-surface))`
      }}
    >
      {letter}
    </span>
  );
}
