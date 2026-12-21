export function resetRemotePlayers<T>(
  remotes: Map<string, T>,
  remove: (remote: T) => void,
  roomChanged: boolean,
): void {
  if (!roomChanged) return;
  remotes.forEach(remove);
  remotes.clear();
}
