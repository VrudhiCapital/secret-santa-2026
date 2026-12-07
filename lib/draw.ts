import { randomInt } from "node:crypto";

/**
 * Picks a random person for `giver` at the moment they draw.
 *
 * - `givers`: people who have not drawn yet (includes `giver`)
 * - `receivers`: people nobody has drawn yet
 *
 * Rules: never yourself, and never leave the very last person with only themselves
 * (the only way a live draw can get stuck). Everyone always ends up with exactly one person.
 */
export function pickReceiver(giver: string, givers: string[], receivers: string[]): string {
  const candidates = receivers.filter((r) => r !== giver).filter((r) => {
    if (givers.length !== 2) return true;
    const other = givers.find((g) => g !== giver);
    const remaining = receivers.filter((x) => x !== r);
    return !(remaining.length === 1 && remaining[0] === other);
  });
  if (candidates.length === 0) throw new Error("No valid match left");
  return candidates[randomInt(candidates.length)];
}
