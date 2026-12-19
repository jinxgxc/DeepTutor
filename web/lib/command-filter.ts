/**
 * Pure, dependency-free filtering for the command palette.
 *
 * Kept free of React/DOM so it can be unit-tested with the node test runner.
 */

/**
 * Case-insensitive subsequence match: every character of `query` must appear
 * in `text` in order (not necessarily contiguous). An empty query matches.
 */
export function fuzzyMatch(query: string, text: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const t = text.toLowerCase();
  let qi = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) qi++;
  }
  return qi === q.length;
}

export interface CommandItem<T = unknown> {
  /** Stable id (used for keys + aria-activedescendant). */
  id: string;
  /** Display label used for matching. */
  label: string;
  /** Optional secondary text also considered when matching. */
  keywords?: string;
  /** Group label (i18n key) for sectioning. */
  group: string;
  /** Arbitrary payload (route, action, …). */
  payload?: T;
}

/**
 * Filter items by a query against label + keywords, preserving input order.
 */
export function filterCommands<T>(
  items: CommandItem<T>[],
  query: string,
): CommandItem<T>[] {
  const q = query.trim();
  if (!q) return items;
  return items.filter(
    (item) =>
      fuzzyMatch(q, item.label) ||
      (item.keywords ? fuzzyMatch(q, item.keywords) : false),
  );
}

/**
 * Group filtered items by their `group`, preserving first-seen group order.
 */
export function groupCommands<T>(
  items: CommandItem<T>[],
): { group: string; items: CommandItem<T>[] }[] {
  const order: string[] = [];
  const byGroup = new Map<string, CommandItem<T>[]>();
  for (const item of items) {
    if (!byGroup.has(item.group)) {
      byGroup.set(item.group, []);
      order.push(item.group);
    }
    byGroup.get(item.group)!.push(item);
  }
  return order.map((group) => ({ group, items: byGroup.get(group)! }));
}
