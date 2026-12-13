/**
 * Learner profile avatars (LIC-214).
 *
 * The 10 doodle set replaces the animal set for everyone (old and v4 UI share
 * AvatarImage). Old animal ids stay readable via LEGACY_AVATAR_MAP; profiles
 * are not rewritten until the learner picks a new avatar.
 */

export const AVATAR_IDS = [
  "curls",
  "bob",
  "ginger",
  "glasses",
  "bun",
  "pony",
  "beard",
  "cap",
  "hat",
  "waves",
] as const;

export type AvatarId = (typeof AVATAR_IDS)[number];

export const DEFAULT_AVATAR_ID: AvatarId = "curls";

/**
 * Legacy animal ids (and older dropouts) → new doodle ids.
 * Mapping from LIC-214: wolf→curls, rabbit→bob, cat→ginger, dog→glasses,
 * bear→bun. Earlier animal aliases still resolve through the same targets.
 */
const LEGACY_AVATAR_MAP: Record<string, AvatarId> = {
  wolf: "curls",
  rabbit: "bob",
  cat: "ginger",
  dog: "glasses",
  bear: "bun",
  owl: "bob",
  badger: "bun",
  otter: "glasses",
  hedgehog: "ginger",
  fox: "curls",
};

export type AvatarOption = {
  id: AvatarId;
  label: string;
  src: string;
};

export const AVATARS: AvatarOption[] = [
  { id: "curls", label: "Curls", src: "/avatars/v4/curls.png" },
  { id: "bob", label: "Bob", src: "/avatars/v4/bob.png" },
  { id: "ginger", label: "Ginger", src: "/avatars/v4/ginger.png" },
  { id: "glasses", label: "Glasses", src: "/avatars/v4/glasses.png" },
  { id: "bun", label: "Bun", src: "/avatars/v4/bun.png" },
  { id: "pony", label: "Pony", src: "/avatars/v4/pony.png" },
  { id: "beard", label: "Beard", src: "/avatars/v4/beard.png" },
  { id: "cap", label: "Cap", src: "/avatars/v4/cap.png" },
  { id: "hat", label: "Hat", src: "/avatars/v4/hat.png" },
  { id: "waves", label: "Waves", src: "/avatars/v4/waves.png" },
];

export function isAvatarId(value: unknown): value is AvatarId {
  return (
    typeof value === "string" &&
    (AVATAR_IDS as readonly string[]).includes(value)
  );
}

export function resolveAvatarId(value: unknown): AvatarId {
  if (typeof value !== "string") return DEFAULT_AVATAR_ID;
  if (isAvatarId(value)) return value;
  return LEGACY_AVATAR_MAP[value] ?? DEFAULT_AVATAR_ID;
}

export function getAvatarOption(id: AvatarId): AvatarOption {
  return AVATARS.find((a) => a.id === id) ?? AVATARS[0];
}
