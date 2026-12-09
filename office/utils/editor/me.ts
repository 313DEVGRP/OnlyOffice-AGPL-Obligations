import type { User } from "./types";

/**
 * The editor's user from GET /auth-user/me — the Keycloak access token claims (Middle-Proxy):
 * preferred_username names the user (comment and reply authors, the participant list), sub is
 * the id. Null when there is no usable preferred_username: the editor then keeps its default user.
 */
export function editorUserFromClaims(claims: unknown): User | null {
  if (!claims || typeof claims !== "object") return null;
  const { preferred_username: username, sub } = claims as Record<string, unknown>;
  const name = typeof username === "string" ? username.trim() : "";
  if (!name) return null;
  return { id: typeof sub === "string" && sub ? sub : name, name };
}
