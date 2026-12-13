/**
 * Set by middleware after a successful Auth getUser(). Server Components
 * read it and skip a second Auth network call (LIC-232).
 * Always strip any inbound value before setting - clients must not spoof it.
 */
export const LIC_AUTH_USER_HEADER = "x-lic-auth-user";
