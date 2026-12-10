/** Claims of a Cinx access token (RFC 9068; cinx/contracts/openapi/cinx-auth.yaml). A user token has `sid`. */
export type AccessClaims = {
  sub: string;
  /** Session id: present on user tokens only. */
  sid?: string;
  client_id?: string;
  email?: string;
  name?: string;
  roles?: string[];
  /** What the caller may do, e.g. `assistant.agent.use.learner`. */
  entitlements?: string[];
  /** `urn:cinx:loa:1|2`. */
  acr?: string;
  amr?: string[];
  auth_time?: number;
  exp?: number;
};

export type Role =
  | "LEARNER"
  | "INSTRUCTOR"
  | "INSTRUCTOR_OPERATIONS"
  | "CONTENT_REVIEWER"
  | "CATALOG_MANAGER"
  | "COMMUNITY_MODERATOR"
  | "PLATFORM_ADMIN"
  | "BREAK_GLASS_ADMIN"
  | (string & {});

export function decodeAccessToken(token: string | undefined): AccessClaims | undefined {
  if (!token) return undefined;
  const payload = token.split(".")[1];
  if (!payload) return undefined;
  try {
    const binary = atob(payload.replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(binary, (c) => c.codePointAt(0) ?? 0);
    return JSON.parse(new TextDecoder().decode(bytes)) as AccessClaims;
  } catch {
    return undefined;
  }
}

/** One shared empty list: a store selector must return a stable value, or zustand re-renders forever. */
const NO_ROLES: Role[] = [];

export function rolesOf(claims: AccessClaims | undefined): Role[] {
  return claims?.roles ?? NO_ROLES;
}

/** The id the backend uses for the caller: the token's `sub` (AuthenticationUtil). */
export function userIdOf(claims: AccessClaims | undefined) {
  return claims?.sub;
}
