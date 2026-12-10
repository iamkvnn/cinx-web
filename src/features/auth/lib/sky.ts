import { useEffect, useState } from "react";

export type AuthLight = "dawn" | "day" | "golden" | "dusk" | "night";

/** The landing's five lights by the clock (the same hours as the learner home's hero). */
export function lightAt(hour: number): AuthLight {
  if (hour < 5 || hour >= 19) return "night";
  if (hour < 6) return "dawn";
  if (hour < 15.5) return "day";
  if (hour < 17.5) return "golden";
  return "dusk";
}

function read(): AuthLight {
  const pinned = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get("t")) : Number.NaN;
  const now = new Date();
  return lightAt(Number.isFinite(pinned) && pinned > 0 ? pinned : now.getHours() + now.getMinutes() / 60);
}

/** The visitor's light, refreshed each minute; dev builds take ?t=<hour> as the landing does. */
export function useAuthLight() {
  const [light, setLight] = useState(read);
  useEffect(() => {
    const timer = window.setInterval(() => setLight(read()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return light;
}
