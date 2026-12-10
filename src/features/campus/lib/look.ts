import { DEFAULT_LOOK, normalizeLook, type AvatarLook } from "../scene/look";

const KEY = "cinx.campus.look";

/** The viewer's character, kept in this browser only: a convenience, not something the server needs to know first. */
export function storedLook(): AvatarLook {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? normalizeLook(JSON.parse(raw)) : DEFAULT_LOOK;
  } catch {
    return DEFAULT_LOOK;
  }
}

export function storeLook(look: AvatarLook) {
  try {
    localStorage.setItem(KEY, JSON.stringify(look));
  } catch {
    // storage blocked: the look lasts for this visit
  }
}
