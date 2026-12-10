/**
 * One animation frame for everything on the landing that moves every frame (the 3D sky, the roaming owl, the rail).
 * Every `read` runs before any `write`, so layout is measured once per frame and never forced by a style change.
 */
type Phase = (time: number, dt: number) => void;
interface Job { read?: Phase; write?: Phase }

const jobs = new Set<Job>();
let frame = 0;
let last = 0;

function loop(now: number) {
  const time = now / 1000;
  const dt = last ? Math.min(0.1, time - last) : 0;
  last = time;
  for (const job of jobs) job.read?.(time, dt);
  for (const job of jobs) job.write?.(time, dt);
  frame = jobs.size ? requestAnimationFrame(loop) : 0;
}

export function onFrame(job: Job) {
  jobs.add(job);
  if (!frame) { last = 0; frame = requestAnimationFrame(loop); }
  return () => {
    jobs.delete(job);
    if (!jobs.size && frame) { cancelAnimationFrame(frame); frame = 0; }
  };
}
