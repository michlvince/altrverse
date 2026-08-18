import type { CharacterState, NpcState } from '../domain/types.js';

/**
 * Fuzzy but deterministic name resolution against present actors.
 * Matches name first, then title (so "the innkeeper" finds Bran).
 */
export function findNpcByName(npcs: readonly NpcState[], query: string): NpcState | null {
  const q = query.toLowerCase().trim();
  const names = triangularIncludes(
    npcs.map((n) => n.name),
    q,
  );
  if (names) return npcs.find((n) => n.name === names)!;
  const titles = triangularIncludes(
    npcs.map((n) => n.title ?? ''),
    q,
  );
  if (titles) return npcs.find((n) => (n.title ?? '') === titles)!;
  return null;
}

export function findCharacterByName(
  chars: readonly CharacterState[],
  query: string,
): CharacterState | null {
  const q = query.toLowerCase().trim();
  const name = triangularIncludes(
    chars.map((c) => c.name),
    q,
  );
  return name ? chars.find((c) => c.name === name)! : null;
}

/** Exact equal, then one-sided containment, preferring the shortest match. */
function triangularIncludes(haystacks: string[], q: string): string | null {
  const exact = haystacks.find((h) => h.toLowerCase() === q);
  if (exact) return exact;
  const contained = haystacks
    .filter((h) => h && (h.toLowerCase().includes(q) || q.includes(h.toLowerCase())))
    .sort((a, b) => a.length - b.length);
  return contained[0] ?? null;
}