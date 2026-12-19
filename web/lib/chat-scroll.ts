/**
 * Pure scroll-position helpers for the chat surface.
 *
 * Kept free of React/DOM so the threshold logic can be unit-tested with the
 * node test runner.
 */

/** Default distance (px) from the bottom within which we treat the view as
 * "at the bottom" (auto-follow stays on; jump-to-latest button hidden). */
export const NEAR_BOTTOM_THRESHOLD = 80;

/**
 * Return true when the scroll position is within `threshold` px of the bottom.
 */
export function isNearBottom(
  scrollHeight: number,
  scrollTop: number,
  clientHeight: number,
  threshold: number = NEAR_BOTTOM_THRESHOLD,
): boolean {
  const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
  return distanceFromBottom <= threshold;
}
