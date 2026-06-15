/**
 * Lightweight className combiner (shadcn-style `cn`) without extra deps.
 * Flattens, filters falsy values, and joins. Sufficient for our components,
 * which pass explicit, non-conflicting Tailwind classes.
 */
export function cn(...inputs) {
  return inputs
    .flat(Infinity)
    .filter(Boolean)
    .join(' ')
    .trim();
}
