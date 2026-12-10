/** A public session as the room lists it. `studying` is the first pinned lesson, when there is one. */
export interface SessionRow {
  id: string;
  title: string;
  ownerName: string;
  members: number;
  faces: { name: string; color: string }[];
  studying?: string;
}

export interface SessionMember {
  id: string;
  name: string;
  color: string;
  mic: boolean;
  speaking: boolean;
}

export interface SessionPin {
  courseId: string;
  lessonId: string;
  title: string;
  type: string;
  /** Member id of whoever pinned it. */
  by: string;
}

export interface SessionLine {
  id: number;
  from: string;
  name: string;
  text: string;
  at: number;
}

/** The session the viewer is in. A private one has two members and no title of its own. */
export interface SessionView {
  id: string;
  title: string;
  private: boolean;
  owner: string;
  me: string;
  members: SessionMember[];
  pins: SessionPin[];
  chat: SessionLine[];
}

export interface SessionInvite {
  from: string;
  name: string;
  color: string;
  /** Seconds until the invite lapses. */
  left: number;
}

/** A lesson the viewer may pin: one of the course lessons they can open. */
export interface PinnableLesson {
  courseId: string;
  lessonId: string;
  title: string;
  type: string;
  section: string;
}
