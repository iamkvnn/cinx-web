// The unit tests run in node: the few browser globals the app's modules read at import time are stubbed here.
const store = new Map<string, string>();
Object.assign(globalThis, {
  document: { documentElement: { lang: "vi" }, cookie: "" },
  localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
});
