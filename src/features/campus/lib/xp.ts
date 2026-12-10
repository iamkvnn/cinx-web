/** The XP learning grants for a quiz game (`CampusActivityService`): 10, plus 5 per right answer up to 10. */
export function quizXp(correct: number) {
  return 10 + 5 * Math.min(10, Math.max(0, correct));
}
