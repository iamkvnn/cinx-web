import { Circle, Diamond, Square, Triangle, type LucideIcon } from "lucide-react";

export const LETTERS = ["A", "B", "C", "D"] as const;
/** One shape per answer, so a colour-blind player tells the tiles apart. */
export const SHAPES: LucideIcon[] = [Triangle, Diamond, Circle, Square];
export const TILE = ["campus-tile-a", "campus-tile-b", "campus-tile-c", "campus-tile-d"] as const;

const FACE_COLORS = ["#ec6a5c", "#f4b942", "#55b86a", "#4f8fe8", "#8b6cf0", "#f08fc0", "#3fb8b0"];
const FACE_NAMES = ["Minh Anh", "Bảo", "Thảo Vy", "Khoa", "Ngọc", "Huy", "Lan Chi", "Tùng"];

/** Stand-in faces for a count from the lobby API (which sends counts, not people). */
export function facesFor(seed: string, count: number) {
  const start = [...seed].reduce((n, ch) => n + (ch.codePointAt(0) ?? 0), 0);
  return Array.from({ length: Math.min(4, count) }, (_, i) => ({ name: FACE_NAMES[(start + i) % FACE_NAMES.length], color: FACE_COLORS[(start + i * 3) % FACE_COLORS.length] }));
}
