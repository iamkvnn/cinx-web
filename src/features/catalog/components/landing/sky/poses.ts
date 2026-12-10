/** What the learner under the tree does at each hour, in the 3D hill (ghibli-folk.ts) and the 2D painting (HillFolk). */
export type Pose = "read" | "lie" | "kite";

// operator's choice, 2026-11-01: one book, never a laptop; the kite stays up through the short dusk
export const POSE_OF: Record<string, Pose> = { dawn: "read", morning: "read", noon: "lie", afternoon: "kite", dusk: "kite", night: "read" };
