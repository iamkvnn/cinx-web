import { getProfileAvatar } from "@/shared/lib/format";
import type { UserDto } from "@/shared/types";
import type { MyCourse } from "@/shared/types/my-learning";

/** What the learner card and menu show, computed once by ProfilePage; null is not known yet. */
export interface ProfileFrameData {
  me: UserDto;
  streak: number | null;
  totalHours: number | null;
  done: number | null;
  certs: number | null;
  unread: number;
  /** the learner's courses, for the newest certificate or finished course */
  courses: MyCourse[];
}

/** The photo to show: a fresh upload, the stored one, or none, so the Avatar draws its initials instead of a generated image. */
export function photoOf(me: UserDto, preview?: string | null) {
  return preview ?? (me.avatarUrl ? getProfileAvatar(me) : undefined);
}
