/** The first time the server would refuse, as the message to show; learning's limit and the 10 second spacing. */
export function videoTimeProblem(payload: Record<string, unknown>): { key: string; at: number; duration: number } | null {
  const duration = Number(payload.durationSeconds ?? 0);
  const taken = [...((payload.takenSeconds as number[] | undefined) ?? [])];
  for (const { timestampSeconds: at } of (payload.questions as { timestampSeconds: number }[] | undefined) ?? []) {
    if (at < 1 || at > duration) return { key: "instructor.videoTimeOutside", at, duration };
    if (taken.some((other) => Math.abs(at - other) < 10)) return { key: "instructor.videoTimeClose", at, duration };
    taken.push(at);
  }
  return null;
}
